import crypto from 'node:crypto';
import { SOCKET_EVENTS } from '../../shared/socketEvents.js';
import { getSceneSocketRoom } from '../../shared/mapPresets.js';
import { getDisplayTokenName } from '../../shared/tokenForge.js';
import {
  CURRENCY,
  INTERACT_RANGE_TILES,
  INVENTORY_EVENTS,
  createItemId,
  formatCincoin,
  isWithinInteractRange,
  mergeItemIntoList,
  removeItemFromList,
  sanitizeGold,
  sanitizeInventoryList,
  sanitizeItem,
} from '../../shared/inventory.js';
import { ItemTemplate } from '../models/ItemTemplate.js';
import { CombatSession } from '../models/CombatSession.js';
import { rollD20 } from '../engines/diceEngine.js';
import { appendLogs, createLogEntry } from '../engines/combatEngine.js';
import { getTargetSceneForSocket } from '../utils/sceneHelper.js';

const MAX_TEMPLATES_PER_ROOM = 120;

// ล็อกคิวต่อห้องเพื่อรับประกันความ Atomic (กันหยิบของซ้ำ & กันแย่งกดพ่อค้าพร้อมกัน)
const roomLocks = new Map();
function withRoomLock(roomCode, fn) {
  const prev = roomLocks.get(roomCode) || Promise.resolve();
  const next = prev.then(fn, fn);
  roomLocks.set(
    roomCode,
    next.finally(() => {
      if (roomLocks.get(roomCode) === next) {
        roomLocks.delete(roomCode);
      }
    })
  );
  return next;
}

// เก็บห้องแลกเปลี่ยนสดที่เปิดอยู่ใน RAM (tradeId -> TradeSession)
const activeTrades = new Map();

function isTokenOwner(socket, token) {
  if (!token) return false;
  if (socket.data.isGM) return true;
  if (socket.data.characterId && token.characterId === socket.data.characterId) return true;
  if (socket.data.playerName && token.name === socket.data.playerName) return true;
  return false;
}

function isTradePlayerSocket(socket, trade) {
  if (!socket || !trade || socket.data.isGM) return false;
  return (
    socket.id === trade.playerSocketId ||
    (Boolean(trade.playerCharacterId) && socket.data.characterId === trade.playerCharacterId) ||
    (Boolean(trade.playerName) && socket.data.playerName === trade.playerName)
  );
}

function findActorHeroToken(tokens, socket, requestedTokenId = '') {
  if (requestedTokenId) {
    const byId = tokens.find((t) => t.id === requestedTokenId);
    if (byId && (socket.data.isGM || isTokenOwner(socket, byId))) {
      return byId;
    }
  }
  return (
    tokens.find(
      (t) =>
        t.role === 'hero' &&
        ((socket.data.characterId && t.characterId === socket.data.characterId) ||
          (socket.data.playerName && t.name === socket.data.playerName))
    ) || null
  );
}

function emitSceneTokens(io, roomCode, map) {
  const sceneChannel = getSceneSocketRoom(roomCode, map.sceneId);
  io.to(sceneChannel).emit(SOCKET_EVENTS.TOKEN_UPDATE, {
    tokens: map.tokens,
    zones: map.zones || [],
  });
}

async function emitTemplateList(io, roomCode, targetSocket = null) {
  const list = await ItemTemplate.find({ roomCode }).sort({ updatedAt: -1 }).lean();
  if (targetSocket) {
    targetSocket.emit(INVENTORY_EVENTS.TEMPLATE_LIST, list);
  } else {
    io.to(roomCode).emit(INVENTORY_EVENTS.TEMPLATE_LIST, list);
  }
}

async function appendEconomyLog(io, roomCode, { actorName, actorColor, title, detail }) {
  try {
    let combat = await CombatSession.findOne({ roomCode });
    if (!combat) {
      combat = await CombatSession.create({ roomCode });
    }
    appendLogs(
      combat,
      createLogEntry({
        type: 'system',
        actorName: actorName || 'ระบบเศรษฐกิจ',
        actorColor: actorColor || '#FACC15',
        title,
        detail,
      })
    );
    combat.markModified('logs');
    await combat.save();
    io.to(roomCode).emit(SOCKET_EVENTS.COMBAT_STATE, combat.toObject());
  } catch (err) {
    console.error('appendEconomyLog error:', err);
  }
}

function emitLootFeed(io, roomCode, text, color = '#F4DDA7', sfx = '') {
  io.to(roomCode).emit(INVENTORY_EVENTS.LOOT_FEED, {
    id: crypto.randomUUID(),
    text,
    color,
    sfx,
    receivedAt: Date.now(),
  });
}

async function emitTradeState(
  io,
  roomCode,
  trade,
  { includeGM = true, includePlayer = true, forceFocusGM = false } = {}
) {
  try {
    const sockets = await io.in(roomCode).fetchSockets();
    const gmPayload = forceFocusGM ? { ...trade, forceFocus: true } : trade;

    for (const s of sockets) {
      if (s.data.isGM) {
        if (includeGM) s.emit(INVENTORY_EVENTS.TRADE_STATE, gmPayload);
      } else if (includePlayer && isTradePlayerSocket(s, trade)) {
        s.emit(INVENTORY_EVENTS.TRADE_STATE, trade);
      }
    }
  } catch (err) {
    console.error('emitTradeState error:', err);
  }
}

async function emitAlertToGMs(io, roomCode, payload) {
  try {
    const sockets = await io.in(roomCode).fetchSockets();
    for (const s of sockets) {
      if (s.data.isGM) {
        s.emit(INVENTORY_EVENTS.TRADE_ALERT_GM, payload);
      }
    }
  } catch (err) {
    console.error('emitAlertToGMs error:', err);
  }
}

export function registerInventorySocket(io, socket) {
  // =========================================================================
  // 1. คลังแม่แบบไอเทม (Item Forge) & ซิงค์สถานะแลกเปลี่ยนค้างเมื่อรีเฟรช
  // =========================================================================
  socket.on(INVENTORY_EVENTS.TEMPLATE_SYNC, async ({ roomCode } = {}) => {
    const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
    if (!code) return;
    try {
      await emitTemplateList(io, code, socket);

      for (const tr of activeTrades.values()) {
        if (tr.roomCode !== code) continue;
        if (socket.data.isGM) {
          if (tr.status === 'pending_gm') {
            socket.emit(INVENTORY_EVENTS.TRADE_ALERT_GM, {
              tradeId: tr.id,
              playerName: tr.playerName,
              playerTokenId: tr.playerTokenId,
              npcTokenId: tr.npcTokenId,
              npcName: tr.npcName,
              merchantTitle: tr.merchantTitle,
              createdAt: tr.createdAt,
            });
          }
        } else if (
          (tr.status === 'pending_gm' || tr.status === 'open') &&
          isTradePlayerSocket(socket, tr)
        ) {
          tr.playerSocketId = socket.id;
          socket.emit(INVENTORY_EVENTS.TRADE_STATE, tr);
        }
      }
    } catch (err) {
      console.error('TEMPLATE_SYNC error:', err);
    }
  });

  socket.on(INVENTORY_EVENTS.TEMPLATE_UPSERT, async ({ roomCode, template = {} } = {}) => {
    const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
    if (!code || !socket.data.isGM) return;

    try {
      const clean = sanitizeItem(template, { preserveId: false });
      if (!clean) {
        socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: 'กรุณาระบุชื่อไอเทมแม่แบบ' });
        return;
      }

      const existingId = String(template.templateId || '').trim();
      if (existingId) {
        const updated = await ItemTemplate.findOneAndUpdate(
          { roomCode: code, templateId: existingId },
          {
            $set: {
              name: clean.name,
              qty: clean.qty,
              description: clean.description,
              rarity: clean.rarity,
              color: clean.color,
              icon: clean.icon,
            },
          },
          { new: true }
        );
        if (updated) {
          await emitTemplateList(io, code);
          return;
        }
      }

      const count = await ItemTemplate.countDocuments({ roomCode: code });
      if (count >= MAX_TEMPLATES_PER_ROOM) {
        socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
          message: `คลังแม่แบบไอเทมเต็มแล้ว (สูงสุด ${MAX_TEMPLATES_PER_ROOM} แบบต่อห้อง)`,
        });
        return;
      }

      await ItemTemplate.create({
        roomCode: code,
        templateId: createItemId('tpl'),
        name: clean.name,
        qty: clean.qty,
        description: clean.description,
        rarity: clean.rarity,
        color: clean.color,
        icon: clean.icon,
      });

      await emitTemplateList(io, code);
    } catch (err) {
      console.error('TEMPLATE_UPSERT error:', err);
    }
  });

  socket.on(INVENTORY_EVENTS.TEMPLATE_DELETE, async ({ roomCode, templateId } = {}) => {
    const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
    if (!code || !templateId || !socket.data.isGM) return;

    try {
      await ItemTemplate.deleteOne({ roomCode: code, templateId });
      await emitTemplateList(io, code);
    } catch (err) {
      console.error('TEMPLATE_DELETE error:', err);
    }
  });

  // =========================================================================
  // 2. จัดการกระเป๋าตัวละคร, เงิน Cincoin, ใช้/โอน/โชว์ไอเทม
  // =========================================================================
  socket.on(
    INVENTORY_EVENTS.BAG_GM_UPSERT_ITEM,
    async ({ roomCode, tokenId, item } = {}) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      if (!code || !tokenId || !socket.data.isGM) return;

      await withRoomLock(code, async () => {
        try {
          const map = await getTargetSceneForSocket(socket, code);
          if (!map) return;

          const tok = (map.tokens || []).find((t) => t.id === tokenId);
          if (!tok) return;

          const clean = sanitizeItem(item, { preserveId: true });
          if (!clean) return;

          const list = sanitizeInventoryList(tok.inventory);
          const existIdx = item?.id ? list.findIndex((it) => it.id === item.id) : -1;

          if (existIdx >= 0) {
            list[existIdx] = { ...clean, id: list[existIdx].id };
            tok.inventory = list;
          } else {
            tok.inventory = mergeItemIntoList(list, { ...clean, id: createItemId('itm') });
          }

          map.markModified('tokens');
          await map.save();
          emitSceneTokens(io, code, map);

          if (tok.role === 'hero' && existIdx < 0) {
            emitLootFeed(
              io,
              code,
              `🎁 ${tok.name} ได้รับ "${clean.name}" ×${clean.qty}`,
              clean.color,
              'item_grab'
            );
          }
        } catch (err) {
          console.error('BAG_GM_UPSERT_ITEM error:', err);
        }
      });
    }
  );

  socket.on(
    INVENTORY_EVENTS.BAG_GM_REMOVE_ITEM,
    async ({ roomCode, tokenId, itemId } = {}) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      if (!code || !tokenId || !itemId || !socket.data.isGM) return;

      await withRoomLock(code, async () => {
        try {
          const map = await getTargetSceneForSocket(socket, code);
          if (!map) return;

          const tok = (map.tokens || []).find((t) => t.id === tokenId);
          if (!tok) return;

          tok.inventory = sanitizeInventoryList(tok.inventory).filter((it) => it.id !== itemId);
          map.markModified('tokens');
          await map.save();
          emitSceneTokens(io, code, map);
        } catch (err) {
          console.error('BAG_GM_REMOVE_ITEM error:', err);
        }
      });
    }
  );

  socket.on(
    INVENTORY_EVENTS.BAG_GM_SET_GOLD,
    async ({ roomCode, tokenId, gold } = {}) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      if (!code || !tokenId || !socket.data.isGM) return;

      await withRoomLock(code, async () => {
        try {
          const map = await getTargetSceneForSocket(socket, code);
          if (!map) return;

          const tok = (map.tokens || []).find((t) => t.id === tokenId);
          if (!tok) return;

          const prevGold = sanitizeGold(tok.gold);
          const nextGold = sanitizeGold(gold);
          tok.gold = nextGold;

          map.markModified('tokens');
          await map.save();
          emitSceneTokens(io, code, map);

          if (tok.role === 'hero' && nextGold !== prevGold) {
            const diff = nextGold - prevGold;
            emitLootFeed(
              io,
              code,
              `🪙 ${tok.name} ${diff > 0 ? `ได้รับ +${formatCincoin(diff)}` : `ถูกหัก ${formatCincoin(Math.abs(diff))}`} ${CURRENCY.name} (คงเหลือ ${formatCincoin(nextGold)})`,
              '#FACC15',
              'coin_clink'
            );
          }
        } catch (err) {
          console.error('BAG_GM_SET_GOLD error:', err);
        }
      });
    }
  );

  socket.on(
    INVENTORY_EVENTS.BAG_CONSUME_ITEM,
    async ({ roomCode, tokenId, itemId, qty = 1 } = {}) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      if (!code || !tokenId || !itemId) return;

      await withRoomLock(code, async () => {
        try {
          const map = await getTargetSceneForSocket(socket, code);
          if (!map) return;

          const tok = (map.tokens || []).find((t) => t.id === tokenId);
          if (!tok || !isTokenOwner(socket, tok)) return;

          const res = removeItemFromList(tok.inventory, itemId, qty);
          if (!res.ok) return;

          tok.inventory = res.nextList;
          map.markModified('tokens');
          await map.save();
          emitSceneTokens(io, code, map);

          emitLootFeed(
            io,
            code,
            `✨ ${tok.name} ใช้ "${res.removed.name}" ×${res.removed.qty}`,
            res.removed.color,
            'item_grab'
          );
          await appendEconomyLog(io, code, {
            actorName: tok.name,
            actorColor: tok.color,
            title: `🎒 ${tok.name} ใช้ไอเทม "${res.removed.name}" ×${res.removed.qty}`,
            detail: res.removed.description || 'หักจำนวนออกจากกระเป๋าแล้ว',
          });
        } catch (err) {
          console.error('BAG_CONSUME_ITEM error:', err);
        }
      });
    }
  );

  socket.on(
    INVENTORY_EVENTS.BAG_GIVE_TO_ALLY,
    async ({ roomCode, fromTokenId, toTokenId, itemId = '', qty = 1, gold = 0 } = {}) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      if (!code || !fromTokenId || !toTokenId || fromTokenId === toTokenId) return;

      await withRoomLock(code, async () => {
        try {
          const map = await getTargetSceneForSocket(socket, code);
          if (!map) return;

          const fromTok = (map.tokens || []).find((t) => t.id === fromTokenId);
          const toTok = (map.tokens || []).find((t) => t.id === toTokenId);
          if (!fromTok || !toTok || !isTokenOwner(socket, fromTok)) return;

          const parts = [];
          let feedColor = '#FACC15';
          let feedSfx = 'coin_clink';

          const sendGold = sanitizeGold(gold);
          if (sendGold > 0) {
            const availGold = sanitizeGold(fromTok.gold);
            if (sendGold > availGold) {
              socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
                message: `${CURRENCY.nameTh} ไม่เพียงพอสำหรับการโอน`,
              });
              return;
            }
            fromTok.gold = availGold - sendGold;
            toTok.gold = sanitizeGold(toTok.gold) + sendGold;
            parts.push(`${formatCincoin(sendGold)} ${CURRENCY.name}`);
          }

          if (itemId) {
            const res = removeItemFromList(fromTok.inventory, itemId, qty);
            if (!res.ok) {
              socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
                message: 'ไม่พบไอเทมหรือจำนวนในกระเป๋าไม่พอ',
              });
              return;
            }
            fromTok.inventory = res.nextList;
            toTok.inventory = mergeItemIntoList(toTok.inventory, {
              ...res.removed,
              id: createItemId('itm'),
            });
            parts.push(`"${res.removed.name}" ×${res.removed.qty}`);
            feedColor = res.removed.color;
            feedSfx = 'item_grab';
          }

          if (parts.length === 0) return;

          map.markModified('tokens');
          await map.save();
          emitSceneTokens(io, code, map);

          const msg = `🎁 ${fromTok.name} ส่ง ${parts.join(' และ ')} ให้ ${toTok.name}`;
          emitLootFeed(io, code, msg, feedColor, feedSfx);
          await appendEconomyLog(io, code, {
            actorName: fromTok.name,
            actorColor: fromTok.color,
            title: msg,
            detail: 'โอนย้ายระหว่างสมาชิกปาร์ตี้เรียบร้อย',
          });
        } catch (err) {
          console.error('BAG_GIVE_TO_ALLY error:', err);
        }
      });
    }
  );

  socket.on(
    INVENTORY_EVENTS.ITEM_SHOWCASE,
    async ({ roomCode, tokenId, itemId } = {}) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      if (!code || !tokenId || !itemId) return;

      try {
        const map = await getTargetSceneForSocket(socket, code);
        if (!map) return;

        const tok = (map.tokens || []).find((t) => t.id === tokenId);
        if (!tok) return;

        const item = sanitizeInventoryList(tok.inventory).find((it) => it.id === itemId);
        if (!item) return;

        io.to(code).emit(INVENTORY_EVENTS.ITEM_SHOWCASE_BROADCAST, {
          id: crypto.randomUUID(),
          senderName: getDisplayTokenName(tok, false),
          senderIcon: tok.icon || '🛡️',
          senderColor: tok.color || '#F4DDA7',
          item,
          receivedAt: Date.now(),
        });
      } catch (err) {
        console.error('ITEM_SHOWCASE error:', err);
      }
    }
  );

  // =========================================================================
  // 3. สืบค้นและเก็บของจากศพมอนสเตอร์ (Shared Loot + Atomic Lock)
  // =========================================================================
  socket.on(
    INVENTORY_EVENTS.LOOT_TAKE_ITEM,
    async ({ roomCode, corpseTokenId, actorTokenId = '', itemId, qty = 1 } = {}) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      if (!code || !corpseTokenId || !itemId) return;

      await withRoomLock(code, async () => {
        try {
          const map = await getTargetSceneForSocket(socket, code);
          if (!map) return;

          const corpse = (map.tokens || []).find((t) => t.id === corpseTokenId);
          const actor = findActorHeroToken(map.tokens || [], socket, actorTokenId);
          if (!corpse || !actor) {
            socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: 'ไม่พบเป้าหมายหรือตัวละครผู้เก็บ' });
            return;
          }

          if (!socket.data.isGM) {
            if ((corpse.hp ?? 0) > 0) {
              socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: 'ศัตรูยังไม่สิ้นชีพ ไม่สามารถสืบค้นได้' });
              return;
            }
            if (!isWithinInteractRange(actor, corpse, INTERACT_RANGE_TILES)) {
              socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
                message: `ต้องเดินเข้าใกล้ในระยะไม่เกิน ${INTERACT_RANGE_TILES} ช่องจึงจะหยิบของได้`,
              });
              return;
            }
          }

          const res = removeItemFromList(corpse.inventory, itemId, qty);
          if (!res.ok) {
            socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
              message: 'ไอเทมชิ้นนี้ถูกเพื่อนร่วมปาร์ตี้เก็บไปแล้ว',
            });
            return;
          }

          corpse.inventory = res.nextList;
          actor.inventory = mergeItemIntoList(actor.inventory, {
            ...res.removed,
            id: createItemId('itm'),
          });

          map.markModified('tokens');
          await map.save();
          emitSceneTokens(io, code, map);

          const corpseName = getDisplayTokenName(corpse, false);
          const msg = `🎒 ${actor.name} เก็บ "${res.removed.name}" ×${res.removed.qty} จาก ${corpseName}`;
          emitLootFeed(io, code, msg, res.removed.color, 'item_grab');
          await appendEconomyLog(io, code, {
            actorName: actor.name,
            actorColor: actor.color,
            title: msg,
            detail: res.removed.description || 'เก็บเข้ากระเป๋าเรียบร้อย',
          });
        } catch (err) {
          console.error('LOOT_TAKE_ITEM error:', err);
        }
      });
    }
  );

  socket.on(
    INVENTORY_EVENTS.LOOT_TAKE_GOLD,
    async ({ roomCode, corpseTokenId, actorTokenId = '', amount = null } = {}) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      if (!code || !corpseTokenId) return;

      await withRoomLock(code, async () => {
        try {
          const map = await getTargetSceneForSocket(socket, code);
          if (!map) return;

          const corpse = (map.tokens || []).find((t) => t.id === corpseTokenId);
          const actor = findActorHeroToken(map.tokens || [], socket, actorTokenId);
          if (!corpse || !actor) return;

          if (!socket.data.isGM) {
            if ((corpse.hp ?? 0) > 0) return;
            if (!isWithinInteractRange(actor, corpse, INTERACT_RANGE_TILES)) {
              socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
                message: `ต้องเข้าใกล้ในระยะไม่เกิน ${INTERACT_RANGE_TILES} ช่องจึงจะเก็บเงินได้`,
              });
              return;
            }
          }

          const avail = sanitizeGold(corpse.gold);
          if (avail <= 0) {
            socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: 'ไม่มีซินคอยน์เหลืออยู่แล้ว' });
            return;
          }

          const take = amount === null ? avail : Math.min(avail, sanitizeGold(amount));
          if (take <= 0) return;

          corpse.gold = avail - take;
          actor.gold = sanitizeGold(actor.gold) + take;

          map.markModified('tokens');
          await map.save();
          emitSceneTokens(io, code, map);

          const corpseName = getDisplayTokenName(corpse, false);
          const msg = `🪙 ${actor.name} เก็บ ${formatCincoin(take)} ${CURRENCY.name} จาก ${corpseName}`;
          emitLootFeed(io, code, msg, '#FACC15', 'coin_clink');
          await appendEconomyLog(io, code, {
            actorName: actor.name,
            actorColor: actor.color,
            title: msg,
            detail: `ยอดเงินคงเหลือของ ${actor.name}: ${formatCincoin(actor.gold)} ${CURRENCY.name}`,
          });
        } catch (err) {
          console.error('LOOT_TAKE_GOLD error:', err);
        }
      });
    }
  );

  socket.on(
    INVENTORY_EVENTS.LOOT_SPLIT_GOLD,
    async ({ roomCode, corpseTokenId, actorTokenId = '' } = {}) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      if (!code || !corpseTokenId) return;

      await withRoomLock(code, async () => {
        try {
          const map = await getTargetSceneForSocket(socket, code);
          if (!map) return;

          const corpse = (map.tokens || []).find((t) => t.id === corpseTokenId);
          if (!corpse) return;

          const actor = findActorHeroToken(map.tokens || [], socket, actorTokenId);
          if (!socket.data.isGM) {
            if (!actor || (corpse.hp ?? 0) > 0) return;
            if (!isWithinInteractRange(actor, corpse, INTERACT_RANGE_TILES)) {
              socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
                message: `ต้องเข้าใกล้ในระยะไม่เกิน ${INTERACT_RANGE_TILES} ช่องจึงจะแบ่งเงินได้`,
              });
              return;
            }
          }

          const avail = sanitizeGold(corpse.gold);
          if (avail <= 0) return;

          const heroes = (map.tokens || []).filter((t) => t.role === 'hero');
          if (heroes.length === 0) return;

          const baseShare = Math.floor(avail / heroes.length);
          let remainder = avail % heroes.length;

          const orderedHeroes = actor
            ? [actor, ...heroes.filter((h) => h.id !== actor.id)]
            : heroes;

          for (const h of orderedHeroes) {
            const bonus = remainder > 0 ? 1 : 0;
            if (remainder > 0) remainder -= 1;
            h.gold = sanitizeGold(h.gold) + baseShare + bonus;
          }

          corpse.gold = 0;
          map.markModified('tokens');
          await map.save();
          emitSceneTokens(io, code, map);

          const corpseName = getDisplayTokenName(corpse, false);
          const msg = `💰 แบ่ง ${formatCincoin(avail)} ${CURRENCY.name} จาก ${corpseName} ให้ปาร์ตี้ ${heroes.length} คน (คนละ ~${formatCincoin(baseShare)} ${CURRENCY.name})`;
          emitLootFeed(io, code, msg, '#FACC15', 'coin_clink');
          await appendEconomyLog(io, code, {
            actorName: actor?.name || 'Game Master',
            actorColor: '#FACC15',
            title: msg,
            detail: orderedHeroes.map((h) => `${h.name}: ${formatCincoin(h.gold)}`).join(' · '),
          });
        } catch (err) {
          console.error('LOOT_SPLIT_GOLD error:', err);
        }
      });
    }
  );

  socket.on(
    INVENTORY_EVENTS.LOOT_ROLL_NEED,
    async ({ roomCode, corpseTokenId, actorTokenId = '', itemId } = {}) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      if (!code || !corpseTokenId || !itemId) return;

      try {
        const map = await getTargetSceneForSocket(socket, code);
        if (!map) return;

        const corpse = (map.tokens || []).find((t) => t.id === corpseTokenId);
        const actor = findActorHeroToken(map.tokens || [], socket, actorTokenId);
        if (!corpse || !actor) return;

        const item = sanitizeInventoryList(corpse.inventory).find((it) => it.id === itemId);
        if (!item) return;

        const roll = rollD20({ mod: 0 });
        const msg = `🎲 ${actor.name} ทอยแย่ง "${item.name}" ได้แต้ม ${roll.total}!`;
        emitLootFeed(io, code, msg, item.color, 'dice');
        await appendEconomyLog(io, code, {
          actorName: actor.name,
          actorColor: actor.color,
          title: msg,
          detail: `ผลทอย 1D20 = ${roll.chosen}`,
        });
      } catch (err) {
        console.error('LOOT_ROLL_NEED error:', err);
      }
    }
  );

  // =========================================================================
  // 4. ระบบพ่อค้า NPC และโต๊ะแลกเปลี่ยนสด (Busy Lock: พ่อค้า 1 คน รับลูกค้าทีละ 1 คน)
  // =========================================================================
  socket.on(
    INVENTORY_EVENTS.TRADE_REQUEST,
    async ({ roomCode, playerTokenId = '', npcTokenId } = {}) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      if (!code || !npcTokenId) return;

      await withRoomLock(code, async () => {
        try {
          const map = await getTargetSceneForSocket(socket, code);
          if (!map) return;

          const npc = (map.tokens || []).find((t) => t.id === npcTokenId);
          const player = findActorHeroToken(map.tokens || [], socket, playerTokenId);
          if (!npc || !player) {
            socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: 'ไม่พบพ่อค้าหรือตัวละครของคุณบนกระดาน' });
            return;
          }

          if (!npc.isMerchant && !socket.data.isGM) {
            socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: 'NPC ตัวนี้ไม่ได้เปิดโหมดพ่อค้าแลกเปลี่ยน' });
            return;
          }

          if (!socket.data.isGM && !isWithinInteractRange(player, npc, INTERACT_RANGE_TILES)) {
            socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
              message: `ต้องเดินเข้าใกล้พ่อค้าในระยะไม่เกิน ${INTERACT_RANGE_TILES} ช่องจึงจะแลกเปลี่ยนได้`,
            });
            return;
          }

          // ตรวจ Busy Lock ฝั่งพ่อค้า (1 พ่อค้า รับลูกค้าทีละ 1 คน) และกันผู้เล่นเปิดซ้อนหลายร้าน
          for (const existing of activeTrades.values()) {
            if (existing.roomCode !== code) continue;
            if (existing.status !== 'pending_gm' && existing.status !== 'open') continue;

            // กู้โต๊ะเดิมกรณีผู้เล่นคนเดิมกดพ่อค้าตัวเดิมซ้ำ (หรือ GM กดเปิดโต๊ะที่ค้างอยู่)
            if (existing.npcTokenId === npc.id && existing.playerTokenId === player.id) {
              if (!socket.data.isGM) {
                existing.playerSocketId = socket.id;
                socket.emit(INVENTORY_EVENTS.TRADE_STATE, existing);
              } else {
                existing.status = 'open';
                await emitTradeState(io, code, existing, {
                  includeGM: true,
                  includePlayer: true,
                  forceFocusGM: true,
                });
              }
              return;
            }

            // พ่อค้าตัวนี้กำลังติดลูกค้าคนอื่นอยู่ (Busy Lock)
            if (existing.npcTokenId === npc.id) {
              socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
                message: `🏪 ${existing.npcName} กำลังติดลูกค้าอยู่ (กำลังแลกเปลี่ยนกับ ${existing.playerName}) กรุณารอสักครู่`,
              });
              return;
            }

            // ผู้เล่นคนนี้กำลังเปิดโต๊ะกับพ่อค้าตัวอื่นอยู่แล้ว
            if (existing.playerTokenId === player.id) {
              socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
                message: `⚠️ ${player.name} กำลังเปิดโต๊ะแลกเปลี่ยนกับ ${existing.npcName} อยู่แล้ว กรุณาปิดดีลหรือยกเลิกโต๊ะเดิมก่อน`,
              });
              return;
            }
          }

          const isGmInitiated = Boolean(socket.data.isGM);
          const trade = {
            id: createItemId('trd'),
            roomCode: code,
            sceneId: map.sceneId,
            playerTokenId: player.id,
            playerCharacterId: player.characterId || '',
            playerName: player.name,
            playerIcon: player.icon || '🛡️',
            playerColor: player.color || '#F2C679',
            playerSocketId: isGmInitiated ? '' : socket.id,
            npcTokenId: npc.id,
            npcName: getDisplayTokenName(npc, false),
            npcIcon: npc.icon || '🏮',
            npcColor: npc.color || '#6EE7B7',
            merchantTitle: npc.merchantTitle || 'พ่อค้าแลกเปลี่ยน',
            status: isGmInitiated ? 'open' : 'pending_gm',
            playerOffer: { gold: 0, items: [], locked: false },
            npcOffer: { gold: 0, items: [], locked: false },
            createdAt: Date.now(),
          };

          activeTrades.set(trade.id, trade);

          if (isGmInitiated) {
            // GM เป็นคนกดเปิดโต๊ะเอง -> เปิดหน้าต่างให้ทั้ง GM และผู้เล่นทันที
            await emitTradeState(io, code, trade, {
              includeGM: true,
              includePlayer: true,
              forceFocusGM: true,
            });
          } else {
            // ผู้เล่นส่งคำขอ -> เปิดหน้าต่างเฉพาะฝั่งผู้เล่น ส่วนฝั่ง GM ขึ้นเฉพาะแบนเนอร์ + กระดิ่งเตือน
            await emitTradeState(io, code, trade, {
              includeGM: false,
              includePlayer: true,
            });
            await emitAlertToGMs(io, code, {
              tradeId: trade.id,
              playerName: trade.playerName,
              playerTokenId: trade.playerTokenId,
              npcTokenId: trade.npcTokenId,
              npcName: trade.npcName,
              merchantTitle: trade.merchantTitle,
              createdAt: trade.createdAt,
            });
          }
        } catch (err) {
          console.error('TRADE_REQUEST error:', err);
        }
      });
    }
  );

  socket.on(INVENTORY_EVENTS.TRADE_GM_OPEN, async ({ roomCode, tradeId } = {}) => {
    const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
    if (!code || !tradeId || !socket.data.isGM) return;

    const trade = activeTrades.get(tradeId);
    if (!trade || trade.roomCode !== code) return;

    trade.status = 'open';
    await emitTradeState(io, code, trade, {
      includeGM: true,
      includePlayer: true,
      forceFocusGM: true,
    });
  });

  socket.on(
    INVENTORY_EVENTS.TRADE_UPDATE_OFFER,
    async ({ roomCode, tradeId, side, gold = 0, items = [] } = {}) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      if (!code || !tradeId) return;

      const trade = activeTrades.get(tradeId);
      if (!trade || trade.roomCode !== code) return;

      try {
        if (side === 'npc') {
          if (!socket.data.isGM) return;
          trade.status = 'open';
          trade.npcOffer = {
            gold: sanitizeGold(gold),
            items: sanitizeInventoryList(items),
            locked: false,
          };
          trade.playerOffer.locked = false;
        } else if (side === 'player') {
          const map = await getTargetSceneForSocket(socket, code);
          const playerTok = (map?.tokens || []).find((t) => t.id === trade.playerTokenId);
          if (!playerTok || !isTokenOwner(socket, playerTok)) return;

          const maxGold = sanitizeGold(playerTok.gold);
          const safeGold = Math.min(maxGold, sanitizeGold(gold));

          const ownedList = sanitizeInventoryList(playerTok.inventory);
          const ownedMap = new Map(ownedList.map((it) => [it.id, it]));
          const safeItems = [];
          const usedIds = new Set();

          for (const req of Array.isArray(items) ? items : []) {
            const src = ownedMap.get(req?.id);
            if (!src || usedIds.has(src.id)) continue;
            usedIds.add(src.id);
            const offerQty = Math.max(1, Math.min(src.qty, Math.floor(Number(req.qty) || 1)));
            safeItems.push({ ...src, qty: offerQty });
          }

          trade.playerOffer = {
            gold: safeGold,
            items: safeItems,
            locked: false,
          };
          trade.npcOffer.locked = false;
        } else {
          return;
        }

        // ถ้า GM ยังไม่ได้กดเปิดโต๊ะ (status === 'pending_gm') ไม่ต้องเด้งหน้าต่างทับจอ GM
        await emitTradeState(io, code, trade, {
          includeGM: trade.status === 'open',
          includePlayer: true,
        });
      } catch (err) {
        console.error('TRADE_UPDATE_OFFER error:', err);
      }
    }
  );

  socket.on(INVENTORY_EVENTS.TRADE_TOGGLE_LOCK, async ({ roomCode, tradeId, side } = {}) => {
    const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
    if (!code || !tradeId) return;

    const trade = activeTrades.get(tradeId);
    if (!trade || trade.roomCode !== code) return;

    if (side === 'npc') {
      if (!socket.data.isGM) return;
      trade.status = 'open';
      trade.npcOffer.locked = !trade.npcOffer.locked;
    } else if (side === 'player') {
      const isPlayerSide = socket.data.isGM || isTradePlayerSocket(socket, trade);
      if (!isPlayerSide) return;
      trade.playerOffer.locked = !trade.playerOffer.locked;
    } else {
      return;
    }

    await emitTradeState(io, code, trade, {
      includeGM: trade.status === 'open',
      includePlayer: true,
    });
  });

  socket.on(INVENTORY_EVENTS.TRADE_EXECUTE, async ({ roomCode, tradeId } = {}) => {
    const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
    if (!code || !tradeId) return;

    await withRoomLock(code, async () => {
      const trade = activeTrades.get(tradeId);
      if (!trade || trade.roomCode !== code) return;

      if (!trade.playerOffer.locked || !trade.npcOffer.locked) {
        socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
          message: 'ทั้งสองฝ่ายต้องกดยืนยันข้อเสนอก่อนปิดการแลกเปลี่ยน',
        });
        return;
      }

      try {
        const map = await getTargetSceneForSocket(socket, code);
        if (!map) return;

        const playerTok = (map.tokens || []).find((t) => t.id === trade.playerTokenId);
        if (!playerTok) {
          socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: 'ไม่พบตัวละครผู้แลกเปลี่ยนบนกระดาน' });
          return;
        }

        const curGold = sanitizeGold(playerTok.gold);
        const payGold = sanitizeGold(trade.playerOffer.gold);
        if (payGold > curGold) {
          trade.playerOffer.locked = false;
          trade.npcOffer.locked = false;
          await emitTradeState(io, code, trade, { includeGM: true, includePlayer: true });
          socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: `${CURRENCY.nameTh} ของผู้เล่นไม่เพียงพอ` });
          return;
        }

        let nextInv = sanitizeInventoryList(playerTok.inventory);
        for (const reqItem of trade.playerOffer.items) {
          const removed = removeItemFromList(nextInv, reqItem.id, reqItem.qty);
          if (!removed.ok) {
            trade.playerOffer.locked = false;
            trade.npcOffer.locked = false;
            await emitTradeState(io, code, trade, { includeGM: true, includePlayer: true });
            socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
              message: `ไอเทม "${reqItem.name}" ในกระเป๋าผู้เล่นมีจำนวนไม่พอ`,
            });
            return;
          }
          nextInv = removed.nextList;
        }

        for (const npcItem of trade.npcOffer.items) {
          nextInv = mergeItemIntoList(nextInv, { ...npcItem, id: createItemId('itm') });
        }

        const gainGold = sanitizeGold(trade.npcOffer.gold);
        playerTok.gold = curGold - payGold + gainGold;
        playerTok.inventory = nextInv;

        map.markModified('tokens');
        await map.save();
        emitSceneTokens(io, code, map);

        activeTrades.delete(trade.id);
        const finished = { ...trade, status: 'completed' };
        await emitTradeState(io, code, finished, { includeGM: true, includePlayer: true });

        const playerGave = [
          ...(payGold > 0 ? [`${formatCincoin(payGold)} ${CURRENCY.name}`] : []),
          ...trade.playerOffer.items.map((i) => `"${i.name}" ×${i.qty}`),
        ];
        const npcGave = [
          ...(gainGold > 0 ? [`${formatCincoin(gainGold)} ${CURRENCY.name}`] : []),
          ...trade.npcOffer.items.map((i) => `"${i.name}" ×${i.qty}`),
        ];

        const title = `⚖️ ปิดดีลแลกเปลี่ยน: ${trade.playerName} ⇄ ${trade.npcName}`;
        const detail = `ผู้เล่นมอบ: ${playerGave.join(', ') || 'ไม่มี'} | ได้รับ: ${npcGave.join(', ') || 'ไม่มี'}`;
        emitLootFeed(io, code, title, '#6EE7B7', 'trade_seal');
        await appendEconomyLog(io, code, {
          actorName: trade.playerName,
          actorColor: trade.playerColor,
          title,
          detail,
        });
      } catch (err) {
        console.error('TRADE_EXECUTE error:', err);
      }
    });
  });

  socket.on(INVENTORY_EVENTS.TRADE_CANCEL, async ({ roomCode, tradeId } = {}) => {
    const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
    if (!code || !tradeId) return;

    const trade = activeTrades.get(tradeId);
    if (!trade || trade.roomCode !== code) return;

    activeTrades.delete(trade.id);
    const cancelled = { ...trade, status: 'cancelled' };
    // ส่งให้ทั้ง GM และผู้เล่นเสมอเพื่อล้างแบนเนอร์แจ้งเตือนและปลดล็อกพ่อค้าทันที
    await emitTradeState(io, code, cancelled, { includeGM: true, includePlayer: true });
  });
}