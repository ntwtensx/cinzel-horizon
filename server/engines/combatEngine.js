import crypto from 'node:crypto';
import { getStatusMeta } from '../../shared/statusEffects.js';
import { getStatTheme } from '../../shared/statTheme.js';
import {
  BOARD_CONFIG,
  findDashAdjacentTile,
  getGridDistanceFt,
  getLineBeamTiles,
  getTokenDistanceFt,
  getTokenOccupiedTiles,
  isInsideBoard,
  isTileOccupied,
  isWithinRadiusFt,
  stepAwayFromTile,
  stepTowardTile,
} from '../../shared/gameRules.js';
import { rollD20, rollFormula } from './diceEngine.js';

// รายชื่อสกิลที่มี VFX และ SFX ออกแบบเฉพาะแยกกัน 1 ต่อ 1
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
      return {
        tokenId: token.id,
        characterId: token.characterId || '',
        name: token.name,
        icon: token.icon || '⚔️',
        color: token.color || '#F2C679',
        role: token.role,
        rolled: false,
        roll: 0,
        dexMod: Number(token.dexMod || 0),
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

// ปลดสถานะ Channeling และบัฟที่ผูกกับการร่ายค้างเมื่อถูกขัดจังหวะ
export function interruptChannelingIfNeeded(token, reason = 'ถูกขัดจังหวะ') {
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
      removedLabels.push(st.label || 'กำลังร่าย');
      return false;
    }
    if (st.linkedToChanneling) {
      removedLabels.push(st.label || getStatusMeta(st.id).name);
      return false;
    }
    return true;
  });

  if (token.channelShieldActive) {
    token.shield = 0;
    token.shieldCharges = 0;
    token.channelShieldActive = false;
    removedLabels.push('โล่ร่ายค้าง');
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

function resolveVanishFollowupBonus(casterToken, ability, statModifiers, isCrit) {
  const hasStealth = (casterToken.statuses || []).some((s) => s.id === 'stealth');
  if (!hasStealth) return { bonusTotal: 0, breakdown: '' };

  const formula = ability?.flags?.vanishFollowupDice || '1d6';
  const bonusRoll = rollFormula(formula, statModifiers);
  const bonusTotal = isCrit ? bonusRoll.total * 2 : bonusRoll.total;
  return {
    bonusTotal,
    breakdown: `${bonusRoll.breakdown}${isCrit ? '×2 (CRIT)' : ''}`,
  };
}

export function applyDamageToToken(token, rawDamage) {
  const incoming = Math.max(0, Math.round(Number(rawDamage) || 0));

  if (tryConsumeShadowEvasion(token, incoming)) {
    return {
      finalDamage: 0,
      absorbed: 0,
      shieldBroken: false,
      wokeUpNames: [],
      evadedByShadow: true,
    };
  }

  let absorbed = 0;
  let shieldBroken = false;

  if ((token.shield || 0) > 0 && incoming > 0) {
    absorbed = Math.min(token.shield, incoming);
    if (token.shieldCharges === 1) {
      token.shield = 0;
      token.shieldCharges = 0;
      shieldBroken = true;
    } else {
      token.shield = Math.max(0, token.shield - absorbed);
      if (token.shield === 0) shieldBroken = true;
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
    const chRes = interruptChannelingIfNeeded(token, 'โดนดาเมจขัดจังหวะ');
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
  };
}

export function applyHealToToken(token, amount) {
  const before = token.hp ?? 0;
  const maxHp = token.maxHp ?? before;
  token.hp = Math.min(maxHp, before + Math.max(0, Math.round(Number(amount) || 0)));
  return token.hp - before;
}

export function addStatusToToken(token, statusPayload) {
  const meta = getStatusMeta(statusPayload.id);
  const turns = statusPayload.durationTurns ?? statusPayload.remainingTurns ?? 1;

  const nextStatus = {
    id: statusPayload.id,
    label: statusPayload.label || meta.name,
    icon: statusPayload.icon || meta.icon,
    color: statusPayload.color || meta.color,
    remainingTurns: turns,
    skipFirstEndTick: Boolean(statusPayload.skipFirstEndTick),
    sourceTokenId: statusPayload.sourceTokenId || '',
    untilCasterNextTurn: Boolean(statusPayload.untilCasterNextTurn),
    linkedToChanneling: Boolean(statusPayload.linkedToChanneling),
    dc: statusPayload.dc ?? 12,
    escapeStat: statusPayload.escapeStat || meta.escapeStat || '',
    lockMove: statusPayload.lockMove ?? Boolean(meta.lockMove),
    lockAction: statusPayload.lockAction ?? Boolean(meta.lockAction),
    breakOnDamage: statusPayload.breakOnDamage ?? Boolean(meta.breakOnDamage),
    dotDice: statusPayload.dotDice || meta.dotDice || '',
  };

  token.statuses = [
    ...(token.statuses || []).filter((s) => s.id !== nextStatus.id),
    nextStatus,
  ];

  if (CHANNEL_INTERRUPT_STATUS_IDS.has(nextStatus.id)) {
    interruptChannelingIfNeeded(token, `ติดสถานะ ${nextStatus.label}`);
  }
}

function tickCasterZones(zones, casterTokenId, logs) {
  if (!Array.isArray(zones) || zones.length === 0) return;
  for (let i = zones.length - 1; i >= 0; i--) {
    const z = zones[i];
    if (z.casterTokenId !== casterTokenId) continue;
    // โดมโล่ถาวร (เช่น ม่านดารากาลพิทักษ์) ไม่หมดอายุตามเทิร์น อยู่ตลอดจนกว่าจะถูกทำลาย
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

export function advanceCombatTurn(combatDoc, tokens, zones = []) {
  const logs = [];
  const vfxEvents = [];
  if (!combatDoc.order || combatDoc.order.length === 0) {
    return { activeEntry: null, logs, vfxEvents };
  }

  // 1. จบเทิร์นของคนก่อนหน้า
  const finishingEntry = combatDoc.order[combatDoc.turnIndex];
  if (finishingEntry) {
    const finishingToken = tokens.find((t) => t.id === finishingEntry.tokenId);
    if (finishingToken && Array.isArray(finishingToken.statuses) && finishingToken.statuses.length > 0) {
      const expiredNames = [];
      finishingToken.statuses = finishingToken.statuses.filter((st) => {
        if (st.untilCasterNextTurn) return true;
        if (st.skipFirstEndTick) {
          st.skipFirstEndTick = false;
          return true;
        }
        st.remainingTurns = (st.remainingTurns ?? 1) - 1;
        if (st.remainingTurns <= 0) {
          expiredNames.push(`${st.icon || '✦'} ${st.label}`);
          return false;
        }
        return true;
      });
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

    for (const t of tokens) {
      if (!Array.isArray(t.statuses)) continue;
      t.statuses = t.statuses.filter(
        (st) => !(st.untilCasterNextTurn && st.sourceTokenId === candidate.tokenId)
      );
    }
    tickCasterZones(zones, candidate.tokenId, logs);

    if (!candidateToken || (candidateToken.hp ?? 0) <= 0) continue;

    // ผลของพื้นอาณาเขตค้างบนแมพต้นเทิร์น (ข้ามโดมโล่ป้องกัน aegis_dome)
    if (Array.isArray(zones) && zones.length > 0) {
      for (const z of zones) {
        if (z.zoneType === 'aegis_dome') continue;
        if ((candidateToken.hp ?? 0) <= 0) break;
        const inZone = getTokenOccupiedTiles(candidateToken).some((cell) =>
          isWithinRadiusFt(z.col, z.row, cell.col, cell.row, z.radiusFt)
        );
        if (!inZone) continue;

        const isAlly = candidateToken.role === z.casterRole;
        if (isAlly && z.healAlliesDice) {
          const preSnap = cloneTokenSnapshot(candidateToken);
          const healRoll = rollFormula(z.healAlliesDice);
          const healed = applyHealToToken(candidateToken, healRoll.total);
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
            const dmgRes = applyDamageToToken(candidateToken, zDmg.total);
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
              logs.push(
                createLogEntry({
                  type: 'cast',
                  actorName: candidateToken.name,
                  actorColor: z.color,
                  title: `${z.icon} อาณาเขต ${z.name} ทำงาน -${dmgRes.finalDamage} HP`,
                  detail: `ทอย ${zDmg.breakdown} (เหลือ HP ${candidateToken.hp}/${candidateToken.maxHp})${dmgRes.channelInterrupted ? ' · 🎼 ขัดจังหวะการร่าย!' : ''}`,
                  total: dmgRes.finalDamage,
                })
              );
              vfxEvents.push({
                id: crypto.randomUUID(),
                casterId: candidateToken.id,
                color: z.color,
                style: 'wrath_of_lightning',
                sfx: 'wrath_of_lightning',
                origin: { col: z.col, row: Math.max(0, z.row - 2) },
                center: { col: candidateToken.col, row: candidateToken.row },
                path: [{ tokenId: candidateToken.id, col: candidateToken.col, row: candidateToken.row }],
                casterRoll: { base: zDmg.total, mod: 0, total: zDmg.total, auto: true, outcome: 'auto' },
                preSnapshots: { casterMove: null, targets: [preSnap] },
                targets: [{ tokenId: candidateToken.id, text: `${z.icon} -${dmgRes.finalDamage}`, color: '#FB7185', kind: 'damage' }],
              });
            }
          }
          if ((candidateToken.hp ?? 0) > 0 && z.ensnareEnemies) {
            addStatusToToken(candidateToken, {
              id: 'ensnared',
              durationTurns: 1,
              sourceTokenId: z.casterTokenId,
              dc: z.dc || 14,
              escapeStat: 'STR',
            });
            logs.push(
              createLogEntry({
                type: 'cast',
                actorName: candidateToken.name,
                actorColor: z.color,
                title: `🌿 รากไม้อาณาเขตตรึง ${candidateToken.name}`,
                detail: 'ห้ามเดิน 1 เทิร์น (สลัดหลุดด้วย 1D20+STR)',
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
            addStatusToToken(candidateToken, {
              id: 'conductive',
              durationTurns: 1,
              sourceTokenId: z.casterTokenId,
            });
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
        const dmgRes = applyDamageToToken(candidateToken, dot.total);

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
}) {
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
    if (isTileOccupied(allTokens, destCol, destRow, casterToken.id)) {
      return { error: 'ช่องนั้นมีตัวละครอื่นยืนอยู่ ไม่สามารถวาร์ปทับได้' };
    }
    centerCol = destCol;
    centerRow = destRow;
    targets = [casterToken];
  } else if (targeting.shape === 'self') {
    targets = [casterToken];
  } else if (targeting.shape === 'self_aura') {
    const r = targeting.radiusFt ?? 1;
    targets = livingTokens.filter((t) => {
      const hitAny = getTokenOccupiedTiles(t).some((cell) =>
        isWithinRadiusFt(originCol, originRow, cell.col, cell.row, r)
      );
      if (!hitAny) return false;
      if (targeting.affects === 'allies') return t.role === casterToken.role;
      if (targeting.affects === 'enemies') return t.role !== casterToken.role && t.role !== 'npc';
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
      if (targeting.affects === 'enemies' && (t.role === casterToken.role || t.role === 'npc')) {
        return false;
      }
      if (targeting.affects === 'allies' && t.role !== casterToken.role) return false;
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
      if (targeting.affects === 'enemies') return t.role !== casterToken.role && t.role !== 'npc';
      if (targeting.affects === 'allies') return t.role === casterToken.role;
      return t.role !== 'npc';
    });
  } else {
    if (!primaryTarget) {
      return { error: 'กรุณาคลิกเลือกโทเคนบนกระดานก่อนใช้สกิล' };
    }
    if ((primaryTarget.hp ?? 0) <= 0) {
      return { error: `${primaryTarget.name} สิ้นชีพไปแล้ว ไม่สามารถใช้สกิลใส่ได้` };
    }
    if (targeting.affects === 'enemies' && primaryTarget.role === casterToken.role) {
      return { error: 'ท่านี้ใช้โจมตีศัตรูเท่านั้น กรุณาคลิกเลือกศัตรู' };
    }
    if (targeting.affects === 'allies' && primaryTarget.role !== casterToken.role) {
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
        casterToken.id
      );
      if (!dashPos) {
        return { error: 'ไม่มีช่องว่างรอบเป้าหมายสำหรับพุ่งประชิด' };
      }
      pendingDashPos = dashPos;
    }

    centerCol = Math.round(primaryTarget.col);
    centerRow = Math.round(primaryTarget.row);

    if (targeting.shape === 'chain') {
      const hasConductive = (primaryTarget.statuses || []).some((s) => s.id === 'conductive');
      const maxTargets =
        (targeting.maxTargets || 3) + (hasConductive ? ability.flags?.synergyExtraTargets || 0 : 0);
      const chainR = targeting.chainRadiusFt ?? 2;
      const nearby = livingTokens
        .filter(
          (t) =>
            t.id !== primaryTarget.id &&
            t.role !== casterToken.role &&
            t.role !== 'npc' &&
            getTokenDistanceFt(primaryTarget, t) <= chainR
        )
        .slice(0, maxTargets - 1);
      targets = [primaryTarget, ...nearby];
    } else {
      targets = [primaryTarget];
    }
  }

  const spawnsGroundZone = ability.duration?.type === 'ground_zone' || isAegisDomeCast;
  if (targets.length === 0 && !spawnsGroundZone) {
    return {
      error:
        targeting.shape === 'line'
          ? 'ไม่มีศัตรูที่ยังมีชีวิตอยู่ในแนวลำแสงนี้!'
          : `ไม่มีเป้าหมายที่ยังมีชีวิตอยู่ในรัศมี ${targeting.radiusFt ?? 1} ft ของสกิลนี้`,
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

  const cost = ability.cost || { type: 'free', amount: 0 };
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

  if (targeting.shape === 'tile' && ability.flags?.movement === 'teleport') {
    casterToken.col = centerCol;
    casterToken.row = centerRow;
    details.push(`✨ วาร์ปไปยังช่อง (${centerCol}, ${centerRow})`);
    vfxTargets.push({
      tokenId: casterToken.id,
      text: '✨ BLINK!',
      color: ability.vfxColor || '#CFF0FE',
      kind: 'status',
    });
  } else if (pendingDashPos?.moved) {
    casterToken.col = pendingDashPos.col;
    casterToken.row = pendingDashPos.row;
    details.push(`💨 พุ่งประชิดสู่ (${pendingDashPos.col}, ${pendingDashPos.row})`);
  }

  let effectiveMode = rollMode;
  const casterHasValor = (casterToken.statuses || []).some((s) => s.id === 'valor_avs');
  const primaryHasConductive = primaryTarget?.statuses?.some((s) => s.id === 'conductive');
  if (
    effectiveMode === 'normal' &&
    (casterHasValor || (ability.flags?.synergyAvs && primaryHasConductive))
  ) {
    effectiveMode = 'avs';
  }

  let attackRoll = null;
  if (rollSpec.casterStat && !ability.flags?.autoHit && !ability.flags?.autoSuccess) {
    const mod = Number(statModifiers[rollSpec.casterStat] ?? 0);
    attackRoll = rollD20({ mod, mode: effectiveMode, statKey: rollSpec.casterStat });
  }

  if (attackRoll) {
    details.push(`ทอย ${attackRoll.breakdown}${effectiveMode === 'avs' ? ' (AVS)' : ''}`);
  } else if (ability.flags?.autoHit || ability.flags?.autoSuccess) {
    details.push('ทำงานทันที (Auto)');
  }

  if (rollSpec.effectType === 'negate' && (ability.flags?.selfDisplaceFt || 0) < 0) {
    const steps = Math.abs(ability.flags.selfDisplaceFt);
    const threat =
      (primaryTarget && primaryTarget.role !== casterToken.role ? primaryTarget : null) ||
      livingTokens
        .filter((t) => t.role !== casterToken.role && t.role !== 'npc')
        .sort(
          (a, b) =>
            getTokenDistanceFt(casterToken, a) - getTokenDistanceFt(casterToken, b)
        )[0] ||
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
        casterToken.id
      );
      if (back.moved) {
        casterToken.col = back.col;
        casterToken.row = back.row;
        details.push(`💨 ถอยหลบ ${steps} ft สู่ (${back.col}, ${back.row})`);
      }
    }
    vfxTargets.push({
      tokenId: casterToken.id,
      text: `EVADE ${attackRoll?.total ?? ''}!`,
      color: ability.vfxColor || '#90C4DA',
      kind: 'shield',
    });
  }

  let anyHit = false;
  let firstEffectRollTotal = null;
  const shatteredDomeIds = new Set();
  const domeBlockedLogs = new Set();

  for (const target of targets) {
    if (targeting.shape === 'tile' || rollSpec.effectType === 'negate') continue;

    // กรณีกางโดมม่านดารากาลพิทักษ์: ปักเอฟเฟกต์คุ้มกันให้เพื่อนในระยะ 5×5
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

    const isEnemy = target.role !== casterToken.role;
    const isTargetOwnTurn = Boolean(activeTurnTokenId && target.id === activeTurnTokenId);

    // ตรวจโดมม่านดารากาลพิทักษ์ (Aegis Dome): การโจมตีของศัตรูต้องเจาะ AC ของโดมก่อน
    if (isEnemy && Array.isArray(zones) && zones.length > 0) {
      const protectingDome = zones.find(
        (z) =>
          z.zoneType === 'aegis_dome' &&
          z.casterRole === target.role &&
          getTokenOccupiedTiles(target).some((cell) =>
            isWithinRadiusFt(z.col, z.row, cell.col, cell.row, z.radiusFt ?? 2)
          )
      );

      if (protectingDome) {
        const domeAc = Math.max(5, Number(protectingDome.domeAc || protectingDome.dc || 12));
        const breached =
          shatteredDomeIds.has(protectingDome.id) ||
          !attackRoll ||
          attackRoll.isNat20 ||
          (!attackRoll.isNat1 && attackRoll.total >= domeAc);

        if (!breached) {
          if (!domeBlockedLogs.has(protectingDome.id)) {
            domeBlockedLogs.add(protectingDome.id);
            details.push(`🛡️ ${protectingDome.name} (AC ${domeAc}) ป้องกันการโจมตีไว้ได้อย่างสมบูรณ์!`);
          }
          vfxTargets.push({
            tokenId: target.id,
            text: `🛡️ BLOCK (AC ${domeAc})`,
            color: protectingDome.color || '#3BAD82',
            kind: 'shield',
          });
          continue;
        }

        // ทะลุค่า AC ของโดม -> โดมแตกสลาย แต่รับดาเมจแทนคนข้างในทั้งหมด (0 ดาเมจ!)
        if (!shatteredDomeIds.has(protectingDome.id)) {
          shatteredDomeIds.add(protectingDome.id);
          details.push(
            `💥 ทะลุ AC ${domeAc}! ${protectingDome.name} แตกสลายแต่ปกป้องทุกคนข้างในไร้รอยขีดข่วน`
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
      STR: 1,
      DEX: Number(target.dexMod || 0),
      CON: 1,
      INT: 0,
      WIS: 0,
      CHA: 0,
    };
    let hit = true;
    let isHalfDamage = false;

    if (attackRoll && isEnemy) {
      if (rollSpec.contestedStat) {
        const saveMod = Number(targetMods[rollSpec.contestedStat] ?? 0);
        const defRoll = rollD20({ mod: saveMod, statKey: rollSpec.contestedStat });
        const targetSaved = defRoll.total > attackRoll.total;

        if (ability.flags?.halfOnSave) {
          isHalfDamage = targetSaved;
          details.push(
            `${target.name} ต้าน ${rollSpec.contestedStat} ${defRoll.breakdown} → ${targetSaved ? 'ลดครึ่ง!' : 'โดนเต็ม!'}`
          );
        } else {
          hit = !targetSaved;
          details.push(
            `${target.name} ต้าน ${rollSpec.contestedStat} ${defRoll.breakdown} → ${hit ? 'แพ้!' : 'ต้านสำเร็จ'}`
          );
        }
      } else {
        hit = attackRoll.isNat20 || (!attackRoll.isNat1 && attackRoll.total >= (target.ac || 12));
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
      continue;
    }

    anyHit = true;

    const effType = rollSpec.effectType;
    if (effType === 'damage' && rollSpec.effectDice && isEnemy) {
      const isCritHit = Boolean(attackRoll?.isNat20 && !isHalfDamage);
      const dmgRoll = rollFormula(rollSpec.effectDice, statModifiers);
      let totalDmg = isCritHit ? dmgRoll.total * 2 : dmgRoll.total;

      const followup = resolveVanishFollowupBonus(casterToken, ability, statModifiers, isCritHit);
      if (followup.bonusTotal > 0) {
        totalDmg += followup.bonusTotal;
        details.push(`🗡️ โจมตีประสานเร้นเงา +${followup.bonusTotal} (${followup.breakdown})`);
      }

      const detonateKey = ability.flags?.detonateStatus;
      if (detonateKey && (target.statuses || []).some((s) => s.id === detonateKey)) {
        const bonus = rollFormula(ability.flags.detonateBonusDice || '1d6', statModifiers);
        totalDmg += bonus.total;
        target.statuses = target.statuses.filter((s) => s.id !== detonateKey);
        details.push(`⚡ ระเบิดประจุ +${bonus.total}`);
        if (ability.flags?.stunOnConductive && !isHalfDamage) {
          addStatusToToken(target, {
            id: 'stunned',
            durationTurns: 1,
            sourceTokenId: casterToken.id,
            skipFirstEndTick: isTargetOwnTurn,
          });
        }
      }

      if (isHalfDamage) {
        totalDmg = Math.max(1, Math.floor(totalDmg / 2));
      }

      if (firstEffectRollTotal === null) firstEffectRollTotal = totalDmg;
      const dmgRes = applyDamageToToken(target, totalDmg);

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

      details.push(
        `${target.name} -${dmgRes.finalDamage} HP${isHalfDamage ? ' (ครึ่ง)' : ''}${dmgRes.absorbed > 0 ? ` (โล่กัน ${dmgRes.absorbed})` : ''}${dmgRes.shieldBroken ? ' 🛡️แตก!' : ''}`
      );
      if (dmgRes.wokeUpNames.length > 0) {
        details.push(`ตื่นจาก ${dmgRes.wokeUpNames.join(', ')}`);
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
          target.id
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
        if (firstEffectRollTotal === null) firstEffectRollTotal = dmgRoll.total;
        const dmgRes = applyDamageToToken(target, dmgRoll.total);
        if (dmgRes.evadedByShadow) {
          details.push(`🌑 ${target.name} ใช้เงาหลบหลีก ลบล้างดาเมจอาณาเขตเป็น 0!`);
          vfxTargets.push({
            tokenId: target.id,
            text: 'EVADED!',
            color: '#CFF0FE',
            kind: 'shield',
          });
        } else {
          if (ability.flags?.zoneEnsnareEnemies && (target.hp ?? 0) > 0) {
            addStatusToToken(target, {
              id: 'ensnared',
              durationTurns: 1,
              sourceTokenId: casterToken.id,
              skipFirstEndTick: isTargetOwnTurn,
              dc: attackRoll?.total || 14,
              escapeStat: 'STR',
            });
          }
          details.push(`${target.name} -${dmgRes.finalDamage} HP & 🌿โดนรากไม้ตรึง`);
          vfxTargets.push({
            tokenId: target.id,
            text: `🌿 -${dmgRes.finalDamage}`,
            color: '#FB7185',
            kind: 'damage',
          });
        }
      } else {
        const healDice = ability.flags?.zoneHealAllies || '1d6';
        const healRoll = rollFormula(healDice, statModifiers);
        if (firstEffectRollTotal === null) firstEffectRollTotal = healRoll.total;
        const healed = applyHealToToken(target, healRoll.total);
        details.push(`${target.name} +${healed} HP`);
        vfxTargets.push({
          tokenId: target.id,
          text: `🌸 +${healed} HP`,
          color: '#6EE7B7',
          kind: 'heal',
        });
      }
    } else if (effType === 'heal_and_push') {
      if (!isEnemy && rollSpec.effectDice) {
        const healRoll = rollFormula(rollSpec.effectDice, statModifiers);
        if (firstEffectRollTotal === null) firstEffectRollTotal = healRoll.total;
        const healed = applyHealToToken(target, healRoll.total);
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
          target.id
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
      if (firstEffectRollTotal === null) firstEffectRollTotal = healRoll.total;
      const healed = applyHealToToken(target, healRoll.total);
      details.push(`${target.name} +${healed} HP`);
      vfxTargets.push({ tokenId: target.id, text: `+${healed} HP`, color: '#6EE7B7', kind: 'heal' });
    } else if (effType === 'shield' && rollSpec.effectDice && !isEnemy) {
      const shRoll = rollFormula(rollSpec.effectDice, statModifiers);
      if (firstEffectRollTotal === null) firstEffectRollTotal = shRoll.total;
      target.shield = Math.max(target.shield || 0, shRoll.total);
      target.shieldCharges = ability.flags?.charges || 0;
      if (ability.flags?.channeling) {
        target.channelShieldActive = true;
      }
      details.push(`${target.name} ได้โล่ ${shRoll.total}`);
      vfxTargets.push({ tokenId: target.id, text: `🛡️ +${shRoll.total}`, color: '#6EE7B7', kind: 'shield' });
    }

    if (ability.statusApplied && (isEnemy || ability.targeting?.affects !== 'enemies') && (target.hp ?? 0) > 0) {
      addStatusToToken(target, {
        ...ability.statusApplied,
        sourceTokenId: casterToken.id,
        untilCasterNextTurn: ability.duration?.type === 'until_caster_next_turn',
        linkedToChanneling: Boolean(ability.flags?.channeling && !isEnemy),
        // หากเป็นท่าหยุดเทิร์น (Astral Stasis) ตอนเทิร์นศัตรู ให้หมดหลังข้ามเทิร์นนี้ไป
        skipFirstEndTick: ability.flags?.cancelTurn ? false : isTargetOwnTurn,
        dc: attackRoll?.total || 13,
        escapeStat: rollSpec.escapeStat || '',
      });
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
      addStatusToToken(target, {
        id: 'valor_avs',
        durationTurns: 1,
        sourceTokenId: casterToken.id,
        linkedToChanneling: Boolean(ability.flags?.channeling),
        skipFirstEndTick: isTargetOwnTurn,
      });
    }
    if (ability.flags?.applyConductive && isEnemy && (target.hp ?? 0) > 0) {
      addStatusToToken(target, {
        id: 'conductive',
        durationTurns: 2,
        sourceTokenId: casterToken.id,
        skipFirstEndTick: isTargetOwnTurn,
      });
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
        remainingTurns: 999,
        persistent: true,
        domeAc,
        ensnareEnemies: false,
        healAlliesDice: '',
        damageEnemiesDice: '',
        applyConductive: false,
        dc: domeAc,
      };
      zones.push(domeZone);
      spawnedZoneId = domeZone.id;
      details.push(`🛡️ กาง${domeZone.name} 5×5 (AC โล่ ${domeAc} · อยู่ตลอดจนกว่าจะแตก)`);
    } else {
      const isAncientTree = ability.id === 'wrath_of_the_ancient_tree' || rollSpec.effectType === 'domain';
      const nextZone = {
        id: crypto.randomUUID(),
        abilityId: ability.id,
        zoneType: 'domain',
        name: ability.nameTh,
        icon: isAncientTree ? '🌳' : '🌩️',
        color: ability.vfxColor || (isAncientTree ? '#C084FC' : '#FFD758'),
        col: centerCol,
        row: centerRow,
        radiusFt: targeting.radiusFt ?? 2,
        casterTokenId: casterToken.id,
        casterRole: casterToken.role,
        remainingTurns: ability.duration?.value || 2,
        persistent: false,
        domeAc: 0,
        ensnareEnemies: Boolean(ability.flags?.zoneEnsnareEnemies),
        healAlliesDice: ability.flags?.zoneHealAllies || '',
        damageEnemiesDice: isAncientTree ? '' : '1d6',
        applyConductive: !isAncientTree,
        dc: attackRoll?.total || 14,
      };

      for (let i = zones.length - 1; i >= 0; i--) {
        if (zones[i].casterTokenId === casterToken.id && zones[i].abilityId === ability.id) {
          zones.splice(i, 1);
        }
      }
      zones.push(nextZone);
      spawnedZoneId = nextZone.id;
      details.push(
        `${nextZone.icon} วางอาณาเขต ${nextZone.name} (${nextZone.remainingTurns} เทิร์น)`
      );
    }
  }

  const isCasterOwnTurn = Boolean(activeTurnTokenId && casterToken.id === activeTurnTokenId);

  if (ability.flags?.channeling) {
    addStatusToToken(casterToken, {
      id: 'channeling',
      durationTurns: 1,
      sourceTokenId: casterToken.id,
      skipFirstEndTick: isCasterOwnTurn,
    });
  } else if (ability.category !== 'reaction') {
    const chRes = interruptChannelingIfNeeded(casterToken, 'เริ่มใช้ท่าใหม่');
    if (chRes.interrupted && chRes.removedLabels.length > 0) {
      details.push(`🎼 ยุติการร่าย (${chRes.removedLabels.join(', ')})`);
    }
  }

  if (ability.flags?.stealth || ability.flags?.stealthAfterCast) {
    addStatusToToken(casterToken, {
      id: 'stealth',
      durationTurns: 1,
      sourceTokenId: casterToken.id,
      skipFirstEndTick: isCasterOwnTurn,
    });
    details.push('🌑 เข้าสู่สถานะเร้นเงา (1 รอบเต็ม)');
  } else if (ability.category !== 'reaction' && rollSpec.effectType === 'damage') {
    const hadStealth = (casterToken.statuses || []).some((s) => s.id === 'stealth');
    if (hadStealth) {
      casterToken.statuses = casterToken.statuses.filter((s) => s.id !== 'stealth');
      details.push('👁️ เผยตัวจากสถานะเร้นเงา');
    }
  }

  if (cost.type !== 'burst' && casterToken.role === 'hero' && anyHit) {
    const gain = (ability.burstGain || 12) + (attackRoll?.isNat20 ? 20 : 0);
    casterToken.burstGauge = Math.min(100, (casterToken.burstGauge || 0) + gain);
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

  const presentation = resolveAbilityPresentation(ability);
  const blockedOrShatteredByDome = domeBlockedLogs.size > 0 || shatteredDomeIds.size > 0;
  const allMissed =
    targets.length > 0 &&
    !anyHit &&
    !blockedOrShatteredByDome &&
    targeting.shape !== 'tile' &&
    rollSpec.effectType !== 'negate';

  const rollOutcome = attackRoll
    ? attackRoll.isNat20
      ? 'crit'
      : attackRoll.isNat1
        ? 'fumble'
        : allMissed
          ? 'failed'
          : 'success'
    : 'auto';

  const statTheme = getStatTheme(rollSpec.casterStat || 'D20');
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
    casterMove: casterMoved
      ? { tokenId: casterToken.id, col: originCol, row: originRow }
      : null,
    targets: Array.from(preTargetMap.values()),
  };

  return {
    ok: true,
    log,
    vfx: {
      id: crypto.randomUUID(),
      casterId: casterToken.id,
      abilityId: ability.id,
      color: ability.vfxColor || casterToken.color || '#F2C679',
      style: presentation.style,
      sfx: allMissed ? 'miss' : presentation.sfx,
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