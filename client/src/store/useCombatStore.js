import { create } from 'zustand';

export const useCombatStore = create((set) => ({
  phase: 'idle', // idle | rolling | active
  active: false,
  round: 1,
  turnIndex: 0,
  order: [],
  logs: [],
  spotlightRoll: null,
  initRollEvent: null,
  targetingAbility: null, // { ability, casterTokenId, rollMode }
  hoverTile: null,        // { col, row }
  reactionPrompt: null,   // { id, trigger, actorTokenId, headline, candidates, durationMs, receivedAt }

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
      targetingAbility: derivedPhase === 'active' ? state.targetingAbility : null,
      hoverTile: derivedPhase === 'active' ? state.hoverTile : null,
      reactionPrompt: derivedPhase === 'active' ? state.reactionPrompt : null,
    }));
  },

  setSpotlightRoll: (roll) => set({ spotlightRoll: roll }),
  setInitRollEvent: (payload) => set({ initRollEvent: payload }),

  setReactionPrompt: (prompt) =>
    set({
      reactionPrompt: prompt ? { ...prompt, receivedAt: Date.now() } : null,
    }),

  clearReactionPrompt: () => set({ reactionPrompt: null }),

  setTargetingAbility: (payload) =>
    set({
      targetingAbility: payload || null,
      hoverTile: null,
    }),

  updateTargetingRollMode: (rollMode) =>
    set((state) =>
      state.targetingAbility
        ? { targetingAbility: { ...state.targetingAbility, rollMode } }
        : state
    ),

  setHoverTile: (tile) =>
    set((state) => {
      if (state.hoverTile?.col === tile?.col && state.hoverTile?.row === tile?.row) {
        return state;
      }
      return { hoverTile: tile || null };
    }),

  clearTargeting: () => set({ targetingAbility: null, hoverTile: null }),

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
      targetingAbility: null,
      hoverTile: null,
      reactionPrompt: null,
    }),
}));