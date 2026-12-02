import {
  ABILITY_META,
  SKILLS_18,
  SKILL_MAP,
  STAT_KEYS as BASE_STAT_KEYS,
} from './skillsAndStats.js';

export const STAT_KEYS = [...BASE_STAT_KEYS, 'D20'];
export { SKILLS_18, SKILL_MAP };

const STAT_SECONDARY_HEX = {
  STR: '#FCA5A5',
  DEX: '#BAE6FD',
  CON: '#FED7AA',
  INT: '#FEF08A',
  WIS: '#BBF7D0',
  CHA: '#E9D5FF',
  D20: '#FFFBEB',
};

function hexToRgba(hex, alpha = 1) {
  const clean = String(hex || '#F2C679').replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16) || 242;
  const g = parseInt(full.slice(2, 4), 16) || 198;
  const b = parseInt(full.slice(4, 6), 16) || 121;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function buildStatTheme(key, label, labelTh, color, glowOverride) {
  return {
    key,
    label,
    labelTh,
    color,
    secondary: STAT_SECONDARY_HEX[key] || '#FFFBEB',
    bg: hexToRgba(color, 0.16),
    border: hexToRgba(color, 0.58),
    glow: glowOverride || hexToRgba(color, 0.42),
  };
}

// ดึงสีและชื่อภาษาไทยจาก ABILITY_META ใน skillsAndStats.js โดยตรง (แก้จุดเดียวเปลี่ยนทั้งระบบ)
export const STAT_THEMES = {
  ...Object.fromEntries(
    BASE_STAT_KEYS.map((key) => {
      const meta = ABILITY_META[key];
      return [key, buildStatTheme(key, meta.label, meta.th, meta.color, meta.glow)];
    })
  ),
  D20: buildStatTheme('D20', 'D20', 'ทอยเปล่า', '#F2C679', 'rgba(242, 198, 121, 0.42)'),
};

export function getStatTheme(statOrSkillKey) {
  const raw = String(statOrSkillKey || '').trim();
  const upper = raw.toUpperCase();
  if (STAT_THEMES[upper]) return STAT_THEMES[upper];

  const skill = SKILL_MAP[raw.toLowerCase()];
  if (skill && STAT_THEMES[skill.stat]) {
    return STAT_THEMES[skill.stat];
  }
  return STAT_THEMES.D20;
}

export function normalizeRollOptionKey(input) {
  const raw = String(input || '').trim();
  if (!raw) return '';
  const upper = raw.toUpperCase();
  if (STAT_THEMES[upper]) return upper;
  const lower = raw.toLowerCase();
  if (SKILL_MAP[lower]) return lower;
  return '';
}

export function isValidRollOption(input) {
  return Boolean(normalizeRollOptionKey(input));
}

// แปลงได้ทั้ง 6 ค่าสถานะ, D20 และ 18 ความสามารถพิเศษ พร้อมสีประจำค่าแม่จากชีทตัวละคร
export function resolveRollOption(input) {
  const normalized = normalizeRollOptionKey(input) || 'D20';
  const skill = SKILL_MAP[normalized];
  if (skill) {
    const theme = STAT_THEMES[skill.stat] || STAT_THEMES.D20;
    return {
      key: skill.id,
      kind: 'skill',
      statKey: skill.stat,
      label: skill.name,
      labelTh: skill.th,
      shortLabel: skill.name,
      color: theme.color,
      secondary: theme.secondary,
      bg: theme.bg,
      border: theme.border,
      glow: theme.glow,
    };
  }

  const theme = STAT_THEMES[normalized] || STAT_THEMES.D20;
  return {
    key: theme.key,
    kind: theme.key === 'D20' ? 'raw' : 'stat',
    statKey: theme.key,
    label: theme.label,
    labelTh: theme.labelTh,
    shortLabel: theme.label,
    color: theme.color,
    secondary: theme.secondary,
    bg: theme.bg,
    border: theme.border,
    glow: theme.glow,
  };
}

export const DICE_PROMPT_EVENTS = {
  CREATE: 'dice:prompt_create',
  ROLL: 'dice:prompt_roll',
  CLOSE: 'dice:prompt_close',
  SYNC: 'dice:prompt_sync',
  STATE: 'dice:prompt_state',
  RESULT: 'dice:prompt_result',
};