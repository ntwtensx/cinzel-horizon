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
    crossUnlocks: [],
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
      (Array.isArray(outcome.crossUnlocks) && outcome.crossUnlocks.length > 0) ||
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

  const rawCross = Array.isArray(raw?.crossUnlocks) ? raw.crossUnlocks : [];
  const seenCross = new Set();
  const crossUnlocks = [];
  for (const entry of rawCross.slice(0, 20)) {
    const crewpointId = clampText(entry?.crewpointId, 80);
    const crewpointTitle = clampText(entry?.crewpointTitle, 80);
    const choiceId = clampText(entry?.choiceId, 80);
    const choiceLabel = clampText(entry?.choiceLabel, 120);
    if ((!crewpointId && !crewpointTitle) || (!choiceId && !choiceLabel)) continue;
    const dedupeKey = `${(crewpointId || crewpointTitle).toLowerCase()}::${(choiceId || choiceLabel).toLowerCase()}`;
    if (seenCross.has(dedupeKey)) continue;
    seenCross.add(dedupeKey);
    crossUnlocks.push({ crewpointId, crewpointTitle, choiceId, choiceLabel });
  }

  return {
    narrativeText: clampText(raw?.narrativeText, CREWPOINT_LIMITS.MAX_NARRATIVE_LEN),
    gmSpeakerName: clampText(raw?.gmSpeakerName, 60),
    gmScript: clampText(raw?.gmScript, CREWPOINT_LIMITS.MAX_GM_SCRIPT_LEN || 2000),
    grantItems,
    grantGold,
    hpDice,
    unlockChoiceIds,
    crossUnlocks,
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


// ==================== CREWPOINT SCRIPT TEXT PARSER & SERIALIZER ====================
const SCRIPT_SKILL_ALIASES = (() => {
  const map = new Map();
  for (const k of STAT_KEYS) {
    map.set(k.toLowerCase(), k);
    if (ABILITY_META[k]?.name) map.set(ABILITY_META[k].name.toLowerCase(), k);
    if (ABILITY_META[k]?.th) map.set(ABILITY_META[k].th.toLowerCase(), k);
  }
  for (const sk of SKILLS_18) {
    map.set(sk.id.toLowerCase(), sk.id);
    map.set(sk.name.toLowerCase(), sk.id);
    map.set(sk.th.toLowerCase(), sk.id);
    map.set(sk.name.toLowerCase().replace(/\s+/g, '_'), sk.id);
  }
  return map;
})();

function resolveScriptSkillId(rawVal) {
  const clean = String(rawVal || '').trim().toLowerCase();
  if (!clean) return 'investigation';
  if (SCRIPT_SKILL_ALIASES.has(clean)) return SCRIPT_SKILL_ALIASES.get(clean);
  const firstToken = clean.split(/[\s(—–-]+/)[0];
  if (SCRIPT_SKILL_ALIASES.has(firstToken)) return SCRIPT_SKILL_ALIASES.get(firstToken);
  return getChoiceSkillMeta(rawVal).id;
}

function parseScriptBool(val, fallback = false) {
  const s = String(val ?? '').trim().toLowerCase();
  if (['true', 'yes', '1', 'on', 'เปิด', 'ใช่', 'จริง'].includes(s)) return true;
  if (['false', 'no', '0', 'off', 'ปิด', 'ไม่', 'เท็จ'].includes(s)) return false;
  return fallback;
}

function resolveTierAlias(rawTier) {
  const s = String(rawTier || '').trim().toLowerCase();
  if (['fail', '<10', 'f', 'ล้มเหลว', 'พลาด'].includes(s)) return 'fail';
  if (['pass', '10-13', '10–13', 'normal', 'ขั้นต้น', 'ผ่าน'].includes(s)) return 'pass';
  if (['highpass', 'high_pass', 'high', '14-17', '14–17', 'ระดับสูง'].includes(s)) return 'highPass';
  if (['exceptional', 'crit', '18+', 'ยอดเยี่ยม', 'สมบูรณ์'].includes(s)) return 'exceptional';
  return null;
}

const VALID_RARITY_COLORS = {
  common: '#CBD5E1',
  uncommon: '#4ADE80',
  rare: '#38BDF8',
  epic: '#C084FC',
  legendary: '#FACC15',
  quest: '#FB7185',
};

function parseItemToken(rawChunk, roomItemTemplates = []) {
  let chunk = String(rawChunk || '').trim();
  if (!chunk) return null;

  let rarity = 'common';
  const rarityMatch = chunk.match(/\((common|uncommon|rare|epic|legendary|quest)\)\s*$/i);
  if (rarityMatch) {
    rarity = rarityMatch[1].toLowerCase();
    chunk = chunk.slice(0, rarityMatch.index).trim();
  }

  let qty = 1;
  const qtyMatch = chunk.match(/\s*[x×*]\s*(\d+)\s*$/i);
  if (qtyMatch) {
    qty = Math.max(1, Math.min(999, Number(qtyMatch[1]) || 1));
    chunk = chunk.slice(0, qtyMatch.index).trim();
  }

  if (!chunk) return null;
  const lower = chunk.toLowerCase();
  const matchedTpl = (roomItemTemplates || []).find(
    (t) =>
      String(t.name || '').trim().toLowerCase() === lower ||
      String(t.templateId || '').trim().toLowerCase() === lower
  );

  if (matchedTpl) {
    return {
      templateId: matchedTpl.templateId || '',
      name: matchedTpl.name,
      qty,
      description: matchedTpl.description || '',
      rarity: matchedTpl.rarity || rarity,
      color: matchedTpl.color || VALID_RARITY_COLORS[rarity] || '#CBD5E1',
      icon: matchedTpl.icon || 'bag',
    };
  }

  return {
    templateId: '',
    name: chunk,
    qty,
    description: '',
    rarity,
    color: VALID_RARITY_COLORS[rarity] || '#CBD5E1',
    icon: rarity === 'quest' ? 'key' : rarity === 'rare' ? 'gem' : 'bag',
  };
}

function parseItemRequirementValue(rawVal, roomItemTemplates = []) {
  const clean = String(rawVal || '').trim();
  if (!clean) {
    return { templateId: '', itemName: '', qty: 1, mode: 'keep' };
  }
  const [itemPart, modePart] = clean.split('|').map((s) => s.trim());
  const parsed = parseItemToken(itemPart, roomItemTemplates);
  const modeLower = String(modePart || 'keep').toLowerCase();
  let mode = 'keep';
  if (['consume_on_use', 'consume', 'use', 'ใช้หมด'].includes(modeLower)) mode = 'consume_on_use';
  else if (['consume_on_fail', 'break_on_fail', 'fail', 'พังเมื่อพลาด'].includes(modeLower)) mode = 'consume_on_fail';

  return {
    templateId: parsed?.templateId || '',
    itemName: parsed?.name || itemPart || '',
    qty: parsed?.qty || 1,
    mode,
  };
}

function appendMultilineField(targetObj, key, extraLine) {
  if (!targetObj || !key) return;
  const prev = String(targetObj[key] || '');
  targetObj[key] = prev ? `${prev}\n${extraLine}` : extraLine;
}

export function parseCrewpointScript(scriptText = '', roomItemTemplates = []) {
  const warnings = [];
  const rawStr = String(scriptText || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trim();
  if (!rawStr) {
    return { ok: false, error: 'กรุณาวางข้อความ Script ก่อนนำเข้า', warnings };
  }

  // รองรับกรณีวางเป็น JSON ด้วย
  if (rawStr.startsWith('{') && rawStr.endsWith('}')) {
    try {
      const parsedJson = JSON.parse(rawStr);
      const clean = sanitizeCrewpointInput(parsedJson, parsedJson.id || '');
      if (!clean.choices || clean.choices.length === 0) {
        return { ok: false, error: 'JSON ไม่มีรายการ choices อย่างน้อย 1 ข้อ', warnings };
      }
      return { ok: true, crewpoint: clean, warnings };
    } catch (err) {
      return { ok: false, error: `รูปแบบ JSON ไม่ถูกต้อง: ${err.message}`, warnings };
    }
  }

  // ลอกรั้ว code block (``` ... ```) ออกอัตโนมัติกรณีผู้ใช้ก๊อปมาจากแชท AI ทั้งก้อน
  const unwrapped = rawStr
    .replace(/^\s*```[a-zA-Z0-9_-]*\s*\n?/, '')
    .replace(/\n?\s*```\s*$/, '');

  const lines = unwrapped.split('\n');

  const meta = {
    title: 'จุดประกายแสงใหม่',
    category: 'สำรวจ',
    sceneText: '',
    sparkleTheme: 'gold',
    sparkleScale: 'md',
    visible: true,
    interactionRangeFt: 0,
    autoHideWhenExhausted: false,
  };

  const choices = [];
  let currentChoice = null;
  let currentOutcome = null;
  let multilineTarget = null; // { obj, key }

  const MULTILINE_META_KEYS = new Set(['SCENE', 'SCENE_TEXT']);
  const MULTILINE_OUTCOME_KEYS = new Set(['GM_SCRIPT', 'VN', 'NARRATIVE', 'PLAYER_TEXT', 'NEXT_SCENE']);

  const ensureOutcome = () => {
    if (!currentChoice) return null;
    if (!currentOutcome) {
      currentOutcome = currentChoice.actionType === 'dice'
        ? currentChoice.diceOutcomes.pass
        : currentChoice.plainOutcome;
    }
    return currentOutcome;
  };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      if (multilineTarget && multilineTarget.obj[multilineTarget.key]) {
        multilineTarget.obj[multilineTarget.key] += '\n';
      }
      continue;
    }
    if (trimmed.startsWith('#') || trimmed.startsWith('//') || /^-{3,}$/.test(trimmed) || /^={3,}$/.test(trimmed)) {
      continue;
    }

    // 1. ตรวจหัวข้อบล็อก [CHOICE: id] / [OUTCOME] / [DC: pass]
    const sectionMatch = trimmed.match(/^\[\s*([A-Za-z_]+)(?:\s*:\s*([^\]]+))?\s*\]$/);
    if (sectionMatch) {
      const secType = sectionMatch[1].toUpperCase();
      const secArg = (sectionMatch[2] || '').trim();
      multilineTarget = null;

      if (secType === 'CREWPOINT' || secType === 'POINT' || secType === 'META') {
        currentChoice = null;
        currentOutcome = null;
        continue;
      }

      if (secType === 'CHOICE') {
        const ch = createEmptyCrewpointChoice(choices.length + 1);
        if (secArg) {
          ch.id = secArg.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 60) || ch.id;
        }
        choices.push(ch);
        currentChoice = ch;
        currentOutcome = null;
        continue;
      }

      if (secType === 'OUTCOME' || secType === 'PLAIN') {
        if (!currentChoice) {
          warnings.push(`บรรทัด ${i + 1}: พบ [OUTCOME] ก่อน [CHOICE] จึงข้ามไป`);
          continue;
        }
        currentOutcome = currentChoice.plainOutcome;
        continue;
      }

      if (secType === 'DC' || ['FAIL', 'PASS', 'HIGH', 'HIGHPASS', 'EXCEPTIONAL'].includes(secType)) {
        if (!currentChoice) {
          warnings.push(`บรรทัด ${i + 1}: พบ [${secType}] ก่อน [CHOICE] จึงข้ามไป`);
          continue;
        }
        const tierKey = resolveTierAlias(secType === 'DC' ? secArg : secType);
        if (!tierKey) {
          warnings.push(`บรรทัด ${i + 1}: ไม่รู้จักระดับ DC "${secArg}" (ใช้ fail / pass / highPass / exceptional)`);
          continue;
        }
        currentChoice.actionType = 'dice';
        currentOutcome = currentChoice.diceOutcomes[tierKey];
        continue;
      }
    }

    // 2. ตรวจคู่ KEY: VALUE
    const kvMatch = trimmed.match(/^([A-Za-z_]{2,24})\s*:\s*(.*)$/);
    if (kvMatch) {
      const key = kvMatch[1].toUpperCase();
      const val = kvMatch[2].trim();
      multilineTarget = null;

      // ระดับหัว Crewpoint
      if (!currentChoice) {
        if (key === 'TITLE' || key === 'NAME') meta.title = val || meta.title;
        else if (key === 'CATEGORY') meta.category = val || meta.category;
        else if (key === 'SCENE' || key === 'SCENE_TEXT') {
          meta.sceneText = val;
          multilineTarget = { obj: meta, key: 'sceneText' };
        } else if (key === 'THEME' || key === 'COLOR') {
          const th = val.toLowerCase();
          if (CREWPOINT_SPARKLE_THEMES[th]) meta.sparkleTheme = th;
          else warnings.push(`บรรทัด ${i + 1}: ธีม "${val}" ไม่ตรงรายการ ใช้ gold แทน`);
        } else if (key === 'SCALE' || key === 'SIZE') {
          const sc = val.toLowerCase();
          if (['sm', 'small', 'เล็ก'].includes(sc)) meta.sparkleScale = 'sm';
          else if (['lg', 'large', 'ใหญ่'].includes(sc)) meta.sparkleScale = 'lg';
          else meta.sparkleScale = 'md';
        } else if (key === 'RANGE' || key === 'INTERACTION_RANGE') {
          meta.interactionRangeFt = Math.max(0, Math.min(20, Math.round(Number(val) || 0)));
        } else if (key === 'VISIBLE') {
          meta.visible = parseScriptBool(val, true);
        } else if (key === 'AUTO_HIDE' || key === 'AUTOHIDE') {
          meta.autoHideWhenExhausted = parseScriptBool(val, false);
        }
        continue;
      }

      // ระดับ Choice metadata
      if (key === 'ID') {
        if (val) currentChoice.id = val.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 60);
        continue;
      }
      if (key === 'LABEL' || key === 'CHOICE_LABEL') {
        if (val) currentChoice.label = val;
        continue;
      }
      if (key === 'DESC' || key === 'DESCRIPTION') {
        currentChoice.description = val;
        continue;
      }
      if (key === 'TYPE' || key === 'ACTION_TYPE') {
        currentChoice.actionType = ['dice', 'roll', 'ทอย'].includes(val.toLowerCase()) ? 'dice' : 'plain';
        continue;
      }
      if (key === 'SKILL' || key === 'STAT') {
        currentChoice.skillId = resolveScriptSkillId(val);
        continue;
      }
      if (key === 'SCOPE') {
        const sc = val.toLowerCase();
        if (['shared_once', 'shared_until_success', 'personal_once', 'repeatable'].includes(sc)) {
          currentChoice.scope = sc;
        } else if (sc.includes('personal') || sc.includes('ส่วนตัว')) {
          currentChoice.scope = 'personal_once';
        } else if (sc.includes('until') || sc.includes('จนกว่า')) {
          currentChoice.scope = 'shared_until_success';
        } else if (sc.includes('repeat') || sc.includes('ซ้ำ')) {
          currentChoice.scope = 'repeatable';
        } else {
          currentChoice.scope = 'shared_once';
        }
        continue;
      }
      if (key === 'HIDDEN' || key === 'HIDDEN_BY_DEFAULT') {
        currentChoice.hiddenByDefault = parseScriptBool(val, false);
        continue;
      }
      if (key === 'REQUIRE_ITEM' || key === 'NEED_ITEM') {
        currentChoice.itemRequirement = parseItemRequirementValue(val, roomItemTemplates);
        continue;
      }

      // ระดับ Outcome
      const out = ensureOutcome();
      if (!out) continue;

      if (key === 'GM_SPEAKER' || key === 'NPC' || key === 'SPEAKER') {
        out.gmSpeakerName = val;
      } else if (key === 'GM_SCRIPT' || key === 'GM_SPEECH' || key === 'GM_NOTE') {
        out.gmScript = val;
        multilineTarget = { obj: out, key: 'gmScript' };
      } else if (key === 'VN' || key === 'NARRATIVE' || key === 'PLAYER_TEXT') {
        out.narrativeText = val;
        multilineTarget = { obj: out, key: 'narrativeText' };
      } else if (key === 'NEXT_SCENE' || key === 'UPDATE_SCENE') {
        out.nextSceneText = val;
        multilineTarget = { obj: out, key: 'nextSceneText' };
      } else if (key === 'ITEMS' || key === 'ITEM' || key === 'GRANT_ITEMS') {
        const items = val
          .split(',')
          .map((chunk) => parseItemToken(chunk, roomItemTemplates))
          .filter(Boolean);
        out.grantItems = [...(out.grantItems || []), ...items];
      } else if (key === 'GOLD' || key === 'CINCOIN' || key === 'GRANT_GOLD') {
        const num = Number(val.replace(/[^0-9+-]/g, ''));
        out.grantGold = Number.isFinite(num) ? Math.round(num) : 0;
      } else if (key === 'HP' || key === 'HP_DICE') {
        out.hpDice = val.replace(/\s+/g, '');
      } else if (key === 'UNLOCK' || key === 'UNLOCKS') {
        const refs = val
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean);
        out.unlockChoiceIds = [...new Set([...(out.unlockChoiceIds || []), ...refs])];
      } else if (key === 'UNLOCK_OTHER' || key === 'UNLOCK_CROSS' || key === 'CROSS_UNLOCK') {
        const entries = val
          .split(',')
          .map((chunk) => chunk.trim())
          .filter(Boolean);
        const nextCross = [...(out.crossUnlocks || [])];
        for (const entry of entries) {
          const parts = entry.split(/::|->|=>/).map((s) => s.trim()).filter(Boolean);
          if (parts.length < 2) {
            warnings.push(`บรรทัด ${i + 1}: รูปแบบ UNLOCK_OTHER ต้องเป็น "ชื่อหรือIDกล่อง :: รหัสหรือชื่อตัวเลือก"`);
            continue;
          }
          const [cpRef, chRef] = parts;
          nextCross.push({
            crewpointId: /^cp_[a-zA-Z0-9_-]+$/.test(cpRef) ? cpRef : '',
            crewpointTitle: cpRef,
            choiceId: chRef,
            choiceLabel: chRef,
          });
        }
        out.crossUnlocks = nextCross;
      } else if (key === 'UNLOCK_SCOPE') {
        out.unlockScope = ['personal', 'ส่วนตัว'].includes(val.toLowerCase()) ? 'personal' : 'shared';
      } else if (key === 'OPEN_DOOR' || key === 'DOOR') {
        out.openDoorId = val;
      } else if (key === 'REVEAL_POINT' || key === 'REVEAL') {
        out.revealCrewpointId = val;
      } else if (multilineTarget) {
        appendMultilineField(multilineTarget.obj, multilineTarget.key, rawLine.trimEnd());
      }
      continue;
    }

    // 3. บรรทัดต่อเนื่องของฟิลด์หลายบรรทัด (เช่น GM_SCRIPT, VN, SCENE)
    if (multilineTarget) {
      appendMultilineField(multilineTarget.obj, multilineTarget.key, rawLine.trimEnd());
    }
  }

  if (choices.length === 0) {
    return {
      ok: false,
      error: 'ไม่พบบล็อก [CHOICE] ในข้อความ กรุณาใช้รูปแบบ [CHOICE: id] ตามแม่แบบตัวอย่าง',
      warnings,
    };
  }

  // แปลง UNLOCK ที่อาจอ้างด้วยชื่อปุ่ม (LABEL) ให้เป็น choice.id จริง และเตือนหากอ้างชื่อที่ไม่มีอยู่
  const idSet = new Set(choices.map((c) => c.id));
  const labelToId = new Map(choices.map((c) => [c.label.trim().toLowerCase(), c.id]));

  const resolveUnlockRefs = (outcomeObj, ownerLabel) => {
    if (!outcomeObj || !Array.isArray(outcomeObj.unlockChoiceIds)) return;
    const resolved = [];
    for (const ref of outcomeObj.unlockChoiceIds) {
      if (idSet.has(ref)) {
        resolved.push(ref);
      } else if (labelToId.has(ref.toLowerCase())) {
        resolved.push(labelToId.get(ref.toLowerCase()));
      } else {
        warnings.push(`ตัวเลือก "${ownerLabel}" อ้าง UNLOCK "${ref}" แต่ไม่พบ ID หรือชื่อตัวเลือกนี้`);
      }
    }
    outcomeObj.unlockChoiceIds = [...new Set(resolved)];
  };

  for (const ch of choices) {
    resolveUnlockRefs(ch.plainOutcome, ch.label);
    for (const tk of CREWPOINT_TIER_KEYS) {
      resolveUnlockRefs(ch.diceOutcomes?.[tk], ch.label);
    }
  }

  const sanitized = sanitizeCrewpointInput({ ...meta, choices }, '');
  return { ok: true, crewpoint: sanitized, warnings };
}

export function serializeCrewpointToScript(cp = {}) {
  const lines = [];
  lines.push(`TITLE: ${cp.title || 'จุดประกายแสงใหม่'}`);
  lines.push(`CATEGORY: ${cp.category || 'สำรวจ'}`);
  lines.push(`THEME: ${cp.sparkleTheme || 'gold'}`);
  lines.push(`SCALE: ${cp.sparkleScale || 'md'}`);
  lines.push(`RANGE: ${Number(cp.interactionRangeFt || 0)}`);
  lines.push(`VISIBLE: ${cp.visible !== false ? 'true' : 'false'}`);
  if (cp.autoHideWhenExhausted) lines.push('AUTO_HIDE: true');
  if (cp.sceneText) lines.push(`SCENE: ${cp.sceneText}`);

  const pushOutcomeLines = (out = {}) => {
    if (out.gmSpeakerName) lines.push(`GM_SPEAKER: ${out.gmSpeakerName}`);
    if (out.gmScript) lines.push(`GM_SCRIPT: ${out.gmScript}`);
    if (out.narrativeText) lines.push(`VN: ${out.narrativeText}`);
    if (Array.isArray(out.grantItems) && out.grantItems.length > 0) {
      const itemsStr = out.grantItems
        .map((it) => `${it.name} x${it.qty || 1}${it.rarity && it.rarity !== 'common' ? ` (${it.rarity})` : ''}`)
        .join(', ');
      lines.push(`ITEMS: ${itemsStr}`);
    }
    if (Number(out.grantGold || 0) !== 0) {
      lines.push(`GOLD: ${out.grantGold > 0 ? `+${out.grantGold}` : out.grantGold}`);
    }
    if (out.hpDice) lines.push(`HP: ${out.hpDice}`);
    if (Array.isArray(out.unlockChoiceIds) && out.unlockChoiceIds.length > 0) {
      lines.push(`UNLOCK: ${out.unlockChoiceIds.join(', ')}`);
    }
    if (Array.isArray(out.crossUnlocks) && out.crossUnlocks.length > 0) {
      const crossStr = out.crossUnlocks
        .map((x) => `${x.crewpointTitle || x.crewpointId} :: ${x.choiceId || x.choiceLabel}`)
        .join(', ');
      lines.push(`UNLOCK_OTHER: ${crossStr}`);
    }
    if ((out.unlockChoiceIds?.length > 0 || out.crossUnlocks?.length > 0) && out.unlockScope === 'personal') {
      lines.push('UNLOCK_SCOPE: personal');
    }
    if (out.nextSceneText) lines.push(`NEXT_SCENE: ${out.nextSceneText}`);
    if (out.openDoorId) lines.push(`OPEN_DOOR: ${out.openDoorId}`);
    if (out.revealCrewpointId) lines.push(`REVEAL_POINT: ${out.revealCrewpointId}`);
  };

  for (const ch of cp.choices || []) {
    lines.push('');
    lines.push(`[CHOICE: ${ch.id}]`);
    lines.push(`LABEL: ${ch.label}`);
    if (ch.description) lines.push(`DESC: ${ch.description}`);
    lines.push(`TYPE: ${ch.actionType === 'dice' ? 'dice' : 'plain'}`);
    if (ch.actionType === 'dice') lines.push(`SKILL: ${ch.skillId || 'investigation'}`);
    lines.push(`SCOPE: ${ch.scope || 'shared_once'}`);
    if (ch.hiddenByDefault) lines.push('HIDDEN: true');
    if (ch.itemRequirement?.itemName || ch.itemRequirement?.templateId) {
      const reqName = ch.itemRequirement.itemName || ch.itemRequirement.templateId;
      const reqQty = ch.itemRequirement.qty || 1;
      const reqMode = ch.itemRequirement.mode || 'keep';
      lines.push(`REQUIRE_ITEM: ${reqName} x${reqQty} | ${reqMode}`);
    }

    if (ch.actionType === 'plain') {
      lines.push('[OUTCOME]');
      pushOutcomeLines(ch.plainOutcome);
    } else {
      for (const tk of CREWPOINT_TIER_KEYS) {
        const out = ch.diceOutcomes?.[tk];
        if (isOutcomeConfigured(out)) {
          lines.push(`[DC: ${tk}]`);
          pushOutcomeLines(out);
        }
      }
    }
  }

  return lines.join('\n');
}

export const CREWPOINT_AI_SCRIPT_TEMPLATE = `TITLE: ลุงช่างตีเหล็กกับก้อนหินผนึกดารา
CATEGORY: สำรวจ / NPC
THEME: gold
SCALE: md
RANGE: 2
VISIBLE: true
AUTO_HIDE: false
SCENE: ลุงช่างตีเหล็กยืนเคาะค้อนอยู่ข้างก้อนหินสีหม่นที่มีรอยร้าวส่องประกายประหลาดอยู่ด้านใน

[CHOICE: ch_talk_smith]
LABEL: สอบถามลุงช่างตีเหล็กเรื่องก้อนหิน
DESC: พูดคุยสอบถามที่มาของก้อนหินประหลาดก้อนนี้
TYPE: plain
SCOPE: personal_once
HIDDEN: false
[OUTCOME]
GM_SPEAKER: ลุงช่างตีเหล็ก
GM_SCRIPT: "อ้อ เจ้าก้อนนี้น่ะเรอะ? ข้าขุดเจอมาจากเหมืองเก่าเมื่อเช้านี้เอง
ลองเคาะดูแล้วมันแข็งชะมัด ถ้าพวกเจ้ามีค้อนดีๆ อยากลองทุบดูก็เชิญเลย แต่ระวังค้อนพังเอานะ!"
UNLOCK: ch_smash_rock
UNLOCK_SCOPE: shared

[CHOICE: ch_smash_rock]
LABEL: ใช้ค้อนทุบหินให้แตก
DESC: ออกแรงทุบก้อนหินตรงรอยร้าว (ต้องมีค้อนเหล็ก หากทอยพลาดค้อนจะหัก)
TYPE: dice
SKILL: STR
SCOPE: shared_once
HIDDEN: true
REQUIRE_ITEM: ค้อนเหล็ก x1 | consume_on_fail
[DC: fail]
VN: เสียงเหล็กกระทบหินดังเป๊ง! ค้อนเหล็กของคุณหักสะบั้น ส่วนก้อนหินยังคงแน่นหนาเหมือนเดิม
GM_SPEAKER: ลุงช่างตีเหล็ก
GM_SCRIPT: "โอ้โห... ข้าเตือนแล้วนะเจ้าหนูว่าหินมันแข็งผิดปกติ ค้อนพังเลยเห็นไหม!"
[DC: pass]
VN: ก้อนหินแตกออกเป็นสองซีก! เผยให้เห็นอัญมณีสีฟ้าเรืองแสงฝังอยู่ตรงกลาง
NEXT_SCENE: เศษหินแตกกระจายเต็มพื้น เผยให้เห็นอัญมณีผลึกดาราส่องประกายอยู่ข้างใน
UNLOCK: ch_inspect_gem, ch_pickup_gem
UNLOCK_SCOPE: shared
[DC: exceptional]
VN: คุณฟาดลงตรงจุดอ่อนอย่างสมบูรณ์แบบ! หินแตกออกอย่างหมดจด พร้อมเหรียญเก่าที่ซ่อนอยู่ใต้ฐานหิน
GOLD: +25
NEXT_SCENE: เศษหินแตกกระจายเต็มพื้น เผยให้เห็นอัญมณีผลึกดาราส่องประกายอยู่ข้างใน
UNLOCK: ch_inspect_gem, ch_pickup_gem
UNLOCK_SCOPE: shared

[CHOICE: ch_inspect_gem]
LABEL: ตรวจสอบอัญมณีอย่างละเอียด
DESC: เพ่งพินิจพลังเวทและอักขระภายในอัญมณี
TYPE: dice
SKILL: investigation
SCOPE: personal_once
HIDDEN: true
[DC: fail]
VN: มันดูเหมือนหินสีสวยธรรมดาๆ คุณยังไม่แน่ใจว่ามีค่ามากแค่ไหน
[DC: pass]
VN: นี่คือผลึกดาราแท้ที่มีราคาสูงในตลาดนักผจญภัย
[DC: highPass]
VN: ผลึกนี้ยังมีกระแสเวทบริสุทธิ์ไหลเวียน ช่างตีอาวุธระดับสูงต้องยอมจ่ายงาม
[DC: exceptional]
GM_SPEAKER: เสียงกระซิบจากผลึก
GM_SCRIPT: (กระซิบบอกผู้เล่นคนนี้ว่า นี่คือกุญแจผลึกของวิหารดาราที่สาบสูญ ไม่ใช่แค่อัญมณีธรรมดา!)
VN: คุณมองเห็นอักขระโบราณสลักไว้กลางแกนผลึก — นี่คือกุญแจของวิหารดาราที่สาบสูญ!

[CHOICE: ch_pickup_gem]
LABEL: หยิบอัญมณีผลึกดารา
DESC: เก็บอัญมณีล้ำค่าชิ้นนี้ใส่กระเป๋า
TYPE: plain
SCOPE: shared_once
HIDDEN: true
[OUTCOME]
VN: คุณหยิบอัญมณีผลึกดาราขึ้นมาเก็บลงกระเป๋าอย่างเรียบร้อย
ITEMS: อัญมณีผลึกดารา x1 (rare)
NEXT_SCENE: เหลือเพียงเศษหินแตกร้าวว่างเปล่าอยู่ข้างลุงช่างตีเหล็ก`;

export const CREWPOINT_AI_PROMPT_GUIDE = `คุณคือนักออกแบบอีเวนต์และเควสต์สำหรับเกม TRPG ชื่อ Cinzel Horizon
กรุณาสร้าง Crewpoint (จุดโต้ตอบบนแผนที่) ตามโจทย์ที่ฉันจะให้ โดยตอบกลับมาเป็น "Crewpoint Script Text" ในบล็อกโค้ดเดียวตามกฎด้านล่างเป๊ะๆ เพื่อให้ระบบ Import เข้าเกมได้ทันที:

=== กฎโครงสร้าง Crewpoint Script ===
1. ส่วนหัวของจุด (อยู่บนสุดก่อน [CHOICE]):
   - TITLE: ชื่อจุด Crewpoint
   - CATEGORY: หมวดหมู่ (เช่น สำรวจ / NPC / ดันเจี้ยน / ปริศนา)
   - THEME: เลือก 1 ค่า -> gold | cyan | emerald | violet | rose
   - SCALE: ขนาดประกายแสง -> sm | md | lg
   - RANGE: ระยะเข้าถึงเป็นช่อง (0 = กดได้จากทั้งแมพ, 2 = ต้องเดินมาใกล้ 2 ช่อง)
   - VISIBLE: true หรือ false (เปิดให้ผู้เล่นเห็นทันทีไหม)
   - AUTO_HIDE: true หรือ false (ซ่อนอัตโนมัติเมื่อทำข้อส่วนรวมครบ)
   - SCENE: คำบรรยายฉากเริ่มต้น (เขียนหลายบรรทัดได้)

2. แต่ละตัวเลือกขึ้นต้นด้วย [CHOICE: id_ภาษาอังกฤษไม่เว้นวรรค]
   - LABEL: ชื่อปุ่มตัวเลือก
   - DESC: คำอธิบายสั้นใต้ปุ่ม (ไม่บังคับ)
   - TYPE: plain (ทำทันที) หรือ dice (ทอยลูกเต๋า 1D20+ทักษะ)
   - SKILL: (ใส่เฉพาะ TYPE: dice) เลือกจาก STR, DEX, CON, INT, WIS, CHA หรือทักษะ 18 อย่าง (acrobatics, animal_handling, arcana, athletics, deception, history, insight, intimidation, investigation, medicine, nature, perception, performance, persuasion, religion, sleight_of_hand, stealth, survival)
   - SCOPE: เลือก 1 ค่า:
     * shared_once = ทั้งห้องกดได้คนเดียวแล้วขีดฆ่าทุกคน
     * shared_until_success = พลาดแล้วคนอื่นลองต่อได้ จนกว่าจะมีคนทำสำเร็จจึงขีดฆ่าทั้งห้อง
     * personal_once = ส่วนตัวกดได้คนละ 1 ครั้งแล้วขีดฆ่าเฉพาะเจ้าตัว
     * repeatable = กดซ้ำได้ไม่จำกัด
   - HIDDEN: true (ซ่อนไว้รอปลดล็อกจากข้ออื่น) หรือ false (แสดงตั้งแต่แรก)
   - REQUIRE_ITEM: (ไม่บังคับ) รูปแบบ -> ชื่อไอเทม xจำนวน | keep หรือ consume_on_use หรือ consume_on_fail

3. ส่วนผลลัพธ์ของตัวเลือก:
   - ถ้า TYPE: plain ใช้หัวข้อ [OUTCOME]
   - ถ้า TYPE: dice ใช้หัวข้อตามระดับ DC ที่ต้องการ (ไม่จำเป็นต้องกรอกครบทุกขั้น ขั้นที่เว้นระบบจะอิงขั้นใกล้สุดอัตโนมัติ):
     * [DC: fail] (ทอยได้ <10)
     * [DC: pass] (ทอยได้ 10-13)
     * [DC: highPass] (ทอยได้ 14-17)
     * [DC: exceptional] (ทอยได้ 18+)
   - คีย์ที่ใช้ได้ในแต่ละผลลัพธ์:
     * GM_SPEAKER: ชื่อ NPC หรือผู้พูด (สำหรับหน้าจอ GM)
     * GM_SCRIPT: บทพูด/โน้ตสำหรับให้ GM อ่านออกเสียงสดให้ผู้เล่นฟัง (ผู้เล่นไม่เห็น — หากกรอกเฉพาะ GM_SCRIPT และไม่ใส่ VN หน้าจอผู้เล่นจะไม่เด้งกล่องข้อความกวน)
     * VN: ข้อความคำบรรยายที่จะเด้งในกล่อง Visual Novel ฝั่งผู้เล่น (ใช้ / คั่นแบ่งหน้าได้)
     * ITEMS: ไอเทมที่แจกเข้ากระเป๋าจริง คั่นด้วย , รูปแบบ -> ชื่อไอเทม xจำนวน (common|uncommon|rare|epic|legendary|quest)
     * GOLD: เงินซินคอยน์ เช่น +50 หรือ -20
     * HP: เอฟเฟกต์พลังชีวิต เช่น -1d6 (กับดัก) หรือ +1d8 (ฮีล)
     * UNLOCK: รหัส choice_id ที่ต้องการปลดล็อกต่อ คั่นด้วย ,
     * UNLOCK_OTHER: ปลดล็อกตัวเลือกที่ซ่อนอยู่ใน Crewpoint กล่องอื่น คั่นด้วย , รูปแบบ -> ชื่อกล่องเป้าหมาย :: choice_id_เป้าหมาย
     * UNLOCK_SCOPE: shared (เปิดให้เห็นทั้งห้อง) หรือ personal (เปิดเฉพาะคนที่ทำ)
     * NEXT_SCENE: เปลี่ยนคำบรรยายฉากหลักของจุดนี้หลังเกิดผล

=== ตัวอย่างที่ถูกต้อง 100% ===
${CREWPOINT_AI_SCRIPT_TEMPLATE}

=== โจทย์ของฉัน ===
(พิมพ์รายละเอียดฉาก ตัวละคร NPC หรือปริศนาที่ต้องการให้สร้างที่นี่)
`;
