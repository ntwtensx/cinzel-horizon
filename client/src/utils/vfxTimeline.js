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

// ระบุผลลัพธ์ของลูกเต๋า (รองรับทั้งค่าจาก Server และ fallback ฝั่ง Client)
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

/**
 * คำนวณ Master Timeline (หน่วย ms) แยก 4 ขั้นตอนชัดเจน:
 * 1. ทอยลูกเต๋า & โชว์ป้ายผล (0 -> diceEndMs)
 * 2. คัตอิน Burst (หากเป็นท่าไม้ตาย)
 * 3. สร้างวงแหวนเวท & รวบแสงพลังงานใต้เท้าผู้ร่าย (castStartMs -> launchMs)
 * 4. ยิงลำแสง/สกิล -> แรงปะทะ & ตัวเลขดาเมจ (launchMs -> impactMs -> cleanupMs)
 */
export function getVfxTimeline(vfx) {
  const style =
    vfx?.style && vfx.style !== 'none'
      ? vfx.style
      : vfx?.abilityId || 'none';
  const hasSkillVfx = Boolean(style && style !== 'none');
  const isBurst = BURST_STYLES.has(style);
  const hasRoll = Boolean(vfx?.casterRoll && !vfx.casterRoll.auto);

  // เฟส 1: อนิเมชั่นทอยลูกเต๋า + หน่วงเวลาอ่านป้ายผล (Success / Failed / Nat 1 / Nat 20 Rainbow)
  const diceStartMs = 0;
  const diceSpinMs = 560;
  const diceLockMs = hasRoll ? diceSpinMs : 0;
  const diceHoldMs = hasRoll ? 440 : 0;
  const afterDiceMs = hasRoll ? diceSpinMs + diceHoldMs : 0; // 1000ms

  // กรณีทอยเต๋าอิสระหรือทอยทักษะ 18 ข้อ (ไม่มีลำแสงสกิล)
  if (!hasSkillVfx) {
    return {
      style: 'none',
      hasSkillVfx: false,
      isBurst: false,
      hasRoll,
      outcome: resolveRollOutcome(vfx),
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

  // เฟส 2: คัตอินท่าไม้ตาย Burst 100% (เริ่มหลังอ่านผลลูกเต๋าจบ หรือเริ่มทันทีถ้าเป็นท่า Auto)
  const cutInStartMs = isBurst ? afterDiceMs : 0;
  const cutInDurationMs = isBurst ? 950 : 0;
  const cutInExitClearMs = isBurst ? cutInStartMs + cutInDurationMs + 120 : afterDiceMs;

  // เฟส 3: สร้างวงแหวนเวทและรวบแสงพลังงานใต้เท้าผู้ร่าย + หน่วงเวลาก่อนยิง
  const castStartMs = cutInExitClearMs;
  const castDurationMs = isBurst
    ? 540
    : FAST_CHARGE_STYLES.has(style)
      ? 340
      : 480;

  // เฟส 4: ปล่อยลำแสง/สกิล -> ปะทะ -> เด้งตัวเลขดาเมจ
  const launchMs = castStartMs + castDurationMs;
  const impactMs = launchMs + (style === 'luminous_bolt' || style === 'natures_wrath' ? 140 : 50);
  const floatTextMs = impactMs + 90;
  const cleanupMs = launchMs + (isBurst ? 2450 : 1950);

  return {
    style,
    hasSkillVfx: true,
    isBurst,
    hasRoll,
    outcome: resolveRollOutcome(vfx),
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