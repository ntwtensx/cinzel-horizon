import { SOCKET_EVENTS } from '../../shared/socketEvents.js';
import { getCharacterBlueprint } from '../../shared/characters/index.js';
import { computeCharacterStats } from '../../shared/skillsAndStats.js';
import { MapScene } from '../models/MapScene.js';
import { CombatSession } from '../models/CombatSession.js';
import { CharacterState } from '../models/CharacterState.js';
import { rollD20, rollFormula } from '../engines/diceEngine.js';
import {
  addStatusToToken,
  advanceCombatTurn,
  appendLogs,
  applyDamageToToken,
  applyHealToToken,
  buildInitiativeOrder,
  createLogEntry,
  resolveAbilityCast,
} from '../engines/combatEngine.js';

async function getOrCreateCombat(roomCode) {
  let combat = await CombatSession.findOne({ roomCode });
  if (!combat) {
    combat = await CombatSession.create({ roomCode });
  }
  return combat;
}

// ดึง Modifier จริงของตัวละครฮีโร่จาก CharacterState (หากเป็นมอนสเตอร์ใช้ค่า dexMod พื้นฐาน)
async function getTokenModifiers(token) {
  const fallback = {
    STR: 1,
    DEX: Number(token?.dexMod || 0),
    CON: 1,
    INT: 0,
    WIS: 0,
    CHA: 0,
  };
  if (!token?.characterId) return fallback;

  const blueprint = getCharacterBlueprint(token.characterId);
  if (!blueprint) return fallback;

  const state = await CharacterState.findOne({ characterId: token.characterId }).lean();
  if (!state?.claimed) return fallback;

  const computed = computeCharacterStats(blueprint, state.baseStats, state.chosenSkills || []);
  return computed.modifiers;
}

// ซิงค์ค่าเลือด พลังงาน และเกจ Burst ของฮีโร่กลับลงทะเบียนตัวละคร
async function syncHeroStates(tokens = []) {
  const heroUpdates = tokens
    .filter((t) => Boolean(t.characterId))
    .map((t) =>
      CharacterState.updateOne(
        { characterId: t.characterId },
        {
          $set: {
            currentHp: t.hp,
            currentEnergy: t.energy,
            burstGauge: t.burstGauge,
          },
        }
      )
    );
  if (heroUpdates.length > 0) {
    await Promise.all(heroUpdates);
  }
}

export function registerCombatSocket(io, socket) {
  // 1. ทอยเต๋าอิสระ & ทอยทักษะ 18 รายการ (โชว์ผลให้ทุกคนในห้องพร้อมเอฟเฟกต์ Nat 20 / Nat 1)
  socket.on(
    SOCKET_EVENTS.DICE_ROLL,
    async ({ roomCode, formula = '1d20', label = 'ทอยเต๋า', mode = 'normal', actorName, actorColor, statModifiers = {} }) => {
      const code = roomCode || socket.data.roomCode;
      if (!code) return;

      try {
        const result = rollFormula(formula, statModifiers, mode);
        const name = actorName || socket.data.playerName || 'นักผจญภัย';
        const color = actorColor || '#F2C679';
        const modeTag = mode === 'avs' ? ' (AVS)' : mode === 'dis' ? ' (DIS)' : '';

        const log = createLogEntry({
          type: 'dice',
          actorName: name,
          actorColor: color,
          title: `🎲 ${label}${modeTag}`,
          detail: `${result.formula} → ${result.breakdown}`,
          total: result.total,
          isNat20: result.isNat20,
          isNat1: result.isNat1,
        });

        const combat = await getOrCreateCombat(code);
        appendLogs(combat, log);
        combat.markModified('logs');
        await combat.save();

        io.to(code).emit(SOCKET_EVENTS.DICE_RESULT, { ...result, label, actorName: name, actorColor: color, log });
        io.to(code).emit(SOCKET_EVENTS.COMBAT_STATE, combat.toObject());
      } catch (error) {
        console.error('DICE_ROLL error:', error);
      }
    }
  );

  // 2. เริ่มฉากต่อสู้ (GM): ทอย Initiative เรียงคิวทุกตัวละครบนแมพและรีเซ็ตโควต้าต่อไฟต์
  socket.on(SOCKET_EVENTS.COMBAT_START, async ({ roomCode } = {}) => {
    const code = roomCode || socket.data.roomCode;
    if (!code) return;

    if (!socket.data.isGM) {
      socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: 'เฉพาะ Game Master เท่านั้นที่เริ่มฉากต่อสู้ได้' });
      return;
    }

    try {
      const map = await MapScene.findOne({ roomCode: code });
      if (!map) return;

      const order = buildInitiativeOrder(map.tokens);
      if (order.length === 0) {
        socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: 'ต้องมีฮีโร่หรือมอนสเตอร์บนกระดานอย่างน้อย 1 ตัวก่อนเริ่มต่อสู้' });
        return;
      }

      // รีเซ็ตสิทธิ์ท่าชนิด per_combat (เช่น Shadow Evasion 3 ครั้งต่อไฟต์)
      for (const token of map.tokens) {
        if (!token.characterId) continue;
        const bp = getCharacterBlueprint(token.characterId);
        if (!bp) continue;
        const nextUses = { ...(token.usesRemaining || {}) };
        for (const ab of bp.abilities) {
          if (ab.cost?.type === 'per_combat') {
            nextUses[ab.id] = ab.cost.amount;
          }
        }
        token.usesRemaining = nextUses;
      }
      map.markModified('tokens');
      await map.save();

      const combat = await getOrCreateCombat(code);
      combat.active = true;
      combat.round = 1;
      combat.turnIndex = 0;
      combat.order = order;

      const first = order[0];
      appendLogs(combat, [
        createLogEntry({
          type: 'turn',
          title: '⚔️ เปิดฉากการต่อสู้! (ทอย Initiative แล้ว)',
          detail: order.map((o, i) => `${i + 1}. ${o.name} (${o.total})`).join(' · '),
        }),
        createLogEntry({
          type: 'turn',
          actorName: first.name,
          actorColor: first.color,
          title: `🔥 เริ่มเทิร์นแรก: ${first.icon} ${first.name}`,
          detail: `รอบที่ 1 · Initiative ${first.total}`,
        }),
      ]);

      combat.markModified('order');
      combat.markModified('logs');
      await combat.save();

      io.to(code).emit(SOCKET_EVENTS.TOKEN_UPDATE, { tokens: map.tokens });
      io.to(code).emit(SOCKET_EVENTS.COMBAT_STATE, combat.toObject());
    } catch (error) {
      console.error('COMBAT_START error:', error);
    }
  });

  // 3. จบฉากต่อสู้ (GM)
  socket.on(SOCKET_EVENTS.COMBAT_END, async ({ roomCode } = {}) => {
    const code = roomCode || socket.data.roomCode;
    if (!code || !socket.data.isGM) return;

    try {
      const combat = await getOrCreateCombat(code);
      combat.active = false;
      combat.order = [];
      combat.turnIndex = 0;
      combat.round = 1;
      appendLogs(
        combat,
        createLogEntry({
          type: 'system',
          title: '🕊️ จบฉากการต่อสู้แล้ว',
          detail: 'กลับสู่โหมดสำรวจอิสระ',
        })
      );
      combat.markModified('order');
      combat.markModified('logs');
      await combat.save();

      io.to(code).emit(SOCKET_EVENTS.COMBAT_STATE, combat.toObject());
    } catch (error) {
      console.error('COMBAT_END error:', error);
    }
  });

  // 4. เลื่อนเทิร์นถัดไป (เจ้าของเทิร์น หรือ GM กดได้)
  socket.on(SOCKET_EVENTS.COMBAT_NEXT_TURN, async ({ roomCode } = {}) => {
    const code = roomCode || socket.data.roomCode;
    if (!code) return;

    try {
      const [combat, map] = await Promise.all([
        getOrCreateCombat(code),
        MapScene.findOne({ roomCode: code }),
      ]);
      if (!combat.active || !map) return;

      const { logs } = advanceCombatTurn(combat, map.tokens);
      appendLogs(combat, logs);

      map.markModified('tokens');
      combat.markModified('order');
      combat.markModified('logs');
      await Promise.all([map.save(), combat.save(), syncHeroStates(map.tokens)]);

      io.to(code).emit(SOCKET_EVENTS.TOKEN_UPDATE, { tokens: map.tokens });
      io.to(code).emit(SOCKET_EVENTS.COMBAT_STATE, combat.toObject());
    } catch (error) {
      console.error('COMBAT_NEXT_TURN error:', error);
    }
  });

  // 5. ร่ายท่าต่อสู้ 4 หมวด (Basic / Skill / Reaction / Burst) หรือท่ามอนสเตอร์ของ GM
  socket.on(
    SOCKET_EVENTS.COMBAT_CAST,
    async ({ roomCode, casterTokenId, abilityId, targetTokenId, rollMode = 'normal', customAbility }) => {
      const code = roomCode || socket.data.roomCode;
      if (!code || !casterTokenId) return;

      try {
        const [map, combat] = await Promise.all([
          MapScene.findOne({ roomCode: code }),
          getOrCreateCombat(code),
        ]);
        if (!map) return;

        const casterToken = map.tokens.find((t) => t.id === casterTokenId);
        if (!casterToken) {
          socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: 'ไม่พบตัวละครผู้ร่ายบนกระดาน' });
          return;
        }

        // ตรวจว่าติดสถานะห้ามออกแอ็กชัน (ต้องมนต์สับสน / มึนงง) หรือไม่
        const actionLock = (casterToken.statuses || []).find((s) => s.lockAction);
        if (actionLock && !socket.data.isGM) {
          socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
            message: `${casterToken.name} ติดสถานะ "${actionLock.label}" ไม่สามารถโจมตีหรือใช้สกิลได้`,
          });
          return;
        }

        // ค้นหาสเปกท่าจากพิมพ์เขียวตัวละคร หรือใช้ท่าคัสตอมของมอนสเตอร์ (GM)
        let ability = customAbility || null;
        if (!ability && casterToken.characterId) {
          const bp = getCharacterBlueprint(casterToken.characterId);
          ability = bp?.abilities?.find((a) => a.id === abilityId) || null;
        }
        if (!ability) {
          socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: 'ไม่พบข้อมูลสกิลที่ต้องการใช้' });
          return;
        }

        const statModifiers = await getTokenModifiers(casterToken);
        const result = resolveAbilityCast({
          casterToken,
          allTokens: map.tokens,
          targetTokenId,
          ability,
          statModifiers,
          rollMode,
        });

        if (result.error) {
          socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: result.error });
          return;
        }

        // บันทึกการใช้ Action / Reaction ในแถบคิวเทิร์น
        if (combat.active) {
          const entry = combat.order.find((o) => o.tokenId === casterToken.id);
          if (entry) {
            if (ability.category === 'reaction') entry.reactionUsed = true;
            else entry.actionUsed = true;
          }
        }

        appendLogs(combat, result.log);
        map.markModified('tokens');
        combat.markModified('order');
        combat.markModified('logs');
        await Promise.all([map.save(), combat.save(), syncHeroStates(map.tokens)]);

        io.to(code).emit(SOCKET_EVENTS.TOKEN_UPDATE, { tokens: map.tokens });
        io.to(code).emit(SOCKET_EVENTS.COMBAT_STATE, combat.toObject());
        if (result.vfx) {
          io.to(code).emit(SOCKET_EVENTS.COMBAT_VFX, result.vfx);
        }
      } catch (error) {
        console.error('COMBAT_CAST error:', error);
      }
    }
  );

  // 6. ทอยสลัดสถานะให้หลุด (เช่น เถาวัลย์พันธนาการ 1D20+STR หรือ อัสนีจองจำ 1D20+CON)
  socket.on(SOCKET_EVENTS.COMBAT_ESCAPE_ROLL, async ({ roomCode, tokenId, statusId }) => {
    const code = roomCode || socket.data.roomCode;
    if (!code || !tokenId || !statusId) return;

    try {
      const [map, combat] = await Promise.all([
        MapScene.findOne({ roomCode: code }),
        getOrCreateCombat(code),
      ]);
      if (!map) return;

      const token = map.tokens.find((t) => t.id === tokenId);
      const status = token?.statuses?.find((s) => s.id === statusId);
      if (!token || !status) return;

      const mods = await getTokenModifiers(token);
      const statKey = status.escapeStat || 'STR';
      const rolled = rollD20({ mod: mods[statKey] || 0 });
      const dc = status.dc || 12;
      const escaped = rolled.isNat20 || (!rolled.isNat1 && rolled.total >= dc);

      if (escaped) {
        token.statuses = token.statuses.filter((s) => s.id !== statusId);
      }

      const log = createLogEntry({
        type: 'escape',
        actorName: token.name,
        actorColor: token.color,
        title: escaped
          ? `🔓 ${token.name} สลัดหลุดจาก ${status.label} สำเร็จ!`
          : `⛓️ ${token.name} สลัด ${status.label} ไม่หลุด`,
        detail: `ทอย 1D20+${statKey} ได้ ${rolled.breakdown} (เป้าหมาย DC ${dc})`,
        total: rolled.total,
        isNat20: rolled.isNat20,
        isNat1: rolled.isNat1,
      });

      appendLogs(combat, log);
      map.markModified('tokens');
      combat.markModified('logs');
      await Promise.all([map.save(), combat.save()]);

      io.to(code).emit(SOCKET_EVENTS.TOKEN_UPDATE, { tokens: map.tokens });
      io.to(code).emit(SOCKET_EVENTS.COMBAT_STATE, combat.toObject());
      io.to(code).emit(SOCKET_EVENTS.DICE_RESULT, { ...rolled, label: `สลัด ${status.label}`, actorName: token.name, actorColor: token.color, log });
    } catch (error) {
      console.error('COMBAT_ESCAPE_ROLL error:', error);
    }
  });

  // 7. เครื่องมือ GM ปรับ HP / พลังงาน / เกจ Burst / สถานะบน Token ใดก็ได้
  socket.on(
    SOCKET_EVENTS.COMBAT_GM_ADJUST,
    async ({ roomCode, tokenId, hpDelta = 0, energyDelta = 0, burstDelta = 0, addStatusId = '', clearStatuses = false }) => {
      const code = roomCode || socket.data.roomCode;
      if (!code || !tokenId || !socket.data.isGM) return;

      try {
        const [map, combat] = await Promise.all([
          MapScene.findOne({ roomCode: code }),
          getOrCreateCombat(code),
        ]);
        if (!map) return;

        const token = map.tokens.find((t) => t.id === tokenId);
        if (!token) return;

        const notes = [];
        if (hpDelta < 0) {
          const res = applyDamageToToken(token, Math.abs(hpDelta));
          notes.push(`HP -${res.finalDamage}`);
        } else if (hpDelta > 0) {
          const healed = applyHealToToken(token, hpDelta);
          notes.push(`HP +${healed}`);
        }

        if (energyDelta !== 0) {
          token.energy = Math.max(0, Math.min(token.maxEnergy || 10, (token.energy || 0) + energyDelta));
          notes.push(`พลังงาน ${energyDelta > 0 ? '+' : ''}${energyDelta}`);
        }

        if (burstDelta !== 0) {
          token.burstGauge = Math.max(0, Math.min(100, (token.burstGauge || 0) + burstDelta));
          notes.push(`Burst ${token.burstGauge}%`);
        }

        if (addStatusId) {
          addStatusToToken(token, { id: addStatusId, remainingTurns: 2 });
          notes.push(`ติดสถานะ ${addStatusId}`);
        }

        if (clearStatuses) {
          token.statuses = [];
          token.shield = 0;
          token.shieldCharges = 0;
          notes.push('ล้างสถานะทั้งหมด');
        }

        if (notes.length > 0) {
          appendLogs(
            combat,
            createLogEntry({
              type: 'system',
              actorName: 'Game Master',
              actorColor: '#F2C679',
              title: `👑 GM ปรับค่า ${token.name}`,
              detail: notes.join(' · '),
            })
          );
        }

        map.markModified('tokens');
        combat.markModified('logs');
        await Promise.all([map.save(), combat.save(), syncHeroStates(map.tokens)]);

        io.to(code).emit(SOCKET_EVENTS.TOKEN_UPDATE, { tokens: map.tokens });
        io.to(code).emit(SOCKET_EVENTS.COMBAT_STATE, combat.toObject());
      } catch (error) {
        console.error('COMBAT_GM_ADJUST error:', error);
      }
    }
  );

  // 8. GM กดตั้งแคมป์พักผ่อน (Short Rest: รีเซ็ตพลังงาน + Blink Step | Long Rest: เต็มเลือดด้วย)
  socket.on(SOCKET_EVENTS.COMBAT_REST, async ({ roomCode, restType = 'short' } = {}) => {
    const code = roomCode || socket.data.roomCode;
    if (!code || !socket.data.isGM) return;

    try {
      const [map, combat] = await Promise.all([
        MapScene.findOne({ roomCode: code }),
        getOrCreateCombat(code),
      ]);
      if (!map) return;

      for (const token of map.tokens) {
        if (token.role !== 'hero') continue;
        token.energy = token.maxEnergy || 6;
        token.statuses = [];
        token.shield = 0;
        token.shieldCharges = 0;
        if (restType === 'long') {
          token.hp = token.maxHp;
        }

        const bp = token.characterId ? getCharacterBlueprint(token.characterId) : null;
        if (bp) {
          const resetUses = {};
          for (const ab of bp.abilities) {
            if (ab.cost?.type === 'per_combat' || ab.cost?.type === 'short_rest') {
              resetUses[ab.id] = ab.cost.amount;
            }
          }
          token.usesRemaining = resetUses;
        }
      }

      appendLogs(
        combat,
        createLogEntry({
          type: 'system',
          actorName: 'Game Master',
          actorColor: '#6EE7B7',
          title: restType === 'long' ? '🏕️ พักผ่อนระยะยาว (Long Rest)' : '🔥 พักผ่อนระยะสั้น (Short Rest)',
          detail:
            restType === 'long'
              ? 'ฟื้นฟู HP เต็ม 100%, พลังงานเต็ม และรีเซ็ตโควต้าสกิลทั้งหมดของปาร์ตี้'
              : 'ฟื้นฟูพลังงานเต็ม และรีเซ็ตสกิลพักผ่อนระยะสั้นทั้งหมด (เช่น ย่างก้าวพริบตา)',
        })
      );

      map.markModified('tokens');
      combat.markModified('logs');
      await Promise.all([map.save(), combat.save(), syncHeroStates(map.tokens)]);

      io.to(code).emit(SOCKET_EVENTS.TOKEN_UPDATE, { tokens: map.tokens });
      io.to(code).emit(SOCKET_EVENTS.COMBAT_STATE, combat.toObject());
    } catch (error) {
      console.error('COMBAT_REST error:', error);
    }
  });
}