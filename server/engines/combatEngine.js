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

// ทอย Initiative เรียงคิวเทิร์นให้ตัวละครและมอนสเตอร์บนกระดาน (ข้ามชาวบ้าน NPC)
export function buildInitiativeOrder(tokens = []) {
  const combatants = tokens.filter((t) => t.role !== 'npc');

  const entries = combatants.map((token) => {
    const dexMod = Number(token.dexMod || 0);
    const rolled = rollD20({ mod: dexMod, mode: 'normal' });
    return {
      tokenId: token.id,
      name: token.name,
      icon: token.icon || '⚔️',
      color: token.color || '#F2C679',
      role: token.role,
      roll: rolled.chosen,
      dexMod,
      total: rolled.total,
      actionUsed: false,
      reactionUsed: false,
    };
  });

  // เรียงแต้มมากไปน้อย (ถ้าเท่ากันดู DEX Mod ก่อน แล้วให้ฮีโร่ก่อน)
  entries.sort((a, b) => {
    if (b.total !== a.total) return b.total - a.total;
    if (b.dexMod !== a.dexMod) return b.dexMod - a.dexMod;
    return a.role === 'hero' ? -1 : 1;
  });

  return entries;
}

// คำนวณรับดาเมจ: หักจากโล่ก่อน (เช็กโล่แตก 1 ครั้ง) + ปลุกสถานะ breakOnDamage + เก็บเกจ Burst
export function applyDamageToToken(token, rawDamage) {
  const incoming = Math.max(0, Math.round(Number(rawDamage) || 0));
  let absorbed = 0;
  let shieldBroken = false;

  if ((token.shield || 0) > 0 && incoming > 0) {
    absorbed = Math.min(token.shield, incoming);
    if (token.shieldCharges === 1) {
      // โล่แบบแตกเมื่อรับดาเมจครั้งแรก (Sylvan Shield)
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

  // เก็บเกจ Burst เมื่อโดนโจมตี (+10%)
  if (finalDamage > 0 && token.role === 'hero') {
    token.burstGauge = Math.min(100, (token.burstGauge || 0) + 10);
  }

  // ถอดสถานะที่ระบุว่าโดนตีแล้วตื่นทันที (เช่น Melody of Mesmerism)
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

// เลื่อนเทิร์นถัดไป: รีเซ็ต Action/Reaction, ปลดสถานะหมดอายุ, และทอยดาเมจช็อตต้นเทิร์น (เช่น อัสนีจองจำ 1d4)
export function advanceCombatTurn(combatDoc, tokens) {
  const logs = [];
  if (!combatDoc.order || combatDoc.order.length === 0) {
    return { activeEntry: null, logs };
  }

  let nextIndex = combatDoc.turnIndex + 1;
  if (nextIndex >= combatDoc.order.length) {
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

  combatDoc.turnIndex = nextIndex;
  const activeEntry = combatDoc.order[nextIndex];
  activeEntry.actionUsed = false;
  activeEntry.reactionUsed = false;

  const activeToken = tokens.find((t) => t.id === activeEntry.tokenId);

  // 1. ปลดสถานะชนิด untilCasterNextTurn ของทุกตัวละครที่ผูกกับเจ้าของเทิร์นนี้
  for (const t of tokens) {
    if (!Array.isArray(t.statuses)) continue;
    t.statuses = t.statuses.filter(
      (st) => !(st.untilCasterNextTurn && st.sourceTokenId === activeEntry.tokenId)
    );
  }

  // 2. เช็กดาเมจต้นเทิร์น (DoT) และลดเวลาสถานะบนตัวเจ้าของเทิร์นใหม่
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

// คำนวณการร่ายสกิล 4 หมวด (Basic / Skill / Reaction / Burst) แบบครบวงจร
export function resolveAbilityCast({
  casterToken,
  allTokens,
  targetTokenId,
  ability,
  statModifiers = {},
  rollMode = 'normal',
}) {
  const cost = ability.cost || { type: 'free', amount: 0 };

  // 1. ตรวจและหักต้นทุน (Energy / Burst / per_combat / short_rest)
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
      return { error: `ใช้ท่า ${ability.nameTh} ครบโควต้าแล้ว (รอพักผ่อนหรือเริ่มไฟต์ใหม่)` };
    }
    usesMap[ability.id] = currentUses - 1;
    casterToken.usesRemaining = usesMap;
  }

  // 2. คัดเลือกเป้าหมายตามรูปแบบสกิล (single / self_aura / circle / chain / self)
  const targeting = ability.targeting || { shape: 'single', affects: 'enemies' };
  const primaryTarget = allTokens.find((t) => t.id === targetTokenId) || null;
  let targets = [];

  if (targeting.shape === 'self' || targeting.shape === 'tile') {
    targets = [casterToken];
  } else if (targeting.shape === 'self_aura') {
    const r = targeting.radiusFt ?? 1;
    targets = allTokens.filter((t) => {
      const dist = getGridDistanceFt(casterToken.col, casterToken.row, t.col, t.row);
      if (dist > r) return false;
      if (targeting.affects === 'allies') return t.role === casterToken.role;
      if (targeting.affects === 'enemies') return t.role !== casterToken.role && t.role !== 'npc';
      return t.role !== 'npc';
    });
  } else if (targeting.shape === 'circle' && primaryTarget) {
    const r = targeting.radiusFt ?? 1;
    targets = allTokens.filter((t) => {
      const dist = getGridDistanceFt(primaryTarget.col, primaryTarget.row, t.col, t.row);
      if (dist > r) return false;
      if (targeting.affects === 'enemies') return t.role !== casterToken.role && t.role !== 'npc';
      if (targeting.affects === 'allies') return t.role === casterToken.role;
      return t.role !== 'npc';
    });
  } else if (targeting.shape === 'chain' && primaryTarget) {
    const hasConductive = (primaryTarget.statuses || []).some((s) => s.id === 'conductive');
    const maxTargets =
      (targeting.maxTargets || 3) + (hasConductive ? ability.flags?.synergyExtraTargets || 0 : 0);
    const chainR = targeting.chainRadiusFt ?? 2;
    const nearby = allTokens
      .filter(
        (t) =>
          t.id !== primaryTarget.id &&
          t.role !== casterToken.role &&
          t.role !== 'npc' &&
          getGridDistanceFt(primaryTarget.col, primaryTarget.row, t.col, t.row) <= chainR
      )
      .slice(0, maxTargets - 1);
    targets = [primaryTarget, ...nearby];
  } else if (primaryTarget) {
    targets = [primaryTarget];
  }

  // 3. ตรวจโหมดทอย (ได้ AVS จากบัฟ ลำนำผู้กล้า หรือคอมโบนำไฟฟ้า)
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

  // 4. คำนวณผลลัพธ์ใส่แต่ละเป้าหมาย
  let anyHit = false;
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
        if (!hit) details.push(`${target.name} หลบพ้น (AC ${target.ac})`);
      }
    }

    if (!hit) continue;
    anyHit = true;

    const effType = rollSpec.effectType;
    if (effType === 'damage' && rollSpec.effectDice && isEnemy) {
      const dmgRoll = rollFormula(rollSpec.effectDice, statModifiers);
      let totalDmg = attackRoll?.isNat20 ? dmgRoll.total * 2 : dmgRoll.total;

      // โบนัสระเบิดประจุนำไฟฟ้า (Wrath of Lightning / Cataclysmic Horizon)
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

      const dmgRes = applyDamageToToken(target, totalDmg);
      details.push(
        `${target.name} -${dmgRes.finalDamage} HP${dmgRes.absorbed > 0 ? ` (โล่กัน ${dmgRes.absorbed})` : ''}${dmgRes.shieldBroken ? ' 🛡️แตก!' : ''}`
      );
      if (dmgRes.wokeUpNames.length > 0) {
        details.push(`ตื่นจาก ${dmgRes.wokeUpNames.join(', ')}`);
      }
      vfxTargets.push({ tokenId: target.id, text: `-${dmgRes.finalDamage}`, color: '#FB7185' });
    } else if ((effType === 'heal' || effType === 'heal_and_push') && rollSpec.effectDice && !isEnemy) {
      const healRoll = rollFormula(rollSpec.effectDice, statModifiers);
      const healed = applyHealToToken(target, healRoll.total);
      details.push(`${target.name} +${healed} HP`);
      vfxTargets.push({ tokenId: target.id, text: `+${healed} HP`, color: '#6EE7B7' });
    } else if (effType === 'shield' && rollSpec.effectDice && !isEnemy) {
      const shRoll = rollFormula(rollSpec.effectDice, statModifiers);
      target.shield = Math.max(target.shield || 0, shRoll.total);
      target.shieldCharges = ability.flags?.charges || 0;
      details.push(`${target.name} ได้โล่ ${shRoll.total}`);
      vfxTargets.push({ tokenId: target.id, text: `🛡️ +${shRoll.total}`, color: '#6EE7B7' });
    }

    // แปะสถานะบัฟ/ดีบัฟ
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
      });
    }

    if (ability.flags?.grantAvs && !isEnemy) {
      addStatusToToken(target, { id: 'valor_avs', remainingTurns: 1, sourceTokenId: casterToken.id });
    }
    if (ability.flags?.applyConductive && isEnemy) {
      addStatusToToken(target, { id: 'conductive', remainingTurns: 2, sourceTokenId: casterToken.id });
    }
  }

  // สถานะฝั่งผู้ร่าย (บรรเลงต่อเนื่อง / เร้นเงา)
  if (ability.flags?.channeling) {
    addStatusToToken(casterToken, { id: 'channeling', remainingTurns: 1, sourceTokenId: casterToken.id });
  }
  if (ability.flags?.stealth || ability.flags?.stealthAfterCast) {
    addStatusToToken(casterToken, { id: 'stealth', remainingTurns: 1, sourceTokenId: casterToken.id });
    details.push('🌑 เข้าสู่สถานะเร้นเงา');
  }

  // สะสมเกจ Burst (ไม่สะสมเมื่อเพิ่งใช้ท่า Burst เอง)
  if (cost.type !== 'burst' && casterToken.role === 'hero') {
    const gain = (ability.burstGain || (anyHit ? 12 : 6)) + (attackRoll?.isNat20 ? 20 : 0);
    casterToken.burstGauge = Math.min(100, (casterToken.burstGauge || 0) + gain);
  }

  const log = createLogEntry({
    type: 'cast',
    actorName: casterToken.name,
    actorColor: casterToken.color,
    title: `${casterToken.icon} ใช้ [${ability.tier}] ${ability.nameTh}`,
    detail: details.join(' · ') || ability.desc,
    total: attackRoll?.total ?? null,
    isNat20: Boolean(attackRoll?.isNat20),
    isNat1: Boolean(attackRoll?.isNat1),
  });

  return {
    ok: true,
    log,
    vfx: {
      id: crypto.randomUUID(),
      casterId: casterToken.id,
      color: ability.vfxColor || '#F2C679',
      targets: vfxTargets,
    },
  };
}