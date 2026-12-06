import { ABILITY_META, SKILLS_18, SKILL_MAP, STAT_KEYS } from './skillsAndStats.js';
import { DC_TIER_BANDS, getChoiceSkillMeta, resolveOutcomeTier } from './eventChoices.js';

export const CREWPOINT_EVENTS = {
  SYNC: 'crewpoint:sync',
  SCENE_STATE: 'crewpoint:scene_state',
  TEMPLATE_LIST: 'crewpoint:template_list',
  TEMPLATE_SAVE: 'crewpoint:template_save',
  TEMPLATE_DELETE: 'crewpoint:template_delete',
  TEMPLATE_SEED_DEFAULTS: 'crewpoint:template_seed_defaults',
  PLACE: 'crewpoint:place',
  UPDATE: 'crewpoint:update',
  MOVE: 'crewpoint:move',
  TOGGLE_VISIBLE: 'crewpoint:toggle_visible',
  DELETE: 'crewpoint:delete',
  RESET_STATE: 'crewpoint:reset_state',
  INTERACT: 'crewpoint:interact',
  INTERACT_RESULT: 'crewpoint:interact_result',
  GM_SCRIPT_CUE: 'crewpoint:gm_script_cue',
};

export const CREWPOINT_LIMITS = {
  MAX_TEMPLATES_PER_ROOM: 80,
  MAX_PER_SCENE: 40,
  MAX_CHOICES: 20,
  MAX_TITLE_LEN: 80,
  MAX_DESC_LEN: 700,
  MAX_LABEL_LEN: 120,
  MAX_NARRATIVE_LEN: 1400,
  MAX_GM_SCRIPT_LEN: 2000,
  MAX_REWARD_ITEMS: 6,
  MAX_HISTORY_ENTRIES: 80,
};

export const CREWPOINT_SPARKLE_THEMES = {
  gold: {
    id: 'gold',
    label: 'ทองพาสเทล (สมบัติ / ของเก็บ)',
    primary: '#FDE68A',
    secondary: '#FEF9C3',
    ambientTop: 'rgba(253, 230, 138, 0.22)',
    ambientMid: 'rgba(254, 243, 199, 0.08)',
    pastelBorder: 'rgba(253, 230, 138, 0.44)',
    glow: 'rgba(253, 230, 138, 0.28)',
  },
  cyan: {
    id: 'cyan',
    label: 'ฟ้าพาสเทล (สำรวจ / ปริศนา)',
    primary: '#BAE6FD',
    secondary: '#E0F2FE',
    ambientTop: 'rgba(186, 230, 253, 0.22)',
    ambientMid: 'rgba(224, 242, 254, 0.08)',
    pastelBorder: 'rgba(186, 230, 253, 0.46)',
    glow: 'rgba(186, 230, 253, 0.28)',
  },
  emerald: {
    id: 'emerald',
    label: 'มรกตพาสเทล (ธรรมชาติ / พฤกษา)',
    primary: '#A7F3D0',
    secondary: '#D1FAE5',
    ambientTop: 'rgba(167, 243, 208, 0.21)',
    ambientMid: 'rgba(209, 250, 229, 0.08)',
    pastelBorder: 'rgba(167, 243, 208, 0.44)',
    glow: 'rgba(167, 243, 208, 0.26)',
  },
  violet: {
    id: 'violet',
    label: 'ม่วงพาสเทล (ความลับ / เวทมนตร์)',
    primary: '#DDD6FE',
    secondary: '#EDE9FE',
    ambientTop: 'rgba(221, 214, 254, 0.23)',
    ambientMid: 'rgba(237, 233, 254, 0.09)',
    pastelBorder: 'rgba(221, 214, 254, 0.46)',
    glow: 'rgba(221, 214, 254, 0.28)',
  },
  rose: {
    id: 'rose',
    label: 'ชมพูแดงพาสเทล (อันตราย / กับดัก)',
    primary: '#FECDD3',
    secondary: '#FFE4E6',
    ambientTop: 'rgba(254, 205, 211, 0.22)',
    ambientMid: 'rgba(255, 228, 230, 0.08)',
    pastelBorder: 'rgba(254, 205, 211, 0.45)',
    glow: 'rgba(254, 205, 211, 0.26)',
  },
};

export const CREWPOINT_SPARKLE_SCALES = [
  { id: 'sm', label: 'เล็ก', desc: 'เบาะแสย่อย', factor: 0.72 },
  { id: 'md', label: 'กลาง', desc: 'มาตรฐาน', factor: 1.0 },
  { id: 'lg', label: 'ใหญ่', desc: 'จุดหลักเด่นชัด', factor: 1.38 },
];

export function getCrewpointSparkleScaleFactor(scaleId = 'md') {
  const found = CREWPOINT_SPARKLE_SCALES.find((s) => s.id === scaleId);
  return found ? found.factor : 1.0;
}

export const CREWPOINT_SPARKLE_LIST = Object.values(CREWPOINT_SPARKLE_THEMES);

export const CREWPOINT_CHOICE_SCOPES = [
  {
    id: 'shared_once',
    label: 'ทั้งห้อง 1 ครั้ง (เลือกแล้วขีดฆ่าทุกคน)',
    shortLabel: 'ทั้งห้อง · 1 ครั้ง',
    color: '#F59E0B',
  },
  {
    id: 'shared_until_success',
    label: 'ทั้งห้องจนกว่าจะสำเร็จ (พลาดแล้วคนอื่นลองต่อได้)',
    shortLabel: 'ทั้งห้อง · จนกว่าสำเร็จ',
    color: '#38BDF8',
  },
  {
    id: 'personal_once',
    label: 'ส่วนตัวคนละ 1 ครั้ง (ขีดฆ่าเฉพาะคนที่กด)',
    shortLabel: 'ส่วนตัว · คนละ 1 ครั้ง',
    color: '#C084FC',
  },
  {
    id: 'repeatable',
    label: 'ทำซ้ำได้ไม่จำกัด',
    shortLabel: 'ทำซ้ำได้',
    color: '#34D399',
  },
];

export const ITEM_REQUIREMENT_MODES = [
  { id: 'keep', label: 'แค่มีติดกระเป๋า (ไม่เสียของ)' },
  { id: 'consume_on_use', label: 'ใช้แล้วหมดไปทันที' },
  { id: 'consume_on_fail', label: 'พัง/หายเฉพาะตอนทอยล้มเหลว (<10)' },
];

export const CREWPOINT_TIER_KEYS = ['fail', 'pass', 'highPass', 'exceptional'];

export function getCrewpointSparkleTheme(themeId = 'gold') {
  return CREWPOINT_SPARKLE_THEMES[themeId] || CREWPOINT_SPARKLE_THEMES.gold;
}

export function createEmptyOutcome(narrativeText = '') {
  return {
    narrativeText,
    gmSpeakerName: '',
    gmScript: '',
    grantItems: [],
    grantGold: 0,
    hpDice: '',
    unlockChoiceIds: [],
    unlockScope: 'shared',
    nextSceneText: '',
    openDoorId: '',
    revealCrewpointId: '',
  };
}

export function createEmptyCrewpointChoice(idx = 1) {
  return {
    id: `cp_ch_${idx}_${Math.random().toString(36).slice(2, 6)}`,
    label: `ตัวเลือกที่ ${idx}`,
    description: '',
    actionType: 'plain', // 'plain' | 'dice'
    scope: 'shared_once', // 'shared_once' | 'shared_until_success' | 'personal_once' | 'repeatable'
    hiddenByDefault: false,
    skillId: 'investigation',
    itemRequirement: {
      templateId: '',
      itemName: '',
      qty: 1,
      mode: 'keep', // 'keep' | 'consume_on_use' | 'consume_on_fail'
    },
    plainOutcome: createEmptyOutcome(''),
    diceOutcomes: {
      fail: createEmptyOutcome(''),
      pass: createEmptyOutcome(''),
      highPass: createEmptyOutcome(''),
      exceptional: createEmptyOutcome(''),
    },
  };
}

export function isOutcomeConfigured(outcome) {
  if (!outcome || typeof outcome !== 'object') return false;
  return Boolean(
    String(outcome.narrativeText || '').trim() ||
      String(outcome.gmScript || '').trim() ||
      (Array.isArray(outcome.grantItems) && outcome.grantItems.length > 0) ||
      Number(outcome.grantGold || 0) !== 0 ||
      String(outcome.hpDice || '').trim() ||
      (Array.isArray(outcome.unlockChoiceIds) && outcome.unlockChoiceIds.length > 0) ||
      String(outcome.nextSceneText || '').trim() ||
      String(outcome.openDoorId || '').trim() ||
      String(outcome.revealCrewpointId || '').trim()
  );
}

// Smart DC Fallback: หากไม่ได้ตั้งค่าไว้ครบ 4 ระดับ จะอิงระดับ DC ที่มีอยู่ใกล้เคียงที่สุดโดยอัตโนมัติ
export function resolveCrewpointTierOutcome(diceOutcomes = {}, tierInfo = null) {
  const tier = tierInfo?.tier || 'fail';
  const fail = diceOutcomes?.fail;
  const pass = diceOutcomes?.pass;
  const highPass = diceOutcomes?.highPass;
  const exceptional = diceOutcomes?.exceptional;

  let chosenKey = tier;
  let chosen = diceOutcomes?.[tier] || null;

  if (tier === 'exceptional') {
    if (isOutcomeConfigured(exceptional)) {
      chosenKey = 'exceptional';
      chosen = exceptional;
    } else if (isOutcomeConfigured(highPass)) {
      chosenKey = 'highPass';
      chosen = highPass;
    } else if (isOutcomeConfigured(pass)) {
      chosenKey = 'pass';
      chosen = pass;
    }
  } else if (tier === 'highPass') {
    if (isOutcomeConfigured(highPass)) {
      chosenKey = 'highPass';
      chosen = highPass;
    } else if (isOutcomeConfigured(pass)) {
      chosenKey = 'pass';
      chosen = pass;
    }
  } else if (tier === 'pass') {
    if (isOutcomeConfigured(pass)) {
      chosenKey = 'pass';
      chosen = pass;
    } else if (isOutcomeConfigured(highPass)) {
      chosenKey = 'highPass';
      chosen = highPass;
    } else if (isOutcomeConfigured(exceptional)) {
      chosenKey = 'exceptional';
      chosen = exceptional;
    }
  } else if (isOutcomeConfigured(fail)) {
    chosenKey = 'fail';
    chosen = fail;
  }

  if (chosen && isOutcomeConfigured(chosen)) {
    const playerNarrative = String(chosen.narrativeText || '').trim();
    const gmScriptText = String(chosen.gmScript || '').trim();
    return {
      resolvedTierKey: chosenKey,
      outcome: chosen,
      gmScript: gmScriptText,
      gmSpeakerName: String(chosen.gmSpeakerName || '').trim(),
      narrativeText:
        playerNarrative ||
        (gmScriptText
          ? ''
          : tierInfo?.passed
            ? 'คุณดำเนินการสำเร็จและสังเกตเห็นผลลัพธ์ที่เกิดขึ้น'
            : 'คุณพยายามแล้วแต่ยังไม่สำเร็จในครั้งนี้'),
    };
  }

  return {
    resolvedTierKey: tier,
    outcome: createEmptyOutcome(''),
    narrativeText: tierInfo?.passed
      ? 'คุณดำเนินการสำเร็จและสังเกตเห็นรายละเอียดเพิ่มเติม'
      : 'คุณพยายามดำเนินการแล้ว แต่ยังไม่เกิดผลลัพธ์ใดๆ',
  };
}

export function evaluateChoiceStateForActor(choice, runtime = {}, actorKey = '') {
  if (typeof choice?.unlocked === 'boolean' && typeof choice?.completed === 'boolean') {
    return {
      unlocked: choice.unlocked,
      completed: choice.completed,
      locked: !choice.unlocked || choice.completed,
      completionRecord: choice.completionRecord || null,
    };
  }
  const sharedDoneMap = runtime?.sharedCompleted || {};
  const personalDoneMap = (actorKey && runtime?.personalCompleted?.[actorKey]) || {};
  const sharedUnlocked = Array.isArray(runtime?.sharedUnlockedIds) ? runtime.sharedUnlockedIds : [];
  const personalUnlocked =
    actorKey && Array.isArray(runtime?.personalUnlockedIds?.[actorKey])
      ? runtime.personalUnlockedIds[actorKey]
      : [];

  const unlocked =
    !choice.hiddenByDefault ||
    sharedUnlocked.includes(choice.id) ||
    personalUnlocked.includes(choice.id);

  let completed = false;
  let completionRecord = null;

  if (choice.scope === 'shared_once') {
    if (sharedDoneMap[choice.id]) {
      completed = true;
      completionRecord = sharedDoneMap[choice.id];
    }
  } else if (choice.scope === 'shared_until_success') {
    if (sharedDoneMap[choice.id]?.passed) {
      completed = true;
      completionRecord = sharedDoneMap[choice.id];
    } else if (personalDoneMap[choice.id]) {
      completionRecord = personalDoneMap[choice.id];
    }
  } else if (choice.scope === 'personal_once') {
    if (personalDoneMap[choice.id]) {
      completed = true;
      completionRecord = personalDoneMap[choice.id];
    }
  }

  return {
    unlocked,
    completed,
    locked: !unlocked || completed,
    completionRecord,
  };
}

export function getCrewpointPlayerProgress(crewpoint, actorKey = '') {
  const choices = Array.isArray(crewpoint?.choices) ? crewpoint.choices : [];
  const runtime = crewpoint?.runtime || {};
  let visibleCount = 0;
  let completedCount = 0;
  let actionableCount = 0;

  for (const ch of choices) {
    const st = evaluateChoiceStateForActor(ch, runtime, actorKey);
    if (!st.unlocked) continue;
    visibleCount += 1;
    if (st.completed) {
      completedCount += 1;
    } else {
      actionableCount += 1;
    }
  }

  return {
    visibleCount,
    completedCount,
    actionableCount,
    allDone: visibleCount > 0 && actionableCount === 0,
  };
}

function clampText(val, maxLen) {
  return String(val ?? '').trim().slice(0, maxLen);
}

const SAFE_HP_DICE_RE = /^[+-]?\s*[0-9dD+\-\s]+$/;

function sanitizeRewardItem(raw = {}) {
  const name = clampText(raw?.name, 80);
  const templateId = clampText(raw?.templateId, 64);
  if (!name && !templateId) return null;
  const qtyNum = Math.round(Number(raw?.qty ?? 1));
  return {
    templateId,
    name: name || templateId,
    qty: Number.isFinite(qtyNum) ? Math.max(1, Math.min(999, qtyNum)) : 1,
    description: clampText(raw?.description, 420),
    rarity: clampText(raw?.rarity, 24) || 'common',
    color: clampText(raw?.color, 24) || '#CBD5E1',
    icon: clampText(raw?.icon, 24) || 'bag',
  };
}

export function sanitizeCrewpointOutcome(raw = {}) {
  const rawItems = Array.isArray(raw?.grantItems) ? raw.grantItems : [];
  const grantItems = rawItems
    .slice(0, CREWPOINT_LIMITS.MAX_REWARD_ITEMS)
    .map(sanitizeRewardItem)
    .filter(Boolean);

  const rawGold = Math.round(Number(raw?.grantGold ?? 0));
  const grantGold = Number.isFinite(rawGold) ? Math.max(-999999, Math.min(999999, rawGold)) : 0;

  const hpDiceRaw = clampText(raw?.hpDice, 20).replace(/\s+/g, '');
  const hpDice = hpDiceRaw && SAFE_HP_DICE_RE.test(hpDiceRaw) ? hpDiceRaw : '';

  const unlockChoiceIds = Array.isArray(raw?.unlockChoiceIds)
    ? [...new Set(raw.unlockChoiceIds.map((id) => clampText(id, 64)).filter(Boolean))]
    : [];

  return {
    narrativeText: clampText(raw?.narrativeText, CREWPOINT_LIMITS.MAX_NARRATIVE_LEN),
    gmSpeakerName: clampText(raw?.gmSpeakerName, 60),
    gmScript: clampText(raw?.gmScript, CREWPOINT_LIMITS.MAX_GM_SCRIPT_LEN || 2000),
    grantItems,
    grantGold,
    hpDice,
    unlockChoiceIds,
    unlockScope: raw?.unlockScope === 'personal' ? 'personal' : 'shared',
    nextSceneText: clampText(raw?.nextSceneText, CREWPOINT_LIMITS.MAX_DESC_LEN),
    openDoorId: clampText(raw?.openDoorId, 64),
    revealCrewpointId: clampText(raw?.revealCrewpointId, 64),
  };
}

export function sanitizeCrewpointChoice(raw = {}, idx = 0) {
  const validScopes = new Set(['shared_once', 'shared_until_success', 'personal_once', 'repeatable']);
  const validReqModes = new Set(['keep', 'consume_on_use', 'consume_on_fail']);
  const skillMeta = getChoiceSkillMeta(raw?.skillId || 'investigation');

  const reqQty = Math.round(Number(raw?.itemRequirement?.qty ?? 1));
  const reqTemplateId = clampText(raw?.itemRequirement?.templateId, 64);
  const reqItemName = clampText(raw?.itemRequirement?.itemName, 80);

  return {
    id: clampText(raw?.id, 64) || `cp_ch_${idx + 1}`,
    label: clampText(raw?.label, CREWPOINT_LIMITS.MAX_LABEL_LEN) || `ตัวเลือกที่ ${idx + 1}`,
    description: clampText(raw?.description, 260),
    actionType: raw?.actionType === 'dice' ? 'dice' : 'plain',
    scope: validScopes.has(raw?.scope) ? raw.scope : 'shared_once',
    hiddenByDefault: Boolean(raw?.hiddenByDefault),
    skillId: skillMeta.id,
    itemRequirement: {
      templateId: reqTemplateId,
      itemName: reqItemName,
      qty: Number.isFinite(reqQty) ? Math.max(1, Math.min(99, reqQty)) : 1,
      mode: validReqModes.has(raw?.itemRequirement?.mode) ? raw.itemRequirement.mode : 'keep',
    },
    plainOutcome: sanitizeCrewpointOutcome(raw?.plainOutcome || {}),
    diceOutcomes: {
      fail: sanitizeCrewpointOutcome(raw?.diceOutcomes?.fail || {}),
      pass: sanitizeCrewpointOutcome(raw?.diceOutcomes?.pass || {}),
      highPass: sanitizeCrewpointOutcome(raw?.diceOutcomes?.highPass || {}),
      exceptional: sanitizeCrewpointOutcome(raw?.diceOutcomes?.exceptional || {}),
    },
  };
}

export function sanitizeCrewpointInput(raw = {}, fallbackId = '') {
  const sparkleTheme = CREWPOINT_SPARKLE_THEMES[raw?.sparkleTheme] ? raw.sparkleTheme : 'gold';
  const sparkleScale = ['sm', 'md', 'lg'].includes(raw?.sparkleScale) ? raw.sparkleScale : 'md';
  const rangeNum = Math.round(Number(raw?.interactionRangeFt ?? 0));
  const interactionRangeFt = Number.isFinite(rangeNum) ? Math.max(0, Math.min(20, rangeNum)) : 0;

  const rawChoices = Array.isArray(raw?.choices) ? raw.choices : [];
  const choices = rawChoices
    .slice(0, CREWPOINT_LIMITS.MAX_CHOICES)
    .map((ch, idx) => sanitizeCrewpointChoice(ch, idx));

  return {
    id: clampText(raw?.id, 64) || fallbackId,
    templateId: clampText(raw?.templateId, 64) || fallbackId,
    title: clampText(raw?.title, CREWPOINT_LIMITS.MAX_TITLE_LEN) || 'จุดประกายแสงลึกลับ',
    category: clampText(raw?.category, 32) || 'สำรวจ',
    sceneText: clampText(raw?.sceneText, CREWPOINT_LIMITS.MAX_DESC_LEN),
    sparkleTheme,
    sparkleScale,
    visible: raw?.visible !== undefined ? Boolean(raw.visible) : true,
    interactionRangeFt,
    autoHideWhenExhausted: Boolean(raw?.autoHideWhenExhausted),
    choices,
  };
}

export const DEFAULT_CREWPOINT_TEMPLATES = [
  {
    templateId: 'cp_tpl_boulder_gem',
    title: 'ก้อนหินแตกร้าวส่องประกาย',
    category: 'สำรวจ',
    sceneText: 'ก้อนหินขนาดใหญ่กลางทางมีรอยร้าวบางๆ และมีแสงระยิบระยับเล็ดลอดออกมาจากด้านใน',
    sparkleTheme: 'gold',
    visible: true,
    interactionRangeFt: 0,
    autoHideWhenExhausted: false,
    choices: [
      {
        id: 'ch_smash_rock',
        label: 'ใช้ค้อนทุบหิน',
        description: 'ออกแรงทุบก้อนหินให้แตกออกเพื่อดูสิ่งที่ซ่อนอยู่ด้านใน',
        actionType: 'dice',
        scope: 'shared_once',
        hiddenByDefault: false,
        skillId: 'STR',
        itemRequirement: { templateId: '', itemName: '', qty: 1, mode: 'consume_on_fail' },
        plainOutcome: createEmptyOutcome(''),
        diceOutcomes: {
          fail: {
            ...createEmptyOutcome('ค้อนของคุณหักไปแล้ว หินยังคงแน่นหนาเหมือนเดิมไม่สะทกสะท้าน'),
          },
          pass: {
            ...createEmptyOutcome('เสียงหินแตกดังสนั่น! ก้อนหินแยกออกเป็นสองซีก เผยให้เห็นอัญมณีสีฟ้าเรืองแสงฝังอยู่ข้างใน'),
            unlockChoiceIds: ['ch_inspect_gem', 'ch_pickup_gem'],
            unlockScope: 'shared',
            nextSceneText: 'เศษหินแตกกระจายเต็มพื้น เผยให้เห็นอัญมณีปริศนาส่องประกายอยู่ตรงกลางซากหิน',
          },
          highPass: createEmptyOutcome(''),
          exceptional: {
            ...createEmptyOutcome('คุณฟาดลงตรงจุดอ่อนของหินอย่างแม่นยำ! หินแตกออกอย่างหมดจด เผยให้เห็นอัญมณีสมบูรณ์แบบพร้อมเหรียญเก่าที่ซ่อนอยู่ใต้ฐานหิน'),
            grantGold: 15,
            unlockChoiceIds: ['ch_inspect_gem', 'ch_pickup_gem'],
            unlockScope: 'shared',
            nextSceneText: 'เศษหินแตกกระจายเต็มพื้น เผยให้เห็นอัญมณีปริศนาส่องประกายอยู่ตรงกลางซากหิน',
          },
        },
      },
      {
        id: 'ch_inspect_gem',
        label: 'ตรวจสอบอัญมณี',
        description: 'เพ่งพินิจลวดลายและพลังเวทที่แผ่ออกมาจากอัญมณีชิ้นนี้',
        actionType: 'dice',
        scope: 'personal_once',
        hiddenByDefault: true,
        skillId: 'investigation',
        itemRequirement: { templateId: '', itemName: '', qty: 1, mode: 'keep' },
        plainOutcome: createEmptyOutcome(''),
        diceOutcomes: {
          fail: createEmptyOutcome('มันดูเหมือนหินสีสวยธรรมดาๆ คุณยังไม่แน่ใจว่ามีค่ามากแค่ไหน'),
          pass: createEmptyOutcome('นี่คือผลึกดาราแท้ที่มีราคาสูงในตลาดนักผจญภัย น่าจะขายได้หลายร้อยซินคอยน์'),
          highPass: createEmptyOutcome('ผลึกนี้ยังมีกระแสเวทบริสุทธิ์ไหลเวียนอยู่ด้านใน ช่างตีอาวุธหรือจอมเวทระดับสูงต้องยอมจ่ายงามเพื่อแลกมัน'),
          exceptional: createEmptyOutcome('คุณมองเห็นอักขระโบราณสลักไว้กลางแกนผลึก — นี่คือกุญแจผลึกของวิหารดาราที่สาบสูญ ไม่ใช่แค่อัญมณีธรรมดา!'),
        },
      },
      {
        id: 'ch_pickup_gem',
        label: 'หยิบอัญมณี',
        description: 'เก็บอัญมณีล้ำค่าชิ้นนี้ใส่กระเป๋าสัมภาระ',
        actionType: 'plain',
        scope: 'shared_once',
        hiddenByDefault: true,
        skillId: 'investigation',
        itemRequirement: { templateId: '', itemName: '', qty: 1, mode: 'keep' },
        plainOutcome: {
          ...createEmptyOutcome('คุณเอื้อมมือหยิบอัญมณีสีฟ้าขึ้นมา ประกายเย็นเยียบแผ่ซ่านไปทั่วฝ่ามือก่อนจะเก็บลงกระเป๋าอย่างเรียบร้อย'),
          grantItems: [
            {
              templateId: '',
              name: 'อัญมณีผลึกดารา',
              qty: 1,
              description: 'อัญมณีสีฟ้าเรืองแสงที่พบภายในก้อนหินแตกร้าว เปล่งประกายอ่อนๆ ในความมืด',
              rarity: 'rare',
              color: '#38BDF8',
              icon: 'gem',
            },
          ],
          nextSceneText: 'เหลือเพียงเศษหินแตกร้าวว่างเปล่ากลางทาง',
        },
        diceOutcomes: {
          fail: createEmptyOutcome(''),
          pass: createEmptyOutcome(''),
          highPass: createEmptyOutcome(''),
          exceptional: createEmptyOutcome(''),
        },
      },
    ],
  },
  {
    templateId: 'cp_tpl_trapped_chest',
    title: 'หีบไม้เก่ามีกลไกซ่อนอยู่',
    category: 'ดันเจี้ยน',
    sceneText: 'หีบไม้เสริมเหล็กวางนิ่งอยู่ข้างผนัง มีรอยขีดข่วนแปลกๆ รอบรูกุญแจ',
    sparkleTheme: 'rose',
    visible: true,
    interactionRangeFt: 2,
    autoHideWhenExhausted: false,
    choices: [
      {
        id: 'ch_disarm_trap',
        label: 'ปลดกลไกกับดัก',
        description: 'ใช้ความคล่องแคล่วตรวจและปลดสลักเข็มพิษรอบแม่กุญแจ',
        actionType: 'dice',
        scope: 'shared_until_success',
        hiddenByDefault: false,
        skillId: 'sleight_of_hand',
        itemRequirement: { templateId: '', itemName: '', qty: 1, mode: 'keep' },
        plainOutcome: createEmptyOutcome(''),
        diceOutcomes: {
          fail: {
            ...createEmptyOutcome('คลิก! เข็มกลไกดีดสวนออกมาเฉี่ยวข้อมือของคุณจนเลือดซิบ แต่แม่กุญแจยังคงปิดอยู่'),
            hpDice: '-1d4',
          },
          pass: {
            ...createEmptyOutcome('คุณปลดสปริงเข็มพิษออกได้อย่างปลอดภัย! ฝาหีบดีดแง้มออกเผยให้เห็นถุงเหรียญด้านใน'),
            unlockChoiceIds: ['ch_loot_chest'],
            unlockScope: 'shared',
          },
          highPass: createEmptyOutcome(''),
          exceptional: {
            ...createEmptyOutcome('คุณปลดกับดักได้อย่างเหนือชั้นและยังพบช่องลับใต้ฝาหีบที่มีเหรียญทองซุกไว้อีกก้อนใหญ่!'),
            grantGold: 30,
            unlockChoiceIds: ['ch_loot_chest'],
            unlockScope: 'shared',
          },
        },
      },
      {
        id: 'ch_loot_chest',
        label: 'เก็บสมบัติในหีบ',
        description: 'กวาดเหรียญซินคอยน์ทั้งหมดในหีบเข้ากระเป๋า',
        actionType: 'plain',
        scope: 'shared_once',
        hiddenByDefault: true,
        skillId: 'investigation',
        itemRequirement: { templateId: '', itemName: '', qty: 1, mode: 'keep' },
        plainOutcome: {
          ...createEmptyOutcome('คุณเก็บถุงเหรียญซินคอยน์ 50 เหรียญจากในหีบใส่กระเป๋าเรียบร้อย'),
          grantGold: 50,
          nextSceneText: 'หีบไม้ถูกเปิดออกและเก็บของด้านในไปหมดแล้ว',
        },
        diceOutcomes: {
          fail: createEmptyOutcome(''),
          pass: createEmptyOutcome(''),
          highPass: createEmptyOutcome(''),
          exceptional: createEmptyOutcome(''),
        },
      },
    ],
  },
];

export { DC_TIER_BANDS, SKILLS_18, SKILL_MAP, STAT_KEYS, ABILITY_META, getChoiceSkillMeta, resolveOutcomeTier };
