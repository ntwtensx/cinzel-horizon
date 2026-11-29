import { getAbilityModifier } from './gameRules.js';

export const STAT_KEYS = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'];

// 6 ค่าพลังพร้อมสีประจำช่องตามสเปก (แก้สีที่จุดเดียวใช้ทั้งเว็บ)
export const ABILITY_META = {
  STR: { key: 'STR', label: 'STR', th: 'พละกำลัง', color: '#F87171', glow: 'rgba(248, 113, 113, 0.38)' },
  DEX: { key: 'DEX', label: 'DEX', th: 'ความคล่องแคล่ว', color: '#38BDF8', glow: 'rgba(56, 189, 248, 0.38)' },
  CON: { key: 'CON', label: 'CON', th: 'ความอึดทนทาน', color: '#FB923C', glow: 'rgba(251, 146, 60, 0.38)' },
  INT: { key: 'INT', label: 'INT', th: 'สติปัญญา', color: '#FACC15', glow: 'rgba(250, 204, 21, 0.38)' },
  WIS: { key: 'WIS', label: 'WIS', th: 'ปัญญาญาณ', color: '#4ADE80', glow: 'rgba(74, 222, 128, 0.38)' },
  CHA: { key: 'CHA', label: 'CHA', th: 'เสน่ห์', color: '#C084FC', glow: 'rgba(192, 132, 252, 0.38)' },
};

// ทักษะพิเศษ 18 รายการมาตรฐาน DnD 5e
export const SKILLS_18 = [
  { id: 'athletics', name: 'Athletics', th: 'ความสามารถด้านการกีฬา', stat: 'STR' },
  { id: 'acrobatics', name: 'Acrobatics', th: 'การทรงตัว', stat: 'DEX' },
  { id: 'sleight_of_hand', name: 'Sleight of Hand', th: 'ความเร็วของการใช้มือ', stat: 'DEX' },
  { id: 'stealth', name: 'Stealth', th: 'การซ่อนตัว', stat: 'DEX' },
  { id: 'arcana', name: 'Arcana', th: 'ความรู้ทางเวทมนตร์', stat: 'INT' },
  { id: 'history', name: 'History', th: 'ความรู้ทางกฎหมายหรืออาณาจักร', stat: 'INT' },
  { id: 'investigation', name: 'Investigation', th: 'การหาร่องรอย การสำรวจ', stat: 'INT' },
  { id: 'nature', name: 'Nature', th: 'ความรู้เกี่ยวกับธรรมชาติ', stat: 'INT' },
  { id: 'religion', name: 'Religion', th: 'ความรู้เกี่ยวกับศาสนา', stat: 'INT' },
  { id: 'animal_handling', name: 'Animal Handling', th: 'การควบคุมสัตว์เลี้ยง', stat: 'WIS' },
  { id: 'insight', name: 'Insight', th: 'การรับรู้ถึงจิตใจ', stat: 'WIS' },
  { id: 'medicine', name: 'Medicine', th: 'ตรวจสอบอาการเจ็บปวด', stat: 'WIS' },
  { id: 'perception', name: 'Perception', th: 'การรับรู้จากประสาทสัมผัส', stat: 'WIS' },
  { id: 'survival', name: 'Survival', th: 'การแกะรอยตามหา ตรวจสอบภัยธรรมชาติ', stat: 'WIS' },
  { id: 'deception', name: 'Deception', th: 'กดพูดโกหก', stat: 'CHA' },
  { id: 'intimidation', name: 'Intimidation', th: 'การข่มขู่', stat: 'CHA' },
  { id: 'performance', name: 'Performance', th: 'การแสดง', stat: 'CHA' },
  { id: 'persuasion', name: 'Persuasion', th: 'การเจรจา', stat: 'CHA' },
];

export const SKILL_MAP = Object.fromEntries(SKILLS_18.map((s) => [s.id, s]));

// กติกา Point Buy 27 แต้ม (ฐาน 8 - สูงสุด 15 ก่อนบวกโบนัสเผ่า)
export const POINT_BUY_RULES = {
  BUDGET: 27,
  MIN_SCORE: 8,
  MAX_SCORE: 15,
  PROFICIENCY_BONUS: 2,
  COST_TABLE: { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 },
};

export function createDefaultBaseStats() {
  return { STR: 8, DEX: 8, CON: 8, INT: 8, WIS: 8, CHA: 8 };
}

export function getPointBuySpent(baseStats) {
  return STAT_KEYS.reduce((sum, key) => {
    const val = Number(baseStats?.[key] ?? POINT_BUY_RULES.MIN_SCORE);
    return sum + (POINT_BUY_RULES.COST_TABLE[val] ?? 999);
  }, 0);
}

export function validateBaseStats(baseStats) {
  for (const key of STAT_KEYS) {
    const val = Number(baseStats?.[key]);
    if (!Number.isInteger(val) || val < POINT_BUY_RULES.MIN_SCORE || val > POINT_BUY_RULES.MAX_SCORE) {
      return { valid: false, message: `ค่า ${key} ต้องอยู่ระหว่าง 8 ถึง 15` };
    }
  }
  const spent = getPointBuySpent(baseStats);
  if (spent > POINT_BUY_RULES.BUDGET) {
    return { valid: false, message: `ใช้แต้มเกินงบ (${spent}/${POINT_BUY_RULES.BUDGET})` };
  }
  return { valid: true, spent, remaining: POINT_BUY_RULES.BUDGET - spent };
}

// ตรวจสอบเงื่อนไขการเลือก 18 ทักษะพิเศษตามกติกาของแต่ละคลาสและเผ่าพันธุ์
export function validateSkillSelection(blueprint, chosenSkills = []) {
  const freeSet = new Set(blueprint.skillRules.freeSkills || []);
  const { classChoices, bonusChoices } = blueprint.skillRules;
  const totalRequired = (classChoices?.count || 0) + (bonusChoices?.count || 0);
  const allowedList = classChoices?.allowed;
  const isClassAny = allowedList === 'ANY';

  const uniqueChosen = [...new Set(chosenSkills)].filter(
    (id) => Boolean(SKILL_MAP[id]) && !freeSet.has(id)
  );

  let inClassCount = 0;
  let outOfClassCount = 0;
  for (const skillId of uniqueChosen) {
    if (isClassAny || allowedList.includes(skillId)) {
      inClassCount += 1;
    } else {
      outOfClassCount += 1;
    }
  }

  const maxBonus = bonusChoices?.count || 0;
  if (outOfClassCount > maxBonus) {
    return {
      valid: false,
      complete: false,
      totalRequired,
      chosenCount: uniqueChosen.length,
      message: 'เลือกทักษะนอกเงื่อนไขคลาสเกินโควต้าที่ได้รับ',
    };
  }

  return {
    valid: uniqueChosen.length <= totalRequired,
    complete: uniqueChosen.length === totalRequired,
    totalRequired,
    chosenCount: uniqueChosen.length,
    remainingClassOnly: Math.max(0, (classChoices?.count || 0) - inClassCount),
    remainingAny: Math.max(0, maxBonus - outOfClassCount),
    normalized: uniqueChosen,
  };
}

// คำนวณสเตตัสสุทธิ, Modifier, HP, AC, Initiative และโบนัสทักษะทั้ง 18 ข้อแบบเรียลไทม์
export function computeCharacterStats(blueprint, baseStats, chosenSkills = []) {
  const racialBonuses = blueprint.race.statBonuses || {};
  const finalStats = {};
  const modifiers = {};

  for (const key of STAT_KEYS) {
    const base = Number(baseStats?.[key] ?? 8);
    const bonus = Number(racialBonuses[key] ?? 0);
    finalStats[key] = base + bonus;
    modifiers[key] = getAbilityModifier(finalStats[key]);
  }

  const profSet = new Set([
    ...(blueprint.skillRules.freeSkills || []),
    ...chosenSkills,
  ]);

  const skillBonuses = {};
  for (const skill of SKILLS_18) {
    const isProficient = profSet.has(skill.id);
    skillBonuses[skill.id] = {
      mod: modifiers[skill.stat] + (isProficient ? POINT_BUY_RULES.PROFICIENCY_BONUS : 0),
      proficient: isProficient,
      fromRace: (blueprint.skillRules.freeSkills || []).includes(skill.id),
    };
  }

  const maxHp = Math.max(1, blueprint.combatBase.baseHp + modifiers.CON);
  const ac = blueprint.combatBase.baseAc + modifiers.DEX;
  const initiative = modifiers.DEX + (blueprint.combatBase.initiativeBonus || 0);
  const speedFt = blueprint.combatBase.speedFt;
  const maxEnergy = blueprint.resource.max;

  return {
    finalStats,
    modifiers,
    maxHp,
    ac,
    initiative,
    speedFt,
    maxEnergy,
    proficiencies: Array.from(profSet),
    skillBonuses,
  };
}