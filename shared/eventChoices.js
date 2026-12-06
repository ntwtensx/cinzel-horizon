import { ABILITY_META, SKILLS_18, SKILL_MAP, STAT_KEYS } from './skillsAndStats.js';

export const EVENT_CHOICE_EVENTS = {
  SYNC: 'event_choice:sync',
  LIST: 'event_choice:list',
  SAVE: 'event_choice:save',
  SEED_DEFAULTS: 'event_choice:seed_defaults',
  DELETE: 'event_choice:delete',
  LAUNCH: 'event_choice:launch',
  CLOSE: 'event_choice:close',
  STATE: 'event_choice:state',
  ACTION_TRIGGER: 'event_choice:action_trigger',
  ACTION_RESET: 'event_choice:action_reset',
  DICE_SELECT: 'event_choice:dice_select',
  DICE_FORCE_RESOLVE: 'event_choice:dice_force_resolve',
  PRIVATE_DIALOGUE: 'event_choice:private_dialogue',
};

export const EVENT_CHOICE_LIMITS = {
  MAX_TEMPLATES_PER_ROOM: 60,
  MAX_OPTIONS: 12,
  MAX_TITLE_LENGTH: 80,
  MAX_INTRO_LENGTH: 400,
  MAX_CONTEXT_LENGTH: 260,
  MAX_LABEL_LENGTH: 120,
  MAX_OUTCOME_LENGTH: 1200,
};

export const EVENT_CATEGORIES = [
  'สำรวจ',
  'เมือง',
  'ป่า',
  'ดันเจี้ยน',
  'บทสนทนา',
  'ทั่วไป',
];

export const DC_TIER_BANDS = [
  {
    key: 'failText',
    tier: 'fail',
    label: 'DC ต่ำกว่า 10 (ล้มเหลว)',
    shortLabel: 'ล้มเหลว (ต่ำกว่า 10)',
    color: '#FB7185',
    passed: false,
    placeholder: 'ข้อความเมื่อทอยได้ต่ำกว่า 10 — เช่น คุณค้นหาแล้วแต่ยังไม่พบเบาะแสใดๆ...',
  },
  {
    key: 'passText',
    tier: 'pass',
    label: 'DC 10–13 (สำเร็จขั้นต้น)',
    shortLabel: 'สำเร็จขั้นต้น (10–13)',
    color: '#4ADE80',
    passed: true,
    placeholder: 'ข้อความเมื่อทอยได้ 10–13 — ข้อมูลพื้นฐานที่สังเกตเห็น...',
  },
  {
    key: 'highPassText',
    tier: 'highPass',
    label: 'DC 14–17 (สำเร็จระดับสูง)',
    shortLabel: 'สำเร็จระดับสูง (14–17)',
    color: '#38BDF8',
    passed: true,
    placeholder: 'ข้อความเมื่อทอยได้ 14–17 — รายละเอียดเชิงลึกหรือเบาะแสสำคัญ...',
  },
  {
    key: 'exceptionalText',
    tier: 'exceptional',
    label: 'DC 18+ (สำเร็จยอดเยี่ยม)',
    shortLabel: 'สำเร็จยอดเยี่ยม (18+)',
    color: '#FACC15',
    passed: true,
    placeholder: 'ข้อความเมื่อทอยได้ 18 ขึ้นไป — ความลับทั้งหมดหรือรายละเอียดที่ซ่อนอยู่...',
  },
];

export const DEFAULT_EVENT_TEMPLATES = [
  {
    templateId: 'starter_dice_ruins_wood',
    title: 'สำรวจซากไม้กลางลาน',
    category: 'สำรวจ',
    type: 'dice_choice',
    sceneIntro: 'เบื้องหน้ามีกองซากไม้หักพังและรอยขีดข่วนประหลาด เลือกวิธีตรวจสอบของคุณ',
    selectionMode: 'checklist',
    diceOptions: [
      {
        id: 'opt_inv',
        skillId: 'investigation',
        contextText: 'คุณเลือกที่จะสำรวจหาร่องรอยต่างๆ ตามซากไม้',
        dc: 10,
        highDc: 14,
        outcomes: {
          failText: 'คุณคุ้ยดูตามกองไม้แต่พบเพียงเศษไม้ผุพังและฝุ่นหนา ยังไม่เจอร่องรอยที่ชัดเจนนัก',
          passText: 'ใต้แผ่นไม้หัก คุณพบรอยกรงเล็บลึก 3 รอยที่ยังดูใหม่ผิดปกติ',
          highPassText:
            'ใต้แผ่นไม้หัก คุณพบรอยกรงเล็บลึก 3 รอย พร้อมเศษผ้าคลุมสีเข้มที่เกี่ยวติดอยู่กับตะปูเหล็ก',
          exceptionalText:
            'คุณพบรอยกรงเล็บลึก 3 รอย เศษผ้าคลุมสีเข้มที่มีตราสัญลักษณ์กิลด์เงา และรอยเลือดแห้งที่ลากยาวหายเข้าไปทางช่องลับด้านทิศเหนือ / ดูเหมือนมีคนถูกพาตัวไปเมื่อไม่กี่ชั่วโมงก่อน',
        },
      },
      {
        id: 'opt_perc',
        skillId: 'perception',
        contextText: 'คุณกวาดสายตาและเงี่ยหูฟังความผิดปกติรอบบริเวณ',
        dc: 10,
        highDc: 14,
        outcomes: {
          failText: 'รอบด้านเงียบสงัด มีเพียงเสียงลมพัดผ่านซากไม้ คุณยังไม่สัมผัสถึงสิ่งผิดปกติ',
          passText: 'คุณรู้สึกได้ว่ามีเสียงกรวดกระทบกันเบาๆ ดังมาจากมุมมืดใกล้ๆ',
          highPassText: 'คุณจับทิศทางได้ว่าเสียงกรวดดังมาจากหลังเสาหินด้านขวา ห่างออกไปราว 20 ฟุต',
          exceptionalText:
            'คุณได้ยินเสียงหายใจแผ่วเบาหลังเสาหินด้านขวา และมองเห็นเงาร่างหนึ่งกำลังถือหน้าไม้แอบจ้องพวกคุณอยู่จากมุมสูง',
        },
      },
      {
        id: 'opt_arcana',
        skillId: 'arcana',
        contextText: 'คุณเพ่งสัมผัสพลังเวทที่อาจหลงเหลืออยู่ในซากปรักหักพัง',
        dc: 10,
        highDc: 14,
        outcomes: {
          failText: 'คุณไม่สัมผัสถึงกระแสเวทมนตร์ใดๆ นอกจากความเย็นชื้นธรรมดาของซากไม้เก่า',
          passText: 'ปลายนิ้วของคุณรู้สึกถึงไอเวทจางๆ ที่ยังหลงเหลืออยู่รอบกองไม้',
          highPassText: 'ไอเวทยังอุ่นอยู่เล็กน้อย บ่งชี้ว่าเพิ่งมีการร่ายคาถาเคลื่อนย้ายระดับต่ำที่นี่เมื่อไม่นาน',
          exceptionalText:
            'อักขระที่ถูกขูดลบออกยังคงเรืองแสงในสายตาคุณ นี่คือวงเวทปิดผนึกที่เพิ่งถูกทำลายจากด้านในไม่เกินครึ่งวัน และเชื่อมโยงกับมิติชั้นล่าง',
        },
      },
    ],
    actionOptions: [],
  },
  {
    templateId: 'starter_action_town_talk',
    title: 'พูดคุยกับชาวบ้านในเมือง',
    category: 'เมือง',
    type: 'action_choice',
    sceneIntro: '',
    selectionMode: 'checklist',
    diceOptions: [],
    actionOptions: [
      { id: 'act_1', label: 'สอบถามชื่อ' },
      { id: 'act_2', label: 'สอบถามถึงเมือง' },
      { id: 'act_3', label: 'สอบถามข่าวลือแปลกๆ ช่วงนี้' },
      { id: 'act_4', label: 'ถามทางไปโรงเตี๊ยมหรือกิลด์' },
    ],
  },
  {
    templateId: 'starter_action_forest_path',
    title: 'ทางแยกกลางป่าไม้',
    category: 'ป่า',
    type: 'action_choice',
    sceneIntro: '',
    selectionMode: 'single',
    diceOptions: [],
    actionOptions: [
      { id: 'act_f1', label: 'สำรวจบริเวณนี้' },
      { id: 'act_f2', label: 'เดินทางต่อไปข้างหน้า' },
      { id: 'act_f3', label: 'หยุดพักและสังเกตการณ์' },
    ],
  },
];

export function getChoiceSkillMeta(skillId = 'investigation') {
  const key = String(skillId || '').trim();
  if (SKILL_MAP[key]) {
    const sk = SKILL_MAP[key];
    const statMeta = ABILITY_META[sk.stat] || ABILITY_META.INT;
    return {
      id: sk.id,
      kind: 'skill',
      name: sk.name,
      th: sk.th,
      stat: sk.stat,
      color: statMeta.color,
    };
  }
  const upper = key.toUpperCase();
  if (STAT_KEYS.includes(upper)) {
    const statMeta = ABILITY_META[upper];
    return {
      id: upper,
      kind: 'stat',
      name: upper,
      th: statMeta.th,
      stat: upper,
      color: statMeta.color,
    };
  }
  return {
    id: 'investigation',
    kind: 'skill',
    name: 'Investigation',
    th: 'การสืบสวนและหาร่องรอย',
    stat: 'INT',
    color: ABILITY_META.INT.color,
  };
}

// เกณฑ์มาตรฐาน 4 ระดับ: ต่ำกว่า 10 (ล้มเหลว) / 10-13 (สำเร็จขั้นต้น) / 14-17 (สำเร็จระดับสูง) / 18+ (สำเร็จยอดเยี่ยม)
export function resolveOutcomeTier(total) {
  const score = Number(total) || 0;
  if (score >= 18) {
    return {
      tier: 'exceptional',
      label: 'สำเร็จยอดเยี่ยม (18+)',
      passed: true,
      color: '#FACC15',
    };
  }
  if (score >= 14) {
    return {
      tier: 'highPass',
      label: 'สำเร็จระดับสูง (14–17)',
      passed: true,
      color: '#38BDF8',
    };
  }
  if (score >= 10) {
    return {
      tier: 'pass',
      label: 'สำเร็จขั้นต้น (10–13)',
      passed: true,
      color: '#4ADE80',
    };
  }
  return {
    tier: 'fail',
    label: 'ล้มเหลว (ต่ำกว่า 10)',
    passed: false,
    color: '#FB7185',
  };
}

export function resolveOutcomeNarrative(outcomes = {}, tierInfo = null) {
  const tier = tierInfo?.tier || 'fail';
  const failText = String(outcomes?.failText || '').trim();
  const passText = String(outcomes?.passText || '').trim();
  const highPassText = String(outcomes?.highPassText || '').trim();
  const exceptionalText = String(outcomes?.exceptionalText || '').trim();

  let picked = '';
  if (tier === 'exceptional') {
    picked = exceptionalText || highPassText || passText;
  } else if (tier === 'highPass') {
    picked = highPassText || passText;
  } else if (tier === 'pass') {
    picked = passText;
  } else {
    picked = failText;
  }

  if (picked) return picked;
  return tierInfo?.passed
    ? 'คุณสังเกตเห็นรายละเอียดสำคัญบางอย่างจากสิ่งที่เพิ่งตรวจสอบ'
    : 'คุณพยายามตรวจสอบแล้ว แต่ยังไม่พบเบาะแสเพิ่มเติมในตอนนี้';
}

function clampText(val, maxLen) {
  return String(val ?? '').trim().slice(0, maxLen);
}

export function sanitizeEventTemplateInput(raw = {}, fallbackId = '') {
  const type = raw?.type === 'action_choice' ? 'action_choice' : 'dice_choice';
  const selectionMode = raw?.selectionMode === 'single' ? 'single' : 'checklist';
  const category = EVENT_CATEGORIES.includes(raw?.category) ? raw.category : 'ทั่วไป';
  const title =
    clampText(raw?.title, EVENT_CHOICE_LIMITS.MAX_TITLE_LENGTH) ||
    (type === 'dice_choice' ? 'อีเวนต์ทอยเต๋าใหม่' : 'ชุดตัวเลือกการกระทำ');

  const rawDice = Array.isArray(raw?.diceOptions) ? raw.diceOptions : [];
  const diceOptions = rawDice
    .slice(0, EVENT_CHOICE_LIMITS.MAX_OPTIONS)
    .map((opt, idx) => {
      const meta = getChoiceSkillMeta(opt?.skillId);
      return {
        id: clampText(opt?.id, 48) || `dopt_${idx + 1}`,
        skillId: meta.id,
        contextText: clampText(opt?.contextText, EVENT_CHOICE_LIMITS.MAX_CONTEXT_LENGTH),
        dc: 10,
        highDc: 14,
        outcomes: {
          failText: clampText(opt?.outcomes?.failText, EVENT_CHOICE_LIMITS.MAX_OUTCOME_LENGTH),
          passText: clampText(opt?.outcomes?.passText, EVENT_CHOICE_LIMITS.MAX_OUTCOME_LENGTH),
          highPassText: clampText(opt?.outcomes?.highPassText, EVENT_CHOICE_LIMITS.MAX_OUTCOME_LENGTH),
          exceptionalText: clampText(opt?.outcomes?.exceptionalText, EVENT_CHOICE_LIMITS.MAX_OUTCOME_LENGTH),
        },
      };
    })
    .filter((opt) => Boolean(opt.skillId));

  const rawActions = Array.isArray(raw?.actionOptions) ? raw.actionOptions : [];
  const actionOptions = rawActions
    .slice(0, EVENT_CHOICE_LIMITS.MAX_OPTIONS)
    .map((opt, idx) => ({
      id: clampText(opt?.id, 48) || `aopt_${idx + 1}`,
      label: clampText(opt?.label, EVENT_CHOICE_LIMITS.MAX_LABEL_LENGTH),
    }))
    .filter((opt) => Boolean(opt.label));

  return {
    templateId: clampText(raw?.templateId, 64) || fallbackId,
    title,
    category,
    type,
    sceneIntro: clampText(raw?.sceneIntro, EVENT_CHOICE_LIMITS.MAX_INTRO_LENGTH),
    selectionMode,
    diceOptions,
    actionOptions,
  };
}

export { SKILLS_18, STAT_KEYS, ABILITY_META };
