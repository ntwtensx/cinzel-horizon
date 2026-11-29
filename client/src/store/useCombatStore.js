import { create } from 'zustand';

export const useCombatStore = create((set) => ({
  active: false,
  round: 1,
  turnIndex: 0,
  order: [],
  logs: [],
  spotlightRoll: null, // ป้ายประกาศผลเต๋า / Nat 20 / Nat 1 กลางจอ

  setCombatState: (combat) => {
    if (!combat) return;
    set({
      active: Boolean(combat.active),
      round: combat.round || 1,
      turnIndex: combat.turnIndex || 0,
      order: combat.order || [],
      logs: combat.logs || [],
    });
  },

  setSpotlightRoll: (roll) => set({ spotlightRoll: roll }),

  resetCombat: () =>
    set({
      active: false,
      round: 1,
      turnIndex: 0,
      order: [],
      logs: [],
      spotlightRoll: null,
    }),
}));