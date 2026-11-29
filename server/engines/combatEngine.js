import crypto from 'node:crypto';
import { getStatusMeta } from '../../shared/statusEffects.js';
import { getGridDistanceFt } from '../../shared/gameRules.js';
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

// เตรียมรายชื่อผู้เข้าศึก (เฉพาะตัวที่ยังมีชีวิต และไม่ใช่ชาวบ้าน NPC) สำหรับเฟส Popup กดทอยเต๋า
export function createPendingInitiativeOrder(tokens = []) {
  return tokens
    .filter((t) => t.role !== 'npc' && (t.hp ?? 0) > 0)
    .map((token) => ({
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
    }));
}

// เรียงคิว Initiative จากมากไปน้อย (เท่ากันดู DEX Mod ก่อน แล้วให้ฮีโร่ก่อน)
export function sortInitiativeOrder(order = []) {
  return [...order].sort((a, b) => {
    if (b.total !== a.total) return b.total - a.total;
    if (b.dexMod !== a.dexMod) return b.dexMod - a.dexMod;
    return a.role === 'hero' ? -1 : 1;
  });
}

// คำนวณรับดาเมจ: หักโล่ก่อน + ปลุกสถานะตื่นเมื่อโดนตี + สะสมเกจ Burst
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

export function addStatusToToken(token, statusPayload) {
  const meta = getStatusMeta(statusPayload.id);
  const nextStatus = {
    id: statusPayload.id,
    label: statusPayload.label || meta.name,
    icon: meta.icon,
    color: meta.color,
    remainingTurns: statusPayload.remainingTurns ?? 1,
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

// เลื่อนเทิร์นถัดไปพร้อมข้ามตัวที่ตายแล้วอัตโนมัติ
export function advanceCombatTurn(combatDoc, tokens) {
  const logs = [];
  if (!combatDoc.order || combatDoc.order.length === 0) {
    return { activeEntry: null, logs };
  }

  const totalSlots = combatDoc.order.length;
  let nextIndex = combatDoc.turnIndex;
  let foundLiving = false;

  for (let step = 0; step < totalSlots; step++) {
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
    if (candidateToken && (candidateToken.hp ?? 0) > 0) {
      foundLiving = true;
      break;
    }
  }

  if (!foundLiving) {
    return { activeEntry: null, logs };
  }

  combatDoc.turnIndex = nextIndex;
  const activeEntry = combatDoc.order[nextIndex];
  activeEntry.actionUsed = false;
  activeEntry.reactionUsed = false;

  const activeToken = tokens.find((t) => t.id === activeEntry.tokenId);

  // ปลดสถานะชนิด untilCasterNextTurn ของเจ้าของเทิร์นนี้
  for (const t of tokens) {
    if (!Array.isArray(t.statuses)) continue;
    t.statuses = t.statuses.filter(
      (st) => !(st.untilCasterNextTurn && st.sourceTokenId === activeEntry.tokenId)
    );
  }

  // เช็กดาเมจต้นเทิร์น (เช่น อัสนีจองจำ 1d4) และลดเวลาสถานะ
  if (activeToken && Array.isArray(activeToken.statuses)) {
    const expired = [];
    for (const st of activeToken.statuses) {
      if (st.dotDice) {
        const dot = rollFormula(st.dotDice);
        const dmgRes = applyDamageToToken(activeToken, dot.total);
        logs.push(
          createLogEntry({
            type: 'cast',
            actorName: activeToken.name,
            actorColor: st.color || '#FACC15',
            title: `${st.icon} ${st.label} ช็อตต้นเทิร์น -${dmgRes.finalDamage} HP`,
            detail: `ทอย ${dot.breakdown} (เหลือ HP ${activeToken.hp}/${activeToken.maxHp})`,
            total: dmgRes.finalDamage,
          })
        );
      }
      if (!st.untilCasterNextTurn) {
        st.remainingTurns = (st.remainingTurns ?? 1) - 1;
        if (st.remainingTurns < 0) expired.push(st.id);
      }
    }
    if (expired.length > 0) {
      activeToken.statuses = activeToken.statuses.filter((s) => !expired.includes(s.id));
    }
  }

  logs.push(
    createLogEntry({
      type: 'turn',
      actorName: activeEntry.name,
      actorColor: activeEntry.color,
      title: `⚔️ ถึงเทิร์นของ ${activeEntry.icon} ${activeEntry.name}`,
      detail: `รอบที่ ${combatDoc.round} · Initiative ${activeEntry.total}`,
    })
  );

  return { activeEntry, logs };
}

// คำนวณการร่ายสกิล 4 หมวด (กันตีศพปั๊ม Burst + ส่งข้อมูลลูกเต๋าบนหัว + MISS ชัดเจน)
export function resolveAbilityCast({
  casterToken,
  allTokens,
  targetTokenId,
  ability,
  statModifiers = {},
  rollMode = 'normal',
}) {
  const targeting = ability.targeting || { shape: 'single', affects: 'enemies' };
  const primaryTarget = allTokens.find((t) => t.id === targetTokenId) || null;

  // 1. ป้องกันการกดใช้สกิลใส่โทเคนที่ตายแล้ว (HP <= 0) เพื่อกันปั๊มเกจ Burst
  if (!primaryTarget) {
    return { error: 'กรุณาคลิกเลือกโทเคนบนกระดานก่อนใช้สกิล' };
  }
  if ((primaryTarget.hp ?? 0) <= 0) {
    return { error: `${primaryTarget.name} สิ้นชีพไปแล้ว ไม่สามารถใช้สกิลใส่ได้` };
  }

  // 2. คัดเลือกเป้าหมายที่มีชีวิตอยู่เท่านั้น (hp > 0)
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
    return { error: 'ไม่มีเป้าหมายที่ยังมีชีวิตอยู่ในรัศมีของสกิลนี้' };
  }

  // 3. ตรวจและหักต้นทุน (หลังจากเช็กเป้าหมายผ่านแล้ว เพื่อไม่เสียพลังงานฟรี)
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

  // 4. ตรวจโหมดทอย AVS จากบัฟหรือประจุนำไฟฟ้า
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

  // 5. ประมวลผลใส่แต่ละเป้าหมาย (พร้อมสร้าง VFX MISS เมื่อพลาด)
  let anyHit = false;
  let firstEffectRollTotal = null;
  const vfxTargets = [];

  for (const target of targets) {
    const isEnemy = target.role !== casterToken.role;
    let hit = true;

    if (attackRoll && isEnemy) {
      if (rollSpec.contestedStat) {
        const defRoll = rollD20({ mod: 0 });
        hit = attackRoll.total >= defRoll.total;
        details.push(
          `${target.name} ต้าน ${defRoll.breakdown} → ${hit ? 'แพ้!' : 'ต้านสำเร็จ'}`
        );
      } else if (!ability.flags?.halfOnSave) {
        hit = attackRoll.isNat20 || (!attackRoll.isNat1 && attackRoll.total >= (target.ac || 12));
        if (!hit) {
          details.push(`${target.name} หลบพ้น (MISS!)`);
        }
      }
    }

    if (!hit) {
      vfxTargets.push({
        tokenId: target.id,
        text: 'MISS!',
        color: '#E2E8F0',
        kind: 'miss',
      });
      continue;
    }

    anyHit = true;

    const effType = rollSpec.effectType;
    if (effType === 'damage' && rollSpec.effectDice && isEnemy) {
      const dmgRoll = rollFormula(rollSpec.effectDice, statModifiers);
      let totalDmg = attackRoll?.isNat20 ? dmgRoll.total * 2 : dmgRoll.total;

      const detonateKey = ability.flags?.detonateStatus;
      if (detonateKey && (target.statuses || []).some((s) => s.id === detonateKey)) {
        const bonus = rollFormula(ability.flags.detonateBonusDice || '1d6', statModifiers);
        totalDmg += bonus.total;
        target.statuses = target.statuses.filter((s) => s.id !== detonateKey);
        details.push(`⚡ ระเบิดประจุ +${bonus.total}`);
        if (ability.flags?.stunOnConductive) {
          addStatusToToken(target, { id: 'stunned', remainingTurns: 1, sourceTokenId: casterToken.id });
        }
      }

      if (firstEffectRollTotal === null) firstEffectRollTotal = totalDmg;
      const dmgRes = applyDamageToToken(target, totalDmg);
      details.push(
        `${target.name} -${dmgRes.finalDamage} HP${dmgRes.absorbed > 0 ? ` (โล่กัน ${dmgRes.absorbed})` : ''}${dmgRes.shieldBroken ? ' 🛡️แตก!' : ''}`
      );
      if (dmgRes.wokeUpNames.length > 0) {
        details.push(`ตื่นจาก ${dmgRes.wokeUpNames.join(', ')}`);
      }
      vfxTargets.push({
        tokenId: target.id,
        text: attackRoll?.isNat20 ? `CRIT -${dmgRes.finalDamage}!` : `-${dmgRes.finalDamage}`,
        color: attackRoll?.isNat20 ? '#FACC15' : '#FB7185',
        kind: attackRoll?.isNat20 ? 'crit' : 'damage',
      });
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
      addStatusToToken(target, { id: 'valor_avs', remainingTurns: 1, sourceTokenId: casterToken.id });
    }
    if (ability.flags?.applyConductive && isEnemy) {
      addStatusToToken(target, { id: 'conductive', remainingTurns: 2, sourceTokenId: casterToken.id });
    }
  }

  if (ability.flags?.channeling) {
    addStatusToToken(casterToken, { id: 'channeling', remainingTurns: 1, sourceTokenId: casterToken.id });
  }
  if (ability.flags?.stealth || ability.flags?.stealthAfterCast) {
    addStatusToToken(casterToken, { id: 'stealth', remainingTurns: 1, sourceTokenId: casterToken.id });
    details.push('🌑 เข้าสู่สถานะเร้นเงา');
  }

  // สะสมเกจ Burst เฉพาะตอนที่ร่ายโดนเป้าหมายที่มีชีวิตอยู่จริง (กันปั๊มฟรี)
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

  // ข้อมูลลูกเต๋าหมุนบนหัวผู้ร่าย (ใช้ทั้งกรณีทอย 1D20 และท่าทอยผลอัตโนมัติ)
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