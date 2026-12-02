export const STAT_KEYS = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA', 'D20'];

export const STAT_THEMES = {
  STR: {
    key: 'STR',
    label: 'STR',
    labelTh: 'พละกำลัง',
    color: '#FB7185',
    secondary: '#F97316',
    bg: 'rgba(251, 113, 133, 0.16)',
    border: 'rgba(251, 113, 133, 0.58)',
    glow: 'rgba(251, 113, 133, 0.45)',
  },
  DEX: {
    key: 'DEX',
    label: 'DEX',
    labelTh: 'ความว่องไว',
    color: '#34D399',
    secondary: '#6EE7B7',
    bg: 'rgba(52, 211, 153, 0.16)',
    border: 'rgba(52, 211, 153, 0.58)',
    glow: 'rgba(52, 211, 153, 0.45)',
  },
  CON: {
    key: 'CON',
    label: 'CON',
    labelTh: 'ความอึด',
    color: '#F59E0B',
    secondary: '#FDE68A',
    bg: 'rgba(245, 158, 11, 0.16)',
    border: 'rgba(245, 158, 11, 0.58)',
    glow: 'rgba(245, 158, 11, 0.45)',
  },
  INT: {
    key: 'INT',
    label: 'INT',
    labelTh: 'สติปัญญา',
    color: '#38BDF8',
    secondary: '#818CF8',
    bg: 'rgba(56, 189, 248, 0.16)',
    border: 'rgba(56, 189, 248, 0.58)',
    glow: 'rgba(56, 189, 248, 0.45)',
  },
  WIS: {
    key: 'WIS',
    label: 'WIS',
    labelTh: 'ปัญญาญาณ',
    color: '#C084FC',
    secondary: '#E879F9',
    bg: 'rgba(192, 132, 252, 0.16)',
    border: 'rgba(192, 132, 252, 0.58)',
    glow: 'rgba(192, 132, 252, 0.45)',
  },
  CHA: {
    key: 'CHA',
    label: 'CHA',
    labelTh: 'เสน่ห์',
    color: '#F472B6',
    secondary: '#F2C679',
    bg: 'rgba(244, 114, 182, 0.16)',
    border: 'rgba(244, 114, 182, 0.58)',
    glow: 'rgba(244, 114, 182, 0.45)',
  },
  D20: {
    key: 'D20',
    label: 'D20',
    labelTh: 'ทอยเปล่า',
    color: '#F2C679',
    secondary: '#FFFBEB',
    bg: 'rgba(242, 198, 121, 0.16)',
    border: 'rgba(242, 198, 121, 0.58)',
    glow: 'rgba(242, 198, 121, 0.45)',
  },
};

export function getStatTheme(statKey) {
  const upper = String(statKey || '').trim().toUpperCase();
  return STAT_THEMES[upper] || STAT_THEMES.D20;
}

export const DICE_PROMPT_EVENTS = {
  CREATE: 'dice:prompt_create',
  ROLL: 'dice:prompt_roll',
  CLOSE: 'dice:prompt_close',
  SYNC: 'dice:prompt_sync',
  STATE: 'dice:prompt_state',
  RESULT: 'dice:prompt_result',
};