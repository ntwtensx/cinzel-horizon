import {
  areTokensAllies,
  areTokensEnemies,
  getEffectiveTokenTeam,
  isTokenZoneAlly,
  normalizePvpMode,
} from '../../shared/gameRules.js';
import { computeStatusSaveDC, getEnemyStatusDef } from '../../shared/statusCatalog.js';
import crypto from 'node:crypto';
import { getCharacterBlueprint } from '../../shared/characters/index.js';
import { getStatusMeta } from '../../shared/statusEffects.js';
import { getStatTheme } from '../../shared/statTheme.js';
import {
  BOARD_CONFIG,
  canOccupyFootprint,
  findDashAdjacentTile,
  getFrontBox2x2Tiles,
  getGridDistanceFt,
  getLineBeamTiles,
  getTokenDistanceFt,
  getTokenOccupiedTiles,
  getTokenSpan,
  isInsideBoard,
  isWithinRadiusFt,
  stepAwayFromTile,
  stepTowardTile,
} from '../../shared/gameRules.js';
import { rollD20, rollFormula } from './diceEngine.js';

const SIGNATURE_ABILITY_IDS = new Set([
  // เดเมียน
  'vicious_chord',
  'symphony_of_healing',
  'ballad_of_valor',
  'melody_of_mesmerism',
  'epic_tale_of_resilience',
  'grand_finale',
  // นาเดีย
  'thorn_whip',
  'natures_wrath',
  'vine_ensnarement',
  'sylvan_shield',
  'blossom_of_benevolence',
  'wrath_of_the_ancient_tree',
  // เมเปิ้ล
  'razor_dash',
  'vanish_strike',
  'shadow_evasion',
  'blink_step',
  'phantom_eclipse',
  // เอลรันโด
  'luminous_bolt',
  'forked_lightning',
  'lightning_shackles',
  'wrath_of_lightning',
  'cataclysmic_horizon',
  // เอลิเซีย
  'starfall_bolts',
  'celestial_aegis_dome',
  'supernova_detonation',
  'starlight_mend',
  'astral_stasis',
  'astral_dragons_breath',
  // มอนสเตอร์
  'monster_strike',
  'monster_blast',
]);

const CHANNEL_INTERRUPT_STATUS_IDS = new Set([
  'stunned',
  'mesmerized',
  'incapacitated',
  'paralyzed',
  'astral_stasis',
]);

const SHADOW_EVADE_STATUS_IDS = new Set(['shadow_evasion', 'evading']);
const CHARM_MESMER_STATUS_IDS = new Set(['mesmerized', 'charmed', 'asleep']);

function hasRacialTrait(token, traitId) {
  if (!token?.characterId) return false;
  const bp = getCharacterBlueprint(token.characterId);
  return Boolean(bp?.race?.traits?.some((t) => t.id === traitId));
}

function cloneTokenSnapshot(token, includePosition = true) {
  const snap = {
    tokenId: token.id,
    hp: token.hp ?? 0,
    shield: token.shield ?? 0,
    statuses: (token.statuses || []).map((s) => ({ ...s })),
  };
  if (includePosition) {
    snap.col = token.col;
    snap.row = token.row;
  }
  return snap;
}

export function clearTokenShield(token) {
  if (!token) return;
  token.shield = 0;
  token.shieldCharges = 0;
  token.shieldSourceTokenId = '';
  token.shieldRemainingTurns = 0;
  token.shieldUntilCasterNextTurn = false;
  token.shieldSkipFirstEndTick = false;
  token.shieldBreakOnHit = false;
  token.channelShieldActive = false;
}

export function clearAllCombatStatusesAndShields(tokens = []) {
  for (const token of tokens || []) {
    token.statuses = [];
    clearTokenShield(token);
    token.lastHeroHitRound = 0;
  }
}

export function cleanupRemovedTokenEffects(removedTokenId, tokens = [], zones = []) {
  if (!removedTokenId) return;
  for (const t of tokens || []) {
    if (Array.isArray(t.statuses)) {
      t.statuses = t.statuses.filter(
        (st) =>
          !(
            st.sourceTokenId === removedTokenId &&
            (st.untilCasterNextTurn || st.linkedToChanneling)
          )
      );
    }
    if (
      (t.shield || 0) > 0 &&
      t.shieldSourceTokenId === removedTokenId &&
      (t.shieldUntilCasterNextTurn || t.channelShieldActive)
    ) {
      clearTokenShield(t);
    }
  }
  if (Array.isArray(zones)) {
    for (let i = zones.length - 1; i >= 0; i--) {
      if (zones[i].casterTokenId === removedTokenId) {
        zones.splice(i, 1);
      }
    }
  }
}

export function createLogEntry(payload) {
  return {
    id: crypto.randomUUID(),
    type: payload.type || 'system',
    actorName: payload.actorName || 'ระบบ',
    actorColor: payload.actorColor || '#F2C679',
    title: payload.title || '',
    detail: payload.detail || '',
    total: payload.total ?? null,
    isNat20: Boolean(payload.isNat20),
    isNat1: Boolean(payload.isNat1),
    createdAt: new Date(),
  };
}

export function appendLogs(combatDoc, newEntries) {
  const entries = Array.isArray(newEntries) ? newEntries : [newEntries];
  combatDoc.logs = [...(combatDoc.logs || []), ...entries].slice(-40);
}

function resolveAbilityPresentation(ability) {
  if (ability?.vfxStyle) {
    return {
      style: ability.vfxStyle,
      sfx: ability.sfx || ability.vfxStyle,
    };
  }
  const id = ability?.id || '';
  if (SIGNATURE_ABILITY_IDS.has(id)) {
    return { style: id, sfx: id };
  }

  const shape = ability?.targeting?.shape || 'single';
  const effType = ability?.roll?.effectType || '';
  const cat = ability?.category || 'skill';

  if (cat === 'burst') return { style: 'grand_finale', sfx: 'burst' };
  if (effType === 'heal' || effType === 'heal_and_push') {
    return { style: 'blossom_of_benevolence', sfx: 'heal' };
  }
  if (effType === 'shield' || effType === 'aegis_dome') {
    return { style: 'sylvan_shield', sfx: 'shield' };
  }
  if (shape === 'chain') return { style: 'forked_lightning', sfx: 'lightning' };
  if (shape === 'tile') return { style: 'blink_step', sfx: 'warp' };
  if (shape === 'self_aura' || shape === 'circle') {
    return { style: 'ballad_of_valor', sfx: 'magic' };
  }
  return { style: 'natures_wrath', sfx: 'magic' };
}

export function createPendingInitiativeOrder(tokens = []) {
  return tokens
    .filter((t) => t.role !== 'npc' && (t.hp ?? 0) > 0)
    .map((token) => {
      const speedFt = Number(token.speedFt || BOARD_CONFIG.DEFAULT_SPEED_FT);
      const bp = token.characterId ? getCharacterBlueprint(token.characterId) : null;
      const racialInit = Number(bp?.combatBase?.initiativeBonus || 0);
      const baseDex = Number(token.dexMod || 0);
      return {
        tokenId: token.id,
        characterId: token.characterId || '',
        name: token.name,
        icon: token.icon || '⚔️',
        color: token.color || '#F2C679',
        role: token.role,
        rolled: false,
        roll: 0,
        dexMod: baseDex + racialInit,
        total: 0,
        actionUsed: false,
        reactionUsed: false,
        movementLeftFt: speedFt,
        maxMovementFt: speedFt,
      };
    });
}

export function sortInitiativeOrder(order = []) {
  return [...order].sort((a, b) => {
    if (b.total !== a.total) return b.total - a.total;
    if (b.dexMod !== a.dexMod) return b.dexMod - a.dexMod;
    return a.role === 'hero' ? -1 : 1;
  });
}

function clearLinkedChannelEffects(casterTokenId, allTokens = []) {
  const removed = [];
  for (const t of allTokens || []) {
    if (Array.isArray(t.statuses) && t.statuses.length > 0) {
      t.statuses = t.statuses.filter((st) => {
        if (st.linkedToChanneling && st.sourceTokenId === casterTokenId) {
          removed.push(`${st.label || getStatusMeta(st.id).name} (${t.name})`);
          return false;
        }
        return true;
      });
    }
    if (
      t.channelShieldActive &&
      (!t.shieldSourceTokenId || t.shieldSourceTokenId === casterTokenId)
    ) {
      clearTokenShield(t);
      removed.push(`โล่ร่ายค้าง (${t.name})`);
    }
  }
  return removed;
}

// ตรวจว่าเป้าหมายติดสถานะเถาวัลย์พันธนาการของนาเดียอยู่หรือไม่
export function isTargetNadiaEnsnared(target, allTokens = []) {
  if (!target || !Array.isArray(target.statuses)) return false;
  return target.statuses.some((st) => {
    if (st.id !== 'ensnared') return false;
    if (st.nadiaEnsnare || st.sourceCharacterId === 'nadia') return true;
    if (st.sourceTokenId && Array.isArray(allTokens)) {
      return allTokens.some((t) => t.id === st.sourceTokenId && t.characterId === 'nadia');
    }
    return false;
  });
}

// ยกเลิกม่านดารากาลพิทักษ์ (Celestial Aegis Dome) และปลดสถานะโฟกัสของเอลิเซียทันทีเมื่อเดิน โจมตี หรือทำแอคชั่นอื่น
export function breakAegisDomeFocus(casterToken, zones = [], reason = 'หลุดโฟกัส') {
  if (!casterToken) return { broken: false, removedDomeNames: [], reason };
  const removedDomeNames = [];

  if (Array.isArray(zones)) {
    for (let i = zones.length - 1; i >= 0; i--) {
      const z = zones[i];
      if (z.zoneType === 'aegis_dome' && z.casterTokenId === casterToken.id) {
        removedDomeNames.push(z.name || 'ม่านดารากาลพิทักษ์');
        zones.splice(i, 1);
      }
    }
  }

  let hadFocusStatus = false;
  if (Array.isArray(casterToken.statuses) && casterToken.statuses.length > 0) {
    const beforeLen = casterToken.statuses.length;
    casterToken.statuses = casterToken.statuses.filter((s) => s.id !== 'aegis_focus');
    hadFocusStatus = casterToken.statuses.length < beforeLen;
  }

  return {
    broken: removedDomeNames.length > 0 || hadFocusStatus,
    removedDomeNames:
      removedDomeNames.length > 0 ? removedDomeNames : hadFocusStatus ? ['ม่านดารากาลพิทักษ์'] : [],
    reason,
  };
}

// ขยับศูนย์กลางอาณาเขตแบบ followCaster (เช่น อัสนีบาตทลายนภาของเอลรันโด) ให้เลื่อนตามตำแหน่งผู้ร่าย
export function syncFollowingZonesForTokens(zones = [], allTokens = []) {
  if (!Array.isArray(zones) || zones.length === 0 || !Array.isArray(allTokens)) {
    return { moved: false };
  }
  let moved = false;
  for (const z of zones) {
    const isFollower = Boolean(z.followCaster || z.abilityId === 'cataclysmic_horizon');
    if (!isFollower || !z.casterTokenId) continue;
    const owner = allTokens.find((t) => t.id === z.casterTokenId);
    if (!owner) continue;
    const nextCol = Math.round(owner.col);
    const nextRow = Math.round(owner.row);
    if (Math.round(z.col) !== nextCol || Math.round(z.row) !== nextRow) {
      z.col = nextCol;
      z.row = nextRow;
      moved = true;
    }
  }
  return { moved };
}

// ซิงค์ลบโดมโฟกัสที่ผู้ร่ายสิ้นชีพ โดน CC หนัก หรือไม่มีสถานะโฟกัสแล้ว
export function pruneBrokenFocusDomes(zones = [], allTokens = [], logs = null) {
  if (!Array.isArray(zones) || zones.length === 0) return [];
  const removed = [];
  for (let i = zones.length - 1; i >= 0; i--) {
    const z = zones[i];
    if (z.zoneType !== 'aegis_dome') continue;
    const owner = (allTokens || []).find((t) => t.id === z.casterTokenId);
    const ownerAlive = Boolean(owner && (owner.hp ?? 0) > 0);
    const ownerIncapacitated = Boolean(
      owner && (owner.statuses || []).some((s) => CHANNEL_INTERRUPT_STATUS_IDS.has(s.id))
    );
    const ownerHasFocus = Boolean(
      !z.requiresFocus || (owner?.statuses || []).some((s) => s.id === 'aegis_focus')
    );

    if (!ownerAlive || ownerIncapacitated || !ownerHasFocus) {
      zones.splice(i, 1);
      if (owner && Array.isArray(owner.statuses)) {
        owner.statuses = owner.statuses.filter((s) => s.id !== 'aegis_focus');
      }
      const msg = `${z.name || 'ม่านดารากาลพิทักษ์'} (${owner?.name || 'ผู้ร่าย'})`;
      removed.push(msg);
      if (Array.isArray(logs)) {
        logs.push(
          createLogEntry({
            type: 'system',
            actorName: owner?.name || '',
            actorColor: z.color || '#3BAD82',
            title: `🛡️ ${z.name || 'ม่านดารากาลพิทักษ์'} สลายลง!`,
            detail: !ownerAlive
              ? 'ผู้ร่ายสิ้นชีพ โล่โฟกัสจึงหายไป'
              : 'ผู้ร่ายหลุดโฟกัส โล่คุ้มกันถูกยกเลิกทันที',
          })
        );
      }
    }
  }
  return removed;
}

// ปลดสถานะ Channeling บนผู้ร่าย พร้อมล้างบัฟเพื่อนและดีบัฟศัตรูที่ผูกกับผู้ร่ายทั้งหมด
export function interruptChannelingIfNeeded(token, reason = 'ถูกขัดจังหวะ', allTokens = []) {
  if (!token || !Array.isArray(token.statuses) || token.statuses.length === 0) {
    return { interrupted: false, removedLabels: [] };
  }

  const hadChanneling = token.statuses.some((s) => s.id === 'channeling');
  if (!hadChanneling) {
    return { interrupted: false, removedLabels: [] };
  }

  const removedLabels = [];
  token.statuses = token.statuses.filter((st) => {
    if (st.id === 'channeling') {
      removedLabels.push(st.label || 'บรรเลงต่อเนื่อง');
      return false;
    }
    if (st.linkedToChanneling && (!st.sourceTokenId || st.sourceTokenId === token.id)) {
      removedLabels.push(st.label || getStatusMeta(st.id).name);
      return false;
    }
    return true;
  });

  const scope = Array.isArray(allTokens) && allTokens.length > 0 ? allTokens : [token];
  const linkedRemoved = clearLinkedChannelEffects(token.id, scope);
  for (const lbl of linkedRemoved) {
    if (!removedLabels.includes(lbl)) removedLabels.push(lbl);
  }

  return {
    interrupted: removedLabels.length > 0,
    removedLabels,
    reason,
  };
}

function tryConsumeShadowEvasion(target, incomingDamage) {
  if (!target || incomingDamage <= 0 || !Array.isArray(target.statuses)) {
    return false;
  }

  const evadeIdx = target.statuses.findIndex((st) => SHADOW_EVADE_STATUS_IDS.has(st.id));
  if (evadeIdx === -1) return false;

  target.statuses.splice(evadeIdx, 1);
  return true;
}

function resolveVanishFollowupBonus(casterToken, ability, statModifiers, isCrit, allyTriggered = false) {
  const hasStealth = (casterToken.statuses || []).some((s) => s.id === 'stealth');
  if (!hasStealth && !allyTriggered) return { bonusTotal: 0, breakdown: '', source: '' };

  const formula = ability?.flags?.vanishFollowupDice || '1d6';
  const bonusRoll = rollFormula(formula, statModifiers);
  const baseVal = Math.max(1, bonusRoll.total);
  const bonusTotal = isCrit ? baseVal * 2 : baseVal;
  return {
    bonusTotal,
    breakdown: `${bonusRoll.breakdown}${isCrit ? '×2 (CRIT)' : ''}`,
    source: hasStealth && allyTriggered ? 'เร้นเงา+ประสาน' : hasStealth ? 'เร้นเงา' : 'ประสานตามเพื่อน',
  };
}

export function applyDamageToToken(token, rawDamage, opts = {}) {
  const { allTokens = [], damageType = '', skipShadowEvasion = false } = opts;
  let incoming = Math.max(0, Math.round(Number(rawDamage) || 0));

  // โลหิตเพลิงนรก (Tiefling / เดเมียน): ลดดาเมจธาตุไฟ 50%
  let resistedFire = false;
  if (damageType === 'fire' && incoming > 0 && hasRacialTrait(token, 'hellish_resistance')) {
    incoming = Math.max(1, Math.floor(incoming / 2));
    resistedFire = true;
  }

  if (!skipShadowEvasion && tryConsumeShadowEvasion(token, incoming)) {
    return {
      finalDamage: 0,
      absorbed: 0,
      shieldBroken: false,
      wokeUpNames: [],
      evadedByShadow: true,
      channelInterrupted: false,
      resistedFire,
    };
  }

  let absorbed = 0;
  let shieldBroken = false;

  if ((token.shield || 0) > 0 && incoming > 0) {
    absorbed = Math.min(token.shield, incoming);
    if (token.shieldBreakOnHit || token.shieldCharges === 1) {
      clearTokenShield(token);
      shieldBroken = true;
    } else if ((token.shieldCharges || 0) > 1) {
      token.shieldCharges -= 1;
      token.shield = Math.max(0, token.shield - absorbed);
      if (token.shield === 0) {
        clearTokenShield(token);
        shieldBroken = true;
      }
    } else {
      token.shield = Math.max(0, token.shield - absorbed);
      if (token.shield === 0) {
        clearTokenShield(token);
        shieldBroken = true;
      }
    }
  }

  const finalDamage = Math.max(0, incoming - absorbed);
  token.hp = Math.max(0, (token.hp ?? 0) - finalDamage);

  if (finalDamage > 0 && token.role === 'hero') {
    token.burstGauge = Math.min(100, (token.burstGauge || 0) + 10);
  }

  const wokeUpNames = [];
  if (finalDamage > 0 && Array.isArray(token.statuses) && token.statuses.length > 0) {
    token.statuses = token.statuses.filter((st) => {
      if (st.breakOnDamage) {
        wokeUpNames.push(st.label || getStatusMeta(st.id).name);
        return false;
      }
      return true;
    });
  }

  let channelInterrupted = false;
  if (finalDamage > 0) {
    const chRes = interruptChannelingIfNeeded(token, 'โดนดาเมจขัดจังหวะ', allTokens);
    if (chRes.interrupted) {
      channelInterrupted = true;
      wokeUpNames.push(...chRes.removedLabels);
    }
  }

  return {
    finalDamage,
    absorbed,
    shieldBroken,
    wokeUpNames,
    evadedByShadow: false,
    channelInterrupted,
    resistedFire,
  };
}

export function applyHealToToken(token, amount) {
  const before = token.hp ?? 0;
  const maxHp = token.maxHp ?? before;
  token.hp = Math.min(maxHp, before + Math.max(0, Math.round(Number(amount) || 0)));
  return token.hp - before;
}

function getEffectiveTargetAc(token) {
  const baseAc = Number(token?.ac || 12);
  const penalty = (token?.statuses || []).reduce(
    (sum, st) => sum + Number(st.acPenalty ?? getEnemyStatusDef(st.id)?.acPenalty ?? 0),
    0
  );
  return Math.max(1, baseAc - penalty);
}

function resolveAutoStatusSave({
  casterToken,
  target,
  onHitStatus,
  casterStatMod = 0,
  overrideDc = 0,
  targetMods = {},
  isTargetOwnTurn = false,
  allTokens = [],
  details = [],
  vfxTargets = [],
}) {
  if (!onHitStatus?.id || !target || (target.hp ?? 0) <= 0) {
    return { triggered: false, saved: false, applied: false };
  }
  const def = getEnemyStatusDef(onHitStatus.id);
  if (!def) return { triggered: false, saved: false, applied: false };

  if (def.id === 'stunned' && (target.statuses || []).some((s) => s.id === 'stunned')) {
    details.push(`${target.name} ติดสตันอยู่แล้ว (ไม่ทบซ้ำ)`);
    return { triggered: false, saved: false, applied: false };
  }

  const dc = overrideDc >= 8 ? Math.min(20, Math.round(overrideDc)) : computeStatusSaveDC(onHitStatus, casterStatMod);
  const saveStat = def.saveStat || 'CON';
  const saveMod = Number(targetMods?.[saveStat] ?? (saveStat === "DEX" ? target.dexMod : 0) ?? 0);
  const saveRoll = rollD20({ mod: saveMod, mode: 'normal', statKey: saveStat });
  const saved = saveRoll.isNat20 || (!saveRoll.isNat1 && saveRoll.total >= dc);

  if (saved) {
    details.push(`🛡️ ${target.name} ทอย ${saveStat} Save (${saveRoll.breakdown} vs DC ${dc}) ต้าน${def.label}ได้`);
    vfxTargets.push({
      tokenId: target.id,
      text: `${saveStat} SAVE ${saveRoll.total}`,
      color: '#93C5FD',
      kind: 'status',
    });
    return { triggered: true, saved: true, applied: false };
  }

  const dur = Math.max(1, Math.min(def.maxDuration || 4, Number(onHitStatus.durationTurns || def.defaultDuration || 1)));
  addStatusToToken(
    target,
    {
      id: def.id,
      label: def.label,
      icon: def.icon,
      color: def.color,
      durationTurns: dur,
      sourceTokenId: casterToken?.id || '',
      skipFirstEndTick: Boolean(isTargetOwnTurn),
      dc,
      escapeStat: saveStat,
      lockMove: def.lockMove,
      lockAction: def.lockAction,
      attackDisadvantage: def.attackDisadvantage,
      acPenalty: def.acPenalty,
      dotDice: def.hasDot ? onHitStatus.dotDice || def.defaultDotDice : '',
    },
    allTokens
  );
  details.push(`${def.icon} ${target.name} ทอย ${saveStat} Save (${saveRoll.breakdown} vs DC ${dc}) ไม่ผ่าน → ติด${def.label} ${dur} เทิร์น`);
  vfxTargets.push({
    tokenId: target.id,
    text: `${def.icon} ${def.label} (${saveStat} ${saveRoll.total})`,
    color: def.color,
    kind: 'status',
  });
  return { triggered: true, saved: false, applied: true };
}

export function addStatusToToken(token, statusPayload, allTokens = []) {
  const meta = getStatusMeta(statusPayload.id);
  const enemyDef = getEnemyStatusDef(statusPayload.id);
  const turns = statusPayload.durationTurns ?? statusPayload.remainingTurns ?? enemyDef?.defaultDuration ?? 1;

  const nextStatus = {
    id: statusPayload.id,
    label: statusPayload.label || enemyDef?.label || meta.name,
    icon: statusPayload.icon || enemyDef?.icon || meta.icon,
    color: statusPayload.color || enemyDef?.color || meta.color,
    remainingTurns: turns,
    skipFirstEndTick: Boolean(statusPayload.skipFirstEndTick),
    sourceTokenId: statusPayload.sourceTokenId || '',
    untilCasterNextTurn: Boolean(statusPayload.untilCasterNextTurn),
    linkedToChanneling: Boolean(statusPayload.linkedToChanneling),
    dc: statusPayload.dc ?? 12,
    escapeStat: statusPayload.escapeStat || enemyDef?.saveStat || meta.escapeStat || '',
    lockMove: statusPayload.lockMove ?? Boolean(enemyDef?.lockMove ?? meta.lockMove),
    lockAction: statusPayload.lockAction ?? Boolean(enemyDef?.lockAction ?? meta.lockAction),
    breakOnDamage: statusPayload.breakOnDamage ?? Boolean(meta.breakOnDamage),
    dotDice: statusPayload.dotDice || enemyDef?.defaultDotDice || meta.dotDice || '',
    attackDisadvantage: statusPayload.attackDisadvantage ?? Boolean(enemyDef?.attackDisadvantage),
    acPenalty: statusPayload.acPenalty ?? Number(enemyDef?.acPenalty || 0),
    persistent: Boolean(statusPayload.persistent),
    sourceCharacterId:
      statusPayload.sourceCharacterId ||
      (allTokens || []).find((t) => t.id === statusPayload.sourceTokenId)?.characterId ||
      '',
    nadiaEnsnare: Boolean(
      statusPayload.nadiaEnsnare ||
        (statusPayload.id === 'ensnared' &&
          (statusPayload.sourceCharacterId === 'nadia' ||
            (allTokens || []).some((t) => t.id === statusPayload.sourceTokenId && t.characterId === 'nadia')))
    ),
  };

  token.statuses = [
    ...(token.statuses || []).filter((s) => s.id !== nextStatus.id),
    nextStatus,
  ];

  if (CHANNEL_INTERRUPT_STATUS_IDS.has(nextStatus.id)) {
    interruptChannelingIfNeeded(token, `ติดสถานะ ${nextStatus.label}`, allTokens);
  }
}

function tickCasterZones(zones, casterTokenId, logs) {
  if (!Array.isArray(zones) || zones.length === 0) return;
  for (let i = zones.length - 1; i >= 0; i--) {
    const z = zones[i];
    if (z.casterTokenId !== casterTokenId) continue;
    if (z.persistent || z.zoneType === 'aegis_dome') continue;

    z.remainingTurns = (z.remainingTurns ?? 1) - 1;
    if (z.remainingTurns <= 0) {
      logs.push(
        createLogEntry({
          type: 'system',
          title: `🌫️ อาณาเขต ${z.icon} ${z.name} สลายไปแล้ว`,
          detail: 'ครบระยะเวลาของพื้นที่อาณาเขตบนกระดาน',
        })
      );
      zones.splice(i, 1);
    }
  }
}

export function advanceCombatTurn(combatDoc, tokens, zones = [], modifiersMap = {}) {
  const pvpMode = normalizePvpMode(combatDoc?.pvpMode);
  const logs = [];
  const vfxEvents = [];
  if (!combatDoc.order || combatDoc.order.length === 0) {
    return { activeEntry: null, logs, vfxEvents };
  }

  // 1. จบเทิร์นของคนก่อนหน้า: ลดอายุสถานะ + ลดอายุโล่แบบนับเทิร์น + ล้างบัฟที่ผูกกับการร่ายหาก channeling หมดอายุ
  const finishingEntry = combatDoc.order[combatDoc.turnIndex];
  if (finishingEntry) {
    const finishingToken = tokens.find((t) => t.id === finishingEntry.tokenId);
    if (finishingToken) {
      const expiredNames = [];
      let channelingExpired = false;

      if (Array.isArray(finishingToken.statuses) && finishingToken.statuses.length > 0) {
        finishingToken.statuses = finishingToken.statuses.filter((st) => {
          if (st.untilCasterNextTurn || st.persistent) return true;
          if (st.skipFirstEndTick) {
            st.skipFirstEndTick = false;
            return true;
          }
          st.remainingTurns = (st.remainingTurns ?? 1) - 1;
          if (st.remainingTurns <= 0) {
            expiredNames.push(`${st.icon || '✦'} ${st.label}`);
            if (st.id === 'channeling') channelingExpired = true;
            return false;
          }
          return true;
        });
      }

      if (channelingExpired) {
        const linkedRemoved = clearLinkedChannelEffects(finishingToken.id, tokens);
        expiredNames.push(...linkedRemoved);
      }

      if ((finishingToken.shield || 0) > 0 && !finishingToken.shieldUntilCasterNextTurn) {
        if (finishingToken.shieldSkipFirstEndTick) {
          finishingToken.shieldSkipFirstEndTick = false;
        } else {
          finishingToken.shieldRemainingTurns = (finishingToken.shieldRemainingTurns || 1) - 1;
          if (finishingToken.shieldRemainingTurns <= 0) {
            clearTokenShield(finishingToken);
            expiredNames.push('🛡️ โล่ป้องกัน');
          }
        }
      }

      // ฮอตบัฟนาเดีย: หากจบเทิร์นแล้วยังอยู่ในวงอาณาเขตมหาพฤกษา (เช่น สลัดหลุดแล้วแต่ไม่เดินออก) เถาวัลย์จะขึ้นมารัดใหม่ทันที
      if (
        (finishingToken.hp ?? 0) > 0 &&
        finishingToken.role !== 'npc' &&
        Array.isArray(zones) &&
        zones.length > 0
      ) {
        const alreadyEnsnared = (finishingToken.statuses || []).some((s) => s.id === 'ensnared');
        if (!alreadyEnsnared) {
          const ensnareZone = zones.find(
            (z) =>
              z.ensnareEnemies &&
              !isTokenZoneAlly(finishingToken, z, pvpMode) &&
              getTokenOccupiedTiles(finishingToken).some((cell) =>
                isWithinRadiusFt(z.col, z.row, cell.col, cell.row, z.radiusFt)
              )
          );
          if (ensnareZone) {
            const ownerCharId =
              tokens.find((t) => t.id === ensnareZone.casterTokenId)?.characterId || 'nadia';
            addStatusToToken(
              finishingToken,
              {
                id: 'ensnared',
                durationTurns: 999,
                persistent: true,
                sourceTokenId: ensnareZone.casterTokenId,
                sourceCharacterId: ownerCharId,
                nadiaEnsnare: ownerCharId === 'nadia',
                dc: ensnareZone.dc || 14,
                escapeStat: 'STR',
              },
              tokens
            );
            logs.push(
              createLogEntry({
                type: 'cast',
                actorName: finishingToken.name,
                actorColor: ensnareZone.color || '#10B981',
                title: `🌿 รากไม้อาณาเขต ${ensnareZone.name} พุ่งรัด ${finishingToken.name} ซ้ำ!`,
                detail: 'จบเทิร์นโดยไม่ออกจากวงอาณาเขต — ติดเถาวัลย์พันธนาการใหม่ทันที (สลัดหลุดด้วย 1D20+STR)',
              })
            );
            vfxEvents.push({
              id: crypto.randomUUID(),
              casterId: finishingToken.id,
              color: '#10B981',
              style: 'vine_ensnarement',
              sfx: 'vine_ensnarement',
              center: { col: finishingToken.col, row: finishingToken.row },
              path: [{ tokenId: finishingToken.id, col: finishingToken.col, row: finishingToken.row }],
              radiusFt: 0,
              casterRoll: null,
              targets: [{ tokenId: finishingToken.id, text: '🌿 รัดซ้ำ!', color: '#34D399', kind: 'status' }],
            });
          }
        }
      }

      if (expiredNames.length > 0) {
        logs.push(
          createLogEntry({
            type: 'system',
            actorName: finishingToken.name,
            actorColor: finishingToken.color,
            title: `⏳ สถานะหมดอายุบนตัว ${finishingToken.name}`,
            detail: expiredNames.join(', '),
          })
        );
      }
    }
  }

  const totalSlots = combatDoc.order.length;
  let nextIndex = combatDoc.turnIndex;
  let activeEntry = null;

  for (let step = 0; step < totalSlots * 2; step++) {
    nextIndex += 1;
    if (nextIndex >= totalSlots) {
      nextIndex = 0;
      combatDoc.round = (combatDoc.round || 1) + 1;
      logs.push(
        createLogEntry({
          type: 'turn',
          title: `🔔 เริ่มรอบที่ ${combatDoc.round}`,
          detail: 'รีเซ็ตลำดับเทิร์นการต่อสู้ใหม่ทั้งหมด',
        })
      );
    }

    const candidate = combatDoc.order[nextIndex];
    const candidateToken = tokens.find((t) => t.id === candidate.tokenId);

    // ปลดสถานะและโล่แบบ untilCasterNextTurn ของผู้ร่ายรายนี้เมื่อวนกลับมาถึงเทิร์นผู้ร่าย
    const expiredShieldOwners = [];
    for (const t of tokens) {
      if (Array.isArray(t.statuses)) {
        t.statuses = t.statuses.filter(
          (st) => !(st.untilCasterNextTurn && st.sourceTokenId === candidate.tokenId)
        );
      }
      if ((t.shield || 0) > 0 && t.shieldUntilCasterNextTurn && t.shieldSourceTokenId === candidate.tokenId) {
        clearTokenShield(t);
        expiredShieldOwners.push(t.name);
      }
    }
    if (expiredShieldOwners.length > 0) {
      logs.push(
        createLogEntry({
          type: 'system',
          actorName: candidate.name,
          actorColor: candidate.color,
          title: `🛡️ โล่ของ ${candidate.name} สลายเมื่อครบเทิร์น`,
          detail: expiredShieldOwners.join(', '),
        })
      );
    }

    tickCasterZones(zones, candidate.tokenId, logs);
    pruneBrokenFocusDomes(zones, tokens, logs);

    if (!candidateToken || (candidateToken.hp ?? 0) <= 0) continue;

    // ผลของพื้นอาณาเขตค้างบนแมพต้นเทิร์น
    if (Array.isArray(zones) && zones.length > 0) {
      for (const z of zones) {
        if (z.zoneType === 'aegis_dome') continue;
        if ((candidateToken.hp ?? 0) <= 0) break;
        const inZone = getTokenOccupiedTiles(candidateToken).some((cell) =>
          isWithinRadiusFt(z.col, z.row, cell.col, cell.row, z.radiusFt)
        );
        if (!inZone) continue;

        const isAlly = isTokenZoneAlly(candidateToken, z, pvpMode);
        if (isAlly && z.healAlliesDice) {
          const preSnap = cloneTokenSnapshot(candidateToken);
          const healRoll = rollFormula(z.healAlliesDice);
          const healed = applyHealToToken(candidateToken, Math.max(1, healRoll.total));
          if (healed > 0) {
            logs.push(
              createLogEntry({
                type: 'cast',
                actorName: candidateToken.name,
                actorColor: z.color,
                title: `${z.icon} อาณาเขต ${z.name} ฟื้นฟู +${healed} HP`,
                detail: `ทอย ${healRoll.breakdown} (HP ${candidateToken.hp}/${candidateToken.maxHp})`,
                total: healed,
              })
            );
            vfxEvents.push({
              id: crypto.randomUUID(),
              casterId: candidateToken.id,
              color: z.color,
              style: 'blossom_of_benevolence',
              sfx: 'blossom_of_benevolence',
              center: { col: candidateToken.col, row: candidateToken.row },
              radiusFt: 1,
              casterRoll: { base: healRoll.total, mod: 0, total: healRoll.total, auto: true, outcome: 'auto' },
              preSnapshots: { casterMove: null, targets: [preSnap] },
              targets: [{ tokenId: candidateToken.id, text: `${z.icon} +${healed} HP`, color: '#6EE7B7', kind: 'heal' }],
            });
          }
        } else if (!isAlly && candidateToken.role !== 'npc') {
          if (z.damageEnemiesDice) {
            const preSnap = cloneTokenSnapshot(candidateToken);
            const zDmg = rollFormula(z.damageEnemiesDice);
            const dmgRes = applyDamageToToken(candidateToken, Math.max(1, zDmg.total), { allTokens: tokens });
            if (dmgRes.evadedByShadow) {
              logs.push(
                createLogEntry({
                  type: 'cast',
                  actorName: candidateToken.name,
                  actorColor: '#90C4DA',
                  title: `🌑 ${candidateToken.name} ลบล้างดาเมจอาณาเขต ${z.icon} ${z.name}!`,
                  detail: 'ใช้สถานะเงาหลบหลีกสลายดาเมจเป็น 0',
                })
              );
              vfxEvents.push({
                id: crypto.randomUUID(),
                casterId: candidateToken.id,
                color: '#90C4DA',
                style: 'shadow_evasion',
                sfx: 'shadow_evasion',
                center: { col: candidateToken.col, row: candidateToken.row },
                radiusFt: 1,
                casterRoll: null,
                preSnapshots: { casterMove: null, targets: [preSnap] },
                targets: [{ tokenId: candidateToken.id, text: 'EVADED!', color: '#CFF0FE', kind: 'shield' }],
              });
            } else {
              const zoneSaveDetails = [];
              const zoneSaveVfx = [];
              if (z.zoneType === 'hazard' && z.onHitStatus?.id && (candidateToken.hp ?? 0) > 0) {
                const zoneTargetMods = modifiersMap?.[candidateToken.id] || {
                  STR: Number(candidateToken.statMods?.STR ?? 0),
                  DEX: Number(candidateToken.statMods?.DEX ?? candidateToken.dexMod ?? 0),
                  CON: Number(candidateToken.statMods?.CON ?? 0),
                  INT: Number(candidateToken.statMods?.INT ?? 0),
                  WIS: Number(candidateToken.statMods?.WIS ?? 0),
                  CHA: Number(candidateToken.statMods?.CHA ?? 0),
                };
                resolveAutoStatusSave({
                  casterToken: tokens.find((t) => t.id === z.casterTokenId) || null,
                  target: candidateToken,
                  onHitStatus: z.onHitStatus,
                  overrideDc: Number(z.dc || 12),
                  targetMods: zoneTargetMods,
                  isTargetOwnTurn: false,
                  allTokens: tokens,
                  details: zoneSaveDetails,
                  vfxTargets: zoneSaveVfx,
                });
              }
              const zoneDetailParts = [
                `ทอย ${zDmg.breakdown} (เหลือ HP ${candidateToken.hp}/${candidateToken.maxHp})${dmgRes.channelInterrupted ? ' · 🎼 ขัดจังหวะการร่าย!' : ''}`,
                ...zoneSaveDetails,
              ];
              logs.push(
                createLogEntry({
                  type: 'cast',
                  actorName: candidateToken.name,
                  actorColor: z.color,
                  title: `${z.icon} อาณาเขต ${z.name} ทำงาน -${dmgRes.finalDamage} HP`,
                  detail: zoneDetailParts.join(' · '),
                  total: dmgRes.finalDamage,
                })
              );
              if (zoneSaveVfx.length > 0) {
                vfxEvents.push({
                  id: crypto.randomUUID(),
                  casterId: candidateToken.id,
                  color: zoneSaveVfx[0].color || z.color,
                  style: '',
                  sfx: '',
                  center: { col: candidateToken.col, row: candidateToken.row },
                  casterRoll: null,
                  preSnapshots: { casterMove: null, targets: [] },
                  targets: zoneSaveVfx,
                });
              }
              vfxEvents.push({
                id: crypto.randomUUID(),
                casterId: candidateToken.id,
                color: z.color,
                style: z.zoneType === 'hazard' ? 'monster_magic_blast3x3' : 'wrath_of_lightning',
                sfx: z.zoneType === 'hazard' ? 'monster_magic_blight_zone' : 'wrath_of_lightning',
                origin: { col: z.col, row: Math.max(0, z.row - 2) },
                center: { col: candidateToken.col, row: candidateToken.row },
                path: [{ tokenId: candidateToken.id, col: candidateToken.col, row: candidateToken.row }],
                casterRoll: { base: zDmg.total, mod: 0, total: zDmg.total, auto: true, outcome: 'auto' },
                preSnapshots: { casterMove: null, targets: [preSnap] },
                targets: [{ tokenId: candidateToken.id, text: `${z.icon} -${dmgRes.finalDamage}`, color: '#FB7185', kind: 'damage' }],
              });
            }
          }
          const alreadyStartEnsnared = (candidateToken.statuses || []).some((s) => s.id === 'ensnared');
          if ((candidateToken.hp ?? 0) > 0 && z.ensnareEnemies && !alreadyStartEnsnared) {
            const zOwnerCharId =
              tokens.find((t) => t.id === z.casterTokenId)?.characterId || 'nadia';
            addStatusToToken(
              candidateToken,
              {
                id: 'ensnared',
                durationTurns: 999,
                persistent: true,
                sourceTokenId: z.casterTokenId,
                sourceCharacterId: zOwnerCharId,
                nadiaEnsnare: zOwnerCharId === 'nadia',
                dc: z.dc || 14,
                escapeStat: 'STR',
              },
              tokens
            );
            logs.push(
              createLogEntry({
                type: 'cast',
                actorName: candidateToken.name,
                actorColor: z.color,
                title: `🌿 รากไม้อาณาเขตตรึง ${candidateToken.name}`,
                detail: 'ติดเถาวัลย์พันธนาการจนกว่าจะสลัดหลุดด้วย 1D20+STR',
              })
            );
            vfxEvents.push({
              id: crypto.randomUUID(),
              casterId: candidateToken.id,
              color: '#A4D0C1',
              style: 'vine_ensnarement',
              sfx: 'vine_ensnarement',
              center: { col: candidateToken.col, row: candidateToken.row },
              path: [{ tokenId: candidateToken.id, col: candidateToken.col, row: candidateToken.row }],
              radiusFt: 0,
              casterRoll: null,
              targets: [],
            });
          }
          if ((candidateToken.hp ?? 0) > 0 && z.applyConductive) {
            addStatusToToken(
              candidateToken,
              {
                id: 'conductive',
                durationTurns: 1,
                sourceTokenId: z.casterTokenId,
              },
              tokens
            );
          }
        }
      }
    }

    // ดาเมจต่อเนื่องต้นเทิร์น (DoT)
    if ((candidateToken.hp ?? 0) > 0 && Array.isArray(candidateToken.statuses)) {
      for (const st of candidateToken.statuses) {
        if (!st.dotDice || (candidateToken.hp ?? 0) <= 0) continue;
        const preSnap = cloneTokenSnapshot(candidateToken);
        const dot = rollFormula(st.dotDice);
        const dmgRes = applyDamageToToken(candidateToken, Math.max(1, dot.total), { allTokens: tokens });

        if (dmgRes.evadedByShadow) {
          logs.push(
            createLogEntry({
              type: 'cast',
              actorName: candidateToken.name,
              actorColor: '#90C4DA',
              title: `🌑 ${candidateToken.name} ลบล้างดาเมจต่อเนื่อง ${st.icon} ${st.label}!`,
              detail: 'สถานะเงาหลบหลีกสลายดาเมจเป็น 0',
            })
          );
          vfxEvents.push({
            id: crypto.randomUUID(),
            casterId: candidateToken.id,
            color: '#90C4DA',
            style: 'shadow_evasion',
            sfx: 'shadow_evasion',
            center: { col: candidateToken.col, row: candidateToken.row },
            casterRoll: null,
            preSnapshots: { casterMove: null, targets: [preSnap] },
            targets: [{ tokenId: candidateToken.id, text: 'EVADED!', color: '#CFF0FE', kind: 'shield' }],
          });
          continue;
        }

        logs.push(
          createLogEntry({
            type: 'cast',
            actorName: candidateToken.name,
            actorColor: st.color || '#FACC15',
            title: `${st.icon} ${st.label} ทำงานต้นเทิร์น -${dmgRes.finalDamage} HP`,
            detail: `ทอย ${dot.breakdown}${dmgRes.absorbed > 0 ? ` (โล่กัน ${dmgRes.absorbed})` : ''} · เหลือ HP ${candidateToken.hp}/${candidateToken.maxHp}${dmgRes.channelInterrupted ? ' · 🎼 ขัดจังหวะการร่าย!' : ''}`,
            total: dmgRes.finalDamage,
          })
        );

        vfxEvents.push({
          id: crypto.randomUUID(),
          casterId: candidateToken.id,
          color: st.color || '#FFD758',
          style: 'lightning_shackles',
          sfx: 'lightning_shackles',
          origin: { col: candidateToken.col, row: candidateToken.row },
          center: { col: candidateToken.col, row: candidateToken.row },
          path: [{ tokenId: candidateToken.id, col: candidateToken.col, row: candidateToken.row }],
          casterRoll: { base: dot.total, mod: 0, total: dot.total, auto: true, outcome: 'auto' },
          preSnapshots: { casterMove: null, targets: [preSnap] },
          targets: [{ tokenId: candidateToken.id, text: `${st.icon} -${dmgRes.finalDamage}`, color: '#FB7185', kind: 'damage' }],
        });
      }
    }

    if ((candidateToken.hp ?? 0) <= 0) {
      logs.push(
        createLogEntry({
          type: 'system',
          actorName: candidateToken.name,
          actorColor: '#FB7185',
          title: `💀 ${candidateToken.name} สิ้นชีพต้นเทิร์น!`,
          detail: 'ระบบข้ามเทิร์นไปยังผู้เข้าศึกคนถัดไปโดยอัตโนมัติ',
        })
      );
      continue;
    }

    let energyRegenText = '';
    if (candidateToken.role === 'hero') {
      const maxEn = Math.max(1, Number(candidateToken.maxEnergy || 6));
      const curEn = Math.max(0, Number(candidateToken.energy ?? 0));
      if (curEn < maxEn) {
        candidateToken.energy = Math.min(maxEn, curEn + 1);
        energyRegenText = ` · ⚡ ฟื้นพลังงาน +1 (${candidateToken.energy}/${maxEn})`;
      }
    }

    const fullSpeed = Number(
      candidateToken.speedFt || candidate.maxMovementFt || BOARD_CONFIG.DEFAULT_SPEED_FT
    );
    candidate.actionUsed = false;
    candidate.reactionUsed = false;
    candidate.maxMovementFt = fullSpeed;
    candidate.movementLeftFt = fullSpeed;

    combatDoc.turnIndex = nextIndex;
    activeEntry = candidate;

    logs.push(
      createLogEntry({
        type: 'turn',
        actorName: candidate.name,
        actorColor: candidate.color,
        title: `⚔️ ถึงเทิร์นของ ${candidate.icon} ${candidate.name}`,
        detail: `รอบที่ ${combatDoc.round} · ระยะเดิน ${fullSpeed} ft · 1 Action + 1 Reaction${energyRegenText}`,
      })
    );
    break;
  }

  return { activeEntry, logs, vfxEvents };
}

export function resolveAbilityCast({
  casterToken,
  allTokens,
  targetTokenId,
  targetTile = null,
  ability,
  statModifiers = {},
  targetModifiersMap = {},
  rollMode = 'normal',
  ignoreRange = false,
  cols = BOARD_CONFIG.DEFAULT_COLS,
  rows = BOARD_CONFIG.DEFAULT_ROWS,
  zones = [],
  activeTurnTokenId = '',
  map = null,
  currentRound = 0,
  incomingAttackTotal = null,
  preRolledAttack = null,
  pvpMode = 'coop',
}) {
  const mode = normalizePvpMode(pvpMode);
  const targeting = ability.targeting || { shape: 'single', affects: 'enemies' };
  const rollSpec = ability.roll || {};
  const primaryTarget = allTokens.find((t) => t.id === targetTokenId) || null;
  const livingTokens = allTokens.filter((t) => (t.hp ?? 0) > 0);
  const details = [];
  const vfxTargets = [];

  const isAegisDomeCast = rollSpec.effectType === 'aegis_dome';
  if (
    isAegisDomeCast &&
    ability.flags?.maxOneDome &&
    Array.isArray(zones) &&
    zones.some((z) => z.casterTokenId === casterToken.id && z.zoneType === 'aegis_dome')
  ) {
    return {
      error: '🛡️ ม่านดารากาลพิทักษ์เดิมยังไม่แตก! ไม่สามารถสร้างโดมซ้อนได้จนกว่าโดมเก่าจะถูกทำลาย',
    };
  }

  const originCol = Math.round(casterToken.col);
  const originRow = Math.round(casterToken.row);
  const casterSpan = getTokenSpan(casterToken);

  let centerCol = originCol;
  let centerRow = originRow;
  let beamDest = null;
  let targets = [];
  let pendingDashPos = null;

  if (targeting.shape === 'tile') {
    const destCol = Number(targetTile?.col);
    const destRow = Number(targetTile?.row);
    if (!isInsideBoard(destCol, destRow, cols, rows)) {
      return { error: 'กรุณาคลิกเลือกช่องพื้นบนกระดานที่ต้องการวาร์ปไป' };
    }
    const distFt = getGridDistanceFt(originCol, originRow, destCol, destRow);
    if (distFt === 0) {
      return { error: 'กรุณาเลือกช่องอื่นที่ไม่ใช่ช่องที่ยืนอยู่' };
    }
    if (!ignoreRange && targeting.rangeFt > 0 && distFt > targeting.rangeFt) {
      return { error: `ไกลเกินระยะวาร์ป! (ห่าง ${distFt} ft / ระยะสูงสุด ${targeting.rangeFt} ft)` };
    }
    if (!canOccupyFootprint(map, allTokens, destCol, destRow, casterSpan, casterToken.id, cols, rows)) {
      return { error: 'ช่องนั้นมีสิ่งกีดขวาง ประตูปิด หรือตัวละครอื่นยืนอยู่ ไม่สามารถวาร์ปไปลงได้' };
    }
    centerCol = destCol;
    centerRow = destRow;
    if (ability.flags?.warpExplode) {
      const r = targeting.radiusFt ?? 1;
      const landedTiles = getTokenOccupiedTiles({
        col: centerCol,
        row: centerRow,
        size: casterSpan,
      });
      targets = livingTokens.filter((t) => {
        if (t.id === casterToken.id) return false;
        const hitAny = getTokenOccupiedTiles(t).some((cell) =>
          landedTiles.some((originCell) =>
            isWithinRadiusFt(originCell.col, originCell.row, cell.col, cell.row, r)
          )
        );
        if (!hitAny) return false;
        if (targeting.affects === 'enemies') return areTokensEnemies(casterToken, t, mode);
        if (targeting.affects === 'allies') return areTokensAllies(casterToken, t, mode);
        return t.role !== 'npc';
      });
    } else {
      targets = [casterToken];
    }
  } else if (targeting.shape === 'self') {
    targets = [casterToken];
  } else if (targeting.shape === 'self_aura') {
    const r = targeting.radiusFt ?? 1;
    targets = livingTokens.filter((t) => {
      const hitAny = getTokenOccupiedTiles(t).some((cell) =>
        isWithinRadiusFt(originCol, originRow, cell.col, cell.row, r)
      );
      if (!hitAny) return false;
      if (targeting.affects === 'allies') return areTokensAllies(casterToken, t, mode);
      if (targeting.affects === 'enemies') return areTokensEnemies(casterToken, t, mode);
      return t.role !== 'npc';
    });
  } else if (targeting.shape === 'line') {
    let aimCol = null;
    let aimRow = null;
    if (targetTile && isInsideBoard(Number(targetTile.col), Number(targetTile.row), cols, rows)) {
      aimCol = Number(targetTile.col);
      aimRow = Number(targetTile.row);
    } else if (primaryTarget && (primaryTarget.hp ?? 0) > 0 && primaryTarget.id !== casterToken.id) {
      aimCol = Math.round(primaryTarget.col);
      aimRow = Math.round(primaryTarget.row);
    } else {
      return { error: 'กรุณาแตะเลือกทิศทางบนกระดานเพื่อปลดปล่อยลำแสง!' };
    }

    if (aimCol === originCol && aimRow === originRow) {
      return { error: 'กรุณาแตะช่องในทิศทางที่ต้องการยิงลำแสง (ไม่ใช่ช่องที่ยืนอยู่)' };
    }

    const beam = getLineBeamTiles(
      originCol,
      originRow,
      aimCol,
      aimRow,
      targeting.widthFt || 3,
      cols,
      rows
    );
    const beamSet = new Set(beam.tiles.map((cell) => `${cell.col},${cell.row}`));
    centerCol = beam.end.col;
    centerRow = beam.end.row;
    beamDest = beam.end;

    targets = livingTokens.filter((t) => {
      if (t.id === casterToken.id) return false;
      if (targeting.affects === 'enemies' && !areTokensEnemies(casterToken, t, mode)) {
        return false;
      }
      if (targeting.affects === 'allies' && !areTokensAllies(casterToken, t, mode)) return false;
      return getTokenOccupiedTiles(t).some((cell) => beamSet.has(`${cell.col},${cell.row}`));
    });
  } else if (targeting.shape === 'circle') {
    if (targetTile && isInsideBoard(Number(targetTile.col), Number(targetTile.row), cols, rows)) {
      centerCol = Number(targetTile.col);
      centerRow = Number(targetTile.row);
    } else if (primaryTarget && (primaryTarget.hp ?? 0) > 0) {
      centerCol = Math.round(primaryTarget.col);
      centerRow = Math.round(primaryTarget.row);
    } else {
      return { error: 'กรุณาคลิกเลือกช่องพื้นหรือเป้าหมายบนกระดานเพื่อวางพื้นที่ AoE' };
    }

    const distFt = getGridDistanceFt(originCol, originRow, centerCol, centerRow);
    if (!ignoreRange && targeting.rangeFt > 0 && distFt > targeting.rangeFt) {
      return { error: `จุดวาง AoE อยู่ไกลเกินระยะ! (ห่าง ${distFt} ft / ระยะสูงสุด ${targeting.rangeFt} ft)` };
    }

    const r = targeting.radiusFt ?? 1;
    targets = livingTokens.filter((t) => {
      const hitAny = getTokenOccupiedTiles(t).some((cell) =>
        isWithinRadiusFt(centerCol, centerRow, cell.col, cell.row, r)
      );
      if (!hitAny) return false;
      if (targeting.affects === 'enemies') return areTokensEnemies(casterToken, t, mode);
      if (targeting.affects === 'allies') return areTokensAllies(casterToken, t, mode);
      return t.role !== 'npc';
    });
  } else if (targeting.shape === 'box2x2') {
    const aimCol =
      targetTile && isInsideBoard(Number(targetTile.col), Number(targetTile.row), cols, rows)
        ? Number(targetTile.col)
        : primaryTarget && (primaryTarget.hp ?? 0) > 0
          ? Math.round(primaryTarget.col)
          : originCol + casterSpan;
    const aimRow =
      targetTile && isInsideBoard(Number(targetTile.col), Number(targetTile.row), cols, rows)
        ? Number(targetTile.row)
        : primaryTarget && (primaryTarget.hp ?? 0) > 0
          ? Math.round(primaryTarget.row)
          : originRow;

    const box = getFrontBox2x2Tiles(casterToken, aimCol, aimRow, cols, rows);
    const boxSet = new Set(box.tiles.map((cell) => cell.col + ',' + cell.row));
    centerCol = box.center.col;
    centerRow = box.center.row;

    targets = livingTokens.filter((t) => {
      if (t.id === casterToken.id) return false;
      if (targeting.affects === 'enemies' && !areTokensEnemies(casterToken, t, mode)) {
        return false;
      }
      if (targeting.affects === 'allies' && !areTokensAllies(casterToken, t, mode)) return false;
      return getTokenOccupiedTiles(t).some((cell) => boxSet.has(cell.col + ',' + cell.row));
    });
  } else {
    if (!primaryTarget) {
      return { error: 'กรุณาคลิกเลือกโทเคนบนกระดานก่อนใช้สกิล' };
    }
    if ((primaryTarget.hp ?? 0) <= 0) {
      return { error: `${primaryTarget.name} สิ้นชีพไปแล้ว ไม่สามารถใช้สกิลใส่ได้` };
    }
    if (targeting.affects === 'enemies' && !areTokensEnemies(casterToken, primaryTarget, mode)) {
      return { error: 'ท่านี้ใช้โจมตีศัตรูเท่านั้น กรุณาคลิกเลือกศัตรู' };
    }
    if (targeting.affects === 'allies' && !areTokensAllies(casterToken, primaryTarget, mode)) {
      return { error: 'ท่านี้ใช้กับฝ่ายเดียวกันเท่านั้น กรุณาคลิกเลือกเพื่อนร่วมทีมหรือตัวเอง' };
    }

    const distFt = getTokenDistanceFt(casterToken, primaryTarget);
    if (!ignoreRange && targeting.rangeFt > 0 && primaryTarget.id !== casterToken.id && distFt > targeting.rangeFt) {
      return { error: `เป้าหมายอยู่ไกลเกินระยะสกิล! (ห่าง ${distFt} ft / ระยะสูงสุด ${targeting.rangeFt} ft)` };
    }

    if (ability.flags?.movement === 'dash_to_target') {
      const dashPos = findDashAdjacentTile(
        originCol,
        originRow,
        Math.round(primaryTarget.col),
        Math.round(primaryTarget.row),
        cols,
        rows,
        allTokens,
        casterToken.id,
        { map, moverSize: casterSpan, targetSize: getTokenSpan(primaryTarget) }
      );
      if (!dashPos) {
        return { error: 'ไม่มีช่องว่างรอบเป้าหมายสำหรับพุ่งประชิด (ติดกำแพงหรือมีตัวละครขวาง)' };
      }
      pendingDashPos = dashPos;
    }

    centerCol = Math.round(primaryTarget.col);
    centerRow = Math.round(primaryTarget.row);

    // สายฟ้าชิ่งต่อเป็นทอดๆ จากตัวล่าสุดไปยังศัตรูที่ใกล้ที่สุดทีละตัว
    if (targeting.shape === 'chain') {
      const hasConductive = (primaryTarget.statuses || []).some((s) => s.id === 'conductive');
      const maxTargets =
        (targeting.maxTargets || 3) + (hasConductive ? ability.flags?.synergyExtraTargets || 0 : 0);
      const chainR = targeting.chainRadiusFt ?? 2;

      const chained = [primaryTarget];
      const visited = new Set([primaryTarget.id]);
      let currentPivot = primaryTarget;

      while (chained.length < maxTargets) {
        const nextCandidate = livingTokens
          .filter(
            (t) =>
              !visited.has(t.id) &&
              areTokensEnemies(casterToken, t, mode) &&
              getTokenDistanceFt(currentPivot, t) <= chainR
          )
          .sort((a, b) => getTokenDistanceFt(currentPivot, a) - getTokenDistanceFt(currentPivot, b))[0];

        if (!nextCandidate) break;
        chained.push(nextCandidate);
        visited.add(nextCandidate.id);
        currentPivot = nextCandidate;
      }
      targets = chained;
    } else {
      targets = [primaryTarget];
    }
  }

  const spawnsGroundZone = ability.duration?.type === 'ground_zone' || isAegisDomeCast;
  const allowsEmptyTargets = spawnsGroundZone || Boolean(ability.flags?.warpExplode);
  if (targets.length === 0 && !allowsEmptyTargets) {
    return {
      error:
        targeting.shape === 'line'
          ? 'ไม่มีศัตรูที่ยังมีชีวิตอยู่ในแนวลำแสงนี้!'
          : targeting.shape === 'box2x2'
            ? 'ไม่มีเป้าหมายที่ยังมีชีวิตอยู่ในพื้นที่กวาด 2×2 ด้านหน้า'
            : 'ไม่มีเป้าหมายที่ยังมีชีวิตอยู่ในรัศมี ' + (targeting.radiusFt ?? 1) + ' ft ของสกิลนี้',
    };
  }

  const preTargetMap = new Map();
  for (const t of targets) {
    preTargetMap.set(t.id, cloneTokenSnapshot(t, t.id !== casterToken.id));
  }
  if (!preTargetMap.has(casterToken.id)) {
    preTargetMap.set(casterToken.id, cloneTokenSnapshot(casterToken, false));
  }

  const targetPath = targets.map((t) => ({ tokenId: t.id, col: t.col, row: t.row }));

  // หักค่าพลังงาน / เกจ Burst / โควต้า
  const cost = ability.cost || { type: 'free', amount: 0 };
  const prevBurstGauge = Number(casterToken.burstGauge ?? 0);
  if (cost.type === 'energy') {
    if ((casterToken.energy ?? 0) < cost.amount) {
      return { error: `พลังงานไม่พอ (ต้องการ ${cost.amount} แต่มี ${casterToken.energy ?? 0})` };
    }
    casterToken.energy -= cost.amount;
  } else if (cost.type === 'burst') {
    if ((casterToken.burstGauge ?? 0) < cost.amount) {
      return { error: `เกจ Burst ยังไม่เต็ม 100% (ปัจจุบัน ${casterToken.burstGauge ?? 0}%)` };
    }
    casterToken.burstGauge = 0;
  } else if (cost.type === 'per_combat' || cost.type === 'short_rest') {
    const usesMap = { ...(casterToken.usesRemaining || {}) };
    const currentUses = usesMap[ability.id] ?? cost.amount;
    if (currentUses <= 0) {
      return { error: `ใช้ท่า ${ability.nameTh} ครบโควต้าแล้ว` };
    }
    usesMap[ability.id] = currentUses - 1;
    casterToken.usesRemaining = usesMap;
  }

  // คำนวณ AVS / DIS และการหักล้างตามกติกา 5e
  const hadStealthBeforeCast = (casterToken.statuses || []).some((s) => s.id === 'stealth');
  const casterHasValor = (casterToken.statuses || []).some((s) => s.id === 'valor_avs');
  const primaryHasConductive = Boolean(primaryTarget?.statuses?.some((s) => s.id === 'conductive'));
  const allyFollowUpReady = Boolean(
    ability.flags?.allyFollowUp &&
      mode !== 'ffa' &&
      primaryTarget &&
      areTokensEnemies(casterToken, primaryTarget, mode) &&
      currentRound > 0 &&
      Number(primaryTarget.lastHeroHitRound || 0) === Number(currentRound)
  );
  // เนิฟเอลิเซีย: หากกำลังโฟกัสม่านดารากาลพิทักษ์อยู่แล้วทำการโจมตีหรือใช้สกิล/แอคชั่นอื่น โล่จะยกเลิกทันที
  if (!isAegisDomeCast) {
    const domeBreak = breakAegisDomeFocus(casterToken, zones, `ใช้สกิล ${ability.nameTh}`);
    if (domeBreak.broken) {
      details.push(`🛡️ หลุดโฟกัส (${ability.nameTh}) → ${domeBreak.removedDomeNames.join(', ')} สลายทันที!`);
    }
  }

  const isHostileCast = targeting.affects === 'enemies' || rollSpec.effectType === 'damage';
  const enemyTargetsInCast = targets.filter((t) => areTokensEnemies(casterToken, t, mode));
  const isNadiaAttackSkill = Boolean(
    casterToken.characterId === 'nadia' &&
      isHostileCast &&
      (rollSpec.effectType === 'damage' || rollSpec.effectType === 'domain')
  );
  const nadiaAutoHitAll = Boolean(
    isNadiaAttackSkill &&
      enemyTargetsInCast.length > 0 &&
      enemyTargetsInCast.every((t) => isTargetNadiaEnsnared(t, allTokens))
  );
  const targetHasNadiaEnsnareForOthers = Boolean(
    isHostileCast &&
      casterToken.characterId !== 'nadia' &&
      ((primaryTarget &&
        areTokensEnemies(casterToken, primaryTarget, mode) &&
        isTargetNadiaEnsnared(primaryTarget, allTokens)) ||
        enemyTargetsInCast.some((t) => isTargetNadiaEnsnared(t, allTokens)))
  );

  const primaryHasStealth = Boolean(
    isHostileCast &&
      primaryTarget &&
      areTokensEnemies(casterToken, primaryTarget, mode) &&
      (primaryTarget.statuses || []).some((s) => s.id === 'stealth')
  );

  const hasAvsSource = Boolean(
    rollMode === 'avs' ||
      (isHostileCast && casterHasValor) ||
      (ability.flags?.synergyAvs && primaryHasConductive) ||
      (isHostileCast && hadStealthBeforeCast) ||
      targetHasNadiaEnsnareForOthers ||
      allyFollowUpReady
  );
  const casterHasAttackDis = (casterToken.statuses || []).some((st) =>
    Boolean(st.attackDisadvantage ?? getEnemyStatusDef(st.id)?.attackDisadvantage)
  );
  const hasDisSource = Boolean(rollMode === 'dis' || primaryHasStealth || casterHasAttackDis);

  let effectiveMode = 'normal';
  if (hasAvsSource && hasDisSource) {
    effectiveMode = 'normal';
    details.push('⚖️ AVS หักล้าง DIS → ทอยปกติ');
  } else if (hasAvsSource) {
    effectiveMode = 'avs';
  } else if (hasDisSource) {
    effectiveMode = 'dis';
  }

  let attackRoll = null;
  if (nadiaAutoHitAll) {
    attackRoll = null;
  } else if (preRolledAttack) {
    attackRoll = preRolledAttack;
  } else if (rollSpec.casterStat && !ability.flags?.autoHit && !ability.flags?.autoSuccess) {
    const mod = Number(statModifiers[rollSpec.casterStat] ?? 0);
    attackRoll = rollD20({ mod, mode: effectiveMode, statKey: rollSpec.casterStat });
  }

  if (nadiaAutoHitAll) {
    details.push('🌿 เถาวัลย์พันธนาการ: โจมตีโดนแน่นอน (Auto-Hit!)');
  } else if (attackRoll) {
    const modeTag =
      effectiveMode === 'avs' ? ' (AVS)' : effectiveMode === 'dis' ? ' (DIS)' : '';
    details.push(`ทอย ${attackRoll.breakdown}${modeTag}`);
    if (targetHasNadiaEnsnareForOthers && effectiveMode === 'avs') {
      details.push('🌿 เป้าหมายถูกเถาวัลย์รัด → ได้ AVS');
    }
  } else if (ability.flags?.autoHit || ability.flags?.autoSuccess) {
    details.push('ทำงานทันที (Auto)');
  }

  const isCasterOwnTurn = Boolean(activeTurnTokenId && casterToken.id === activeTurnTokenId);
  const presentation = resolveAbilityPresentation(ability);
  const statTheme = getStatTheme(rollSpec.casterStat || 'D20');

  // ==================== กติกา NAT 1 (FUMBLE): ร่าย/โจมตีล้มเหลวไม่มีผลทุกสกิล ====================
  if (attackRoll?.isNat1) {
    if (ability.category !== 'reaction') {
      const chRes = interruptChannelingIfNeeded(casterToken, 'ร่ายล้มเหลว (Nat 1)', allTokens);
      if (chRes.interrupted && chRes.removedLabels.length > 0) {
        details.push(`🎼 สมาธิขาด (${chRes.removedLabels.join(', ')})`);
      }
    }
    details.push('💀 NAT 1 FUMBLE! วงเวทแตกฟ่อ การกระทำล้มเหลวไม่มีผล');
    if (cost.type === 'burst') {
      casterToken.burstGauge = Math.max(0, prevBurstGauge - 15);
      details.push(`⚡ ร่ายท่าไม้ตายไม่สำเร็จ (Nat 1) → หักเกจ Burst เพียง 15% (เหลือ ${casterToken.burstGauge}%)`);
    }

    const log = createLogEntry({
      type: 'cast',
      actorName: casterToken.name,
      actorColor: casterToken.color,
      title: `${casterToken.icon} ใช้ [${ability.tier}] ${ability.nameTh} (FUMBLE!)`,
      detail: details.join(' · '),
      total: attackRoll.total,
      isNat20: false,
      isNat1: true,
    });

    return {
      ok: true,
      fumbled: true,
      evadeSucceeded: false,
      log,
      vfx: {
        id: crypto.randomUUID(),
        casterId: casterToken.id,
        abilityId: ability.id,
        color: ability.vfxColor || casterToken.color || '#F2C679',
        style: presentation.style,
        sfx: 'fumble_fizzle',
        missed: true,
        shape: targeting.shape,
        radiusFt: targeting.radiusFt ?? 1,
        widthFt: targeting.widthFt ?? 3,
        origin: { col: originCol, row: originRow },
        dest: beamDest || { col: centerCol, row: centerRow },
        center: { col: centerCol, row: centerRow },
        path: targetPath,
        spawnedZoneId: '',
        preSnapshots: { casterMove: null, targets: Array.from(preTargetMap.values()) },
        casterRoll: {
          base: attackRoll.chosen,
          rolls: attackRoll.rolls,
          mode: attackRoll.mode,
          mod: attackRoll.mod,
          total: attackRoll.total,
          statKey: rollSpec.casterStat || 'D20',
          statColor: statTheme.color,
          isNat20: false,
          isNat1: true,
          auto: false,
          outcome: 'fumble',
        },
        targets: [],
      },
    };
  }

  // ย้ายตำแหน่งผู้ร่าย (Blink Step / Razor Dash) หลังผ่านเงื่อนไขไม่ Fumble แล้ว
  if (targeting.shape === 'tile' && ability.flags?.movement === 'teleport') {
    casterToken.col = centerCol;
    casterToken.row = centerRow;
    if (ability.flags?.warpExplode) {
      details.push('วาร์ปลงช่อง (' + centerCol + ', ' + centerRow + ') และระเบิด 3×3');
    } else {
      details.push('✨ วาร์ปไปยังช่อง (' + centerCol + ', ' + centerRow + ')');
      vfxTargets.push({
        tokenId: casterToken.id,
        text: '✨ BLINK!',
        color: ability.vfxColor || '#CFF0FE',
        kind: 'status',
      });
    }
  } else if (pendingDashPos?.moved) {
    casterToken.col = pendingDashPos.col;
    casterToken.row = pendingDashPos.row;
    details.push(`💨 พุ่งประชิดสู่ (${pendingDashPos.col}, ${pendingDashPos.row})`);
  }

  // จัดการท่าหลบหลีก (Shadow Evasion): รองรับทั้ง Pending Attack Window (ดวลค่าโจมตีจริง) และเตรียมหลบล่วงหน้า
  let evadeSucceeded = false;
  if (rollSpec.effectType === 'negate') {
    const hasIncoming = incomingAttackTotal !== null && incomingAttackTotal !== undefined;
    evadeSucceeded = hasIncoming
      ? Boolean(attackRoll?.isNat20 || (attackRoll && attackRoll.total >= Number(incomingAttackTotal)))
      : true;

    if (evadeSucceeded) {
      if ((ability.flags?.selfDisplaceFt || 0) < 0) {
        const steps = Math.abs(ability.flags.selfDisplaceFt);
        const threat =
          (primaryTarget && areTokensEnemies(casterToken, primaryTarget, mode) ? primaryTarget : null) ||
          livingTokens
            .filter((t) => areTokensEnemies(casterToken, t, mode))
            .sort((a, b) => getTokenDistanceFt(casterToken, a) - getTokenDistanceFt(casterToken, b))[0] ||
          null;

        if (threat) {
          const back = stepAwayFromTile(
            threat.col,
            threat.row,
            casterToken.col,
            casterToken.row,
            steps,
            cols,
            rows,
            allTokens,
            casterToken.id,
            { map, moverSize: casterSpan }
          );
          if (back.moved) {
            casterToken.col = back.col;
            casterToken.row = back.row;
            details.push(`💨 ถอยหลบ ${steps} ft สู่ (${back.col}, ${back.row})`);
          }
        }
      }

      if (hasIncoming) {
        details.push(`🌑 หลบหลีกสำเร็จ (${attackRoll?.total ?? ''} vs ${incomingAttackTotal}) ลบล้างดาเมจเป็น 0!`);
      } else {
        addStatusToToken(
          casterToken,
          {
            id: 'shadow_evasion',
            durationTurns: 1,
            sourceTokenId: casterToken.id,
            skipFirstEndTick: isCasterOwnTurn,
          },
          allTokens
        );
        details.push('🌑 เข้าสู่ท่าเงาเลือนหลบหลีก (ลบล้างดาเมจครั้งถัดไป 1 ครั้ง)');
      }

      vfxTargets.push({
        tokenId: casterToken.id,
        text: `EVADE ${attackRoll?.total ?? ''}!`,
        color: ability.vfxColor || '#90C4DA',
        kind: 'shield',
      });
    } else {
      details.push(`✗ หลบไม่พ้น (${attackRoll?.total ?? 0} vs โจมตี ${incomingAttackTotal})`);
      vfxTargets.push({
        tokenId: casterToken.id,
        text: 'EVADE FAIL',
        color: '#E2E8F0',
        kind: 'miss',
      });
    }
  }

  let anyHit = false;
  let firstEffectRollTotal = null;
  const shatteredDomeIds = new Set();
  const domeBlockedLogs = new Set();
  const domeBreachRolls = new Map();

  for (const target of targets) {
    if ((targeting.shape === 'tile' && !ability.flags?.warpExplode) || rollSpec.effectType === 'negate') continue;

    if (isAegisDomeCast) {
      anyHit = true;
      const domeAcVal = Math.max(5, Number(attackRoll?.total || 12));
      vfxTargets.push({
        tokenId: target.id,
        text: `🛡️ โดม AC ${domeAcVal}`,
        color: ability.vfxColor || '#3BAD82',
        kind: 'shield',
      });
      continue;
    }

    const isEnemy = areTokensEnemies(casterToken, target, mode);
    const isTargetOwnTurn = Boolean(activeTurnTokenId && target.id === activeTurnTokenId);

    // ตรวจโดมม่านดารากาลพิทักษ์ (Aegis Dome): ต้องเจาะ AC โล่ให้ได้ก่อน (ท่า Auto-hit ทอยเจาะโดมแทนการแตกฟรี)
    if (isEnemy && Array.isArray(zones) && zones.length > 0) {
      const protectingDome = zones.find(
        (z) =>
          z.zoneType === 'aegis_dome' &&
          isTokenZoneAlly(target, z, mode) &&
          getTokenOccupiedTiles(target).some((cell) =>
            isWithinRadiusFt(z.col, z.row, cell.col, cell.row, z.radiusFt ?? 2)
          )
      );

      if (protectingDome) {
        const domeAc = Math.max(5, Number(protectingDome.domeAc || protectingDome.dc || 12));
        let breachRoll = attackRoll;
        if (!breachRoll) {
          if (!domeBreachRolls.has(protectingDome.id)) {
            const bestMod = Math.max(
              Number(statModifiers.INT || 0),
              Number(statModifiers.CHA || 0),
              Number(statModifiers.STR || 0),
              Number(statModifiers.DEX || 0)
            );
            domeBreachRolls.set(protectingDome.id, rollD20({ mod: bestMod }));
          }
          breachRoll = domeBreachRolls.get(protectingDome.id);
        }

        const breached =
          shatteredDomeIds.has(protectingDome.id) ||
          breachRoll.isNat20 ||
          (!breachRoll.isNat1 && breachRoll.total >= domeAc);

        if (!breached) {
          if (!domeBlockedLogs.has(protectingDome.id)) {
            domeBlockedLogs.add(protectingDome.id);
            details.push(
              `🛡️ ${protectingDome.name} (AC ${domeAc}) ป้องกันไว้ได้!${!attackRoll ? ` (ทอยเจาะ ${breachRoll.breakdown})` : ''}`
            );
          }
          vfxTargets.push({
            tokenId: target.id,
            text: `🛡️ BLOCK (AC ${domeAc})`,
            color: protectingDome.color || '#3BAD82',
            kind: 'shield',
          });
          continue;
        }

        if (!shatteredDomeIds.has(protectingDome.id)) {
          shatteredDomeIds.add(protectingDome.id);
          const domeOwner = allTokens.find((t) => t.id === protectingDome.casterTokenId);
          if (domeOwner && Array.isArray(domeOwner.statuses)) {
            domeOwner.statuses = domeOwner.statuses.filter((s) => s.id !== 'aegis_focus');
          }
          details.push(
            `💥 ทะลุ AC ${domeAc}${!attackRoll ? ` (${breachRoll.breakdown})` : ''}! ${protectingDome.name} แตกสลายแต่ปกป้องทุกคนข้างในไร้รอยขีดข่วน`
          );
        }
        vfxTargets.push({
          tokenId: target.id,
          text: '🛡️ โดมแตก (0 DMG)',
          color: '#EAB37B',
          kind: 'shield',
        });
        continue;
      }
    }

    const targetMods = targetModifiersMap[target.id] || {
      STR: Number(target.statMods?.STR ?? 1),
      DEX: Number(target.statMods?.DEX ?? target.dexMod ?? 0),
      CON: Number(target.statMods?.CON ?? 1),
      INT: Number(target.statMods?.INT ?? 0),
      WIS: Number(target.statMods?.WIS ?? 0),
      CHA: Number(target.statMods?.CHA ?? 0),
    };
    let hit = true;
    let isHalfDamage = false;

    if (isNadiaAttackSkill && isEnemy && isTargetNadiaEnsnared(target, allTokens)) {
      hit = true;
      if (attackRoll) {
        details.push(`🌿 ${target.name} ถูกเถาวัลย์รัด → โดนแน่นอน!`);
      }
    } else if (attackRoll && isEnemy) {
      if (rollSpec.contestedStat) {
        const saveMod = Number(targetMods[rollSpec.contestedStat] ?? 0);
        const isCharmEffect = Boolean(
          ability.statusApplied && CHARM_MESMER_STATUS_IDS.has(ability.statusApplied.id)
        );
        const feyAvs = isCharmEffect && hasRacialTrait(target, 'fey_ancestry');
        const defRoll = rollD20({
          mod: saveMod,
          mode: feyAvs ? 'avs' : 'normal',
          statKey: rollSpec.contestedStat,
        });
        const targetSaved = defRoll.total > attackRoll.total;
        const feyTag = feyAvs ? ' (สายเลือดเฟย์ AVS)' : '';

        if (ability.flags?.halfOnSave) {
          isHalfDamage = targetSaved;
          details.push(
            `${target.name} ต้าน ${rollSpec.contestedStat} ${defRoll.breakdown}${feyTag} → ${targetSaved ? 'ลดครึ่ง!' : 'โดนเต็ม!'}`
          );
        } else {
          hit = !targetSaved;
          details.push(
            `${target.name} ต้าน ${rollSpec.contestedStat} ${defRoll.breakdown}${feyTag} → ${hit ? 'แพ้!' : 'ต้านสำเร็จ'}`
          );
        }
      } else {
        hit = attackRoll.isNat20 || (!attackRoll.isNat1 && attackRoll.total >= getEffectiveTargetAc(target));
        if (!hit) {
          details.push(`${target.name} หลบพ้น (MISS!)`);
        }
      }
    }

    if (!hit) {
      vfxTargets.push({
        tokenId: target.id,
        text: rollSpec.contestedStat ? 'RESIST!' : 'MISS!',
        color: '#E2E8F0',
        kind: 'miss',
      });

      // เมเปิ้ล Vanish Strike: หากตีพลาด ศัตรูจับทางสวนกลับ
      if (ability.flags?.perceptionCounterRisk && isEnemy && (target.hp ?? 0) > 0) {
        const counterRoll = rollFormula(ability.flags.counterDice || '1d4', targetMods);
        const counterDmg = Math.max(1, counterRoll.total);
        const cRes = applyDamageToToken(casterToken, counterDmg, { allTokens });
        details.push(
          `👁️ ${target.name} จับทางได้! สวนกลับ ${casterToken.name} -${cRes.finalDamage} HP (${counterRoll.breakdown})`
        );
        vfxTargets.push({
          tokenId: casterToken.id,
          text: `COUNTER -${cRes.finalDamage}`,
          color: '#FB7185',
          kind: 'damage',
        });
      }
      const extraMissHits = Math.max(1, Math.min(3, Number(ability.flags?.hitCount || 1)));
      if (extraMissHits > 1 && rollSpec.effectType === 'damage' && rollSpec.effectDice && isEnemy) {
        let landedExtraMissHit = false;
        for (let hitIdx = 2; hitIdx <= extraMissHits; hitIdx++) {
          if ((target.hp ?? 0) <= 0) break;
          const mod2 = Number(statModifiers[rollSpec.casterStat] ?? 0);
          const roll2 = rollD20({ mod: mod2, mode: effectiveMode, statKey: rollSpec.casterStat || 'STR' });
          const hit2 = roll2.isNat20 || (!roll2.isNat1 && roll2.total >= getEffectiveTargetAc(target));
          if (!hit2) {
            details.push('จังหวะ ' + hitIdx + ' พลาด (' + roll2.breakdown + ')');
            vfxTargets.push({ tokenId: target.id, text: 'MISS #' + hitIdx, color: '#E2E8F0', kind: 'miss' });
            continue;
          }
          anyHit = true;
          const dmgRoll2 = rollFormula(rollSpec.effectDice, statModifiers);
          let dmgVal2 = Math.max(1, dmgRoll2.total);
          if (roll2.isNat20) dmgVal2 *= 2;
          const res2 = applyDamageToToken(target, dmgVal2, {
            allTokens,
            damageType: ability.flags?.damageType || '',
          });
          if (res2.evadedByShadow) {
            details.push('จังหวะ ' + hitIdx + ' ถูกเงาหลบหลีก');
            vfxTargets.push({ tokenId: target.id, text: 'EVADED!', color: '#CFF0FE', kind: 'shield' });
          } else {
            landedExtraMissHit = true;
            details.push('จังหวะ ' + hitIdx + ' (' + roll2.breakdown + ') -' + res2.finalDamage + ' HP');
            vfxTargets.push({
              tokenId: target.id,
              text: roll2.isNat20 ? 'CRIT #' + hitIdx + ' -' + res2.finalDamage + '!' : '#' + hitIdx + ' -' + res2.finalDamage,
              color: roll2.isNat20 ? '#FACC15' : '#FB7185',
              kind: roll2.isNat20 ? 'crit' : 'damage',
            });
          }
        }
        if (landedExtraMissHit && ability.onHitStatus && (target.hp ?? 0) > 0) {
          resolveAutoStatusSave({
            casterToken,
            target,
            onHitStatus: ability.onHitStatus,
            casterStatMod: Number(statModifiers[rollSpec.casterStat || 'STR'] ?? 0),
            targetMods,
            isTargetOwnTurn,
            allTokens,
            details,
            vfxTargets,
          });
        }
      }
      continue;
    }

    anyHit = true;

    const effType = rollSpec.effectType;
    if (effType === 'damage' && rollSpec.effectDice && isEnemy) {
      const isCritHit = Boolean(attackRoll?.isNat20 && !isHalfDamage);
      const dmgRoll = rollFormula(rollSpec.effectDice, statModifiers);
      let totalDmg = Math.max(1, dmgRoll.total);
      if (isCritHit) totalDmg *= 2;

      const followup = resolveVanishFollowupBonus(
        casterToken,
        ability,
        statModifiers,
        isCritHit,
        allyFollowUpReady
      );
      if (followup.bonusTotal > 0) {
        totalDmg += followup.bonusTotal;
        details.push(`🗡️ โบนัส${followup.source} +${followup.bonusTotal} (${followup.breakdown})`);
      }

      const detonateKey = ability.flags?.detonateStatus;
      if (detonateKey && (target.statuses || []).some((s) => s.id === detonateKey)) {
        const bonus = rollFormula(ability.flags.detonateBonusDice || '1d6', statModifiers);
        const bonusVal = Math.max(1, bonus.total);
        totalDmg += bonusVal;
        target.statuses = target.statuses.filter((s) => s.id !== detonateKey);
        details.push(`⚡ ระเบิดประจุ +${bonusVal}`);
        if (ability.flags?.stunOnConductive && !isHalfDamage) {
          addStatusToToken(
            target,
            {
              id: 'stunned',
              durationTurns: 1,
              sourceTokenId: casterToken.id,
              skipFirstEndTick: isTargetOwnTurn,
            },
            allTokens
          );
          details.push(`💫 ${target.name} มึนงง 1 เทิร์น!`);
          vfxTargets.push({
            tokenId: target.id,
            text: '💫 STUNNED!',
            color: '#FB7185',
            kind: 'status',
          });
        }
      }

      if (isHalfDamage) {
        totalDmg = Math.max(1, Math.floor(totalDmg / 2));
      }

      if (firstEffectRollTotal === null) firstEffectRollTotal = totalDmg;
      const dmgRes = applyDamageToToken(target, totalDmg, {
        allTokens,
        damageType: ability.flags?.damageType || '',
      });

      if (dmgRes.evadedByShadow) {
        details.push(`🌑 ${target.name} ใช้เงาหลบหลีก ลบล้างดาเมจเป็น 0!`);
        vfxTargets.push({
          tokenId: target.id,
          text: 'EVADED!',
          color: '#CFF0FE',
          kind: 'shield',
        });
        continue;
      }

      if (casterToken.role === 'hero' && dmgRes.finalDamage > 0 && currentRound > 0) {
        target.lastHeroHitRound = currentRound;
      }

      details.push(
        `${target.name} -${dmgRes.finalDamage} HP${isHalfDamage ? ' (ครึ่ง)' : ''}${dmgRes.resistedFire ? ' (🔥ต้านไฟ)' : ''}${dmgRes.absorbed > 0 ? ` (โล่กัน ${dmgRes.absorbed})` : ''}${dmgRes.shieldBroken ? ' 🛡️แตก!' : ''}`
      );
      if (dmgRes.wokeUpNames.length > 0) {
        details.push(`หลุดจาก ${dmgRes.wokeUpNames.join(', ')}`);
      }
      if ((ability.flags?.lifestealRatio || 0) > 0 && dmgRes.finalDamage > 0 && (casterToken.hp ?? 0) > 0) {
        const drainAmt = Math.max(1, Math.floor(dmgRes.finalDamage * Number(ability.flags.lifestealRatio)));
        const healedCaster = applyHealToToken(casterToken, drainAmt);
        if (healedCaster > 0) {
          details.push(`🩸 ${casterToken.name} สูบพลังฟื้น +${healedCaster} HP`);
          vfxTargets.push({
            tokenId: casterToken.id,
            text: `+${healedCaster} HP`,
            color: '#6EE7B7',
            kind: 'heal',
          });
        }
      }

      vfxTargets.push({
        tokenId: target.id,
        text: isHalfDamage
          ? `HALF -${dmgRes.finalDamage}`
          : attackRoll?.isNat20
            ? `CRIT -${dmgRes.finalDamage}!`
            : `-${dmgRes.finalDamage}`,
        color: isHalfDamage ? '#FCA5A5' : attackRoll?.isNat20 ? '#FACC15' : '#FB7185',
        kind: attackRoll?.isNat20 && !isHalfDamage ? 'crit' : 'damage',
      });

      const extraHits = Math.max(1, Math.min(3, Number(ability.flags?.hitCount || 1)));
      if (extraHits > 1 && (target.hp ?? 0) > 0) {
        for (let hitIdx = 2; hitIdx <= extraHits; hitIdx++) {
          if ((target.hp ?? 0) <= 0) break;
          const mod2 = Number(statModifiers[rollSpec.casterStat] ?? 0);
          const roll2 = rollD20({ mod: mod2, mode: effectiveMode, statKey: rollSpec.casterStat || 'STR' });
          const hit2 = roll2.isNat20 || (!roll2.isNat1 && roll2.total >= (target.ac || 12));
          if (!hit2) {
            details.push('จังหวะ ' + hitIdx + ' พลาด (' + roll2.breakdown + ')');
            vfxTargets.push({ tokenId: target.id, text: 'MISS #' + hitIdx, color: '#E2E8F0', kind: 'miss' });
            continue;
          }
          const dmgRoll2 = rollFormula(rollSpec.effectDice, statModifiers);
          let dmgVal2 = Math.max(1, dmgRoll2.total);
          if (roll2.isNat20) dmgVal2 *= 2;
          const res2 = applyDamageToToken(target, dmgVal2, {
            allTokens,
            damageType: ability.flags?.damageType || '',
          });
          if (res2.evadedByShadow) {
            details.push('จังหวะ ' + hitIdx + ' ถูกเงาหลบหลีก');
            vfxTargets.push({ tokenId: target.id, text: 'EVADED!', color: '#CFF0FE', kind: 'shield' });
          } else {
            details.push('จังหวะ ' + hitIdx + ' (' + roll2.breakdown + ') -' + res2.finalDamage + ' HP');
            vfxTargets.push({
              tokenId: target.id,
              text: roll2.isNat20 ? 'CRIT #' + hitIdx + ' -' + res2.finalDamage + '!' : '#' + hitIdx + ' -' + res2.finalDamage,
              color: roll2.isNat20 ? '#FACC15' : '#FB7185',
              kind: roll2.isNat20 ? 'crit' : 'damage',
            });
          }
        }
      }

      if (ability.onHitStatus && isEnemy && (target.hp ?? 0) > 0) {
        resolveAutoStatusSave({
          casterToken,
          target,
          onHitStatus: ability.onHitStatus,
          casterStatMod: Number(statModifiers[rollSpec.casterStat || 'STR'] ?? 0),
          targetMods,
          isTargetOwnTurn,
          allTokens,
          details,
          vfxTargets,
        });
      }

      if ((ability.flags?.pullFt || 0) > 0 && (target.hp ?? 0) > 0) {
        const pulled = stepTowardTile(
          target.col,
          target.row,
          casterToken.col,
          casterToken.row,
          ability.flags.pullFt,
          cols,
          rows,
          allTokens,
          target.id,
          { map, moverSize: getTokenSpan(target) }
        );
        if (pulled.moved) {
          target.col = pulled.col;
          target.row = pulled.row;
          details.push(`🌿 ดึง ${target.name} เข้ามา ${ability.flags.pullFt} ft`);
          vfxTargets.push({ tokenId: target.id, text: 'PULL!', color: '#A4D0C1', kind: 'status' });
        }
      }
    } else if (effType === 'domain') {
      if (isEnemy) {
        const dmgRoll = rollFormula(rollSpec.effectDice || '1d6+CHA', statModifiers);
        const dmgVal = Math.max(1, dmgRoll.total);
        if (firstEffectRollTotal === null) firstEffectRollTotal = dmgVal;
        const dmgRes = applyDamageToToken(target, dmgVal, { allTokens });
        if (dmgRes.evadedByShadow) {
          details.push(`🌑 ${target.name} ใช้เงาหลบหลีก ลบล้างดาเมจอาณาเขตเป็น 0!`);
          vfxTargets.push({ tokenId: target.id, text: 'EVADED!', color: '#CFF0FE', kind: 'shield' });
        } else {
          if (casterToken.role === 'hero' && dmgRes.finalDamage > 0 && currentRound > 0) {
            target.lastHeroHitRound = currentRound;
          }
          if (ability.flags?.zoneEnsnareEnemies && (target.hp ?? 0) > 0) {
            addStatusToToken(
              target,
              {
                id: 'ensnared',
                durationTurns: 999,
                persistent: true,
                sourceTokenId: casterToken.id,
                nadiaEnsnare: casterToken.characterId === 'nadia',
                dc: attackRoll?.total || 14,
                escapeStat: 'STR',
              },
              allTokens
            );
          }
          details.push(`${target.name} -${dmgRes.finalDamage} HP & 🌿โดนรากไม้ตรึง`);
          vfxTargets.push({ tokenId: target.id, text: `🌿 -${dmgRes.finalDamage}`, color: '#FB7185', kind: 'damage' });
        }
      } else {
        const healDice = ability.flags?.zoneHealAllies || '1d6';
        const healRoll = rollFormula(healDice, statModifiers);
        const healVal = Math.max(1, healRoll.total);
        if (firstEffectRollTotal === null) firstEffectRollTotal = healVal;
        const healed = applyHealToToken(target, healVal);
        details.push(`${target.name} +${healed} HP`);
        vfxTargets.push({ tokenId: target.id, text: `🌸 +${healed} HP`, color: '#6EE7B7', kind: 'heal' });
      }
    } else if (effType === 'heal_and_push') {
      if (!isEnemy && rollSpec.effectDice) {
        const healRoll = rollFormula(rollSpec.effectDice, statModifiers);
        const healVal = Math.max(1, healRoll.total);
        if (firstEffectRollTotal === null) firstEffectRollTotal = healVal;
        const healed = applyHealToToken(target, healVal);
        details.push(`${target.name} +${healed} HP`);
        vfxTargets.push({ tokenId: target.id, text: `+${healed} HP`, color: '#6EE7B7', kind: 'heal' });
      } else if (isEnemy && (ability.flags?.pushFt || 0) > 0) {
        const pushed = stepAwayFromTile(
          casterToken.col,
          casterToken.row,
          target.col,
          target.row,
          ability.flags.pushFt,
          cols,
          rows,
          allTokens,
          target.id,
          { map, moverSize: getTokenSpan(target) }
        );
        if (pushed.moved) {
          target.col = pushed.col;
          target.row = pushed.row;
          details.push(`💨 ผลัก ${target.name} ถอย ${ability.flags.pushFt} ft`);
          vfxTargets.push({ tokenId: target.id, text: 'PUSH!', color: '#ECC35A', kind: 'status' });
        }
      }
    } else if (effType === 'heal' && rollSpec.effectDice && !isEnemy) {
      const healRoll = rollFormula(rollSpec.effectDice, statModifiers);
      const healVal = Math.max(1, healRoll.total);
      if (firstEffectRollTotal === null) firstEffectRollTotal = healVal;
      const healed = applyHealToToken(target, healVal);
      details.push(`${target.name} +${healed} HP`);
      vfxTargets.push({ tokenId: target.id, text: `+${healed} HP`, color: '#6EE7B7', kind: 'heal' });
    } else if (effType === 'shield' && rollSpec.effectDice && !isEnemy) {
      const shRoll = rollFormula(rollSpec.effectDice, statModifiers);
      const shVal = Math.max(1, shRoll.total);
      if (firstEffectRollTotal === null) firstEffectRollTotal = shVal;

      if (shVal >= (target.shield || 0)) {
        const isUntilCaster = ability.duration?.type === 'until_caster_next_turn';
        const turnDur = ability.duration?.type === 'turns' ? ability.duration.value || 1 : 1;
        target.shield = shVal;
        target.shieldCharges = ability.flags?.charges || (ability.flags?.breakOnHit ? 1 : 0);
        target.shieldSourceTokenId = casterToken.id;
        target.shieldUntilCasterNextTurn = isUntilCaster;
        target.shieldRemainingTurns = turnDur;
        target.shieldSkipFirstEndTick = !isUntilCaster && isTargetOwnTurn;
        target.shieldBreakOnHit = Boolean(ability.flags?.breakOnHit || ability.flags?.charges === 1);
        target.channelShieldActive = Boolean(ability.flags?.channeling);
        details.push(`${target.name} ได้โล่ ${shVal}`);
      } else {
        details.push(`${target.name} คงโล่เดิมที่แข็งแกร่งกว่า (${target.shield})`);
      }

      vfxTargets.push({ tokenId: target.id, text: `🛡️ +${shVal}`, color: '#6EE7B7', kind: 'shield' });
    } else if (effType === 'status_only' && isEnemy && ability.onHitStatus && (target.hp ?? 0) > 0) {
      resolveAutoStatusSave({
        casterToken,
        target,
        onHitStatus: ability.onHitStatus,
        casterStatMod: Number(statModifiers[rollSpec.casterStat || 'CHA'] ?? 0),
        targetMods,
        isTargetOwnTurn,
        allTokens,
        details,
        vfxTargets,
      });
    }

    if (ability.statusApplied && (isEnemy || ability.targeting?.affects !== 'enemies') && (target.hp ?? 0) > 0) {
      addStatusToToken(
        target,
        {
          ...ability.statusApplied,
          sourceTokenId: casterToken.id,
          untilCasterNextTurn: ability.duration?.type === 'until_caster_next_turn',
          persistent: ability.duration?.type === 'until_escaped' || Boolean(ability.statusApplied?.persistent),
          nadiaEnsnare: Boolean(casterToken.characterId === 'nadia' && ability.statusApplied?.id === 'ensnared'),
          linkedToChanneling: Boolean(ability.flags?.channeling),
          skipFirstEndTick: ability.flags?.cancelTurn ? false : isTargetOwnTurn,
          dc: attackRoll?.total || 13,
          escapeStat: rollSpec.escapeStat || '',
        },
        allTokens
      );
      if (ability.flags?.cancelTurn) {
        details.push(`✦ หยุดการกระทำของ ${target.name} ทันที (ข้ามเทิร์น!)`);
      }
      vfxTargets.push({
        tokenId: target.id,
        text: ability.flags?.cancelTurn ? '✦ STASIS! ข้ามเทิร์น' : ability.statusApplied.label || ability.statusApplied.id,
        color: ability.vfxColor || '#A78BFA',
        kind: 'status',
      });
    }

    if (ability.flags?.grantAvs && !isEnemy) {
      addStatusToToken(
        target,
        {
          id: 'valor_avs',
          durationTurns: ability.duration?.value || 1,
          sourceTokenId: casterToken.id,
          linkedToChanneling: Boolean(ability.flags?.channeling),
          skipFirstEndTick: isTargetOwnTurn,
        },
        allTokens
      );
    }
    if (ability.flags?.applyConductive && isEnemy && (target.hp ?? 0) > 0) {
      addStatusToToken(
        target,
        {
          id: 'conductive',
          durationTurns: 2,
          sourceTokenId: casterToken.id,
          skipFirstEndTick: isTargetOwnTurn,
        },
        allTokens
      );
    }
  }

  // ลบโดมโล่ที่แตกสลายในรอบโจมตีนี้ออกจากกระดาน
  if (shatteredDomeIds.size > 0 && Array.isArray(zones)) {
    for (let i = zones.length - 1; i >= 0; i--) {
      if (shatteredDomeIds.has(zones[i].id)) {
        zones.splice(i, 1);
      }
    }
  }

  let spawnedZoneId = '';
  if (spawnsGroundZone && Array.isArray(zones)) {
    if (isAegisDomeCast) {
      const domeAc = Math.max(5, Number(attackRoll?.total || 12));
      const domeZone = {
        id: crypto.randomUUID(),
        abilityId: ability.id,
        zoneType: 'aegis_dome',
        name: ability.nameTh,
        icon: '🛡️',
        color: ability.vfxColor || '#3BAD82',
        col: originCol,
        row: originRow,
        radiusFt: targeting.radiusFt ?? 2,
        casterTokenId: casterToken.id,
        casterRole: casterToken.role,
        casterTeam: getEffectiveTokenTeam(casterToken),
        remainingTurns: 999,
        persistent: true,
        requiresFocus: true,
        domeAc,
        ensnareEnemies: false,
        healAlliesDice: '',
        damageEnemiesDice: '',
        applyConductive: false,
        dc: domeAc,
      };
      zones.push(domeZone);
      spawnedZoneId = domeZone.id;
      addStatusToToken(
        casterToken,
        {
          id: 'aegis_focus',
          durationTurns: 999,
          persistent: true,
          sourceTokenId: casterToken.id,
        },
        allTokens
      );
      details.push(`🛡️ กาง${domeZone.name} 5×5 (AC โล่ ${domeAc} · ต้องโฟกัสค้างไว้ ห้ามเดิน/โจมตี/ทำแอคชั่นอื่น)`);
    } else {
      const isAncientTree = ability.id === 'wrath_of_the_ancient_tree' || rollSpec.effectType === 'domain';
      const isHazardZone = Boolean(ability.flags?.spawnHazardZone);
      const hazardStatusDef = isHazardZone ? getEnemyStatusDef(ability.onHitStatus?.id) : null;
      const nextZone = {
        id: crypto.randomUUID(),
        abilityId: ability.id,
        zoneType: isHazardZone ? 'hazard' : 'domain',
        name: ability.nameTh,
        icon: isHazardZone ? (hazardStatusDef?.icon || '☣️') : isAncientTree ? '🌳' : '🌩️',
        color: ability.vfxColor || (isHazardZone ? '#4ADE80' : isAncientTree ? '#C084FC' : '#FFD758'),
        col: centerCol,
        row: centerRow,
        radiusFt: targeting.radiusFt ?? 2,
        casterTokenId: casterToken.id,
        casterRole: casterToken.role,
        casterTeam: getEffectiveTokenTeam(casterToken),
        remainingTurns: ability.duration?.value || 2,
        persistent: false,
        followCaster: Boolean(ability.flags?.followCaster),
        domeAc: 0,
        ensnareEnemies: Boolean(ability.flags?.zoneEnsnareEnemies),
        healAlliesDice: ability.flags?.zoneHealAllies || '',
        damageEnemiesDice: isHazardZone ? (rollSpec.effectDice || '1d8') : isAncientTree ? '' : '1d6',
        applyConductive: !isAncientTree && !isHazardZone,
        dc: isHazardZone
          ? computeStatusSaveDC(ability.onHitStatus, Number(statModifiers[rollSpec.casterStat || 'INT'] ?? 0))
          : attackRoll?.total || 14,
        onHitStatus: isHazardZone && ability.onHitStatus ? { ...ability.onHitStatus } : null,
      };

      for (let i = zones.length - 1; i >= 0; i--) {
        if (zones[i].casterTokenId === casterToken.id && zones[i].abilityId === ability.id) {
          zones.splice(i, 1);
        }
      }
      zones.push(nextZone);
      spawnedZoneId = nextZone.id;
      details.push(`${nextZone.icon} วางอาณาเขต ${nextZone.name} (${nextZone.remainingTurns} เทิร์น)`);
    }
  }

  pruneBrokenFocusDomes(zones, allTokens);
  syncFollowingZonesForTokens(zones, allTokens);

  // จัดการ Channeling (เริ่มร่าย vs ยุติการร่ายพร้อมล้างบัฟเพื่อนและดีบัฟศัตรูที่ผูกไว้)
  if (ability.flags?.channeling) {
    addStatusToToken(
      casterToken,
      {
        id: 'channeling',
        durationTurns: ability.duration?.value || 1,
        sourceTokenId: casterToken.id,
        skipFirstEndTick: isCasterOwnTurn,
      },
      allTokens
    );
  } else if (ability.category !== 'reaction') {
    const chRes = interruptChannelingIfNeeded(casterToken, 'เริ่มใช้ท่าใหม่', allTokens);
    if (chRes.interrupted && chRes.removedLabels.length > 0) {
      details.push(`🎼 ยุติการร่าย (${chRes.removedLabels.join(', ')})`);
    }
  }

  // จัดการ Stealth: แยกชัดเจนระหว่างเข้าเงาหลังร่าย vs ลอบฟันแล้วเผยตัว (กันลูป stealth ถาวร)
  if (ability.flags?.stealthAfterCast) {
    addStatusToToken(
      casterToken,
      {
        id: 'stealth',
        durationTurns: 1,
        sourceTokenId: casterToken.id,
        skipFirstEndTick: isCasterOwnTurn,
      },
      allTokens
    );
    details.push('🌑 เข้าสู่สถานะเร้นเงา (1 รอบเต็ม)');
  } else if (ability.flags?.stealthOnHit) {
    if (hadStealthBeforeCast) {
      casterToken.statuses = (casterToken.statuses || []).filter((s) => s.id !== 'stealth');
      details.push('👁️ เผยตัวหลังลอบฟันจากเงา');
    } else if (anyHit) {
      addStatusToToken(
        casterToken,
        {
          id: 'stealth',
          durationTurns: 1,
          sourceTokenId: casterToken.id,
          skipFirstEndTick: isCasterOwnTurn,
        },
        allTokens
      );
      details.push('🌑 เร้นกายเข้าเงาหลังจู่โจมสำเร็จ (1 รอบเต็ม)');
    }
  } else if (ability.category !== 'reaction' && rollSpec.effectType === 'damage' && hadStealthBeforeCast) {
    casterToken.statuses = (casterToken.statuses || []).filter((s) => s.id !== 'stealth');
    details.push('👁️ เผยตัวจากสถานะเร้นเงา');
  }

  // เก็บเกจ Burst เฉพาะท่าที่กำหนด burstGain (Basic) และโบนัส Nat 20 (+20%)
  if (cost.type !== 'burst' && casterToken.role === 'hero' && anyHit) {
    const baseGain = Number(ability.burstGain || 0);
    const critGain = attackRoll?.isNat20 ? 20 : 0;
    const gain = baseGain + critGain;
    if (gain > 0) {
      casterToken.burstGauge = Math.min(100, (casterToken.burstGauge || 0) + gain);
    }
  }

  const log = createLogEntry({
    type: 'cast',
    actorName: casterToken.name,
    actorColor: casterToken.color,
    title: `${casterToken.icon} ใช้ [${ability.tier}] ${ability.nameTh}`,
    detail: details.join(' · ') || ability.desc,
    total: attackRoll?.total ?? firstEffectRollTotal,
    isNat20: Boolean(attackRoll?.isNat20),
    isNat1: Boolean(attackRoll?.isNat1),
  });

  const blockedOrShatteredByDome = domeBlockedLogs.size > 0 || shatteredDomeIds.size > 0;
  const allMissed =
    (rollSpec.effectType === 'negate' && !evadeSucceeded) ||
    (targets.length > 0 &&
      !anyHit &&
      !blockedOrShatteredByDome &&
      (targeting.shape !== 'tile' || (Boolean(ability.flags?.warpExplode) && targets.length > 0)) &&
      rollSpec.effectType !== 'negate');

  const rollOutcome = attackRoll
    ? attackRoll.isNat20
      ? 'crit'
      : attackRoll.isNat1
        ? 'fumble'
        : allMissed
          ? 'failed'
          : 'success'
    : 'auto';

  const casterRoll = attackRoll
    ? {
        base: attackRoll.chosen,
        rolls: attackRoll.rolls,
        mode: attackRoll.mode,
        mod: attackRoll.mod,
        total: attackRoll.total,
        statKey: rollSpec.casterStat || 'D20',
        statColor: statTheme.color,
        isNat20: attackRoll.isNat20,
        isNat1: attackRoll.isNat1,
        auto: false,
        outcome: rollOutcome,
      }
    : {
        base: firstEffectRollTotal,
        rolls: [],
        mode: 'normal',
        mod: 0,
        total: firstEffectRollTotal ?? 'AUTO',
        statKey: 'D20',
        statColor: '#F2C679',
        isNat20: false,
        isNat1: false,
        auto: true,
        outcome: 'auto',
      };

  const casterMoved = Math.round(casterToken.col) !== originCol || Math.round(casterToken.row) !== originRow;
  const preSnapshots = {
    casterMove: casterMoved ? { tokenId: casterToken.id, col: originCol, row: originRow } : null,
    targets: Array.from(preTargetMap.values()),
  };

  return {
    ok: true,
    evadeSucceeded,
    log,
    vfx: {
      id: crypto.randomUUID(),
      casterId: casterToken.id,
      abilityId: ability.id,
      color: ability.vfxColor || casterToken.color || '#F2C679',
      style: presentation.style,
      sfx: allMissed && presentation.style === 'monster_magic_mega_beam' ? 'fumble_fizzle' : allMissed ? 'miss' : presentation.sfx,
      missed: allMissed,
      shape: targeting.shape,
      radiusFt: targeting.radiusFt ?? 1,
      widthFt: targeting.widthFt ?? 3,
      origin: { col: originCol, row: originRow },
      dest: beamDest || { col: centerCol, row: centerRow },
      center: { col: centerCol, row: centerRow },
      path: targetPath,
      spawnedZoneId,
      preSnapshots,
      casterRoll,
      targets: vfxTargets,
    },
  };
}