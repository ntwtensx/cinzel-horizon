import { create } from 'zustand';

export const useCombatStore = create((set) => ({
  phase: 'idle', // idle | rolling | active
  active: false,
  round: 1,
  turnIndex: 0,
  order: [],
  logs: [],
  spotlightRolls: [], // คิวป้ายประกาศผลทอยเต๋าสูงสุด 3 รายการพร้อมกัน
  initRollEvent: null,
  targetingAbility: null, // { ability, casterTokenId, rollMode }
  hoverTile: null,        // { col, row }
  reactionPrompt: null,   // { id, trigger, actorTokenId, headline, candidates, durationMs, receivedAt }
  rollPrompt: null,       // คำขอทอยลูกเต๋าจาก GM ที่กำลังเปิดให้ทั้งห้องชม
  promptRollEvents: {},   // { [tokenId]: { rollId, triggeredAt } } สำหรับอนิเมชั่น 3 จังหวะแยกรายคน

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

  pushSpotlightRoll: (roll) =>
    set((state) => {
      if (!roll) return state;
      const next = [...state.spotlightRolls.filter((r) => r.id !== roll.id), roll].slice(-3);
      return { spotlightRolls: next };
    }),

  removeSpotlightRoll: (id) =>
    set((state) => ({
      spotlightRolls: state.spotlightRolls.filter((r) => r.id !== id),
    })),

  setInitRollEvent: (payload) => set({ initRollEvent: payload }),

  setReactionPrompt: (prompt) =>
    set({
      reactionPrompt: prompt ? { ...prompt, receivedAt: Date.now() } : null,
    }),

  clearReactionPrompt: () => set({ reactionPrompt: null }),

  setRollPrompt: (prompt) =>
    set((state) => {
      if (!prompt) {
        return { rollPrompt: null, promptRollEvents: {} };
      }
      const isNewPrompt = state.rollPrompt?.id !== prompt.id;
      return {
        rollPrompt: prompt,
        promptRollEvents: isNewPrompt ? {} : state.promptRollEvents,
      };
    }),

  recordPromptRollEvent: (tokenId, rollResult) =>
    set((state) => ({
      promptRollEvents: {
        ...state.promptRollEvents,
        [tokenId]: {
          rollId: rollResult?.rollId || `${Date.now()}`,
          triggeredAt: Date.now(),
        },
      },
    })),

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
      spotlightRolls: [],
      initRollEvent: null,
      targetingAbility: null,
      hoverTile: null,
      reactionPrompt: null,
      rollPrompt: null,
      promptRollEvents: {},
    }),
}));