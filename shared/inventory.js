export const CURRENCY = {
  id: 'cincoin',
  name: 'Cincoin',
  nameTh: 'ซินคอยน์',
  short: 'CC',
};

export const INTERACT_RANGE_TILES = 2;

export const ITEM_RARITIES = {
  common: {
    id: 'common',
    label: 'ธรรมดา',
    color: '#CBD5E1',
    bg: 'rgba(148, 163, 184, 0.14)',
    glow: false,
  },
  uncommon: {
    id: 'uncommon',
    label: 'พบน้อย',
    color: '#4ADE80',
    bg: 'rgba(74, 222, 128, 0.14)',
    glow: false,
  },
  rare: {
    id: 'rare',
    label: 'หายาก',
    color: '#38BDF8',
    bg: 'rgba(56, 189, 248, 0.16)',
    glow: false,
  },
  epic: {
    id: 'epic',
    label: 'มหากาพย์',
    color: '#C084FC',
    bg: 'rgba(192, 132, 252, 0.18)',
    glow: true,
  },
  legendary: {
    id: 'legendary',
    label: 'ตำนาน',
    color: '#FACC15',
    bg: 'rgba(250, 204, 21, 0.18)',
    glow: true,
  },
  quest: {
    id: 'quest',
    label: 'สำคัญ / เควสต์',
    color: '#FB7185',
    bg: 'rgba(251, 113, 133, 0.18)',
    glow: true,
  },
  custom: {
    id: 'custom',
    label: 'กำหนดสีเอง',
    color: '#F4DDA7',
    bg: 'rgba(244, 221, 167, 0.16)',
    glow: false,
  },
};

export const ITEM_RARITY_LIST = [
  ITEM_RARITIES.common,
  ITEM_RARITIES.uncommon,
  ITEM_RARITIES.rare,
  ITEM_RARITIES.epic,
  ITEM_RARITIES.legendary,
  ITEM_RARITIES.quest,
];

export const ITEM_ICONS = [
  { id: 'bag', label: 'ทั่วไป' },
  { id: 'sword', label: 'อาวุธ' },
  { id: 'shield', label: 'เกราะ / โล่' },
  { id: 'potion', label: 'ยา / ขวด' },
  { id: 'scroll', label: 'คัมภีร์ / จดหมาย' },
  { id: 'gem', label: 'อัญมณี / วัตถุดิบ' },
  { id: 'key', label: 'กุญแจ / ตรา' },
  { id: 'ring', label: 'เครื่องประดับ' },
  { id: 'herb', label: 'สมุนไพร / พืช' },
  { id: 'relic', label: 'วัตถุโบราณ' },
];

export const INVENTORY_EVENTS = {
  // คลังแม่แบบไอเทม (Item Forge)
  TEMPLATE_SYNC: 'inv:template_sync',
  TEMPLATE_LIST: 'inv:template_list',
  TEMPLATE_UPSERT: 'inv:template_upsert',
  TEMPLATE_DELETE: 'inv:template_delete',

  // จัดการกระเป๋า & เงิน
  BAG_GM_UPSERT_ITEM: 'inv:bag_gm_upsert_item',
  BAG_GM_REMOVE_ITEM: 'inv:bag_gm_remove_item',
  BAG_GM_SET_GOLD: 'inv:bag_gm_set_gold',
  BAG_CONSUME_ITEM: 'inv:bag_consume_item',
  BAG_GIVE_TO_ALLY: 'inv:bag_give_to_ally',
  ITEM_SHOWCASE: 'inv:item_showcase',
  ITEM_SHOWCASE_BROADCAST: 'inv:item_showcase_broadcast',

  // สืบค้นและเก็บของจากศพมอนสเตอร์ (Shared Loot)
  LOOT_TAKE_ITEM: 'inv:loot_take_item',
  LOOT_TAKE_GOLD: 'inv:loot_take_gold',
  LOOT_SPLIT_GOLD: 'inv:loot_split_gold',
  LOOT_ROLL_NEED: 'inv:loot_roll_need',
  LOOT_FEED: 'inv:loot_feed',

  // ระบบแลกเปลี่ยนกับพ่อค้า NPC (GM-Driven Live Trade)
  TRADE_REQUEST: 'inv:trade_request',
  TRADE_GM_OPEN: 'inv:trade_gm_open',
  TRADE_UPDATE_OFFER: 'inv:trade_update_offer',
  TRADE_TOGGLE_LOCK: 'inv:trade_toggle_lock',
  TRADE_EXECUTE: 'inv:trade_execute',
  TRADE_CANCEL: 'inv:trade_cancel',
  TRADE_STATE: 'inv:trade_state',
  TRADE_ALERT_GM: 'inv:trade_alert_gm',
};

const HEX_COLOR_RE = /^#([0-9A-Fa-f]{6})$/;
const VALID_ICON_IDS = new Set(ITEM_ICONS.map((i) => i.id));

export function createItemId(prefix = 'itm') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function sanitizeHexColor(hex, fallback = '#CBD5E1') {
  const s = String(hex || '').trim();
  return HEX_COLOR_RE.test(s) ? s.toUpperCase() : fallback;
}

export function sanitizeGold(value) {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(99999999, n);
}

export function resolveRarityMeta(rarityId, customColor = '') {
  const base = ITEM_RARITIES[rarityId] || ITEM_RARITIES.common;
  const color = customColor ? sanitizeHexColor(customColor, base.color) : base.color;
  return {
    ...base,
    color,
  };
}

export function sanitizeItem(raw, { preserveId = true } = {}) {
  if (!raw || typeof raw !== 'object') return null;
  const name = String(raw.name || '').trim().slice(0, 80);
  if (!name) return null;

  const qtyRaw = Math.floor(Number(raw.qty ?? 1));
  const qty = Number.isFinite(qtyRaw) ? Math.max(1, Math.min(9999, qtyRaw)) : 1;
  const description = String(raw.description || '').trim().slice(0, 420);

  const rarityKey = ITEM_RARITIES[raw.rarity] ? raw.rarity : 'common';
  const defaultColor = ITEM_RARITIES[rarityKey].color;
  const color = sanitizeHexColor(raw.color, defaultColor);
  const icon = VALID_ICON_IDS.has(raw.icon) ? raw.icon : 'bag';

  return {
    id: preserveId && raw.id ? String(raw.id) : createItemId('itm'),
    templateId: raw.templateId ? String(raw.templateId) : '',
    name,
    qty,
    description,
    rarity: rarityKey,
    color,
    icon,
  };
}

export function sanitizeInventoryList(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const raw of list) {
    const clean = sanitizeItem(raw, { preserveId: true });
    if (clean) out.push(clean);
  }
  return out;
}

export function isSameStackableItem(a, b) {
  if (!a || !b) return false;
  return (
    a.name.trim().toLowerCase() === b.name.trim().toLowerCase() &&
    String(a.description || '').trim() === String(b.description || '').trim() &&
    String(a.rarity || 'common') === String(b.rarity || 'common') &&
    String(a.color || '').toUpperCase() === String(b.color || '').toUpperCase() &&
    String(a.icon || 'bag') === String(b.icon || 'bag')
  );
}

// รวมกองอัตโนมัติแบบ Immutable
export function mergeItemIntoList(list, incomingRaw) {
  const base = sanitizeInventoryList(list);
  const incoming = sanitizeItem(incomingRaw, { preserveId: true });
  if (!incoming) return base;

  const idx = base.findIndex((it) => isSameStackableItem(it, incoming));
  if (idx >= 0) {
    const next = base.slice();
    next[idx] = {
      ...next[idx],
      qty: Math.min(9999, next[idx].qty + incoming.qty),
    };
    return next;
  }
  return [...base, { ...incoming, id: incoming.id || createItemId('itm') }];
}

// หักจำนวนไอเทมแบบ Atomic-ready (ไม่ mutate list เดิม)
export function removeItemFromList(list, itemId, qtyToRemove = 1) {
  const base = sanitizeInventoryList(list);
  const idx = base.findIndex((it) => it.id === itemId);
  if (idx < 0) return { ok: false, removed: null, nextList: base };

  const target = base[idx];
  const takeQty = Math.floor(Number(qtyToRemove));
  if (!Number.isFinite(takeQty) || takeQty <= 0 || takeQty > target.qty) {
    return { ok: false, removed: null, nextList: base };
  }

  const nextList = base.slice();
  if (takeQty >= target.qty) {
    nextList.splice(idx, 1);
  } else {
    nextList[idx] = { ...target, qty: target.qty - takeQty };
  }

  return {
    ok: true,
    removed: { ...target, qty: takeQty },
    nextList,
  };
}

export function getTokenLootSummary(token) {
  if (!token) return { gold: 0, itemCount: 0, hasLoot: false };
  const gold = sanitizeGold(token.gold);
  const items = Array.isArray(token.inventory) ? token.inventory : [];
  const itemCount = items.reduce((sum, it) => sum + Math.max(0, Number(it?.qty) || 0), 0);
  return {
    gold,
    itemCount,
    hasLoot: gold > 0 || items.length > 0,
  };
}

function getOccupiedCellsSimple(tok) {
  if (!tok) return [];
  const col = Math.round(Number(tok.col ?? 0));
  const row = Math.round(Number(tok.row ?? 0));
  const span = Number(tok.size) === 2 ? 2 : 1;
  const cells = [];
  for (let dc = 0; dc < span; dc++) {
    for (let dr = 0; dr < span; dr++) {
      cells.push({ col: col + dc, row: row + dr });
    }
  }
  return cells;
}

// ตรวจระยะห่างแบบ Chebyshev (รองรับทั้งโทเคน 1x1 และบอส 2x2)
export function getTokenTileDistance(tokA, tokB) {
  const cellsA = getOccupiedCellsSimple(tokA);
  const cellsB = getOccupiedCellsSimple(tokB);
  if (cellsA.length === 0 || cellsB.length === 0) return Infinity;

  let minD = Infinity;
  for (const a of cellsA) {
    for (const b of cellsB) {
      const d = Math.max(Math.abs(a.col - b.col), Math.abs(a.row - b.row));
      if (d < minD) minD = d;
    }
  }
  return minD;
}

export function isWithinInteractRange(actorTok, targetTok, maxTiles = INTERACT_RANGE_TILES) {
  return getTokenTileDistance(actorTok, targetTok) <= maxTiles;
}

export function formatCincoin(amount) {
  return sanitizeGold(amount).toLocaleString('en-US');
}
