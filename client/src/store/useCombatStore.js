import { create } from 'zustand';

export const useCombatStore = create((set) => ({
  phase: 'idle', // idle | rolling | active
  active: false,
  round: 1,
  turnIndex: 0,
  order: [],
  logs: [],
  spotlightRoll: null,
  initRollEvent: null, // ผลทอยล่าสุดในเฟส Popup Initiative

  setCombatState: (combat) => {
    if (!combat) return;
    const derivedPhase = combat.phase || (combat.active ? 'active' : 'idle');
    set((state) => ({
      phase: derivedPhase,
      active: derivedPhase === 'active',
      round: combat.round || 1,
      turnIndex: combat.turnIndex || 0,
      order: combat.order || [],
      logs: combat.logs || [],
      initRollEvent: derivedPhase === 'rolling' ? state.initRollEvent : null,
    }));
  },

  setSpotlightRoll: (roll) => set({ spotlightRoll: roll }),
  setInitRollEvent: (payload) => set({ initRollEvent: payload }),

  resetCombat: () =>
    set({
      phase: 'idle',
      active: false,
      round: 1,
      turnIndex: 0,
      order: [],
      logs: [],
      spotlightRoll: null,
      initRollEvent: null,
    }),
}));