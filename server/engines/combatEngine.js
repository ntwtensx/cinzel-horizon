import crypto from 'node:crypto';
import { getStatusMeta } from '../../shared/statusEffects.js';
import { BOARD_CONFIG, getGridDistanceFt } from '../../shared/gameRules.js';
import { rollD20, rollFormula } from './diceEngine.js';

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

export function applyDamageToToken(token, rawDamage) {
  const incoming = Math.max(0, Math.round(Number(rawDamage) || 0));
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

  return { finalDamage, absorbed, shieldBroken, wokeUpNames };
}

export function applyHealToToken(token, amount) {
  const before = token.hp ?? 0;
  const maxHp = token.maxHp ?? before;
  token.hp = Math.min(maxHp, before + Math.max(0, Math.round(Number(amount) || 0)));
  return token.hp - before;
}

// แก้บั๊ก durationTurns vs remainingTurns ให้อ่านตรงกันทุกไฟล์ตัวละคร
export function addStatusToToken(token, statusPayload) {
  const meta = getStatusMeta(statusPayload.id);
  const turns = statusPayload.durationTurns ?? statusPayload.remainingTurns ?? 1;

  const nextStatus = {
    id: statusPayload.id,
    label: statusPayload.label || meta.name,
    icon: meta.icon,
    color: meta.color,
    remainingTurns: turns,
    sourceTokenId: statusPayload.sourceTokenId || '',
    untilCasterNextTurn: Boolean(statusPayload.untilCasterNextTurn),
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
}

// เลื่อนเทิร์น: ลดอายุสถานะตอนจบเทิร์นเก่า -> DoT ต้นเทิร์นใหม่พร้อม VFX -> ถ้าตายจาก DoT ข้ามคิวทันที
export function advanceCombatTurn(combatDoc, tokens) {
  const logs = [];
  const vfxEvents = [];
  if (!combatDoc.order || combatDoc.order.length === 0) {
    return { activeEntry: null, logs, vfxEvents };
  }

  // 1. จบเทิร์นของคนก่อนหน้า: ลดระยะเวลาสถานะทั่วไป (หมดอายุเมื่อเหลือ 0)
  const finishingEntry = combatDoc.order[combatDoc.turnIndex];
  if (finishingEntry) {
    const finishingToken = tokens.find((t) => t.id === finishingEntry.tokenId);
    if (finishingToken && Array.isArray(finishingToken.statuses) && finishingToken.statuses.length > 0) {
      const expiredNames = [];
      finishingToken.statuses = finishingToken.statuses.filter((st) => {
        if (st.untilCasterNextTurn) return true;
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

  // 2. วนหาผู้เข้าศึกถัดไปที่ยังมีชีวิต (หากโดน DoT ต้นเทิร์นจนตายจะข้ามไปตัวถัดไปอัตโนมัติ)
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
    if (!candidateToken || (candidateToken.hp ?? 0) <= 0) continue;

    // ปลดสถานะชนิด untilCasterNextTurn ที่ผูกกับเจ้าของเทิร์นใหม่นี้
    for (const t of tokens) {
      if (!Array.isArray(t.statuses)) continue;
      t.statuses = t.statuses.filter(
        (st) => !(st.untilCasterNextTurn && st.sourceTokenId === candidate.tokenId)
      );
    }

    // ทำงานของดาเมจต่อเนื่องต้นเทิร์น (DoT) พร้อมสร้าง VFX แสดงบนหัวโทเคน
    if (Array.isArray(candidateToken.statuses) && candidateToken.statuses.length > 0) {
      for (const st of candidateToken.statuses) {
        if (!st.dotDice || (candidateToken.hp ?? 0) <= 0) continue;
        const dot = rollFormula(st.dotDice);
        const dmgRes = applyDamageToToken(candidateToken, dot.total);

        logs.push(
          createLogEntry({
            type: 'cast',
            actorName: candidateToken.name,
            actorColor: st.color || '#FACC15',
            title: `${st.icon} ${st.label} ทำงานต้นเทิร์น -${dmgRes.finalDamage} HP`,
            detail: `ทอย ${dot.breakdown}${dmgRes.absorbed > 0 ? ` (โล่กัน ${dmgRes.absorbed})` : ''} · เหลือ HP ${candidateToken.hp}/${candidateToken.maxHp}`,
            total: dmgRes.finalDamage,
          })
        );

        vfxEvents.push({
          id: crypto.randomUUID(),
          casterId: candidateToken.id,
          color: st.color || '#FACC15',
          casterRoll: {
            base: dot.total,
            mod: 0,
            total: dot.total,
            isNat20: false,
            isNat1: false,
            auto: true,
          },
          targets: [
            {
              tokenId: candidateToken.id,
              text: `${st.icon} -${dmgRes.finalDamage}`,
              color: '#FB7185',
              kind: 'damage',
            },
          ],
        });
      }
    }

    // หากโดน DoT ช็อตจนตายคาที่ ให้ประกาศแล้วข้ามคิวไปตัวถัดไปทันที
    if ((candidateToken.hp ?? 0) <= 0) {
      logs.push(
        createLogEntry({
          type: 'system',
          actorName: candidateToken.name,
          actorColor: '#FB7185',
          title: `💀 ${candidateToken.name} สิ้นชีพจากดาเมจต่อเนื่อง!`,
          detail: 'ระบบข้ามเทิร์นไปยังผู้เข้าศึกคนถัดไปโดยอัตโนมัติ',
        })
      );
      continue;
    }

    // รีเซ็ต Action Economy & Movement Pool ของเจ้าของเทิร์นใหม่ที่ยังมีชีวิต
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
        detail: `รอบที่ ${combatDoc.round} · ระยะเดิน ${fullSpeed} ft · 1 Action + 1 Reaction`,
      })
    );
    break;
  }

  return { activeEntry, logs, vfxEvents };
}

// คำนวณการร่ายสกิล 4 หมวด: เช็กระยะ rangeFt + Mod จริงของเป้าหมาย + halfOnSave + domain
export function resolveAbilityCast({
  casterToken,
  allTokens,
  targetTokenId,
  ability,
  statModifiers = {},
  targetModifiersMap = {},
  rollMode = 'normal',
  ignoreRange = false,
}) {
  const targeting = ability.targeting || { shape: 'single', affects: 'enemies' };
  const primaryTarget = allTokens.find((t) => t.id === targetTokenId) || null;

  if (!primaryTarget) {
    return { error: 'กรุณาคลิกเลือกโทเคนบนกระดานก่อนใช้สกิล' };
  }
  if ((primaryTarget.hp ?? 0) <= 0) {
    return { error: `${primaryTarget.name} สิ้นชีพไปแล้ว ไม่สามารถใช้สกิลใส่ได้` };
  }

  // 1. ตรวจสอบระยะทางของสกิล (rangeFt) สำหรับท่าระบุเป้าหมาย/วง AoE/สายฟ้าชิ่ง
  const needsRangeCheck = ['single', 'circle', 'chain'].includes(targeting.shape);
  if (!ignoreRange && needsRangeCheck && targeting.rangeFt > 0 && primaryTarget.id !== casterToken.id) {
    const distFt = getGridDistanceFt(
      casterToken.col,
      casterToken.row,
      primaryTarget.col,
      primaryTarget.row
    );
    if (distFt > targeting.rangeFt) {
      return {
        error: `เป้าหมายอยู่ไกลเกินระยะสกิล! (ห่าง ${distFt} ft / ระยะสูงสุด ${targeting.rangeFt} ft)`,
      };
    }
  }

  // 2. คัดกรองเป้าหมายที่ยังมีชีวิตอยู่
  const livingTokens = allTokens.filter((t) => (t.hp ?? 0) > 0);
  let targets = [];

  if (targeting.shape === 'self' || targeting.shape === 'tile') {
    targets = [casterToken];
  } else if (targeting.shape === 'self_aura') {
    const r = targeting.radiusFt ?? 1;
    targets = livingTokens.filter((t) => {
      const dist = getGridDistanceFt(casterToken.col, casterToken.row, t.col, t.row);
      if (dist > r) return false;
      if (targeting.affects === 'allies') return t.role === casterToken.role;
      if (targeting.affects === 'enemies') return t.role !== casterToken.role && t.role !== 'npc';
      return t.role !== 'npc';
    });
  } else if (targeting.shape === 'circle') {
    const r = targeting.radiusFt ?? 1;
    targets = livingTokens.filter((t) => {
      const dist = getGridDistanceFt(primaryTarget.col, primaryTarget.row, t.col, t.row);
      if (dist > r) return false;
      if (targeting.affects === 'enemies') return t.role !== casterToken.role && t.role !== 'npc';
      if (targeting.affects === 'allies') return t.role === casterToken.role;
      return t.role !== 'npc';
    });
  } else if (targeting.shape === 'chain') {
    if (primaryTarget.role === casterToken.role) {
      return { error: 'กรุณาเลือกเป้าหมายฝั่งศัตรูสำหรับท่าโจมตีนี้' };
    }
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
          getGridDistanceFt(primaryTarget.col, primaryTarget.row, t.col, t.row) <= chainR
      )
      .slice(0, maxTargets - 1);
    targets = [primaryTarget, ...nearby];
  } else {
    if (targeting.affects === 'enemies' && primaryTarget.role === casterToken.role) {
      return { error: 'ท่านี้ใช้โจมตีศัตรูเท่านั้น กรุณาคลิกเลือกศัตรู' };
    }
    targets = [primaryTarget];
  }

  if (targets.length === 0) {
    return {
      error: `ไม่มีเป้าหมายที่ยังมีชีวิตอยู่ในรัศมี ${targeting.radiusFt ?? 1} ft ของสกิลนี้`,
    };
  }

  // 3. หักต้นทุน (หลังจากตรวจระยะและเป้าหมายผ่านแล้ว)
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

  // 4. ตรวจโหมดทอย AVS
  let effectiveMode = rollMode;
  const casterHasValor = (casterToken.statuses || []).some((s) => s.id === 'valor_avs');
  const primaryHasConductive = primaryTarget?.statuses?.some((s) => s.id === 'conductive');
  if (
    effectiveMode === 'normal' &&
    (casterHasValor || (ability.flags?.synergyAvs && primaryHasConductive))
  ) {
    effectiveMode = 'avs';
  }

  const rollSpec = ability.roll || {};
  let attackRoll = null;
  if (rollSpec.casterStat && !ability.flags?.autoHit && !ability.flags?.autoSuccess) {
    const mod = Number(statModifiers[rollSpec.casterStat] ?? 0);
    attackRoll = rollD20({ mod, mode: effectiveMode });
  }

  const details = [];
  if (attackRoll) {
    details.push(`ทอย ${attackRoll.breakdown}${effectiveMode === 'avs' ? ' (AVS)' : ''}`);
  } else if (ability.flags?.autoHit || ability.flags?.autoSuccess) {
    details.push('ทำงานทันที (Auto)');
  }

  // 5. ประมวลผลใส่แต่ละเป้าหมาย
  let anyHit = false;
  let firstEffectRollTotal = null;
  const vfxTargets = [];

  for (const target of targets) {
    const isEnemy = target.role !== casterToken.role;
    const targetMods = targetModifiersMap[target.id] || { STR: 1, DEX: Number(target.dexMod || 0), CON: 1, INT: 0, WIS: 0, CHA: 0 };
    let hit = true;
    let isHalfDamage = false;

    if (attackRoll && isEnemy) {
      if (rollSpec.contestedStat) {
        const saveMod = Number(targetMods[rollSpec.contestedStat] ?? 0);
        const defRoll = rollD20({ mod: saveMod });
        const targetSaved = defRoll.total > attackRoll.total;

        if (ability.flags?.halfOnSave) {
          // ต้านผ่านรับดาเมจครึ่งหนึ่ง แทนที่จะ MISS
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
      const dmgRoll = rollFormula(rollSpec.effectDice, statModifiers);
      let totalDmg = attackRoll?.isNat20 && !isHalfDamage ? dmgRoll.total * 2 : dmgRoll.total;

      const detonateKey = ability.flags?.detonateStatus;
      if (detonateKey && (target.statuses || []).some((s) => s.id === detonateKey)) {
        const bonus = rollFormula(ability.flags.detonateBonusDice || '1d6', statModifiers);
        totalDmg += bonus.total;
        target.statuses = target.statuses.filter((s) => s.id !== detonateKey);
        details.push(`⚡ ระเบิดประจุ +${bonus.total}`);
        if (ability.flags?.stunOnConductive && !isHalfDamage) {
          addStatusToToken(target, { id: 'stunned', durationTurns: 1, sourceTokenId: casterToken.id });
        }
      }

      if (isHalfDamage) {
        totalDmg = Math.max(1, Math.floor(totalDmg / 2));
      }

      if (firstEffectRollTotal === null) firstEffectRollTotal = totalDmg;
      const dmgRes = applyDamageToToken(target, totalDmg);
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
    } else if (effType === 'domain') {
      // ท่า Burst อาณาเขตมหาพฤกษาของนาเดีย: ศัตรูโดนรากไม้ตรึง+ดาเมจ เพื่อนในวงฟื้น HP
      if (isEnemy) {
        const dmgRoll = rollFormula(rollSpec.effectDice || '1d6+CHA', statModifiers);
        if (firstEffectRollTotal === null) firstEffectRollTotal = dmgRoll.total;
        const dmgRes = applyDamageToToken(target, dmgRoll.total);
        if (ability.flags?.zoneEnsnareEnemies) {
          addStatusToToken(target, {
            id: 'ensnared',
            durationTurns: 2,
            sourceTokenId: casterToken.id,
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
    } else if ((effType === 'heal' || effType === 'heal_and_push') && rollSpec.effectDice && !isEnemy) {
      const healRoll = rollFormula(rollSpec.effectDice, statModifiers);
      if (firstEffectRollTotal === null) firstEffectRollTotal = healRoll.total;
      const healed = applyHealToToken(target, healRoll.total);
      details.push(`${target.name} +${healed} HP`);
      vfxTargets.push({
        tokenId: target.id,
        text: `+${healed} HP`,
        color: '#6EE7B7',
        kind: 'heal',
      });
    } else if (effType === 'shield' && rollSpec.effectDice && !isEnemy) {
      const shRoll = rollFormula(rollSpec.effectDice, statModifiers);
      if (firstEffectRollTotal === null) firstEffectRollTotal = shRoll.total;
      target.shield = Math.max(target.shield || 0, shRoll.total);
      target.shieldCharges = ability.flags?.charges || 0;
      details.push(`${target.name} ได้โล่ ${shRoll.total}`);
      vfxTargets.push({
        tokenId: target.id,
        text: `🛡️ +${shRoll.total}`,
        color: '#6EE7B7',
        kind: 'shield',
      });
    }

    if (ability.statusApplied && (isEnemy || ability.targeting?.affects !== 'enemies')) {
      addStatusToToken(target, {
        ...ability.statusApplied,
        sourceTokenId: casterToken.id,
        untilCasterNextTurn: ability.duration?.type === 'until_caster_next_turn',
        dc: attackRoll?.total || 13,
        escapeStat: rollSpec.escapeStat || '',
      });
      vfxTargets.push({
        tokenId: target.id,
        text: ability.statusApplied.label || ability.statusApplied.id,
        color: ability.vfxColor || '#A78BFA',
        kind: 'status',
      });
    }

    if (ability.flags?.grantAvs && !isEnemy) {
      addStatusToToken(target, { id: 'valor_avs', durationTurns: 1, sourceTokenId: casterToken.id });
    }
    if (ability.flags?.applyConductive && isEnemy) {
      addStatusToToken(target, { id: 'conductive', durationTurns: 2, sourceTokenId: casterToken.id });
    }
  }

  if (ability.flags?.channeling) {
    addStatusToToken(casterToken, { id: 'channeling', durationTurns: 1, sourceTokenId: casterToken.id });
  }
  if (ability.flags?.stealth || ability.flags?.stealthAfterCast) {
    addStatusToToken(casterToken, { id: 'stealth', durationTurns: 1, sourceTokenId: casterToken.id });
    details.push('🌑 เข้าสู่สถานะเร้นเงา');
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

  const casterRoll = attackRoll
    ? {
        base: attackRoll.chosen,
        mod: attackRoll.mod,
        total: attackRoll.total,
        isNat20: attackRoll.isNat20,
        isNat1: attackRoll.isNat1,
        auto: false,
      }
    : {
        base: firstEffectRollTotal,
        mod: 0,
        total: firstEffectRollTotal ?? 'AUTO',
        isNat20: false,
        isNat1: false,
        auto: true,
      };

  return {
    ok: true,
    log,
    vfx: {
      id: crypto.randomUUID(),
      casterId: casterToken.id,
      color: ability.vfxColor || casterToken.color || '#F2C679',
      casterRoll,
      targets: vfxTargets,
    },
  };
}