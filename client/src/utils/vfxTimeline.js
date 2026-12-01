export const BURST_STYLES = new Set([
  'grand_finale',
  'wrath_of_the_ancient_tree',
  'phantom_eclipse',
  'cataclysmic_horizon',
]);

export const HEAVY_STYLES = new Set([
  'wrath_of_lightning',
  'forked_lightning',
  'vanish_strike',
  'natures_wrath',
  'blossom_of_benevolence',
  'monster_strike',
]);

const FAST_CHARGE_STYLES = new Set([
  'blink_step',
  'shadow_evasion',
  'razor_dash',
  'monster_strike',
]);

export function resolveRollOutcome(vfx) {
  const roll = vfx?.casterRoll;
  if (!roll || roll.auto) return 'auto';
  if (roll.outcome) return roll.outcome;
  if (roll.isNat20) return 'crit';
  if (roll.isNat1) return 'fumble';
  if (vfx?.missed) return 'failed';
  if ((vfx?.targets || []).length > 0) {
    const allMiss = vfx.targets.every((t) => t.kind === 'miss');
    return allMiss ? 'failed' : 'success';
  }
  return null;
}

function getImpactOffsetMs(style, outcome) {
  if (outcome === 'fumble') return 80;
  if (style === 'thorn_whip') return 380; // ตรงกับเฟสกระชากตึง (yank) ที่ 360ms
  if (style === 'natures_wrath' || style === 'luminous_bolt') return 210;
  if (style === 'vicious_chord' || style === 'forked_lightning') return 130;
  if (style === 'vanish_strike') return 150;
  return 90;
}

export function getVfxTimeline(vfx) {
  const style =
    vfx?.style && vfx.style !== 'none'
      ? vfx.style
      : vfx?.abilityId || 'none';
  const hasSkillVfx = Boolean(style && style !== 'none');
  const isBurst = BURST_STYLES.has(style);
  const hasRoll = Boolean(vfx?.casterRoll && !vfx.casterRoll.auto);
  const outcome = resolveRollOutcome(vfx);
  const isFumble = outcome === 'fumble';

  // เฟส 1: อนิเมชั่นทอยลูกเต๋า + หน่วงเวลาอ่านป้ายผล
  const diceStartMs = 0;
  const diceSpinMs = 560;
  const diceLockMs = hasRoll ? diceSpinMs : 0;
  const diceHoldMs = hasRoll ? 460 : 0;
  const afterDiceMs = hasRoll ? diceSpinMs + diceHoldMs : 0; // 1020ms

  if (!hasSkillVfx) {
    return {
      style: 'none',
      hasSkillVfx: false,
      isBurst: false,
      hasRoll,
      outcome,
      diceStartMs,
      diceSpinMs,
      diceLockMs,
      cutInStartMs: 0,
      cutInDurationMs: 0,
      castStartMs: 0,
      castDurationMs: 0,
      launchMs: 0,
      impactMs: diceLockMs,
      floatTextMs: diceLockMs + 120,
      cleanupMs: 2400,
    };
  }

  // เฟส 2: คัตอินท่าไม้ตาย Burst 100% (ข้ามคัตอินหากออก Nat 1 เวทแตก)
  const showCutIn = isBurst && !isFumble;
  const cutInStartMs = showCutIn ? afterDiceMs : 0;
  const cutInDurationMs = showCutIn ? 950 : 0;
  const cutInExitClearMs = showCutIn ? cutInStartMs + cutInDurationMs + 140 : afterDiceMs;

  // เฟส 3: สร้างวงแหวนเวทเฉพาะตัว & ชาร์จพลังงานใต้เท้าผู้ร่าย
  const castStartMs = cutInExitClearMs;
  const castDurationMs = isFumble
    ? 460
    : isBurst
      ? 820
      : FAST_CHARGE_STYLES.has(style)
        ? 520
        : 740;

  // เฟส 4: ปล่อยลำแสง/สกิล (หรือวงเวทแตกหาก Nat 1) -> ปะทะ -> ตัวเลขดาเมจ/MISS
  const launchMs = castStartMs + castDurationMs;
  const impactMs = launchMs + getImpactOffsetMs(style, outcome);
  const floatTextMs = impactMs + 80;
  const cleanupMs = launchMs + (isFumble ? 1450 : isBurst ? 2750 : 2200);

  return {
    style,
    hasSkillVfx: true,
    isBurst: showCutIn,
    hasRoll,
    outcome,
    diceStartMs,
    diceSpinMs,
    diceLockMs,
    cutInStartMs,
    cutInDurationMs,
    castStartMs,
    castDurationMs,
    launchMs,
    impactMs,
    floatTextMs,
    cleanupMs,
  };
}