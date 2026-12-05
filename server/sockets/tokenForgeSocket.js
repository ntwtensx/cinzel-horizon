import crypto from 'node:crypto';
import { SOCKET_EVENTS } from '../../shared/socketEvents.js';
import {
  BOARD_CONFIG,
  getTokenOccupiedTiles,
} from '../../shared/gameRules.js';
import {
  SCENE_EVENTS,
  VISION_EVENTS,
  getSceneSocketRoom,
  tileKey,
} from '../../shared/mapPresets.js';
import {
  DIALOGUE_EVENTS,
  TOKEN_FORGE_EVENTS,
  TOKEN_FORGE_LIMITS,
  getDisplayTokenName,
  parseDialogueScript,
} from '../../shared/tokenForge.js';
import {
  createItemId,
  sanitizeGold,
  sanitizeInventoryList,
} from '../../shared/inventory.js';
import { sanitizeMonsterAbilities } from '../../shared/monsterAbilities.js';
import {
  computeMergedExploredTiles,
  findNearestFreeFootprint,
} from '../../shared/visionEngine.js';
import { MapScene } from '../models/MapScene.js';
import { TokenPreset } from '../models/TokenPreset.js';
import { CombatSession } from '../models/CombatSession.js';
import { rollD20 } from '../engines/diceEngine.js';
import { appendLogs, createLogEntry } from '../engines/combatEngine.js';
import {
  getActiveSceneDoc,
  getSceneSummaries,
  getTargetSceneForSocket,
} from '../utils/sceneHelper.js';

// เก็บสถานะกล่องบทสนทนาที่กำลังเปิดอยู่ของแต่ละห้องใน RAM (ซิงค์ทุกคนทันที)
const activeDialogues = new Map();

export function validateAvatarUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return { ok: true, value: '' };

  if (trimmed.startsWith('data:image/')) {
    if (trimmed.length > TOKEN_FORGE_LIMITS.MAX_AVATAR_DATA_URL_LENGTH) {
      return {
        ok: false,
        message: 'ขนาดรูป Portrait ใหญ่เกินกำหนด กรุณาอัปโหลดรูปใหม่ให้ระบบบีบอัด WebP',
      };
    }
    return { ok: true, value: trimmed };
  }

  if (/^https?:\/\//i.test(trimmed)) {
    if (trimmed.length > 2048) {
      return { ok: false, message: 'ลิงก์รูป Portrait ยาวเกินไป' };
    }
    return { ok: true, value: trimmed };
  }

  return {
    ok: false,
    message: 'รองรับเฉพาะลิงก์ https:// หรือไฟล์รูปที่อัปโหลดจากเครื่องเท่านั้น',
  };
}

function sanitizeStatMods(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const keys = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'];
  const out = {};
  let hasAny = false;
  for (const k of keys) {
    if (raw[k] !== undefined && raw[k] !== null && raw[k] !== '') {
      const n = Math.round(Number(raw[k]));
      if (Number.isFinite(n)) {
        out[k] = Math.max(-5, Math.min(12, n));
        hasAny = true;
      }
    }
  }
  return hasAny ? out : null;
}

function sanitizeTokenForgeInput(raw = {}, fallbackRole = 'monster') {
  const role = raw.role === 'npc' ? 'npc' : raw.role === 'monster' ? 'monster' : fallbackRole;
  const maxHp = Math.max(1, Math.min(999, Math.round(Number(raw.maxHp ?? raw.hp ?? (role === 'npc' ? 12 : 24)))));
  const hp = Math.max(0, Math.min(maxHp, Math.round(Number(raw.hp ?? maxHp))));

  return {
    name: String(raw.name || (role === 'npc' ? 'ชาวบ้าน' : 'มอนสเตอร์')).trim().slice(0, 36),
    title: String(raw.title || '').trim().slice(0, 48),
    role,
    icon: String(raw.icon || (role === 'npc' ? '🏮' : '🐉')).slice(0, 4),
    color: /^#[0-9a-fA-F]{3,8}$/.test(String(raw.color || '').trim())
      ? String(raw.color).trim()
      : role === 'npc'
        ? '#6EE7B7'
        : '#FB7185',
    size: Number(raw.size) === 2 ? 2 : 1,
    hp,
    maxHp,
    ac: Math.max(1, Math.min(35, Math.round(Number(raw.ac ?? (role === 'npc' ? 10 : 13))))),
    speedFt: Math.max(1, Math.min(20, Math.round(Number(raw.speedFt ?? BOARD_CONFIG.DEFAULT_SPEED_FT)))),
    dexMod: Math.max(-5, Math.min(12, Math.round(Number(raw.dexMod ?? 1)))),
    statMods: sanitizeStatMods(raw.statMods),
    lightRadiusFt: Math.max(0, Math.min(12, Math.round(Number(raw.lightRadiusFt ?? 0)))),
    lightColor: /^#[0-9a-fA-F]{3,8}$/.test(String(raw.lightColor || '').trim())
      ? String(raw.lightColor).trim()
      : '#FB923C',
    darkvisionFt: Math.max(0, Math.min(16, Math.round(Number(raw.darkvisionFt ?? 0)))),
    hideName: Boolean(raw.hideName),
    hiddenName: String(raw.hiddenName || '???').trim().slice(0, 32) || '???',
    dialogueScript: String(raw.dialogueScript || '').slice(
      0,
      TOKEN_FORGE_LIMITS.MAX_DIALOGUE_SCRIPT_LENGTH
    ),
    // Inventory & Economy
    gold: sanitizeGold(raw.gold),
    inventory: sanitizeInventoryList(raw.inventory),
    isMerchant: role === 'npc' ? Boolean(raw.isMerchant) : false,
    merchantTitle: role === 'npc' ? String(raw.merchantTitle || '').trim().slice(0, 48) : '',
    shopStock: role === 'npc' ? sanitizeInventoryList(raw.shopStock) : [],
    abilities: role === 'monster' ? sanitizeMonsterAbilities(raw.abilities) : [],
  };
}

async function emitPresetList(io, roomCode) {
  const presets = await TokenPreset.find({ roomCode })
    .sort({ updatedAt: -1 })
    .lean();
  io.to(roomCode).emit(TOKEN_FORGE_EVENTS.PRESET_LIST, presets);
}

async function emitSceneList(io, roomCode) {
  const [scenes, activeDoc] = await Promise.all([
    getSceneSummaries(roomCode),
    getActiveSceneDoc(roomCode),
  ]);
  io.to(roomCode).emit(SCENE_EVENTS.LIST_UPDATE, {
    scenes,
    activeSceneId: activeDoc?.sceneId || '',
  });
}

async function appendDialogueLog(io, roomCode, speakerName, speakerColor, lines = []) {
  if (!lines.length) return;
  try {
    let combat = await CombatSession.findOne({ roomCode });
    if (!combat) {
      combat = await CombatSession.create({ roomCode });
    }
    const preview = lines.join(' / ');
    appendLogs(
      combat,
      createLogEntry({
        type: 'system',
        actorName: speakerName || 'ผู้บรรยาย',
        actorColor: speakerColor || '#F2C679',
        title: `💬 ${speakerName || 'ผู้บรรยาย'}`,
        detail: preview.length > 220 ? `${preview.slice(0, 220)}...` : preview,
      })
    );
    combat.markModified('logs');
    await combat.save();
    io.to(roomCode).emit(SOCKET_EVENTS.COMBAT_STATE, combat.toObject());
  } catch (err) {
    console.error('appendDialogueLog error:', err);
  }
}

export function registerTokenForgeSocket(io, socket) {
  // 1. GM แก้ไขรายละเอียดโทเคนที่มีอยู่บนกระดาน
  socket.on(
    TOKEN_FORGE_EVENTS.TOKEN_UPDATE_META,
    async ({ roomCode, tokenId, patch = {} } = {}) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      if (!code || !tokenId || !socket.data.isGM) return;

      try {
        const map = await getTargetSceneForSocket(socket, code);
        if (!map) return;

        const token = (map.tokens || []).find((t) => t.id === tokenId);
        if (!token) return;

        if (patch.avatarUrl !== undefined) {
          const check = validateAvatarUrl(patch.avatarUrl);
          if (!check.ok) {
            socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: check.message });
            return;
          }
          token.avatarUrl = check.value;
        }

        if (patch.name !== undefined) {
          const clean = String(patch.name).trim().slice(0, 36);
          if (clean) token.name = clean;
        }
        if (patch.title !== undefined) {
          token.title = String(patch.title).trim().slice(0, 48);
        }
        if (patch.role !== undefined && token.role !== 'hero' && ['monster', 'npc'].includes(patch.role)) {
          token.role = patch.role;
        }
        if (patch.icon !== undefined) {
          token.icon = String(patch.icon || token.icon).slice(0, 4);
        }
        if (patch.color !== undefined && /^#[0-9a-fA-F]{3,8}$/.test(String(patch.color).trim())) {
          token.color = String(patch.color).trim();
        }
        if (patch.size !== undefined) {
          const nextSize = Number(patch.size) === 2 ? 2 : 1;
          token.size = nextSize;
          const maxCol = Math.max(0, (map.cols || BOARD_CONFIG.DEFAULT_COLS) - nextSize);
          const maxRow = Math.max(0, (map.rows || BOARD_CONFIG.DEFAULT_ROWS) - nextSize);
          token.col = Math.max(0, Math.min(maxCol, Number(token.col) || 0));
          token.row = Math.max(0, Math.min(maxRow, Number(token.row) || 0));
        }
        if (patch.maxHp !== undefined && !Number.isNaN(Number(patch.maxHp))) {
          token.maxHp = Math.max(1, Math.min(999, Math.round(Number(patch.maxHp))));
          if (patch.hp === undefined) {
            token.hp = Math.min(token.hp, token.maxHp);
          }
        }
        if (patch.hp !== undefined && !Number.isNaN(Number(patch.hp))) {
          token.hp = Math.max(0, Math.min(token.maxHp, Math.round(Number(patch.hp))));
        }
        if (patch.ac !== undefined && !Number.isNaN(Number(patch.ac))) {
          token.ac = Math.max(1, Math.min(35, Math.round(Number(patch.ac))));
        }
        if (patch.speedFt !== undefined && !Number.isNaN(Number(patch.speedFt))) {
          token.speedFt = Math.max(1, Math.min(20, Math.round(Number(patch.speedFt))));
        }
        if (patch.dexMod !== undefined && !Number.isNaN(Number(patch.dexMod))) {
          token.dexMod = Math.max(-5, Math.min(12, Math.round(Number(patch.dexMod))));
        }
        if (patch.statMods !== undefined) {
          token.statMods = sanitizeStatMods(patch.statMods);
        }
        if (patch.lightRadiusFt !== undefined && !Number.isNaN(Number(patch.lightRadiusFt))) {
          token.lightRadiusFt = Math.max(0, Math.min(12, Math.round(Number(patch.lightRadiusFt))));
        }
        if (patch.lightColor !== undefined && /^#[0-9a-fA-F]{3,8}$/.test(String(patch.lightColor).trim())) {
          token.lightColor = String(patch.lightColor).trim();
        }
        if (patch.darkvisionFt !== undefined && !Number.isNaN(Number(patch.darkvisionFt))) {
          token.darkvisionFt = Math.max(0, Math.min(16, Math.round(Number(patch.darkvisionFt))));
        }
        if (patch.hideName !== undefined) {
          token.hideName = Boolean(patch.hideName);
        }
        if (patch.hiddenName !== undefined) {
          token.hiddenName = String(patch.hiddenName || '???').trim().slice(0, 32) || '???';
        }
        if (patch.dialogueScript !== undefined) {
          token.dialogueScript = String(patch.dialogueScript || '').slice(
            0,
            TOKEN_FORGE_LIMITS.MAX_DIALOGUE_SCRIPT_LENGTH
          );
        }

        // Inventory & Economy fields
        if (patch.gold !== undefined) {
          token.gold = sanitizeGold(patch.gold);
        }
        if (patch.inventory !== undefined) {
          token.inventory = sanitizeInventoryList(patch.inventory);
        }
        if (patch.isMerchant !== undefined && token.role === 'npc') {
          token.isMerchant = Boolean(patch.isMerchant);
        } else if (token.role !== 'npc') {
          token.isMerchant = false;
        }
        if (patch.merchantTitle !== undefined) {
          token.merchantTitle = String(patch.merchantTitle || '').trim().slice(0, 48);
        }
        if (patch.shopStock !== undefined && token.role === 'npc') {
          token.shopStock = sanitizeInventoryList(patch.shopStock);
        }
        if (patch.abilities !== undefined && token.role === 'monster') {
          const nextAbilities = sanitizeMonsterAbilities(patch.abilities);
          token.abilities = nextAbilities;
          const nextUses = { ...(token.usesRemaining || {}) };
          for (const ab of nextAbilities) {
            if (ab.maxUses > 0 && nextUses[ab.id] === undefined) {
              nextUses[ab.id] = ab.maxUses;
            }
          }
          token.usesRemaining = nextUses;
        }

        let exploredChanged = false;
        if (map.visionMode === 'dynamic') {
          const merged = computeMergedExploredTiles(map, map.tokens || []);
          if (merged.changed) {
            map.exploredTiles = merged.exploredTiles;
            map.markModified('exploredTiles');
            exploredChanged = true;
          }
        }

        map.markModified('tokens');
        await map.save();

        const sceneChannel = getSceneSocketRoom(code, map.sceneId);
        io.to(sceneChannel).emit(SOCKET_EVENTS.TOKEN_UPDATE, {
          tokens: map.tokens,
          zones: map.zones || [],
        });
        if (exploredChanged) {
          io.to(sceneChannel).emit(VISION_EVENTS.EXPLORED_UPDATE, {
            sceneId: map.sceneId,
            exploredTiles: map.exploredTiles,
          });
        }
        await emitSceneList(io, code);
      } catch (error) {
        console.error('TOKEN_UPDATE_META error:', error);
      }
    }
  );

  // 1B. ตั้งหรือลบข้อความกล่องความคิด / บริบทลอยบนหัวโทเคน
  socket.on(
    TOKEN_FORGE_EVENTS.TOKEN_THOUGHT_SET,
    async ({ roomCode, tokenId, thoughtText = '', thoughtType = 'thought' } = {}) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      if (!code || !tokenId) return;

      try {
        const sceneFilter =
          socket.data.isGM && socket.data.viewingSceneId
            ? { roomCode: code, sceneId: socket.data.viewingSceneId, 'tokens.id': tokenId }
            : { roomCode: code, isActive: true, 'tokens.id': tokenId };

        const map = await MapScene.findOne(sceneFilter, {
          sceneId: 1,
          tokens: { $elemMatch: { id: tokenId } },
        }).lean();

        const token = map?.tokens?.[0];
        if (!token || !map?.sceneId) return;

        const isOwner =
          Boolean(socket.data.isGM) ||
          (Boolean(socket.data.characterId) && token.characterId === socket.data.characterId) ||
          (Boolean(socket.data.playerName) && token.name === socket.data.playerName);

        if (!isOwner) {
          socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
            message: 'คุณสามารถใส่ข้อความความคิดได้เฉพาะตัวละครของตัวเองเท่านั้น',
          });
          return;
        }

        const cleanText = String(thoughtText || '')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, TOKEN_FORGE_LIMITS.MAX_THOUGHT_LENGTH);
        const safeType = thoughtType === 'action' ? 'action' : 'thought';

        await MapScene.updateOne(
          { roomCode: code, sceneId: map.sceneId, 'tokens.id': tokenId },
          {
            $set: {
              'tokens.$.thoughtText': cleanText,
              'tokens.$.thoughtType': safeType,
            },
          }
        );

        io.to(getSceneSocketRoom(code, map.sceneId)).emit(
          TOKEN_FORGE_EVENTS.TOKEN_THOUGHT_SET,
          {
            tokenId,
            thoughtText: cleanText,
            thoughtType: safeType,
          }
        );
      } catch (error) {
        console.error('TOKEN_THOUGHT_SET error:', error);
      }
    }
  );

  // 2. GM บันทึกหรือแก้ไขแม่แบบมอนสเตอร์/NPC ลงคลังห้อง
  socket.on(TOKEN_FORGE_EVENTS.PRESET_UPSERT, async ({ roomCode, preset = {} } = {}) => {
    const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
    if (!code || !socket.data.isGM) return;

    try {
      const avatarCheck = validateAvatarUrl(preset.avatarUrl);
      if (!avatarCheck.ok) {
        socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: avatarCheck.message });
        return;
      }

      const clean = sanitizeTokenForgeInput(preset, 'monster');
      const existingId = String(preset.presetId || '').trim();

      if (existingId) {
        const updated = await TokenPreset.findOneAndUpdate(
          { roomCode: code, presetId: existingId },
          {
            $set: {
              ...clean,
              hp: clean.maxHp,
              avatarUrl: avatarCheck.value,
            },
          },
          { new: true }
        );
        if (updated) {
          await emitPresetList(io, code);
          return;
        }
      }

      const count = await TokenPreset.countDocuments({ roomCode: code });
      if (count >= TOKEN_FORGE_LIMITS.MAX_PRESETS_PER_ROOM) {
        socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
          message: `คลังแม่แบบเต็มแล้ว (สูงสุด ${TOKEN_FORGE_LIMITS.MAX_PRESETS_PER_ROOM} แบบต่อห้อง)`,
        });
        return;
      }

      await TokenPreset.create({
        roomCode: code,
        presetId: crypto.randomUUID(),
        ...clean,
        hp: clean.maxHp,
        avatarUrl: avatarCheck.value,
      });

      await emitPresetList(io, code);
    } catch (error) {
      console.error('PRESET_UPSERT error:', error);
    }
  });

  // 3. GM ลบแม่แบบออกจากคลังห้อง
  socket.on(TOKEN_FORGE_EVENTS.PRESET_DELETE, async ({ roomCode, presetId } = {}) => {
    const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
    if (!code || !presetId || !socket.data.isGM) return;

    try {
      await TokenPreset.deleteOne({ roomCode: code, presetId });
      await emitPresetList(io, code);
    } catch (error) {
      console.error('PRESET_DELETE error:', error);
    }
  });

  // 4. GM เสกแม่แบบ (หรือข้อมูลสร้างใหม่สด) ลงกระดานฉากที่กำลังดูอยู่ (รองรับบอส 2×2 + Loot + พ่อค้า)
  socket.on(
    TOKEN_FORGE_EVENTS.PRESET_SPAWN,
    async ({ roomCode, presetId, customToken, col, row } = {}) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      if (!code || !socket.data.isGM) return;

      try {
        const targetScene = await getTargetSceneForSocket(socket, code);
        if (!targetScene) return;

        let source = customToken || null;
        if (!source && presetId) {
          source = await TokenPreset.findOne({ roomCode: code, presetId }).lean();
        }
        if (!source) return;

        const avatarCheck = validateAvatarUrl(source.avatarUrl);
        if (!avatarCheck.ok) {
          socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: avatarCheck.message });
          return;
        }

        const clean = sanitizeTokenForgeInput(source, 'monster');

        const occupied = new Set();
        for (const tok of targetScene.tokens || []) {
          if ((tok.hp ?? 0) <= 0) continue;
          for (const cell of getTokenOccupiedTiles(tok)) {
            occupied.add(tileKey(cell.col, cell.row));
          }
        }

        const prefCol =
          col !== undefined && col !== null
            ? Number(col)
            : Math.floor((targetScene.cols || BOARD_CONFIG.DEFAULT_COLS) / 2);
        const prefRow =
          row !== undefined && row !== null
            ? Number(row)
            : Math.floor((targetScene.rows || BOARD_CONFIG.DEFAULT_ROWS) / 2);

        const slot = findNearestFreeFootprint(
          targetScene,
          occupied,
          prefCol,
          prefRow,
          clean.size
        );

        const newToken = {
          id: crypto.randomUUID(),
          characterId: '',
          name: clean.name,
          title: clean.title,
          role: clean.role,
          icon: clean.icon,
          avatarUrl: avatarCheck.value,
          color: clean.color,
          size: clean.size,
          hideName: clean.hideName,
          hiddenName: clean.hiddenName,
          dialogueScript: clean.dialogueScript,
          thoughtText: '',
          thoughtType: 'thought',
          col: slot.col,
          row: slot.row,
          hp: clean.hp,
          maxHp: clean.maxHp,
          ac: clean.ac,
          speedFt: clean.speedFt,
          dexMod: clean.dexMod,
          statMods: clean.statMods,
          energy: 6,
          maxEnergy: 6,
          burstGauge: 0,
          shield: 0,
          shieldCharges: 0,
          lightRadiusFt: clean.lightRadiusFt,
          lightColor: clean.lightColor,
          darkvisionFt: clean.darkvisionFt,
          statuses: [],
          abilities: clean.abilities || [],
          usesRemaining: Object.fromEntries(
            (clean.abilities || [])
              .filter((ab) => ab.maxUses > 0)
              .map((ab) => [ab.id, ab.maxUses])
          ),
          ownerName: socket.data.playerName || 'Game Master',
          gold: clean.gold,
          inventory: clean.inventory.map((it) => ({ ...it, id: createItemId('itm') })),
          isMerchant: clean.isMerchant,
          merchantTitle: clean.merchantTitle,
          shopStock: clean.shopStock.map((it) => ({ ...it, id: createItemId('itm') })),
        };

        targetScene.tokens.push(newToken);
        targetScene.markModified('tokens');
        await targetScene.save();

        const sceneChannel = getSceneSocketRoom(code, targetScene.sceneId);
        io.to(sceneChannel).emit(SOCKET_EVENTS.TOKEN_ADD, newToken);

        if (targetScene.isActive && newToken.role === 'monster' && newToken.hp > 0) {
          const combat = await CombatSession.findOne({ roomCode: code });
          if (combat && combat.phase === 'rolling') {
            combat.order.push({
              tokenId: newToken.id,
              characterId: '',
              name: newToken.name,
              icon: newToken.icon,
              color: newToken.color,
              role: newToken.role,
              rolled: false,
              roll: 0,
              dexMod: newToken.dexMod,
              total: 0,
              actionUsed: false,
              reactionUsed: false,
              movementLeftFt: newToken.speedFt,
              maxMovementFt: newToken.speedFt,
            });
            combat.markModified('order');
            await combat.save();
            io.to(code).emit(SOCKET_EVENTS.COMBAT_STATE, combat.toObject());
          } else if (combat && combat.phase === 'active') {
            const r = rollD20({ mod: newToken.dexMod });
            const newEntry = {
              tokenId: newToken.id,
              characterId: '',
              name: newToken.name,
              icon: newToken.icon,
              color: newToken.color,
              role: newToken.role,
              rolled: true,
              roll: r.chosen,
              dexMod: newToken.dexMod,
              total: r.total,
              actionUsed: false,
              reactionUsed: false,
              movementLeftFt: newToken.speedFt,
              maxMovementFt: newToken.speedFt,
            };

            let insertIdx = combat.order.findIndex(
              (o) =>
                newEntry.total > o.total ||
                (newEntry.total === o.total && newEntry.dexMod > o.dexMod)
            );
            if (insertIdx === -1) insertIdx = combat.order.length;

            combat.order.splice(insertIdx, 0, newEntry);
            if (insertIdx <= combat.turnIndex) {
              combat.turnIndex += 1;
            }

            appendLogs(
              combat,
              createLogEntry({
                type: 'turn',
                actorName: newToken.name,
                actorColor: newToken.color,
                title: `⚡ ${newToken.icon} ${newToken.name} เข้าสู่สนามรบกลางศึก!`,
                detail: `ทอย Initiative อัตโนมัติได้ ${r.breakdown}`,
                total: r.total,
              })
            );
            combat.markModified('order');
            combat.markModified('logs');
            await combat.save();
            io.to(code).emit(SOCKET_EVENTS.COMBAT_STATE, combat.toObject());
          }
        }

        await emitSceneList(io, code);
      } catch (error) {
        console.error('PRESET_SPAWN error:', error);
      }
    }
  );

  // =========================================================================
  // ระบบกล่องบทสนทนา NPC & เนื้อเรื่อง (สิทธิ์ควบคุมเฉพาะ GM 100%, ทุกคนเห็นพร้อมกัน)
  // =========================================================================

  socket.on(DIALOGUE_EVENTS.SYNC, ({ roomCode } = {}) => {
    const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
    if (!code) return;
    socket.emit(DIALOGUE_EVENTS.STATE, activeDialogues.get(code) || null);
  });

  socket.on(
    DIALOGUE_EVENTS.START,
    async ({
      roomCode,
      tokenId = '',
      speakerName = '',
      speakerTitle = '',
      speakerIcon = '💬',
      speakerAvatar = '',
      speakerColor = '#F2C679',
      isNarrator = false,
      script = '',
    } = {}) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      if (!code) return;

      if (!socket.data.isGM) {
        socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
          message: 'เฉพาะ Game Master เท่านั้นที่เปิดกล่องบทสนทนาได้',
        });
        return;
      }

      try {
        let resolvedName = String(speakerName || '').trim().slice(0, 48);
        let resolvedTitle = String(speakerTitle || '').trim().slice(0, 56);
        let resolvedIcon = String(speakerIcon || '💬').slice(0, 4);
        let resolvedAvatar = String(speakerAvatar || '').trim();
        let resolvedColor = /^#[0-9a-fA-F]{3,8}$/.test(String(speakerColor || '').trim())
          ? String(speakerColor).trim()
          : '#F2C679';
        let rawScript = String(script || '');

        if (tokenId && !isNarrator) {
          const map = await getTargetSceneForSocket(socket, code);
          const tok = (map?.tokens || []).find((t) => t.id === tokenId);
          if (tok) {
            if (!resolvedName) resolvedName = getDisplayTokenName(tok, false);
            if (!resolvedTitle) resolvedTitle = tok.title || '';
            if (!speakerIcon) resolvedIcon = tok.icon || '🏮';
            if (!resolvedAvatar) resolvedAvatar = tok.avatarUrl || '';
            if (!speakerColor) resolvedColor = tok.color || '#6EE7B7';
            if (!rawScript.trim()) rawScript = tok.dialogueScript || '';
          }
        }

        const lines = parseDialogueScript(rawScript);
        if (lines.length === 0) {
          socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
            message: 'กรุณาพิมพ์ข้อความบทสนทนาอย่างน้อย 1 ประโยค (ใช้ "/" คั่นประโยคถัดไป)',
          });
          return;
        }

        if (isNarrator && !resolvedName) {
          resolvedName = 'ผู้บรรยายเรื่องราว';
        }

        const state = {
          id: crypto.randomUUID(),
          roomCode: code,
          tokenId: isNarrator ? '' : String(tokenId || ''),
          isNarrator: Boolean(isNarrator),
          speakerName: resolvedName || 'ตัวละครปริศนา',
          speakerTitle: resolvedTitle,
          speakerIcon: isNarrator ? '📜' : resolvedIcon,
          speakerAvatar: isNarrator ? '' : resolvedAvatar,
          speakerColor: isNarrator ? '#F2C679' : resolvedColor,
          lines,
          index: 0,
          forceReveal: false,
          revealNonce: 1,
          updatedAt: Date.now(),
        };

        activeDialogues.set(code, state);
        io.to(code).emit(DIALOGUE_EVENTS.STATE, state);
        await appendDialogueLog(io, code, state.speakerName, state.speakerColor, lines);
      } catch (error) {
        console.error('DIALOGUE_START error:', error);
      }
    }
  );

  socket.on(DIALOGUE_EVENTS.NEXT, ({ roomCode, revealOnly = false } = {}) => {
    const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
    if (!code || !socket.data.isGM) return;

    const current = activeDialogues.get(code);
    if (!current) return;

    if (revealOnly) {
      current.forceReveal = true;
      current.revealNonce += 1;
      current.updatedAt = Date.now();
      io.to(code).emit(DIALOGUE_EVENTS.STATE, current);
      return;
    }

    if (current.index + 1 < current.lines.length) {
      current.index += 1;
      current.forceReveal = false;
      current.revealNonce += 1;
      current.updatedAt = Date.now();
      io.to(code).emit(DIALOGUE_EVENTS.STATE, current);
    } else {
      activeDialogues.delete(code);
      io.to(code).emit(DIALOGUE_EVENTS.STATE, null);
    }
  });

  socket.on(DIALOGUE_EVENTS.PREV, ({ roomCode } = {}) => {
    const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
    if (!code || !socket.data.isGM) return;

    const current = activeDialogues.get(code);
    if (!current || current.index <= 0) return;

    current.index -= 1;
    current.forceReveal = false;
    current.revealNonce += 1;
    current.updatedAt = Date.now();
    io.to(code).emit(DIALOGUE_EVENTS.STATE, current);
  });

  socket.on(DIALOGUE_EVENTS.APPEND, async ({ roomCode, script = '' } = {}) => {
    const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
    if (!code || !socket.data.isGM) return;

    const current = activeDialogues.get(code);
    if (!current) return;

    const extraLines = parseDialogueScript(script);
    if (extraLines.length === 0) return;

    const prevLen = current.lines.length;
    const merged = [...current.lines, ...extraLines].slice(0, TOKEN_FORGE_LIMITS.MAX_DIALOGUE_LINES);
    current.lines = merged;
    current.index = Math.min(prevLen, merged.length - 1);
    current.forceReveal = false;
    current.revealNonce += 1;
    current.updatedAt = Date.now();

    io.to(code).emit(DIALOGUE_EVENTS.STATE, current);
    await appendDialogueLog(io, code, current.speakerName, current.speakerColor, extraLines);
  });

  socket.on(DIALOGUE_EVENTS.CLOSE, ({ roomCode } = {}) => {
    const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
    if (!code || !socket.data.isGM) return;

    activeDialogues.delete(code);
    io.to(code).emit(DIALOGUE_EVENTS.STATE, null);
  });
}