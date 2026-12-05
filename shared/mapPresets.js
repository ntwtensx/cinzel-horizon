export const MAP_LIMITS = {
  MIN_COLS: 8,
  MAX_COLS: 32,
  MIN_ROWS: 6,
  MAX_ROWS: 24,
  MAX_SCENES_PER_ROOM: 12,
  // คุมขนาด Data URL (WebP ที่ย่อแล้ว) ไม่ให้เกินเพดาน Socket.IO 1MB บน Render
  MAX_BG_DATA_URL_LENGTH: 780_000,
};

export const MAP_SCENE_EVENTS = {
  UPDATE_CONFIG: 'map:update_config',
  STATE_UPDATE: 'map:state_update',
  TOGGLE_TILES: 'map:toggle_tiles',
  FOG_FILL_ALL: 'map:fog_fill_all',
  FOG_CLEAR_ALL: 'map:fog_clear_all',
  WALLS_CLEAR_ALL: 'map:walls_clear_all',
};

export const SCENE_EVENTS = {
  LIST_UPDATE: 'scene:list_update',
  CREATE: 'scene:create',
  UPDATE_META: 'scene:update_meta',
  DELETE: 'scene:delete',
  GM_PREVIEW: 'scene:gm_preview',
  ACTIVATE: 'scene:activate',
  TRANSITION: 'scene:transition',
  SET_SPAWN: 'scene:set_spawn',
  PORTAL_UPSERT: 'scene:portal_upsert',
  PORTAL_DELETE: 'scene:portal_delete',
  TRIGGER_PORTAL: 'scene:trigger_portal',
};

export const VISION_EVENTS = {
  PATCH: 'map:vision_patch',
  EXPLORED_UPDATE: 'map:explored_update',
  DOOR_UPSERT: 'map:door_upsert',
  DOOR_TOGGLE: 'map:door_toggle',
  DOOR_DELETE: 'map:door_delete',
  TOKEN_LIGHT_TOGGLE: 'token:light_toggle',
  TOKEN_VISION_UPDATE: 'token:vision_update',
  EXPLORED_RESET: 'map:explored_reset',
};

export const VISION_MODES = ['manual', 'dynamic'];

export const AMBIENT_LIGHT_LEVELS = [
  {
    id: 'bright',
    label: '☀️ สว่าง (กลางวัน)',
    shortLabel: 'สว่าง',
    desc: 'เห็นชัดเจนตามแนวสายตา (ติดเฉพาะกำแพงและประตูที่ปิด)',
    color: '#FACC15',
  },
  {
    id: 'dim',
    label: '🌆 สลัว (พลบค่ำ)',
    shortLabel: 'สลัว',
    desc: 'บรรยากาศมืดสลัว พื้นที่ที่มีคบเพลิงจะสว่างจ้าชัดเจน',
    color: '#FB923C',
  },
  {
    id: 'dark',
    label: '🌑 มืดสนิท (ถ้ำ/ดันเจี้ยน)',
    shortLabel: 'มืดสนิท',
    desc: 'มองเห็นเฉพาะรัศมีไฟ, Darkvision หรือระยะสัมผัส 1 ช่องรอบตัว',
    color: '#A78BFA',
  },
];

export const LIGHT_PRESETS = [
  { id: 'off', label: 'ดับไฟ', icon: '🌑', radiusFt: 0, color: '#94A3B8' },
  { id: 'torch', label: 'คบเพลิง (3ft)', icon: '🔥', radiusFt: 3, color: '#FB923C' },
  { id: 'spell_light', label: 'เวทแสง (4ft)', icon: '✨', radiusFt: 4, color: '#FDE047' },
  { id: 'lantern', label: 'ตะเกียง (5ft)', icon: '🏮', radiusFt: 5, color: '#F59E0B' },
];

// ฉากสำเร็จรูป 6 บรรยากาศ (ใช้สีพื้น + แสงเงา + ลายตารางเฉพาะตัว ไม่ต้องพึ่งลิงก์ภายนอก)
export const MAP_PRESETS = [
  {
    id: 'horizon_torch',
    nameTh: 'ลานคบเพลิงแห่งฮอไรซอน',
    desc: 'หินศิลาสีน้ำเงินเข้มตัดเส้นทอง เหมาะกับทุกฉากต่อสู้ทั่วไป',
    icon: '🔥',
    baseColor: '#191C29',
    accentColor: '#252B42',
    borderColor: 'rgba(242, 198, 121, 0.38)',
    gridColor: '#F2C679',
    defaultGridOpacity: 0.12,
  },
  {
    id: 'tavern_hearth',
    nameTh: 'โรงเตี๊ยมแสงตะเกียง',
    desc: 'พื้นไม้โอ๊คโทนอุ่นสไตล์ Cozy สำหรับฉากพักผ่อนหรือวิวาทในร้าน',
    icon: '🍺',
    baseColor: '#241B16',
    accentColor: '#35261E',
    borderColor: 'rgba(251, 146, 60, 0.42)',
    gridColor: '#FDBA74',
    defaultGridOpacity: 0.14,
  },
  {
    id: 'ancient_forest',
    nameTh: 'ป่าต้องห้ามแห่งหมอก',
    desc: 'พื้นมอสเขียวมรกตชื้นหมอก สำหรับการซุ่มโจมตีกลางป่าลึก',
    icon: '🌲',
    baseColor: '#14221E',
    accentColor: '#1D332C',
    borderColor: 'rgba(74, 222, 128, 0.38)',
    gridColor: '#86EFAC',
    defaultGridOpacity: 0.13,
  },
  {
    id: 'obsidian_ruins',
    nameTh: 'โบราณสถานออบซิเดียน',
    desc: 'แผ่นศิลาสีนิลอาบมนตราอาร์เคน สำหรับดันเจี้ยนและห้องพิธีกรรม',
    icon: '🔮',
    baseColor: '#1B1628',
    accentColor: '#2B2140',
    borderColor: 'rgba(192, 132, 252, 0.42)',
    gridColor: '#D8B4FE',
    defaultGridOpacity: 0.14,
  },
  {
    id: 'crimson_arena',
    nameTh: 'ลานประลองอัคนี',
    desc: 'ผืนดินภูเขาไฟและเถ้าถ่านสีชาด สำหรับศึกระดับบอส',
    icon: '🌋',
    baseColor: '#261519',
    accentColor: '#3A1D23',
    borderColor: 'rgba(248, 113, 113, 0.44)',
    gridColor: '#FCA5A5',
    defaultGridOpacity: 0.14,
  },
  {
    id: 'frozen_citadel',
    nameTh: 'ป้อมปราการเหมันต์',
    desc: 'พื้นน้ำแข็งสีครามเย็นยะเยือก สำหรับยอดเขาและปราสาทหิมะ',
    icon: '❄️',
    baseColor: '#131E2B',
    accentColor: '#1C2E42',
    borderColor: 'rgba(56, 189, 248, 0.42)',
    gridColor: '#7DD3FC',
    defaultGridOpacity: 0.15,
  },
];

export const MAP_PRESET_MAP = Object.fromEntries(MAP_PRESETS.map((p) => [p.id, p]));

// ศูนย์กลางไอคอนสถานที่แทนอิโมจิ (ใช้ร่วมกันทั้งคัตซีนตัดฉากและหน้าจัดการฉาก)
export const SCENE_LOCATION_ICONS = [
  { id: 'map', label: 'แผนที่', defaultColor: '#F2C679' },
  { id: 'forest', label: 'ป่า', defaultColor: '#4ADE80' },
  { id: 'place', label: 'สถานที่', defaultColor: '#38BDF8' },
  { id: 'interior', label: 'อินทิเรีย', defaultColor: '#FDE68A' },
  { id: 'dungeon', label: 'ดันเจี้ยน / ถ้ำ', defaultColor: '#A78BFA' },
  { id: 'town', label: 'เมือง / ป้อม', defaultColor: '#FDBA74' },
  { id: 'camp', label: 'แคมป์ / โรงเตี๊ยม', defaultColor: '#FB923C' },
  { id: 'water', label: 'สายน้ำ / ชายฝั่ง', defaultColor: '#67E8F9' },
  { id: 'ruins', label: 'โบราณสถาน', defaultColor: '#C4B5FD' },
  { id: 'arena', label: 'สมรภูมิ', defaultColor: '#FB7185' },
];

export const SCENE_LOCATION_ICON_MAP = Object.fromEntries(
  SCENE_LOCATION_ICONS.map((item) => [item.id, item])
);

const PRESET_DEFAULT_LOCATION_ICON = {
  horizon_torch: 'place',
  tavern_hearth: 'interior',
  ancient_forest: 'forest',
  obsidian_ruins: 'ruins',
  crimson_arena: 'arena',
  frozen_citadel: 'dungeon',
};

export function resolveSceneLocationIcon(locationIcon, presetId = 'horizon_torch') {
  const clean = String(locationIcon || '').trim().toLowerCase();
  if (SCENE_LOCATION_ICON_MAP[clean]) return clean;
  return PRESET_DEFAULT_LOCATION_ICON[presetId] || 'map';
}

export function getMapPreset(presetId) {
  return MAP_PRESET_MAP[presetId] || MAP_PRESETS[0];
}

export function getSceneSocketRoom(roomCode, sceneId) {
  return `scene:${String(roomCode || '').toUpperCase()}:${String(sceneId || '')}`;
}

export function tileKey(col, row) {
  return `${Math.round(Number(col) || 0)},${Math.round(Number(row) || 0)}`;
}

export function parseTileKey(key) {
  const [c, r] = String(key || '').split(',').map(Number);
  if (!Number.isFinite(c) || !Number.isFinite(r)) return null;
  return { col: c, row: r };
}

export function isTileBlocked(blockedTiles, col, row) {
  if (!Array.isArray(blockedTiles) || blockedTiles.length === 0) return false;
  return blockedTiles.includes(tileKey(col, row));
}

export function isTileFogged(fogEnabled, fogTiles, col, row) {
  if (!fogEnabled || !Array.isArray(fogTiles) || fogTiles.length === 0) return false;
  return fogTiles.includes(tileKey(col, row));
}