import { ENEMY_STATUS_MAP, sanitizeOnHitStatus } from './statusCatalog.js';

export const MONSTER_VFX_COLOR_PRESETS = [
  { hex: '#E11D48', label: 'แดงเลือด' },
  { hex: '#A855F7', label: 'ม่วงทมิฬ' },
  { hex: '#F97316', label: 'เพลิงส้ม' },
  { hex: '#FACC15', label: 'ทองคำสาป' },
  { hex: '#4ADE80', label: 'เขียวมรกต' },
  { hex: '#38BDF8', label: 'ฟ้าน้ำแข็ง' },
  { hex: '#6366F1', label: 'ครามห้วงมิติ' },
  { hex: '#EC4899', label: 'ชมพูอาคม' },
  { hex: '#F8FAFC', label: 'ขาวพิสุทธิ์' },
  { hex: '#94A3B8', label: 'เหล็กกล้า' },
];

export const MONSTER_STRIKE = {
  id: 'monster_strike',
  templateId: 'monster_strike',
  categoryGroup: 'physical',
  name: 'Monster Strike',
  nameTh: 'กรงเล็บจู่โจม',
  category: 'basic',
  tier: 'M',
  cost: { type: 'free', amount: 0 },
  targeting: { shape: 'single', rangeFt: 2, affects: 'enemies' },
  roll: { casterStat: 'STR', contestedStat: null, effectDice: '1d8+2', effectType: 'damage' },
  vfxColor: '#FB7185',
  vfxStyle: 'monster_strike',
  sfx: 'monster_strike',
  desc: 'กระโจนโจมตีระยะประชิด 2 ft ทอย 1D20+STR ดาเมจ 1D8+2',
};

export const MONSTER_BLAST = {
  id: 'monster_blast',
  templateId: 'monster_blast',
  categoryGroup: 'magic',
  name: 'Dark Blast',
  nameTh: 'พลังทมิฬทำลายล้าง',
  category: 'basic',
  tier: 'M',
  cost: { type: 'free', amount: 0 },
  targeting: { shape: 'single', rangeFt: 5, affects: 'enemies' },
  roll: { casterStat: 'INT', contestedStat: null, effectDice: '1d8+2', effectType: 'damage' },
  vfxColor: '#A855F7',
  vfxStyle: 'monster_blast',
  sfx: 'monster_blast',
  desc: 'ยิงพลังทมิฬระยะ 5 ft ทอย 1D20+INT ดาเมจ 1D8+2',
};

export const MONSTER_DEFAULT_ABILITIES = [MONSTER_STRIKE, MONSTER_BLAST];

export const MONSTER_SKILL_TEMPLATES = [
  // ==================== หมวดเวทย์ (8 ท่า) ====================
  {
    templateId: 'monster_magic_heal',
    categoryGroup: 'magic',
    name: 'Vital Mend',
    nameTh: 'มนต์สมานชีวา',
    tier: 'เวทย์',
    defaultColor: '#4ADE80',
    defaultDice: '1d8+2',
    defaultRangeFt: 5,
    defaultMaxUses: 0,
    allowOnHitStatus: false,
    targeting: { shape: 'single', rangeFt: 5, affects: 'allies' },
    roll: { casterStat: null, contestedStat: null, effectDice: '1d8+2', effectType: 'heal' },
    flags: { autoHit: true, autoSuccess: true },
    vfxStyle: 'monster_magic_heal',
    sfx: 'monster_magic_heal',
    summary: 'ร่ายมนต์ฟื้นฟู HP ให้ตัวเองหรือฝ่ายเดียวกัน 1 เป้าหมาย',
  },
  {
    templateId: 'monster_magic_beam',
    categoryGroup: 'magic',
    name: 'Soulpiercer Beam',
    nameTh: 'ลำแสงผลาญวิญญาณ',
    tier: 'เวทย์',
    defaultColor: '#E11D48',
    defaultDice: '1d10+2',
    defaultRangeFt: 6,
    defaultMaxUses: 0,
    allowOnHitStatus: true,
    targeting: { shape: 'single', rangeFt: 6, affects: 'enemies' },
    roll: { casterStat: 'INT', contestedStat: null, effectDice: '1d10+2', effectType: 'damage' },
    flags: {},
    vfxStyle: 'monster_magic_beam',
    sfx: 'monster_magic_beam',
    summary: 'ยิงลำแสงพลังเส้นตรงเจาะเกราะเป้าหมายเดี่ยวระยะไกล',
  },
  {
    templateId: 'monster_magic_blast3x3',
    categoryGroup: 'magic',
    name: 'Ruinous Burst',
    nameTh: 'ปะทุห้วงพินาศ',
    tier: 'เวทย์',
    defaultColor: '#F97316',
    defaultDice: '2d6+1',
    defaultRangeFt: 5,
    defaultMaxUses: 0,
    allowOnHitStatus: true,
    targeting: { shape: 'circle', rangeFt: 5, radiusFt: 1, affects: 'enemies' },
    roll: { casterStat: 'INT', contestedStat: null, effectDice: '2d6+1', effectType: 'damage' },
    flags: {},
    vfxStyle: 'monster_magic_blast3x3',
    sfx: 'monster_magic_blast3x3',
    summary: 'ซัดคลื่นเวทระเบิดพื้นที่ 3×3 รอบช่องที่เล็ง',
  },
  {
    templateId: 'monster_magic_warp_blast3x3',
    categoryGroup: 'magic',
    name: 'Riftstep Detonation',
    nameTh: 'ย่างก้าวฉีกมิติ',
    tier: 'เวทย์',
    defaultColor: '#A855F7',
    defaultDice: '2d6+1',
    defaultRangeFt: 5,
    defaultMaxUses: 0,
    allowOnHitStatus: true,
    targeting: { shape: 'tile', rangeFt: 5, radiusFt: 1, affects: 'enemies' },
    roll: { casterStat: 'INT', contestedStat: null, effectDice: '2d6+1', effectType: 'damage' },
    flags: { movement: 'teleport', warpExplode: true },
    vfxStyle: 'monster_magic_warp_blast3x3',
    sfx: 'monster_magic_warp_blast3x3',
    summary: 'วาร์ปไปยังช่องว่างเป้าหมายแล้วระเบิดพื้นที่ 3×3 รอบตัว',
  },
  {
    templateId: 'monster_magic_mega_beam',
    categoryGroup: 'magic',
    name: 'Oblivion Ray',
    nameTh: 'มหาลำแสงดับสูญ',
    tier: 'เวทย์ใหญ่',
    defaultColor: '#E11D48',
    defaultDice: '2d8+2',
    defaultRangeFt: 0,
    defaultMaxUses: 1,
    allowOnHitStatus: true,
    targeting: { shape: 'line', widthFt: 3, rangeFt: 0, affects: 'enemies' },
    roll: { casterStat: 'INT', contestedStat: null, effectDice: '2d8+2', effectType: 'damage' },
    flags: {},
    vfxStyle: 'monster_magic_mega_beam',
    sfx: 'monster_magic_mega_beam',
    summary: 'ปลดปล่อยลำแสงใหญ่กว้าง 3 ช่องทะลุสุดขอบแมพ (หากทอยพลาดจะแตกฟ่อไม่ยิงออก)',
  },
  {
    templateId: 'monster_magic_plague_chain',
    categoryGroup: 'magic',
    name: 'Plague Chain',
    nameTh: 'คำสาปชิ่งวิญญาณ',
    tier: 'เวทย์',
    defaultColor: '#4ADE80',
    defaultDice: '1d8+2',
    defaultRangeFt: 5,
    defaultMaxUses: 0,
    allowOnHitStatus: true,
    defaultOnHitStatus: { id: 'poisoned', dc: 0, durationTurns: 2, dotDice: '1d6' },
    targeting: { shape: 'chain', rangeFt: 5, maxTargets: 3, chainRadiusFt: 2, affects: 'enemies' },
    roll: { casterStat: 'INT', contestedStat: null, effectDice: '1d8+2', effectType: 'damage' },
    flags: {},
    vfxStyle: 'monster_magic_plague_chain',
    sfx: 'monster_magic_plague_chain',
    summary: 'ยิงคำสาปชิ่งต่อเนื่องสูงสุด 3 เป้าหมายที่ยืนใกล้กัน (รัศมีชิ่ง 2 ft)',
  },
  {
    templateId: 'monster_magic_blight_zone',
    categoryGroup: 'magic',
    name: 'Blight Zone',
    nameTh: 'อาณาเขตต้องสาป',
    tier: 'อาณาเขต',
    defaultColor: '#4ADE80',
    defaultDice: '1d8+1',
    defaultRangeFt: 5,
    defaultMaxUses: 1,
    allowOnHitStatus: true,
    defaultOnHitStatus: { id: 'poisoned', dc: 0, durationTurns: 2, dotDice: '1d6' },
    targeting: { shape: 'circle', rangeFt: 5, radiusFt: 1, affects: 'enemies' },
    roll: { casterStat: 'INT', contestedStat: null, effectDice: '1d8+1', effectType: 'damage' },
    duration: { type: 'ground_zone', value: 2 },
    flags: { spawnHazardZone: true },
    vfxStyle: 'monster_magic_blight_zone',
    sfx: 'monster_magic_blight_zone',
    summary: 'ปูพื้นอาณาเขตต้องสาป 3×3 ค้าง 2 รอบ ทำดาเมจและทอยต้านสถานะทุกต้นเทิร์น',
  },
  {
    templateId: 'monster_magic_soul_siphon',
    categoryGroup: 'magic',
    name: 'Soul Siphon',
    nameTh: 'มนต์สูบชีวา',
    tier: 'เวทย์',
    defaultColor: '#EC4899',
    defaultDice: '1d10+2',
    defaultRangeFt: 5,
    defaultMaxUses: 0,
    allowOnHitStatus: true,
    targeting: { shape: 'single', rangeFt: 5, affects: 'enemies' },
    roll: { casterStat: 'INT', contestedStat: null, effectDice: '1d10+2', effectType: 'damage' },
    flags: { lifestealRatio: 0.5 },
    vfxStyle: 'monster_magic_soul_siphon',
    sfx: 'monster_magic_soul_siphon',
    summary: 'ดูดพลังชีวิตเป้าหมายเดี่ยว พร้อมฟื้นฟู HP ตัวเอง 50% ของดาเมจที่ทำได้',
  },

  // ==================== หมวดกายภาพ (6 ท่า) ====================
  {
    templateId: 'monster_phys_double_hit',
    categoryGroup: 'physical',
    name: 'Twin Rend',
    nameTh: 'ทวิคมสังหาร',
    tier: 'กายภาพ',
    defaultColor: '#FB7185',
    defaultDice: '1d6+1',
    defaultRangeFt: 2,
    defaultMaxUses: 0,
    allowOnHitStatus: true,
    targeting: { shape: 'single', rangeFt: 2, affects: 'enemies' },
    roll: { casterStat: 'STR', contestedStat: null, effectDice: '1d6+1', effectType: 'damage' },
    flags: { hitCount: 2 },
    vfxStyle: 'monster_phys_double_hit',
    sfx: 'monster_phys_double_hit',
    summary: 'จู่โจมประชิดต่อเนื่อง 2 จังหวะใส่เป้าหมายเดี่ยว',
  },
  {
    templateId: 'monster_phys_dash_strike',
    categoryGroup: 'physical',
    name: 'Ravaging Charge',
    nameTh: 'ทะยานผ่าแนวรบ',
    tier: 'กายภาพ',
    defaultColor: '#F97316',
    defaultDice: '1d8+2',
    defaultRangeFt: 5,
    defaultMaxUses: 0,
    allowOnHitStatus: true,
    targeting: { shape: 'single', rangeFt: 5, affects: 'enemies' },
    roll: { casterStat: 'STR', contestedStat: null, effectDice: '1d8+2', effectType: 'damage' },
    flags: { movement: 'dash_to_target' },
    vfxStyle: 'monster_phys_dash_strike',
    sfx: 'monster_phys_dash_strike',
    summary: 'พุ่งจากระยะไกลเข้าประชิดตัวเป้าหมายแล้วโจมตีทันที',
  },
  {
    templateId: 'monster_phys_cleave2x2',
    categoryGroup: 'physical',
    name: 'Brutal Sweep',
    nameTh: 'สะบั้นกวาดปฐพี',
    tier: 'กายภาพ',
    defaultColor: '#FACC15',
    defaultDice: '1d8+2',
    defaultRangeFt: 2,
    defaultMaxUses: 0,
    allowOnHitStatus: true,
    targeting: { shape: 'box2x2', rangeFt: 2, affects: 'enemies' },
    roll: { casterStat: 'STR', contestedStat: null, effectDice: '1d8+2', effectType: 'damage' },
    flags: {},
    vfxStyle: 'monster_phys_cleave2x2',
    sfx: 'monster_phys_cleave2x2',
    summary: 'เหวี่ยงฟันกวาดศัตรูทั้งหมดในพื้นที่ 2×2 ด้านหน้า',
  },
  {
    templateId: 'monster_phys_piercing_shot',
    categoryGroup: 'physical',
    name: 'Piercing Shot',
    nameTh: 'ศรพิฆาตระยะไกล',
    tier: 'กายภาพ',
    defaultColor: '#94A3B8',
    defaultDice: '1d8+2',
    defaultRangeFt: 6,
    defaultMaxUses: 0,
    allowOnHitStatus: true,
    targeting: { shape: 'single', rangeFt: 6, affects: 'enemies' },
    roll: { casterStat: 'DEX', contestedStat: null, effectDice: '1d8+2', effectType: 'damage' },
    flags: {},
    vfxStyle: 'monster_phys_piercing_shot',
    sfx: 'monster_phys_piercing_shot',
    summary: 'ยิงธนูหรือซัดอาวุธระยะไกลใส่เป้าหมายเดี่ยว (ทอย DEX)',
  },
  {
    templateId: 'monster_phys_snaring_hook',
    categoryGroup: 'physical',
    name: 'Snaring Hook',
    nameTh: 'โซ่กระชากเหยื่อ',
    tier: 'กายภาพ',
    defaultColor: '#F97316',
    defaultDice: '1d6+2',
    defaultRangeFt: 4,
    defaultMaxUses: 0,
    allowOnHitStatus: true,
    defaultOnHitStatus: { id: 'ensnared', dc: 0, durationTurns: 1, dotDice: '' },
    targeting: { shape: 'single', rangeFt: 4, affects: 'enemies' },
    roll: { casterStat: 'STR', contestedStat: null, effectDice: '1d6+2', effectType: 'damage' },
    flags: { pullFt: 3 },
    vfxStyle: 'monster_phys_snaring_hook',
    sfx: 'monster_phys_snaring_hook',
    summary: 'ซัดโซ่เกี่ยวเป้าหมายระยะกลางแล้วกระชากดึงเข้าประชิดตัว (3 ft)',
  },
  {
    templateId: 'monster_phys_earthshaker',
    categoryGroup: 'physical',
    name: 'Earthshaker Slam',
    nameTh: 'กระทืบปฐพีสั่นสะเทือน',
    tier: 'กายภาพ',
    defaultColor: '#FACC15',
    defaultDice: '2d6+2',
    defaultRangeFt: 1,
    defaultMaxUses: 0,
    allowOnHitStatus: true,
    defaultOnHitStatus: { id: 'stunned', dc: 0, durationTurns: 1, dotDice: '' },
    targeting: { shape: 'self_aura', rangeFt: 0, radiusFt: 1, affects: 'enemies' },
    roll: { casterStat: 'STR', contestedStat: null, effectDice: '2d6+2', effectType: 'damage' },
    flags: {},
    vfxStyle: 'monster_phys_earthshaker',
    sfx: 'monster_phys_earthshaker',
    summary: 'ทุบพื้นส่งแรงสั่นสะเทือนกระแทกศัตรูรอบตัวทุกทิศทาง',
  },

  // ==================== หมวดยุทธวิธี (3 ท่า) ====================
  {
    templateId: 'monster_tact_dread_howl',
    categoryGroup: 'tactical',
    name: 'Dread Howl',
    nameTh: 'เสียงคำรามสะท้านขวัญ',
    tier: 'ยุทธวิธี',
    defaultColor: '#C084FC',
    defaultDice: '',
    defaultRangeFt: 2,
    defaultMaxUses: 1,
    noDice: true,
    allowOnHitStatus: true,
    defaultOnHitStatus: { id: 'frightened', dc: 0, durationTurns: 2, dotDice: '' },
    targeting: { shape: 'self_aura', rangeFt: 0, radiusFt: 2, affects: 'enemies' },
    roll: { casterStat: 'CHA', contestedStat: null, effectDice: '', effectType: 'status_only' },
    flags: { autoHit: true, autoSuccess: true, saveOnly: true },
    vfxStyle: 'monster_tact_dread_howl',
    sfx: 'monster_tact_dread_howl',
    summary: 'ปลดปล่อยเสียงคำรามรอบตัว บังคับศัตรูทุกคนในรัศมีทอย Save ต้านสถานะทันที',
  },
  {
    templateId: 'monster_tact_abyssal_ward',
    categoryGroup: 'tactical',
    name: 'Abyssal Ward',
    nameTh: 'เกราะอสูร',
    tier: 'ยุทธวิธี',
    defaultColor: '#38BDF8',
    defaultDice: '2d6+3',
    defaultRangeFt: 0,
    defaultMaxUses: 1,
    allowOnHitStatus: false,
    targeting: { shape: 'self', rangeFt: 0, affects: 'self' },
    roll: { casterStat: null, contestedStat: null, effectDice: '2d6+3', effectType: 'shield' },
    duration: { type: 'turns', value: 2 },
    flags: { autoHit: true, autoSuccess: true },
    vfxStyle: 'monster_tact_abyssal_ward',
    sfx: 'monster_tact_abyssal_ward',
    summary: 'สร้างโล่พลังป้องกันซับดาเมจให้ตัวเองนาน 2 เทิร์น',
  },
  {
    templateId: 'monster_tact_shadow_prowl',
    categoryGroup: 'tactical',
    name: 'Shadow Prowl',
    nameTh: 'ม่านเงาพรางตัว',
    tier: 'ยุทธวิธี',
    defaultColor: '#6366F1',
    defaultDice: '',
    defaultRangeFt: 0,
    defaultMaxUses: 1,
    noDice: true,
    allowOnHitStatus: false,
    targeting: { shape: 'self', rangeFt: 0, affects: 'self' },
    roll: { casterStat: null, contestedStat: null, effectDice: '', effectType: 'buff' },
    flags: { autoHit: true, autoSuccess: true },
    statusApplied: {
      id: 'stealth',
      label: 'ลอบเร้น',
      icon: '🌫️',
      color: '#548CA6',
      durationTurns: 2,
    },
    vfxStyle: 'monster_tact_shadow_prowl',
    sfx: 'monster_tact_shadow_prowl',
    summary: 'พรางกายเข้าสู่ความมืด 2 เทิร์น ทำให้ศัตรูทอยโจมตีเสียเปรียบ (DIS)',
  },
];

export const MONSTER_TEMPLATE_MAP = Object.fromEntries(
  MONSTER_SKILL_TEMPLATES.map((t) => [t.templateId, t])
);

const SAFE_HEX_RE = /^#[0-9a-fA-F]{6}$/;
const SAFE_DICE_RE = /^[0-9dD+\-\s]+$/;

export function sanitizeMonsterAbilities(rawList) {
  if (!Array.isArray(rawList)) return [];
  const out = [];
  const usedIds = new Set();

  for (let i = 0; i < rawList.length && out.length < 8; i++) {
    const raw = rawList[i];
    if (!raw || typeof raw !== 'object') continue;
    const tpl = MONSTER_TEMPLATE_MAP[raw.templateId];
    if (!tpl) continue;

    let id = String(raw.id || `${tpl.templateId}_${i + 1}`)
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 44);
    if (!id || usedIds.has(id)) {
      id = `${tpl.templateId}_${out.length + 1}`;
    }
    usedIds.add(id);

    const nameTh =
      String(raw.nameTh || tpl.nameTh)
        .trim()
        .slice(0, 32) || tpl.nameTh;
    const rawColor = String(raw.vfxColor || '').trim();
    const vfxColor = SAFE_HEX_RE.test(rawColor) ? rawColor.toUpperCase() : tpl.defaultColor;

    const rawDice = String(raw.effectDice || '').trim().slice(0, 16);
    const effectDice = tpl.noDice
      ? ''
      : rawDice && SAFE_DICE_RE.test(rawDice)
        ? rawDice.replace(/\s+/g, '')
        : tpl.defaultDice;

    const parsedRange = Math.round(Number(raw.rangeFt));
    let rangeFt = 0;
    if (tpl.targeting.shape === 'line' || tpl.targeting.shape === 'self') {
      rangeFt = 0;
    } else if (tpl.targeting.shape === 'self_aura') {
      rangeFt = Number.isFinite(parsedRange)
        ? Math.max(1, Math.min(5, parsedRange))
        : tpl.defaultRangeFt;
    } else {
      rangeFt = Number.isFinite(parsedRange)
        ? Math.max(1, Math.min(12, parsedRange))
        : tpl.defaultRangeFt;
    }

    const parsedUses = Math.round(Number(raw.maxUses ?? 0));
    const maxUses = Number.isFinite(parsedUses) ? Math.max(0, Math.min(9, parsedUses)) : 0;

    let onHitStatus = null;
    if (tpl.allowOnHitStatus) {
      const fallbackStatusId = tpl.flags?.saveOnly ? tpl.defaultOnHitStatus?.id || 'frightened' : '';
      onHitStatus = sanitizeOnHitStatus(raw.onHitStatus, fallbackStatusId);
    }

    out.push({
      id,
      templateId: tpl.templateId,
      nameTh,
      vfxColor,
      effectDice,
      rangeFt,
      maxUses,
      onHitStatus,
    });
  }

  return out;
}

export function hydrateMonsterAbility(cfg) {
  if (!cfg) return null;
  const tpl = MONSTER_TEMPLATE_MAP[cfg.templateId];
  if (!tpl) return null;

  const vfxColor = SAFE_HEX_RE.test(String(cfg.vfxColor || '').trim())
    ? String(cfg.vfxColor).trim().toUpperCase()
    : tpl.defaultColor;
  const effectDice = tpl.noDice
    ? ''
    : String(cfg.effectDice || tpl.defaultDice).trim() || tpl.defaultDice;

  const shape = tpl.targeting.shape;
  const numRange = Math.round(Number(cfg.rangeFt));
  const rangeFt =
    shape === 'line' || shape === 'self' || shape === 'self_aura'
      ? 0
      : Number.isFinite(numRange) && numRange > 0
        ? numRange
        : tpl.defaultRangeFt;
  const radiusFt =
    shape === 'self_aura'
      ? Number.isFinite(numRange) && numRange > 0
        ? Math.max(1, Math.min(5, numRange))
        : tpl.targeting.radiusFt ?? 1
      : tpl.targeting.radiusFt;

  const maxUses = Math.max(0, Math.round(Number(cfg.maxUses || 0)));

  let onHitStatus = null;
  if (tpl.allowOnHitStatus) {
    const fallbackStatusId = tpl.flags?.saveOnly ? tpl.defaultOnHitStatus?.id || 'frightened' : '';
    onHitStatus = sanitizeOnHitStatus(cfg.onHitStatus, fallbackStatusId);
  }

  const targeting = {
    ...tpl.targeting,
    rangeFt,
  };
  if (radiusFt !== undefined) {
    targeting.radiusFt = radiusFt;
  }

  const statusTag = onHitStatus && ENEMY_STATUS_MAP[onHitStatus.id]
    ? ` · แปะ ${ENEMY_STATUS_MAP[onHitStatus.id].label}`
    : '';

  return {
    id: cfg.id || tpl.templateId,
    templateId: tpl.templateId,
    categoryGroup: tpl.categoryGroup,
    name: tpl.name,
    nameTh: cfg.nameTh || tpl.nameTh,
    category: 'skill',
    tier: tpl.tier,
    cost: maxUses > 0 ? { type: 'per_combat', amount: maxUses } : { type: 'free', amount: 0 },
    targeting,
    roll: {
      ...tpl.roll,
      effectDice,
    },
    duration: tpl.duration ? { ...tpl.duration } : undefined,
    statusApplied: tpl.statusApplied ? { ...tpl.statusApplied } : undefined,
    onHitStatus,
    flags: { ...(tpl.flags || {}) },
    vfxColor,
    vfxStyle: tpl.vfxStyle,
    sfx: tpl.sfx,
    desc: `${tpl.summary}${statusTag}`,
  };
}

// คืนสกิลของมอนสเตอร์ที่ตั้งไว้ หรือใช้ MONSTER_STRIKE & MONSTER_BLAST อัตโนมัติหากไม่ได้ตั้งค่า
export function getEffectiveMonsterAbilities(token) {
  const custom = Array.isArray(token?.abilities)
    ? token.abilities.map(hydrateMonsterAbility).filter(Boolean)
    : [];
  if (custom.length > 0) return custom;
  return MONSTER_DEFAULT_ABILITIES;
}

export function isMonsterBoardTargetShape(shape) {
  return shape === 'circle' || shape === 'tile' || shape === 'line' || shape === 'box2x2';
}

export function isMonsterSelfShape(shape) {
  return shape === 'self' || shape === 'self_aura';
}
