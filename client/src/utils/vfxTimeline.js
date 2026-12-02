export const BURST_STYLES = new Set([
  'grand_finale',
  'wrath_of_the_ancient_tree',
  'phantom_eclipse',
  'cataclysmic_horizon',
]);

export const HEAVY_STYLES = new Set([
  'wrath_of_lightning',
  'forked_lightning',
  'lightning_shackles',
  'vanish_strike',
  'natures_wrath',
  'blossom_of_benevolence',
  'monster_strike',
  'monster_blast',
]);

const FAST_CHARGE_STYLES = new Set([
  'blink_step',
  'shadow_evasion',
  'razor_dash',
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

// จังหวะปะทะเป้าหมาย (นับจากวินาทีเริ่มปล่อยสกิล launchMs) ให้ตรงกับอนิเมชั่น ReBurst ทุกมิลลิวินาที
function getImpactOffsetMs(style, outcome) {
  if (outcome === 'fumble') return 80;

  switch (style) {
    // --- ท่าไม้ตาย Burst 3 องก์ ---
    case 'phantom_eclipse':
      return 1560; // องก์ 1 ล้อมเงา -> องก์ 2 วาร์ปเฉือน 6 ที -> หยุด 150ms -> องก์ 3 จันทร์เสี้ยวคริมสันผ่ากลางวง
    case 'cataclysmic_horizon':
      return 1360; // องก์ 1 Astrolabe 6 เสา -> องก์ 2 ผ่าไล่ 6 มุม -> องก์ 3 เสาอัสนีบาตยักษ์ทะลวงใจกลาง
    case 'grand_finale':
      return 1260; // องก์ 1 สปอตไลต์ส่ายบรรจบ -> องก์ 2 Equalizer 3 จังหวะ -> องก์ 3 ระเบิดม่านแสงทองผลักศัตรู
    case 'wrath_of_the_ancient_tree':
      return 1200; // องก์ 1 เถาวัลย์ 10 สายเลื้อย -> องก์ 2 มหาพฤกษาม่วงพุ่งแตกช่อ -> องก์ 3 คลื่นพฤกษา 3 ชั้นกวาดพื้น

    // --- เอลรันโด (Elrando) ---
    case 'luminous_bolt':
      return 980; // 0-460ms บอลสายฟ้า 3 ลูกวนรอบตัว -> ยิงแหลมคมทีละนัด ปะทะครบตรงนัดที่ 3
    case 'lightning_shackles':
      return 680; // 0-360ms ปั้นบอลกรงสายฟ้าครึ่งโทเคน -> 360-680ms ปาตรงชนเป้าและล็อกกรง
    case 'forked_lightning':
      return 580; // 0-300ms ก่อรูปหอกง่าม 3 แฉก -> 300-560ms ปาเสียบเป้าแรกแล้วแตกชิ่ง
    case 'wrath_of_lightning':
      return 280; // 0-260ms วงล็อกเป้า + ฟ้าแลบเตือน -> 260ms เสาฟ้าผ่า 3 สีฟาดลงเต็มแรง

    // --- เมเปิ้ล (Maple) ---
    case 'vanish_strike':
      return 800; // สลายเงา -> ล็อกเป้า -> ร่างเงาพุ่งตัดหลัง -> หยุดเก็บดาบ 120ms -> ระเบิดรอยฟันกากบาท 3 เส้น
    case 'razor_dash':
      return 450; // พุ่งทิ้งเงา 3 ร่าง -> ตวัด Iaijutsu คู่
    case 'blink_step':
      return 360; // ฉีกรอยแยกต้นทาง -> วาร์ปเปิดรอยแยกปลายทาง
    case 'shadow_evasion':
      return 260; // กระจกหกเหลี่ยมร้าวรับแรง -> แตกละเอียดเป็นเศษเงินตอนถอยหลบ

    // --- เดเมียน (Demian) ---
    case 'vicious_chord':
      return 620; // ดีดเงาพิณ 5 เส้น -> คลื่นเสียงโค้ง 3 ชั้นไร้เส้นตรงผ่าไปพร้อมหางริบบิ้น
    case 'epic_tale_of_resilience':
      return 540; // หน้าต่างกระจกสี 12 ช่องสว่างไล่ตามเข็มจนครบวงแล้วล็อกเกราะ
    case 'ballad_of_valor':
      return 520; // คลื่นแตรศึก + มงกุฎทองลอยลงสวมเหนือหัวเพื่อน
    case 'melody_of_mesmerism':
      return 450; // ก้นหอยสะกดจิตหมุนเนิบๆ พร้อมคลื่นลวงตา
    case 'symphony_of_healing':
      return 420; // ริบบิ้นกุญแจซอลกวาดวง -> เสาแสงมรกตลอยขึ้นบนตัวเพื่อน

    // --- นาเดีย (Nadia) ---
    case 'thorn_whip':
      return 580; // ฟาดคล้อง -> รัดตึง -> กระชากกลับแรงๆ
    case 'vine_ensnarement':
      return 520; // เถาวัลย์หนาม 8 สายเลื้อยแผ่ไล่ลำดับ -> กระชากรัดข้อเท้า
    case 'natures_wrath':
      return 480; // กลีบดอกรวบเป็นปากกระบอกบุปผา -> ลำแสง 4 ชั้นทะลวงเป้า
    case 'sylvan_shield':
    case 'blossom_of_benevolence':
      return 420; // สานโดมตาข่ายเถาวัลย์ / บุปผาบานพร้อมผีเสื้อ 6 ตัว

    // --- มอนสเตอร์ 2 โหมด ---
    case 'monster_blast':
      return 220;
    case 'monster_strike':
      return 60;

    default:
      return 220;
  }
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
  const afterDiceMs = hasRoll ? diceSpinMs + diceHoldMs : 0;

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

  // เฟส 3: สร้างวงแหวนเวทเฉพาะตัว (หรือจังหวะง้างล่าไร้กงล้อสำหรับ monster_strike)
  const castStartMs = cutInExitClearMs;
  const castDurationMs = isFumble
    ? 460
    : isBurst
      ? 860
      : style === 'monster_strike'
        ? 420
        : FAST_CHARGE_STYLES.has(style)
          ? 520
          : 720;

  // เฟส 4: ปล่อยลำแสง/สกิล -> ปะทะ -> ตัวเลขดาเมจ/MISS -> เก็บกวาด
  const launchMs = castStartMs + castDurationMs;
  const impactMs = launchMs + getImpactOffsetMs(style, outcome);
  const floatTextMs = impactMs + 90;
  const cleanupMs = launchMs + (isFumble ? 1450 : isBurst ? 3350 : 2650);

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