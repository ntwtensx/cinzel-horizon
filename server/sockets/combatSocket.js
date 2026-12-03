import crypto from 'node:crypto';
import { SOCKET_EVENTS } from '../../shared/socketEvents.js';
import {
  DICE_PROMPT_EVENTS,
  getStatTheme,
  normalizeRollOptionKey,
  resolveRollOption,
} from '../../shared/statTheme.js';
import { getSceneSocketRoom } from '../../shared/mapPresets.js';
import {
  BOARD_CONFIG,
  getTokenDistanceFt,
  getTokenSpan,
} from '../../shared/gameRules.js';
import { findNearestFreeFootprint } from '../../shared/visionEngine.js';
import { CHARACTER_LIST, getCharacterBlueprint } from '../../shared/characters/index.js';
import { SKILLS_18, computeCharacterStats } from '../../shared/skillsAndStats.js';
import { CombatSession } from '../models/CombatSession.js';
import { CharacterState } from '../models/CharacterState.js';
import { rollD20, rollFormula } from '../engines/diceEngine.js';
import {
  addStatusToToken,
  advanceCombatTurn,
  appendLogs,
  applyDamageToToken,
  applyHealToToken,
  createLogEntry,
  createPendingInitiativeOrder,
  resolveAbilityCast,
  sortInitiativeOrder,
} from '../engines/combatEngine.js';
import {
  getActiveSceneDoc,
  getActiveSceneLean,
  getTargetSceneForSocket,
} from '../utils/sceneHelper.js';

const finalizeTimers = new Map();
const roomActionLocks = new Set();
const activeRollPrompts = new Map();

async function getOrCreateCombat(roomCode) {
  let combat = await CombatSession.findOne({ roomCode });
  if (!combat) {
    combat = await CombatSession.create({ roomCode });
  }
  return combat;
}

function resolveBlueprintForToken(token) {
  if (!token) return null;
  if (token.characterId) {
    const byId = getCharacterBlueprint(token.characterId);
    if (byId) return byId;
  }

  const byName = CHARACTER_LIST.find(
    (c) => c.nameTh === token.name || c.name === token.name
  );
  if (byName) {
    token.characterId = byName.id;
    if (!token.maxEnergy) token.maxEnergy = byName.resource.max;
    if (token.energy === undefined || token.energy === null) {
      token.energy = byName.resource.max;
    }
    return byName;
  }
  return null;
}

function emitReactionPrompts(io, roomCode, combat, map, { trigger, actorToken, targetToken = null }) {
  if (!combat || combat.phase !== 'active' || !actorToken || actorToken.role !== 'monster') {
    return;
  }

  const candidates = [];

  for (const token of map?.tokens || []) {
    if (token.role !== 'hero' || (token.hp ?? 0) <= 0) continue;
    if ((token.statuses || []).some((s) => s.lockAction)) continue;

    const entry = combat.order?.find((o) => o.tokenId === token.id);
    if (!entry || entry.reactionUsed) continue;

    const bp = resolveBlueprintForToken(token);
    if (!bp) continue;

    const readyReactions = [];
    for (const ab of bp.abilities || []) {
      if (ab.category !== 'reaction') continue;

      const cost = ab.cost || { type: 'free', amount: 0 };
      if (cost.type === 'energy' && (token.energy ?? 0) < cost.amount) continue;
      if (cost.type === 'per_combat' || cost.type === 'short_rest') {
        const left = token.usesRemaining?.[ab.id] ?? cost.amount;
        if (left <= 0) continue;
      }

      const trig = ab.flags?.trigger || 'ANYTIME';
      if (trigger === 'ON_ENEMY_TURN' && (trig === 'ON_MELEE_TARGETED' || trig === 'ON_ALLY_TARGETED')) {
        continue;
      }
      if (
        trigger === 'ON_ENEMY_ATTACK' &&
        trig === 'ON_MELEE_TARGETED' &&
        targetToken &&
        targetToken.id !== token.id
      ) {
        continue;
      }

      const shape = ab.targeting?.shape || 'single';
      const rangeFt = ab.targeting?.rangeFt ?? 0;
      if (shape === 'single' && rangeFt > 0) {
        const refToken = ab.targeting?.affects === 'allies' ? (targetToken || token) : actorToken;
        const dist = getTokenDistanceFt(token, refToken);
        if (dist > rangeFt) continue;
      }

      readyReactions.push({
        id: ab.id,
        nameTh: ab.nameTh,
        tier: ab.tier,
        shape,
        affects: ab.targeting?.affects || 'enemies',
        vfxColor: ab.vfxColor || bp.color,
        cost,
        desc: ab.desc,
      });
    }

    if (readyReactions.length > 0) {
      candidates.push({
        characterId: bp.id,
        tokenId: token.id,
        name: token.name,
        abilities: readyReactions,
      });
    }
  }

  if (candidates.length === 0) return;

  io.to(roomCode).emit(SOCKET_EVENTS.COMBAT_REACTION_PROMPT, {
    id: crypto.randomUUID(),
    trigger,
    actorTokenId: actorToken.id,
    actorName: actorToken.name,
    actorIcon: actorToken.icon || '🐉',
    actorColor: actorToken.color || '#FB7185',
    targetTokenId: targetToken?.id || '',
    targetName: targetToken?.name || '',
    headline:
      trigger === 'ON_ENEMY_ATTACK'
        ? `${actorToken.icon} ${actorToken.name} กำลังจู่โจม${targetToken ? ` ${targetToken.name}` : ''}!`
        : `${actorToken.icon} เข้าสู่เทิร์นของ ${actorToken.name} — จังหวะชิงลงมือ Reaction!`,
    candidates,
    durationMs: 9500,
  });
}

async function buildCheckProfilesForTokens(tokens = []) {
  const heroIds = [...new Set(tokens.map((t) => resolveBlueprintForToken(t)?.id).filter(Boolean))];
  const states = heroIds.length
    ? await CharacterState.find({ characterId: { $in: heroIds } }).lean()
    : [];
  const stateById = new Map(states.map((s) => [s.characterId, s]));

  const profiles = {};
  for (const token of tokens) {
    const fallbackMods = {
      STR: 1,
      DEX: Number(token.dexMod || 0),
      CON: 1,
      INT: 0,
      WIS: 0,
      CHA: 0,
    };
    const bp = resolveBlueprintForToken(token);
    const st = bp ? stateById.get(bp.id) : null;

    if (bp && st?.claimed) {
      const computed = computeCharacterStats(bp, st.baseStats, st.chosenSkills || []);
      profiles[token.id] = {
        modifiers: computed.modifiers,
        skillBonuses: computed.skillBonuses,
      };
    } else {
      const fallbackSkills = {};
      for (const sk of SKILLS_18) {
        fallbackSkills[sk.id] = {
          mod: fallbackMods[sk.stat] ?? 0,
          proficient: false,
          fromRace: false,
        };
      }
      profiles[token.id] = {
        modifiers: fallbackMods,
        skillBonuses: fallbackSkills,
      };
    }
  }
  return profiles;
}

async function buildModifiersMapForTokens(tokens = []) {
  const profiles = await buildCheckProfilesForTokens(tokens);
  const map = {};
  for (const [tokenId, prof] of Object.entries(profiles)) {
    map[tokenId] = prof.modifiers;
  }
  return map;
}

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

async function finalizeInitiativePhase(io, roomCode) {
  const existingTimer = finalizeTimers.get(roomCode);
  if (existingTimer) {
    clearTimeout(existingTimer);
    finalizeTimers.delete(roomCode);
  }

  const [combat, map] = await Promise.all([
    CombatSession.findOne({ roomCode }),
    getActiveSceneLean(roomCode),
  ]);
  if (!combat || combat.phase !== 'rolling') return;

  for (const entry of combat.order) {
    if (!entry.rolled) {
      const r = rollD20({ mod: entry.dexMod, statKey: 'DEX' });
      entry.rolled = true;
      entry.roll = r.chosen;
      entry.total = r.total;
    }
    entry.actionUsed = false;
    entry.reactionUsed = false;
    const speed = Number(entry.maxMovementFt || BOARD_CONFIG.DEFAULT_SPEED_FT);
    entry.maxMovementFt = speed;
    entry.movementLeftFt = speed;
  }

  combat.order = sortInitiativeOrder(combat.order);
  combat.phase = 'active';
  combat.active = true;
  combat.round = 1;
  combat.turnIndex = 0;

  const first = combat.order[0];
  appendLogs(combat, [
    createLogEntry({
      type: 'turn',
      title: '⚔️ เรียงลำดับ Initiative เสร็จสิ้น!',
      detail: combat.order.map((o, i) => `${i + 1}. ${o.name} (${o.total})`).join(' · '),
    }),
    ...(first
      ? [
          createLogEntry({
            type: 'turn',
            actorName: first.name,
            actorColor: first.color,
            title: `🔥 เริ่มเทิร์นแรก: ${first.icon} ${first.name}`,
            detail: `รอบที่ 1 · ระยะเดิน ${first.movementLeftFt} ft · 1 Action + 1 Reaction`,
          }),
        ]
      : []),
  ]);

  combat.markModified('order');
  combat.markModified('logs');
  await combat.save();

  io.to(roomCode).emit(SOCKET_EVENTS.COMBAT_STATE, combat.toObject());

  if (first?.role === 'monster' && map) {
    const firstToken = map.tokens.find((t) => t.id === first.tokenId);
    emitReactionPrompts(io, roomCode, combat, map, {
      trigger: 'ON_ENEMY_TURN',
      actorToken: firstToken,
    });
  }
}

export function registerCombatSocket(io, socket) {
  // 1. ทอยเต๋าอิสระ, Stat Check, 18 ความสามารถพิเศษ & ทอยลับของ GM
  socket.on(
    SOCKET_EVENTS.DICE_ROLL,
    async ({
      roomCode,
      formula = '1d20',
      label = 'ทอยเต๋า',
      mode = 'normal',
      actorName,
      actorColor,
      statModifiers = {},
      statKey = '',
      skillId = '',
      secretRoll = false,
    }) => {
      const code = roomCode || socket.data.roomCode;
      if (!code) return;

      try {
        const isSecret = Boolean(secretRoll && socket.data.isGM);
        const result = rollFormula(formula, statModifiers, mode);
        const opt = resolveRollOption(skillId || statKey || result.statKey || 'D20');
        const effectiveStatKey = opt.statKey;

        const name = actorName || socket.data.playerName || 'นักผจญภัย';
        const color = actorColor || opt.color;
        const modeTag = mode === 'avs' ? ' (AVS)' : mode === 'dis' ? ' (DIS)' : '';

        const log = createLogEntry({
          type: 'dice',
          actorName: name,
          actorColor: opt.color,
          title: `${isSecret ? '🔒 [ทอยลับ GM] ' : '🎲 '}${label}${modeTag}`,
          detail: `${result.formula} → ${result.breakdown}`,
          total: result.total,
          isNat20: result.isNat20,
          isNat1: result.isNat1,
        });

        const payload = {
          id: crypto.randomUUID(),
          ...result,
          skillId: opt.kind === 'skill' ? opt.key : '',
          skillName: opt.kind === 'skill' ? opt.label : '',
          skillNameTh: opt.kind === 'skill' ? opt.labelTh : '',
          statKey: effectiveStatKey,
          statColor: opt.color,
          statSecondary: opt.secondary,
          secret: isSecret,
          label,
          actorName: name,
          actorColor: color,
          log,
        };

        if (isSecret) {
          socket.emit(SOCKET_EVENTS.DICE_RESULT, payload);
          return;
        }

        const [combat, map] = await Promise.all([
          getOrCreateCombat(code),
          getActiveSceneLean(code),
        ]);
        appendLogs(combat, log);
        combat.markModified('logs');
        await combat.save();

        io.to(code).emit(SOCKET_EVENTS.DICE_RESULT, payload);
        io.to(code).emit(SOCKET_EVENTS.COMBAT_STATE, combat.toObject());

        const casterToken = map?.tokens?.find(
          (t) =>
            (socket.data.characterId && t.characterId === socket.data.characterId) ||
            t.name === name
        );
        if (casterToken && map?.sceneId) {
          io.to(getSceneSocketRoom(code, map.sceneId)).emit(SOCKET_EVENTS.COMBAT_VFX, {
            id: crypto.randomUUID(),
            casterId: casterToken.id,
            color: opt.color,
            style: 'none',
            sfx: result.isNat20 ? 'nat20' : result.isNat1 ? 'nat1' : 'dice',
            casterRoll: {
              base: result.chosen ?? result.total,
              rolls: result.rolls || [],
              mode: result.mode || 'normal',
              mod: result.mod ?? 0,
              total: result.total,
              statKey: effectiveStatKey,
              statColor: opt.color,
              skillId: opt.kind === 'skill' ? opt.key : '',
              isNat20: Boolean(result.isNat20),
              isNat1: Boolean(result.isNat1),
              auto: false,
              outcome: result.isNat20 ? 'crit' : result.isNat1 ? 'fumble' : null,
            },
            targets: [],
          });
        }
      } catch (error) {
        console.error('DICE_ROLL error:', error);
      }
    }
  );

  // 1B. ซิงค์คำขอทอยลูกเต๋าที่กำลังค้างอยู่ในห้อง
  socket.on(DICE_PROMPT_EVENTS.SYNC, ({ roomCode } = {}) => {
    const code = roomCode || socket.data.roomCode;
    if (!code) return;
    socket.emit(DICE_PROMPT_EVENTS.STATE, activeRollPrompts.get(code) || null);
  });

  // 1C. GM สร้างคำขอทอยลูกเต๋าให้ผู้เล่นบนฉากหลัก
  socket.on(
    DICE_PROMPT_EVENTS.CREATE,
    async ({
      roomCode,
      actionTitle = '',
      allowedStats = ['D20'],
      ac = null,
      hideAc = false,
      mode = 'normal',
      targetTokenIds = [],
    } = {}) => {
      const code = roomCode || socket.data.roomCode;
      if (!code) return;

      if (!socket.data.isGM) {
        socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
          message: 'เฉพาะ Game Master เท่านั้นที่สร้างคำขอทอยลูกเต๋าได้',
        });
        return;
      }

      const cleanTitle = String(actionTitle || '').trim().slice(0, 120);
      if (!cleanTitle) {
        socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: 'กรุณาระบุชื่อการกระทำที่ต้องการให้ผู้เล่นทอย' });
        return;
      }

      const validAllowedChecks = [
        ...new Set(
          (Array.isArray(allowedStats) ? allowedStats : ['D20'])
            .map((s) => normalizeRollOptionKey(s))
            .filter(Boolean)
        ),
      ];
      const finalChecks = validAllowedChecks.length > 0 ? validAllowedChecks : ['D20'];

      const safeIds = Array.isArray(targetTokenIds) ? [...new Set(targetTokenIds)] : [];
      if (safeIds.length === 0) {
        socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: 'กรุณาเลือกผู้เล่นอย่างน้อย 1 คนที่ต้องทอยลูกเต๋า' });
        return;
      }

      try {
        const map = await getActiveSceneLean(code);
        if (!map) return;

        const selectedTokens = (map.tokens || []).filter((t) => safeIds.includes(t.id));
        if (selectedTokens.length === 0) {
          socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: 'ไม่พบตัวละครที่เลือกบนฉากหลัก' });
          return;
        }

        const profilesMap = await buildCheckProfilesForTokens(selectedTokens);
        const parsedAc =
          ac === '' || ac === null || ac === undefined || Number.isNaN(Number(ac))
            ? null
            : Math.max(1, Math.min(40, Math.round(Number(ac))));
        const safeMode = mode === 'avs' || mode === 'dis' ? mode : 'normal';
        const primaryOpt = resolveRollOption(finalChecks[0]);

        const prompt = {
          id: crypto.randomUUID(),
          roomCode: code,
          actionTitle: cleanTitle,
          allowedStats: finalChecks,
          primaryKey: primaryOpt.key,
          primaryStat: primaryOpt.statKey,
          primaryColor: primaryOpt.color,
          ac: parsedAc,
          hideAc: Boolean(hideAc),
          mode: safeMode,
          createdAt: Date.now(),
          targets: selectedTokens.map((token) => {
            const bp = resolveBlueprintForToken({ ...token });
            const profile = profilesMap[token.id] || {
              modifiers: { STR: 0, DEX: 0, CON: 0, INT: 0, WIS: 0, CHA: 0 },
              skillBonuses: {},
            };
            return {
              tokenId: token.id,
              characterId: token.characterId || bp?.id || '',
              name: token.name,
              icon: token.icon || bp?.icon || '⚔️',
              color: token.color || bp?.color || '#F2C679',
              avatar: token.avatarUrl || bp?.avatar || '',
              palette: bp?.palette || [token.color || '#F2C679', '#FFF3D1', '#3B3F58'],
              modifiers: profile.modifiers,
              skillBonuses: profile.skillBonuses,
              rolled: false,
              rollResult: null,
            };
          }),
        };

        activeRollPrompts.set(code, prompt);
        io.to(code).emit(DICE_PROMPT_EVENTS.STATE, prompt);
      } catch (error) {
        console.error('DICE_PROMPT_CREATE error:', error);
      }
    }
  );

  // 1D. ผู้เล่นที่ถูกเรียก (หรือ GM ทอยแทน) กดทอยลูกเต๋าในหน้าต่างคำขอ
  socket.on(
    DICE_PROMPT_EVENTS.ROLL,
    async ({ roomCode, promptId, tokenId, statKey } = {}) => {
      const code = roomCode || socket.data.roomCode;
      if (!code || !promptId || !tokenId) return;

      const prompt = activeRollPrompts.get(code);
      if (!prompt || prompt.id !== promptId) return;

      const entry = prompt.targets.find((t) => t.tokenId === tokenId);
      if (!entry || entry.rolled) return;

      const isOwner = Boolean(socket.data.characterId && entry.characterId === socket.data.characterId);
      if (!isOwner && !socket.data.isGM) {
        socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
          message: `เฉพาะผู้เล่นของ ${entry.name} เท่านั้นที่กดทอยช่องนี้ได้`,
        });
        return;
      }

      try {
        const chosenKey = normalizeRollOptionKey(statKey);
        const finalKey = prompt.allowedStats.includes(chosenKey)
          ? chosenKey
          : prompt.allowedStats[0] || 'D20';
        const opt = resolveRollOption(finalKey);
        const parentTheme = getStatTheme(opt.statKey);

        let mod = 0;
        let proficient = false;
        if (opt.kind === 'skill') {
          const sb = entry.skillBonuses?.[opt.key];
          mod = Number(sb?.mod ?? entry.modifiers?.[opt.statKey] ?? 0);
          proficient = Boolean(sb?.proficient);
        } else if (opt.kind === 'stat') {
          mod = Number(entry.modifiers?.[opt.statKey] ?? 0);
        }

        const rolled = rollD20({ mod, mode: prompt.mode, statKey: opt.statKey });
        const hasTargetAc = prompt.ac !== null && prompt.ac !== undefined;
        const passed = hasTargetAc
          ? rolled.isNat20 || (!rolled.isNat1 && rolled.total >= prompt.ac)
          : null;

        const rollResult = {
          rollId: crypto.randomUUID(),
          checkKey: opt.key,
          checkKind: opt.kind,
          checkLabel: opt.label,
          checkLabelTh: opt.labelTh,
          proficient,
          statKey: opt.statKey,
          statLabelTh: parentTheme.labelTh,
          statColor: opt.color,
          statSecondary: opt.secondary,
          rolls: rolled.rolls,
          chosen: rolled.chosen,
          mod: rolled.mod,
          total: rolled.total,
          mode: rolled.mode,
          isNat20: rolled.isNat20,
          isNat1: rolled.isNat1,
          breakdown: rolled.breakdown,
          passed,
          rolledAt: Date.now(),
          rolledByGm: Boolean(socket.data.isGM && !isOwner),
        };

        entry.rolled = true;
        entry.rollResult = rollResult;

        const outcomeText = rolled.isNat20
          ? '✦ CRITICAL NAT 20!'
          : rolled.isNat1
            ? '💀 NAT 1!'
            : passed === true
              ? '✓ ผ่าน!'
              : passed === false
                ? '✗ ไม่ผ่าน'
                : '';
        const acDetail = hasTargetAc && !prompt.hideAc ? ` vs AC ${prompt.ac}` : '';
        const checkTag =
          opt.kind === 'skill'
            ? `${opt.label} (${opt.labelTh} · ${opt.statKey}${proficient ? ' ★ชำนาญ' : ''})`
            : opt.kind === 'raw'
              ? 'D20'
              : `${opt.label} (${opt.labelTh})`;

        const combat = await getOrCreateCombat(code);
        appendLogs(
          combat,
          createLogEntry({
            type: 'dice',
            actorName: entry.name,
            actorColor: opt.color,
            title: `📣 ${entry.name} ทอย ${checkTag}: ${prompt.actionTitle}`,
            detail: `${rolled.breakdown}${acDetail}${outcomeText ? ` → ${outcomeText}` : ''}`,
            total: rolled.total,
            isNat20: rolled.isNat20,
            isNat1: rolled.isNat1,
          })
        );
        combat.markModified('logs');
        await combat.save();

        io.to(code).emit(DICE_PROMPT_EVENTS.STATE, prompt);
        io.to(code).emit(DICE_PROMPT_EVENTS.RESULT, {
          promptId: prompt.id,
          tokenId: entry.tokenId,
          rollResult,
        });
        io.to(code).emit(SOCKET_EVENTS.COMBAT_STATE, combat.toObject());
      } catch (error) {
        console.error('DICE_PROMPT_ROLL error:', error);
      }
    }
  );

  // 1E. GM ปิดหน้าต่างคำขอทอยสำหรับทุกคนในห้อง
  socket.on(DICE_PROMPT_EVENTS.CLOSE, ({ roomCode } = {}) => {
    const code = roomCode || socket.data.roomCode;
    if (!code || !socket.data.isGM) return;

    activeRollPrompts.delete(code);
    io.to(code).emit(DICE_PROMPT_EVENTS.STATE, null);
  });

  // 2. GM กด "เริ่มศึก" (บนฉากหลัก + Auto-Snap โทเคนที่วางอิสระกลับเข้ากลางช่องกริดอัตโนมัติ)
  socket.on(SOCKET_EVENTS.COMBAT_START, async ({ roomCode } = {}) => {
    const code = roomCode || socket.data.roomCode;
    if (!code) return;

    if (!socket.data.isGM) {
      socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: 'เฉพาะ Game Master เท่านั้นที่เริ่มฉากต่อสู้ได้' });
      return;
    }

    try {
      const map = await getActiveSceneDoc(code);
      if (!map) return;

      const cols = Number(map.cols || BOARD_CONFIG.DEFAULT_COLS);
      const rows = Number(map.rows || BOARD_CONFIG.DEFAULT_ROWS);
      const occupied = new Set();

      for (const token of map.tokens) {
        const span = getTokenSpan(token);
        const prefCol = Math.round(Number(token.col) || 0);
        const prefRow = Math.round(Number(token.row) || 0);

        if ((token.hp ?? 0) > 0) {
          const snapped = findNearestFreeFootprint(map, occupied, prefCol, prefRow, span);
          token.col = snapped.col;
          token.row = snapped.row;
        } else {
          token.col = Math.max(0, Math.min(cols - span, prefCol));
          token.row = Math.max(0, Math.min(rows - span, prefRow));
        }

        const bp = resolveBlueprintForToken(token);
        if (!bp) continue;
        const nextUses = { ...(token.usesRemaining || {}) };
        for (const ab of bp.abilities) {
          if (ab.cost?.type === 'per_combat') {
            nextUses[ab.id] = ab.cost.amount;
          }
        }
        token.usesRemaining = nextUses;
      }

      const pendingOrder = createPendingInitiativeOrder(map.tokens);
      if (pendingOrder.length === 0) {
        socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
          message: 'ต้องมีฮีโร่หรือมอนสเตอร์ที่ยังมีชีวิตอยู่บนฉากหลักอย่างน้อย 1 ตัว',
        });
        return;
      }

      map.zones = [];
      map.markModified('tokens');
      map.markModified('zones');
      await map.save();

      const combat = await getOrCreateCombat(code);
      combat.phase = 'rolling';
      combat.active = false;
      combat.round = 1;
      combat.turnIndex = 0;
      combat.order = pendingOrder;

      appendLogs(
        combat,
        createLogEntry({
          type: 'turn',
          title: '🎲 เปิดเฟสทอยเต๋า Initiative!',
          detail: 'จัดตำแหน่งทุกตัวละครเข้าช่องตารางเรียบร้อยแล้ว — ผู้เล่นทุกคนกดทอยเต๋าเพื่อชิงลำดับเทิร์น',
        })
      );

      combat.markModified('order');
      combat.markModified('logs');
      await combat.save();

      io.to(getSceneSocketRoom(code, map.sceneId)).emit(SOCKET_EVENTS.TOKEN_UPDATE, {
        tokens: map.tokens,
        zones: map.zones,
      });
      io.to(code).emit(SOCKET_EVENTS.COMBAT_STATE, combat.toObject());
    } catch (error) {
      console.error('COMBAT_START error:', error);
    }
  });

  // 3. กดทอยเต๋า Initiative ใน Popup
  socket.on(SOCKET_EVENTS.COMBAT_INIT_ROLL, async ({ roomCode, tokenId } = {}) => {
    const code = roomCode || socket.data.roomCode;
    if (!code || !tokenId) return;

    try {
      const combat = await CombatSession.findOne({ roomCode: code });
      if (!combat || combat.phase !== 'rolling') return;

      const entry = combat.order.find((o) => o.tokenId === tokenId);
      if (!entry || entry.rolled) return;

      if (!socket.data.isGM && entry.characterId !== socket.data.characterId) {
        return;
      }

      const rolled = rollD20({ mod: entry.dexMod, statKey: 'DEX' });
      entry.rolled = true;
      entry.roll = rolled.chosen;
      entry.total = rolled.total;

      combat.markModified('order');
      await combat.save();

      io.to(code).emit(SOCKET_EVENTS.COMBAT_INIT_ROLL, {
        tokenId: entry.tokenId,
        name: entry.name,
        color: entry.color,
        base: rolled.chosen,
        mod: entry.dexMod,
        total: rolled.total,
        isNat20: rolled.isNat20,
        isNat1: rolled.isNat1,
      });
      io.to(code).emit(SOCKET_EVENTS.COMBAT_STATE, combat.toObject());

      const allRolled = combat.order.every((o) => o.rolled);
      if (allRolled && !finalizeTimers.has(code)) {
        const timer = setTimeout(() => {
          finalizeInitiativePhase(io, code).catch((err) => console.error('finalize init err:', err));
        }, 2200);
        finalizeTimers.set(code, timer);
      }
    } catch (error) {
      console.error('COMBAT_INIT_ROLL error:', error);
    }
  });

  // 4. GM ทอยแทนที่เหลือ & เริ่มศึกทันที
  socket.on(SOCKET_EVENTS.COMBAT_INIT_FORCE_START, async ({ roomCode } = {}) => {
    const code = roomCode || socket.data.roomCode;
    if (!code || !socket.data.isGM) return;

    try {
      await finalizeInitiativePhase(io, code);
    } catch (error) {
      console.error('COMBAT_INIT_FORCE_START error:', error);
    }
  });

  // 5. จบฉากต่อสู้ (GM)
  socket.on(SOCKET_EVENTS.COMBAT_END, async ({ roomCode } = {}) => {
    const code = roomCode || socket.data.roomCode;
    if (!code || !socket.data.isGM) return;

    try {
      const existingTimer = finalizeTimers.get(code);
      if (existingTimer) {
        clearTimeout(existingTimer);
        finalizeTimers.delete(code);
      }

      const [combat, map] = await Promise.all([
        getOrCreateCombat(code),
        getActiveSceneDoc(code),
      ]);

      combat.phase = 'idle';
      combat.active = false;
      combat.order = [];
      combat.turnIndex = 0;
      combat.round = 1;
      appendLogs(
        combat,
        createLogEntry({
          type: 'system',
          title: '🕊️ จบฉากการต่อสู้แล้ว',
          detail: 'กลับสู่โหมดสำรวจอิสระ (วางโทเคนได้อิสระตามฉาก) และล้างพื้นอาณาเขตแล้ว',
        })
      );
      combat.markModified('order');
      combat.markModified('logs');

      if (map) {
        map.zones = [];
        map.markModified('zones');
        await Promise.all([combat.save(), map.save()]);
        io.to(getSceneSocketRoom(code, map.sceneId)).emit(SOCKET_EVENTS.TOKEN_UPDATE, {
          tokens: map.tokens,
          zones: [],
        });
      } else {
        await combat.save();
      }

      io.to(code).emit(SOCKET_EVENTS.COMBAT_STATE, combat.toObject());
    } catch (error) {
      console.error('COMBAT_END error:', error);
    }
  });

  // 6. เลื่อนเทิร์นถัดไป
  socket.on(SOCKET_EVENTS.COMBAT_NEXT_TURN, async ({ roomCode } = {}) => {
    const code = roomCode || socket.data.roomCode;
    if (!code || roomActionLocks.has(code)) return;

    roomActionLocks.add(code);
    try {
      const [combat, map] = await Promise.all([
        getOrCreateCombat(code),
        getActiveSceneDoc(code),
      ]);
      if (combat.phase !== 'active' || !map) return;

      const currentEntry = combat.order[combat.turnIndex];
      if (!socket.data.isGM && currentEntry?.characterId !== socket.data.characterId) {
        socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: 'ยังไม่ถึงเทิร์นของคุณ ไม่สามารถกดจบเทิร์นได้' });
        return;
      }

      if (!Array.isArray(map.zones)) map.zones = [];
      const { activeEntry, logs, vfxEvents } = advanceCombatTurn(combat, map.tokens, map.zones);
      appendLogs(combat, logs);

      map.markModified('tokens');
      map.markModified('zones');
      combat.markModified('order');
      combat.markModified('logs');
      await Promise.all([map.save(), combat.save(), syncHeroStates(map.tokens)]);

      const sceneChannel = getSceneSocketRoom(code, map.sceneId);
      for (const vfx of vfxEvents || []) {
        io.to(sceneChannel).emit(SOCKET_EVENTS.COMBAT_VFX, vfx);
      }
      io.to(sceneChannel).emit(SOCKET_EVENTS.TOKEN_UPDATE, {
        tokens: map.tokens,
        zones: map.zones,
      });
      io.to(code).emit(SOCKET_EVENTS.COMBAT_STATE, combat.toObject());

      if (activeEntry?.role === 'monster') {
        const actorToken = map.tokens.find((t) => t.id === activeEntry.tokenId);
        emitReactionPrompts(io, code, combat, map, {
          trigger: 'ON_ENEMY_TURN',
          actorToken,
        });
      }
    } catch (error) {
      console.error('COMBAT_NEXT_TURN error:', error);
    } finally {
      roomActionLocks.delete(code);
    }
  });

  // 7. ร่ายท่าต่อสู้ 4 หมวด
  socket.on(
    SOCKET_EVENTS.COMBAT_CAST,
    async ({
      roomCode,
      casterTokenId,
      abilityId,
      targetTokenId,
      targetTile = null,
      rollMode = 'normal',
      customAbility,
      gmBypass = false,
    }) => {
      const code = roomCode || socket.data.roomCode;
      if (!code || !casterTokenId || roomActionLocks.has(code)) return;

      const bypass = Boolean(socket.data.isGM && gmBypass);
      roomActionLocks.add(code);

      try {
        const [map, combat] = await Promise.all([
          getActiveSceneDoc(code),
          getOrCreateCombat(code),
        ]);
        if (!map) return;

        if (combat.phase !== 'active') {
          socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
            message: 'ยังไม่เข้าสู่ฉากต่อสู้ ไม่สามารถใช้ท่าต่อสู้ได้',
          });
          return;
        }

        const casterToken = map.tokens.find((t) => t.id === casterTokenId);
        if (!casterToken) {
          socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: 'ไม่พบตัวละครผู้ร่ายบนกระดาน' });
          return;
        }

        const bp = resolveBlueprintForToken(casterToken);

        if (!socket.data.isGM && casterToken.characterId !== socket.data.characterId) {
          socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: 'คุณสั่งร่ายสกิลแทนตัวละครอื่นไม่ได้' });
          return;
        }

        if ((casterToken.hp ?? 0) <= 0) {
          socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
            message: `${casterToken.name} สิ้นชีพแล้ว ไม่สามารถออกแอ็กชันได้`,
          });
          return;
        }

        let ability = customAbility || null;
        if (!ability && bp) {
          ability = bp.abilities?.find((a) => a.id === abilityId) || null;
        }
        if (!ability) {
          socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: 'ไม่พบข้อมูลสกิลที่ต้องการใช้' });
          return;
        }

        const currentEntry = combat.order[combat.turnIndex];
        const isCasterTurn = currentEntry?.tokenId === casterToken.id;
        const casterEntry = combat.order.find((o) => o.tokenId === casterToken.id);
        const isReactionAbility = ability.category === 'reaction';

        if (!bypass) {
          const actionLock = (casterToken.statuses || []).find((s) => s.lockAction);
          if (actionLock) {
            socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
              message: `🚫 ${casterToken.name} ติดสถานะ "${actionLock.label}" ไม่สามารถโจมตีหรือใช้สกิลได้`,
            });
            return;
          }

          if (isReactionAbility) {
            if (casterEntry?.reactionUsed) {
              socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
                message: 'ใช้โควต้า Reaction ในรอบนี้ไปแล้ว (รีเซ็ตเมื่อถึงเทิร์นหน้า)',
              });
              return;
            }
          } else {
            if (!isCasterTurn) {
              socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
                message: socket.data.isGM
                  ? `ยังไม่ถึงเทิร์นของ ${casterToken.name} (เปิดปุ่ม "จัดฉาก Bypass" หากต้องการสั่งนอกเทิร์น)`
                  : 'ยังไม่ถึงเทิร์นของคุณ (นอกเทิร์นใช้ได้เฉพาะท่า Reaction เท่านั้น)',
              });
              return;
            }
            if (casterEntry?.actionUsed) {
              socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
                message: socket.data.isGM
                  ? `${casterToken.name} ใช้ Main Action ในเทิร์นนี้ไปแล้ว (เปิด Bypass หากบอสตีหลายครั้ง)`
                  : 'ใช้ Main Action ในเทิร์นนี้ไปแล้ว! กรุณาเดินต่อให้ครบระยะ หรือกด "จบเทิร์น"',
              });
              return;
            }
          }
        }

        const modifiersMap = await buildModifiersMapForTokens(map.tokens);
        const statModifiers = modifiersMap[casterToken.id] || {};
        if (!Array.isArray(map.zones)) map.zones = [];

        const result = resolveAbilityCast({
          casterToken,
          allTokens: map.tokens,
          targetTokenId,
          targetTile,
          ability,
          statModifiers,
          targetModifiersMap: modifiersMap,
          rollMode,
          ignoreRange: bypass,
          cols: map.cols || BOARD_CONFIG.DEFAULT_COLS,
          rows: map.rows || BOARD_CONFIG.DEFAULT_ROWS,
          zones: map.zones,
          activeTurnTokenId: currentEntry?.tokenId || '',
        });

        if (result.error) {
          socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: result.error });
          return;
        }

        if (casterEntry) {
          if (isReactionAbility) {
            casterEntry.reactionUsed = true;
          } else {
            casterEntry.actionUsed = true;
          }
        }

        // กรณีท่าขัดจังหวะหยุดเทิร์น (เช่น ตราตรึงห้วงดารา): ตัด Action และระยะเดินของเป้าหมายทันที
        if (ability.flags?.cancelTurn && targetTokenId) {
          const victimEntry = combat.order.find((o) => o.tokenId === targetTokenId);
          if (victimEntry && currentEntry?.tokenId === targetTokenId) {
            victimEntry.actionUsed = true;
            victimEntry.movementLeftFt = 0;
          }
        }

        appendLogs(combat, result.log);
        map.markModified('tokens');
        map.markModified('zones');
        combat.markModified('order');
        combat.markModified('logs');
        await Promise.all([map.save(), combat.save(), syncHeroStates(map.tokens)]);

        const sceneChannel = getSceneSocketRoom(code, map.sceneId);
        if (result.vfx) {
          io.to(sceneChannel).emit(SOCKET_EVENTS.COMBAT_VFX, result.vfx);
        }
        io.to(sceneChannel).emit(SOCKET_EVENTS.TOKEN_UPDATE, {
          tokens: map.tokens,
          zones: map.zones,
        });
        io.to(code).emit(SOCKET_EVENTS.COMBAT_STATE, combat.toObject());

        if (casterToken.role === 'monster') {
          const targetToken = map.tokens.find((t) => t.id === targetTokenId) || null;
          emitReactionPrompts(io, code, combat, map, {
            trigger: 'ON_ENEMY_ATTACK',
            actorToken: casterToken,
            targetToken,
          });
        }
      } catch (error) {
        console.error('COMBAT_CAST error:', error);
      } finally {
        roomActionLocks.delete(code);
      }
    }
  );

  // 8. ทอยสลัดสถานะให้หลุด
  socket.on(
    SOCKET_EVENTS.COMBAT_ESCAPE_ROLL,
    async ({ roomCode, tokenId, statusId, gmBypass = false }) => {
      const code = roomCode || socket.data.roomCode;
      if (!code || !tokenId || !statusId || roomActionLocks.has(code)) return;

      const bypass = Boolean(socket.data.isGM && gmBypass);
      roomActionLocks.add(code);

      try {
        const [map, combat] = await Promise.all([
          getActiveSceneDoc(code),
          getOrCreateCombat(code),
        ]);
        if (!map) return;

        const token = map.tokens.find((t) => t.id === tokenId);
        const status = token?.statuses?.find((s) => s.id === statusId);
        if (!token || !status) return;

        const currentEntry = combat.order?.[combat.turnIndex];
        const casterEntry = combat.order?.find((o) => o.tokenId === token.id);

        if (!socket.data.isGM && token.characterId !== socket.data.characterId) {
          return;
        }

        if (!bypass && combat.phase === 'active') {
          if (currentEntry?.tokenId !== token.id) {
            socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
              message: `ต้องรอถึงเทิร์นของ ${token.name} ก่อนจึงจะทอยสลัดหลุดได้`,
            });
            return;
          }
          if (casterEntry?.actionUsed) {
            socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
              message: `${token.name} ใช้ Main Action ในเทิร์นนี้ไปแล้ว ไม่สามารถทอยสลัดเพิ่มได้`,
            });
            return;
          }
        }

        const preSnap = {
          tokenId: token.id,
          hp: token.hp ?? 0,
          shield: token.shield ?? 0,
          statuses: (token.statuses || []).map((s) => ({ ...s })),
        };

        const modifiersMap = await buildModifiersMapForTokens([token]);
        const mods = modifiersMap[token.id] || {};
        const statKey = status.escapeStat || 'STR';
        const statTheme = getStatTheme(statKey);
        const rolled = rollD20({ mod: mods[statKey] || 0, statKey });
        const dc = status.dc || 12;
        const escaped = rolled.isNat20 || (!rolled.isNat1 && rolled.total >= dc);

        if (escaped) {
          token.statuses = token.statuses.filter((s) => s.id !== statusId);
        }
        if (casterEntry && combat.phase === 'active') {
          casterEntry.actionUsed = true;
        }

        const log = createLogEntry({
          type: 'escape',
          actorName: token.name,
          actorColor: statTheme.color,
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
        combat.markModified('order');
        combat.markModified('logs');
        await Promise.all([map.save(), combat.save()]);

        const sceneChannel = getSceneSocketRoom(code, map.sceneId);
        io.to(sceneChannel).emit(SOCKET_EVENTS.COMBAT_VFX, {
          id: crypto.randomUUID(),
          casterId: token.id,
          color: escaped ? '#6EE7B7' : '#FB7185',
          style: 'aura',
          sfx: escaped ? 'shield' : 'miss',
          missed: !escaped,
          center: { col: token.col, row: token.row },
          radiusFt: 0,
          preSnapshots: { casterMove: null, targets: [preSnap] },
          casterRoll: {
            base: rolled.chosen,
            rolls: rolled.rolls,
            mode: rolled.mode,
            mod: rolled.mod,
            total: rolled.total,
            statKey,
            statColor: statTheme.color,
            isNat20: rolled.isNat20,
            isNat1: rolled.isNat1,
            auto: false,
            outcome: rolled.isNat20
              ? 'crit'
              : rolled.isNat1
                ? 'fumble'
                : escaped
                  ? 'success'
                  : 'failed',
          },
          targets: [
            {
              tokenId: token.id,
              text: escaped ? 'ESCAPED!' : 'LOCKED!',
              color: escaped ? '#6EE7B7' : '#FB7185',
              kind: escaped ? 'heal' : 'miss',
            },
          ],
        });
        io.to(sceneChannel).emit(SOCKET_EVENTS.TOKEN_UPDATE, {
          tokens: map.tokens,
          zones: map.zones || [],
        });
        io.to(code).emit(SOCKET_EVENTS.COMBAT_STATE, combat.toObject());
      } catch (error) {
        console.error('COMBAT_ESCAPE_ROLL error:', error);
      } finally {
        roomActionLocks.delete(code);
      }
    }
  );

  // 9. เครื่องมือ GM ปรับค่าบน Token
  socket.on(
    SOCKET_EVENTS.COMBAT_GM_ADJUST,
    async ({ roomCode, tokenId, hpDelta = 0, energyDelta = 0, burstDelta = 0, addStatusId = '', clearStatuses = false }) => {
      const code = roomCode || socket.data.roomCode;
      if (!code || !tokenId || !socket.data.isGM) return;

      try {
        const [map, combat] = await Promise.all([
          getTargetSceneForSocket(socket, code),
          getOrCreateCombat(code),
        ]);
        if (!map) return;

        const token = map.tokens.find((t) => t.id === tokenId);
        if (!token) return;

        resolveBlueprintForToken(token);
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
          const isTokenOwnTurn =
            map.isActive &&
            combat.phase === 'active' &&
            combat.order?.[combat.turnIndex]?.tokenId === token.id;
          addStatusToToken(token, {
            id: addStatusId,
            durationTurns: 2,
            skipFirstEndTick: isTokenOwnTurn,
          });
          notes.push(`ติดสถานะ ${addStatusId}`);
        }

        if (clearStatuses) {
          token.statuses = [];
          token.shield = 0;
          token.shieldCharges = 0;
          notes.push('ล้างสถานะทั้งหมด');
        }

        if (notes.length > 0 && map.isActive) {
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
          combat.markModified('logs');
        }

        map.markModified('tokens');
        await Promise.all([map.save(), combat.save(), syncHeroStates(map.tokens)]);

        io.to(getSceneSocketRoom(code, map.sceneId)).emit(SOCKET_EVENTS.TOKEN_UPDATE, {
          tokens: map.tokens,
          zones: map.zones || [],
        });
        io.to(code).emit(SOCKET_EVENTS.COMBAT_STATE, combat.toObject());
      } catch (error) {
        console.error('COMBAT_GM_ADJUST error:', error);
      }
    }
  );

  // 10. GM กดตั้งแคมป์พักผ่อน (บนฉากหลัก)
  socket.on(SOCKET_EVENTS.COMBAT_REST, async ({ roomCode, restType = 'short' } = {}) => {
    const code = roomCode || socket.data.roomCode;
    if (!code || !socket.data.isGM) return;

    try {
      const [map, combat] = await Promise.all([
        getActiveSceneDoc(code),
        getOrCreateCombat(code),
      ]);
      if (!map) return;

      for (const token of map.tokens) {
        if (token.role !== 'hero') continue;
        const bp = resolveBlueprintForToken(token);
        token.energy = token.maxEnergy || bp?.resource?.max || 6;
        token.statuses = [];
        token.shield = 0;
        token.shieldCharges = 0;
        if (restType === 'long') {
          token.hp = token.maxHp;
        }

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
              : 'ฟื้นฟูพลังงานเต็ม และรีเซ็ตสกิลพักผ่อนระยะสั้นทั้งหมด',
        })
      );

      map.markModified('tokens');
      combat.markModified('logs');
      await Promise.all([map.save(), combat.save(), syncHeroStates(map.tokens)]);

      io.to(getSceneSocketRoom(code, map.sceneId)).emit(SOCKET_EVENTS.TOKEN_UPDATE, {
        tokens: map.tokens,
        zones: map.zones || [],
      });
      io.to(code).emit(SOCKET_EVENTS.COMBAT_STATE, combat.toObject());
    } catch (error) {
      console.error('COMBAT_REST error:', error);
    }
  });
}