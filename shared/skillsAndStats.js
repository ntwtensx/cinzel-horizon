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
  {
    id: 'athletics',
    name: 'Athletics',
    th: 'ความสามารถด้านการกีฬา',
    stat: 'STR',
    desc: 'ใช้พละกำลังในการปีนป่าย กระโดดไกล ว่ายน้ำทวนกระแส ผลักดันวัตถุหนัก หรือจับยึดและยื้อยุดศัตรู',
    example: 'ปีนหน้าผาสูงชัน พังประตูไม้ที่ล็อกไว้ หรือยื้อยุดไม่ให้มอนสเตอร์ผลักตกเหว',
  },
  {
    id: 'acrobatics',
    name: 'Acrobatics',
    th: 'การทรงตัว',
    stat: 'DEX',
    desc: 'ใช้ความคล่องตัวและการทรงตัวในพื้นที่แคบ ลื่น โคลงเคลง รวมถึงตีลังกาหลบหลีกและลงพื้นอย่างปลอดภัย',
    example: 'วิ่งข้ามสะพานเชือกที่แกว่งไกว เดินบนพื้นน้ำแข็งไม่ให้ลื่นล้ม หรือม้วนตัวลดแรงกระแทกตอนตกจากที่สูง',
  },
  {
    id: 'sleight_of_hand',
    name: 'Sleight of Hand',
    th: 'ความเร็วของการใช้มือ',
    stat: 'DEX',
    desc: 'ใช้ความละเอียดและความแนบเนียนของมือในการหยิบฉวย ซ่อนสิ่งของ แอบวางของ หรือเล่นกลโดยไม่ให้ใครสังเกต',
    example: 'แอบล้วงกุญแจจากเข็มขัดยาม สลับขวดยาพิษบนโต๊ะ หรือซ่อนมีดสั้นไว้ในแขนเสื้อตอนถูกตรวจค้น',
  },
  {
    id: 'stealth',
    name: 'Stealth',
    th: 'การซ่อนตัว',
    stat: 'DEX',
    desc: 'เคลื่อนไหวอย่างเงียบเชียบและพรางตัวในเงามืดหรือที่กำบัง เพื่อไม่ให้ศัตรูมองเห็นหรือได้ยินเสียง',
    example: 'ย่องผ่านทหารยามที่กำลังลาดตระเวน ซุ่มรอในพุ่มไม้ก่อนเปิดฉากโจมตี หรือแอบสะกดรอยเป้าหมาย',
  },
  {
    id: 'arcana',
    name: 'Arcana',
    th: 'ความรู้ทางเวทมนตร์',
    stat: 'INT',
    desc: 'ความรู้เรื่องคาถา อักขระรูน ไอเทมต้องคำสาป สิ่งมีชีวิตเวทมนตร์ และกลไกของพลังอาร์เคน',
    example: 'อ่านวงแหวนเวทบนประตูโบราณ ตรวจสอบคำสาปที่ติดบนแหวน หรือวิเคราะห์จุดอ่อนของโกเลม',
  },
  {
    id: 'history',
    name: 'History',
    th: 'ความรู้ทางประวัติศาสตร์และอาณาจักร',
    stat: 'INT',
    desc: 'จดจำเหตุการณ์ในอดีต กฎหมายอาณาจักร ราชวงศ์ ตราประจำตระกูล สงครามโบราณ และตำนานท้องถิ่น',
    example: 'จำตราสัญลักษณ์บนเกราะอัศวินโบราณ รู้กฎต้องห้ามของเมืองหลวง หรือสืบที่มาของซากปราสาทร้าง',
  },
  {
    id: 'investigation',
    name: 'Investigation',
    th: 'การสืบสวนและหาร่องรอย',
    stat: 'INT',
    desc: 'วิเคราะห์เบาะแสอย่างมีเหตุผล ค้นหาของที่ถูกซ่อน กลไกกับดัก หรือเชื่อมโยงหลักฐานในที่เกิดเหตุ',
    example: 'คลำหากลไกเปิดประตูลับหลังชั้นหนังสือ ตรวจรอยอาวุธเพื่อหาสาเหตุการตาย หรือหาจุดวางกับดักบนหีบสมบัติ',
  },
  {
    id: 'nature',
    name: 'Nature',
    th: 'ความรู้เกี่ยวกับธรรมชาติ',
    stat: 'INT',
    desc: 'ความรู้เรื่องพืชสมุนไพร สัตว์ป่า ภูมิประเทศ สภาพอากาศ และระบบนิเวศตามธรรมชาติ',
    example: 'แยกแยะเห็ดมีพิษกับสมุนไพรรักษาแผล รู้จุดอ่อนสัตว์ประหลาดในป่า หรือคาดการณ์พายุที่กำลังจะมา',
  },
  {
    id: 'religion',
    name: 'Religion',
    th: 'ความรู้เกี่ยวกับศาสนา',
    stat: 'INT',
    desc: 'ความเข้าใจในเทพเจ้า พิธีกรรม คำสอน ลัทธิต้องห้าม สัญลักษณ์ศักดิ์สิทธิ์ และธรรมชาติของวิญญาณหรืออันเดด',
    example: 'ระบุว่าสัญลักษณ์บนแท่นบูชาเป็นของลัทธิมืด รู้วิธีทำพิธีชำระล้าง หรือเข้าใจจุดอ่อนของอันเดดบางชนิด',
  },
  {
    id: 'animal_handling',
    name: 'Animal Handling',
    th: 'การควบคุมสัตว์เลี้ยง',
    stat: 'WIS',
    desc: 'ทำให้สัตว์สงบลง อ่านท่าทีและอารมณ์ของสัตว์ ควบคุมพาหนะ หรือชักจูงสัตว์ให้เชื่อฟังคำสั่ง',
    example: 'ปลอบม้าศึกที่กำลังตื่นตกใจจากเสียงระเบิด ชะลอหมาป่าเฝ้าประตูไม่ให้เห่า หรือบังคับรถม้าฝ่าทางขรุขระ',
  },
  {
    id: 'insight',
    name: 'Insight',
    th: 'การรับรู้ถึงจิตใจ',
    stat: 'WIS',
    desc: 'จับพิรุธจากสีหน้า น้ำเสียง และภาษากาย เพื่ออ่านเจตนาที่แท้จริงว่าอีกฝ่ายกำลังโกหก ปิดบัง หรือหวาดกลัว',
    example: 'จับสังเกตว่าพ่อค้ากำลังโก่งราคาและพูดไม่หมด อ่านเจตนาขุนนางที่จ้างงาน หรือดูว่าพยานกำลังถูกข่มขู่',
  },
  {
    id: 'medicine',
    name: 'Medicine',
    th: 'การแพทย์และตรวจสอบอาการ',
    stat: 'WIS',
    desc: 'ตรวจอาการบาดเจ็บ วินิจฉัยโรคหรือพิษ ปฐมพยาบาลเบื้องต้น และช่วยยื้อชีวิตเพื่อนที่หมดสติ',
    example: 'ห้ามเลือดช่วยเพื่อนที่ล้มหมดสติ ตรวจดูว่าผู้ป่วยถูกพิษชนิดใด หรือประเมินเบื้องต้นว่าศพเสียชีวิตมานานแค่ไหน',
  },
  {
    id: 'perception',
    name: 'Perception',
    th: 'การรับรู้จากประสาทสัมผัส',
    stat: 'WIS',
    desc: 'ใช้สายตา การฟัง และการดมกลิ่นในการตรวจจับศัตรูที่ซุ่มอยู่ สิ่งผิดปกติ หรือรายละเอียดที่ซ่อนอยู่รอบตัว',
    example: 'ได้ยินเสียงฝีเท้าเบาๆ หลังประตู มองเห็นนักธนูที่ซุ่มอยู่บนหลังคา หรือได้กลิ่นควันไฟและแก๊สพิษจางๆ',
  },
  {
    id: 'survival',
    name: 'Survival',
    th: 'การแกะรอยและเอาตัวรอด',
    stat: 'WIS',
    desc: 'แกะรอยเท้า หาเส้นทางในป่าหรือแดนรกร้าง หาอาหารและน้ำดื่ม รวมถึงหลีกเลี่ยงอันตรายจากภัยธรรมชาติ',
    example: 'แกะรอยเท้ากอบลินกลับไปยังรัง หาทิศทางกลางพายุหิมะ หรือเลือกจุดตั้งแคมป์ที่ปลอดภัยจากสัตว์ร้าย',
  },
  {
    id: 'deception',
    name: 'Deception',
    th: 'การพูดโกหก',
    stat: 'CHA',
    desc: 'ปั้นเรื่อง โกหก ปลอมตัว หรือบิดเบือนความจริงอย่างแนบเนียนเพื่อให้เป้าหมายหลงเชื่อ',
    example: 'ปลอมตัวเป็นคนส่งของเพื่อผ่านด่านตรวจ อ้างชื่อขุนนางเพื่อหลอกยาม หรือแกล้งทำเป็นไม่รู้เรื่องของที่หายไป',
  },
  {
    id: 'intimidation',
    name: 'Intimidation',
    th: 'การข่มขู่',
    stat: 'CHA',
    desc: 'ใช้ท่าทีดุดัน น้ำเสียงกดดัน หรือแสดงพลังเพื่อทำให้อีกฝ่ายเกรงกลัว ยอมถอย หรือยอมเปิดเผยความลับ',
    example: 'กดดันโจรที่จับได้ให้บอกที่ซ่อนหัวหน้า ขู่กลุ่มอันธพาลในโรงเตี๊ยมให้ยอมถอย หรือบังคับผู้คุมให้ส่งกุญแจ',
  },
  {
    id: 'performance',
    name: 'Performance',
    th: 'การแสดง',
    stat: 'CHA',
    desc: 'ดึงดูดความสนใจและสร้างความประทับใจผ่านดนตรี การร้องเพลง การเล่าเรื่อง การร่ายรำ หรือการสวมบทบาท',
    example: 'เล่นดนตรีดึงความสนใจทหารยามให้เพื่อนแอบย่องผ่าน ร้องเพลงแลกที่พักฟรี หรือแสดงละครตบตาในงานเลี้ยง',
  },
  {
    id: 'persuasion',
    name: 'Persuasion',
    th: 'การเจรจา',
    stat: 'CHA',
    desc: 'พูดจาอย่างมีเหตุผล สุภาพ หรือใช้เสน่ห์ในการต่อรอง ขอความช่วยเหลือ และชักจูงให้อีกฝ่ายคล้อยตามอย่างจริงใจ',
    example: 'ต่อรองราคาซื้อไอเทมกับพ่อค้า เกลี้ยกล่อมหัวหน้าหมู่บ้านให้ส่งกำลังเสริม หรือขอให้ยามเปิดประตูเมืองตอนกลางคืน',
  },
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