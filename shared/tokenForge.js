export const TOKEN_FORGE_LIMITS = {
  MAX_PRESETS_PER_ROOM: 40,
  // Portrait 320x320 WebP ปกติอยู่ที่ 15–45 KB ตั้งเพดาน Data URL ที่ ~120 KB (160,000 chars)
  MAX_AVATAR_DATA_URL_LENGTH: 160_000,
  MAX_DIALOGUE_SCRIPT_LENGTH: 3000,
  MAX_DIALOGUE_LINES: 40,
  MAX_THOUGHT_LENGTH: 64,
};

export const TOKEN_FORGE_EVENTS = {
  TOKEN_UPDATE_META: 'token:update_meta',
  TOKEN_THOUGHT_SET: 'token:thought_set',
  PRESET_LIST: 'preset:list',
  PRESET_UPSERT: 'preset:upsert',
  PRESET_DELETE: 'preset:delete',
  PRESET_SPAWN: 'preset:spawn',
};

export const DIALOGUE_EVENTS = {
  STATE: 'dialogue:state',
  SYNC: 'dialogue:sync',
  START: 'dialogue:start',
  NEXT: 'dialogue:next',
  PREV: 'dialogue:prev',
  APPEND: 'dialogue:append',
  CLOSE: 'dialogue:close',
};

export const THOUGHT_TYPES = [
  { id: 'thought', label: 'ความคิด', icon: '💭', color: '#E9D5FF' },
  { id: 'action', label: 'กำลังทำ', icon: '✨', color: '#FDE68A' },
];

export const THOUGHT_QUICK_PRESETS = [
  { text: 'กำลังคิดอะไรบางอย่างอยู่...', type: 'thought' },
  { text: 'กำลังมองดูของ', type: 'action' },
  { text: 'กำลังสำรวจรอบๆ', type: 'action' },
  { text: 'กำลังแอบฟังอยู่...', type: 'thought' },
  { text: 'นั่งพักดื่มน้ำ', type: 'action' },
  { text: 'รู้สึกสังหรณ์ใจแปลกๆ', type: 'thought' },
];

export const TOKEN_ICON_CHOICES = [
  '🐉', '👾', '🐺', '💀', '👹', '🕷️', '🦇', '🔥',
  '🏮', '🛡️', '🧙', '👑', '🍺', '📜', '⚖️', '🗝️',
];

export const TOKEN_COLOR_CHOICES = [
  '#FB7185', '#F87171', '#FB923C', '#F2C679',
  '#4ADE80', '#6EE7B7', '#38BDF8', '#A78BFA', '#E879F9',
];

// แยกสคริปต์บทสนทนาด้วยเครื่องหมาย "/" เป็นชุดประโยคที่ GM กดปล่อยทีละจังหวะ
export function parseDialogueScript(rawScript = '') {
  const safe = String(rawScript || '').slice(0, TOKEN_FORGE_LIMITS.MAX_DIALOGUE_SCRIPT_LENGTH);
  return safe
    .split('/')
    .map((segment) => segment.trim())
    .filter(Boolean)
    .slice(0, TOKEN_FORGE_LIMITS.MAX_DIALOGUE_LINES);
}

// คืนชื่อที่ควรแสดงบนหน้าจอ (หาก GM เปิดซ่อนชื่อ ฝั่งผู้เล่นจะเห็น hiddenName หรือ "???")
export function getDisplayTokenName(token, isGM = false) {
  if (!token) return '';
  if (token.hideName && !isGM) {
    return String(token.hiddenName || '???').trim() || '???';
  }
  return token.name || '';
}