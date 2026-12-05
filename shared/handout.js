export const HANDOUT_EVENTS = {
  SYNC: 'handout:sync',
  LIST: 'handout:list',
  STATE: 'handout:state',
  SAVE: 'handout:save',
  DELETE: 'handout:delete',
  SHOW: 'handout:show',
  CLOSE: 'handout:close',
};

export const HANDOUT_LIMITS = {
  MAX_LIBRARY_PER_ROOM: 20,
  // คุมขนาด Data URL WebP ให้ผ่านเพดาน Socket.IO บน Render อย่างปลอดภัย
  MAX_DATA_URL_LENGTH: 680_000,
  MAX_TITLE_LENGTH: 80,
  MAX_CAPTION_LENGTH: 420,
};

export const HANDOUT_FRAMES = [
  {
    id: 'parchment',
    label: 'เอกสาร / กระดาษ',
    desc: 'กรอบกระดาษเก่าโทนอุ่น เหมาะกับใบภารกิจ จดหมาย หรือแผนที่',
    accent: '#E6CFA0',
    border: 'rgba(230, 207, 160, 0.62)',
    bg: 'linear-gradient(155deg, rgba(44, 34, 22, 0.96), rgba(22, 17, 12, 0.98))',
    tagBg: 'rgba(230, 207, 160, 0.16)',
  },
  {
    id: 'artifact',
    label: 'วัตถุ / สิ่งของ',
    desc: 'กรอบทองเรืองแสงบนพื้นมืด เหมาะกับไอเทม อาวุธ หรือของเบาะแส',
    accent: '#F2C679',
    border: 'rgba(242, 198, 121, 0.68)',
    bg: 'linear-gradient(155deg, rgba(22, 24, 38, 0.97), rgba(10, 12, 22, 0.99))',
    tagBg: 'rgba(242, 198, 121, 0.16)',
  },
  {
    id: 'immersive',
    label: 'ภาพเต็มตา',
    desc: 'กรอบบางสะอาดตา เน้นโชว์ภาพสถานที่ ตัวละคร หรือฉากประกอบเต็มจอ',
    accent: '#7DD3FC',
    border: 'rgba(125, 211, 252, 0.45)',
    bg: 'linear-gradient(155deg, rgba(12, 15, 24, 0.96), rgba(7, 9, 15, 0.98))',
    tagBg: 'rgba(125, 211, 252, 0.14)',
  },
];

export const HANDOUT_FRAME_MAP = Object.fromEntries(
  HANDOUT_FRAMES.map((f) => [f.id, f])
);

export function normalizeHandoutFrame(frame) {
  const clean = String(frame || '').trim().toLowerCase();
  return HANDOUT_FRAME_MAP[clean] ? clean : 'parchment';
}
