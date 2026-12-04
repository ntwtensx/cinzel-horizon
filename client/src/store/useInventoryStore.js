import { create } from 'zustand';

export const useInventoryStore = create((set) => ({
  // คลังแม่แบบไอเทมประจำห้อง (Item Forge)
  templates: [],

  // หน้าต่างกระเป๋าของตัวละคร
  bagTokenId: null,

  // หน้าต่างสืบค้นศพมอนสเตอร์ (Shared Loot)
  lootTokenId: null,

  // หน้าต่างคลังแม่แบบของ GM และแผงจัดการกระเป๋าทุกคน
  forgeOpen: false,
  gmMasterBagOpen: false,

  // ระบบแลกเปลี่ยนสดกับพ่อค้า NPC
  activeTrade: null,
  incomingTradeAlerts: [], // [{ tradeId, playerName, playerTokenId, npcTokenId, npcName, createdAt }]

  // ประกาศโชว์ไอเทมกลางจอ (Inspect / Showcase) & ฟีดการเก็บของ
  showcaseItem: null, // { id, senderName, item, receivedAt }
  lootFeeds: [],      // [{ id, text, color, receivedAt }]

  setTemplates: (templates) =>
    set({ templates: Array.isArray(templates) ? templates : [] }),

  openBag: (tokenId) => set({ bagTokenId: tokenId || null }),
  closeBag: () => set({ bagTokenId: null }),

  openLoot: (tokenId) => set({ lootTokenId: tokenId || null }),
  closeLoot: () => set({ lootTokenId: null }),

  setForgeOpen: (open) => set({ forgeOpen: Boolean(open) }),
  setGmMasterBagOpen: (open) => set({ gmMasterBagOpen: Boolean(open) }),

  setActiveTrade: (trade) =>
    set((state) => ({
      activeTrade: trade || null,
      incomingTradeAlerts: trade?.id
        ? state.incomingTradeAlerts.filter((a) => a.tradeId !== trade.id)
        : state.incomingTradeAlerts,
    })),

  pushTradeAlert: (alert) =>
    set((state) => {
      if (!alert?.tradeId) return state;
      const filtered = state.incomingTradeAlerts.filter((a) => a.tradeId !== alert.tradeId);
      return { incomingTradeAlerts: [alert, ...filtered].slice(0, 6) };
    }),

  dismissTradeAlert: (tradeId) =>
    set((state) => ({
      incomingTradeAlerts: state.incomingTradeAlerts.filter((a) => a.tradeId !== tradeId),
    })),

  setShowcaseItem: (payload) => set({ showcaseItem: payload || null }),
  clearShowcaseItem: () => set({ showcaseItem: null }),

  pushLootFeed: (entry) =>
    set((state) => {
      if (!entry?.text) return state;
      const item = {
        id: entry.id || `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        text: entry.text,
        color: entry.color || '#F4DDA7',
        receivedAt: Date.now(),
      };
      return { lootFeeds: [item, ...state.lootFeeds].slice(0, 5) };
    }),

  removeLootFeed: (id) =>
    set((state) => ({
      lootFeeds: state.lootFeeds.filter((f) => f.id !== id),
    })),

  resetInventoryUi: () =>
    set({
      bagTokenId: null,
      lootTokenId: null,
      activeTrade: null,
      incomingTradeAlerts: [],
      showcaseItem: null,
      lootFeeds: [],
    }),
}));