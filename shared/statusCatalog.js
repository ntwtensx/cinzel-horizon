// ศูนย์กลางนิยามสถานะผิดปกติและกติกา Auto Saving Throw สำหรับ Enemy Update

export const ENEMY_STATUS_CATALOG = [
  {
    id: 'stunned',
    label: 'สตัน',
    icon: '💫',
    color: '#FACC15',
    saveStat: 'CON',
    defaultDuration: 1,
    maxDuration: 1,
    hasDot: false,
    defaultDotDice: '',
    lockAction: true,
    lockMove: true,
    attackDisadvantage: false,
    acPenalty: 0,
    summary: 'ต้าน CON · ล็อกแอ็กชันและการเดิน 1 เทิร์น (กัน Stun-Lock)',
  },
  {
    id: 'ensnared',
    label: 'ตรึงขา',
    icon: '🌿',
    color: '#34D399',
    saveStat: 'STR',
    defaultDuration: 2,
    maxDuration: 3,
    hasDot: false,
    defaultDotDice: '',
    lockAction: false,
    lockMove: true,
    attackDisadvantage: false,
    acPenalty: 0,
    summary: 'ต้าน STR · เดินและพุ่งประชิดไม่ได้ แต่ยังโจมตีอยู่กับที่ได้',
  },
  {
    id: 'poisoned',
    label: 'ติดพิษ',
    icon: '☠️',
    color: '#A3E635',
    saveStat: 'CON',
    defaultDuration: 2,
    maxDuration: 4,
    hasDot: true,
    defaultDotDice: '1d6',
    lockAction: false,
    lockMove: false,
    attackDisadvantage: true,
    acPenalty: 0,
    summary: 'ต้าน CON · ลด HP ทุกต้นเทิร์น และทอยโจมตีเสียเปรียบ (DIS)',
  },
  {
    id: 'burning',
    label: 'เผาไหม้',
    icon: '🔥',
    color: '#FB923C',
    saveStat: 'DEX',
    defaultDuration: 2,
    maxDuration: 4,
    hasDot: true,
    defaultDotDice: '1d8',
    lockAction: false,
    lockMove: false,
    attackDisadvantage: false,
    acPenalty: 0,
    summary: 'ต้าน DEX · ลุกไหม้ลด HP แรงทุกต้นเทิร์น',
  },
  {
    id: 'frightened',
    label: 'หวาดกลัว',
    icon: '😱',
    color: '#C084FC',
    saveStat: 'WIS',
    defaultDuration: 2,
    maxDuration: 3,
    hasDot: false,
    defaultDotDice: '',
    lockAction: false,
    lockMove: false,
    attackDisadvantage: true,
    acPenalty: 0,
    summary: 'ต้าน WIS · ทอยโจมตีและร่ายสกิลเสียเปรียบ (DIS)',
  },
  {
    id: 'sundered',
    label: 'เกราะแตก',
    icon: '🔻',
    color: '#F87171',
    saveStat: 'CON',
    defaultDuration: 2,
    maxDuration: 4,
    hasDot: false,
    defaultDotDice: '',
    lockAction: false,
    lockMove: false,
    attackDisadvantage: false,
    acPenalty: 2,
    summary: 'ต้าน CON · ลดค่าเกราะ AC ชั่วคราว -2',
  },
];

export const ENEMY_STATUS_MAP = Object.fromEntries(
  ENEMY_STATUS_CATALOG.map((s) => [s.id, s])
);

const SAFE_DICE_RE = /^[0-9dD+\-\s]+$/;

export function getEnemyStatusDef(id) {
  return ENEMY_STATUS_MAP[id] || null;
}

export function sanitizeOnHitStatus(raw, fallbackId = '') {
  const chosenId = raw && typeof raw === 'object' ? String(raw.id || '').trim() : '';
  const id = ENEMY_STATUS_MAP[chosenId] ? chosenId : ENEMY_STATUS_MAP[fallbackId] ? fallbackId : '';
  if (!id) return null;

  const def = ENEMY_STATUS_MAP[id];
  const rawDc = Math.round(Number(raw?.dc ?? 0));
  const dc = Number.isFinite(rawDc) && rawDc > 0 ? Math.max(8, Math.min(20, rawDc)) : 0;

  const rawDur = Math.round(Number(raw?.durationTurns ?? def.defaultDuration));
  const durationTurns = Number.isFinite(rawDur)
    ? Math.max(1, Math.min(def.maxDuration, rawDur))
    : def.defaultDuration;

  let dotDice = '';
  if (def.hasDot) {
    const cleanDice = String(raw?.dotDice || '').trim().slice(0, 12);
    dotDice =
      cleanDice && SAFE_DICE_RE.test(cleanDice)
        ? cleanDice.replace(/\s+/g, '')
        : def.defaultDotDice;
  }

  return {
    id,
    dc,
    durationTurns,
    dotDice,
  };
}

export function computeStatusSaveDC(onHitStatus, casterStatMod = 0) {
  const manualDc = Math.round(Number(onHitStatus?.dc || 0));
  if (manualDc >= 8) return Math.min(20, manualDc);
  return Math.max(8, Math.min(20, 10 + Math.round(Number(casterStatMod || 0))));
}
