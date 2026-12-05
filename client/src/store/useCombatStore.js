import { create } from 'zustand';

export const useCombatStore = create((set) => ({
  phase: 'idle', // idle | rolling | active
  pvpMode: 'coop', // coop | ffa | team
  active: false,
  round: 1,
  turnIndex: 0,
  order: [],
  logs: [],
  spotlightRolls: [], // คิวป้ายประกาศผลทอยเต๋าสูงสุด 3 รายการพร้อมกัน
  initRollEvent: null,
  targetingAbility: null, // { ability, casterTokenId, rollMode }
  hoverTile: null,        // { col, row }
  reactionPrompt: null,   // { id, pendingAttack, trigger, actorTokenId, attackTotal, headline, candidates, durationMs, receivedAt }
  rollPrompt: null,       // คำขอทอยลูกเต๋าจาก GM ที่กำลังเปิดให้ทั้งห้องชม
  promptRollEvents: {},   // { [tokenId]: { rollId, triggeredAt } } สำหรับอนิเมชั่น 3 จังหวะแยกรายคน

  setCombatState: (combat) => {
    if (!combat) return;
    const derivedPhase = combat.phase || (combat.active ? 'active' : 'idle');
    set((state) => {
      const prevOrder = state.order || [];
      const nextOrder = combat.order || [];
      const nextTurnIndex = combat.turnIndex || 0;
      const nextRound = combat.round || 1;
      const prevActiveTokenId = prevOrder[state.turnIndex]?.tokenId || '';
      const nextActiveTokenId = nextOrder[nextTurnIndex]?.tokenId || '';

      const turnChanged =
        derivedPhase !== 'active' ||
        state.phase !== 'active' ||
        state.round !== nextRound ||
        prevActiveTokenId !== nextActiveTokenId;

      let keepTargeting = !turnChanged && Boolean(state.targetingAbility);
      if (keepTargeting && state.targetingAbility?.casterTokenId) {
        const casterEntry = nextOrder.find(
          (o) => o.tokenId === state.targetingAbility.casterTokenId
        );
        const isReaction = state.targetingAbility.ability?.category === 'reaction';
        if (
          casterEntry &&
          ((isReaction && casterEntry.reactionUsed) ||
            (!isReaction && casterEntry.actionUsed))
        ) {
          keepTargeting = false;
        }
      }

      return {
        phase: derivedPhase,
        pvpMode: combat.pvpMode || 'coop',
        active: derivedPhase === 'active',
        round: nextRound,
        turnIndex: nextTurnIndex,
        order: nextOrder,
        logs: combat.logs || [],
        initRollEvent: derivedPhase === 'rolling' ? state.initRollEvent : null,
        targetingAbility: keepTargeting ? state.targetingAbility : null,
        hoverTile: keepTargeting ? state.hoverTile : null,
        reactionPrompt: derivedPhase === 'active' ? state.reactionPrompt : null,
      };
    });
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

  clearReactionPrompt: (promptId = '') =>
    set((state) => {
      if (promptId && state.reactionPrompt?.id && state.reactionPrompt.id !== promptId) {
        return state;
      }
      return { reactionPrompt: null };
    }),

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
      pvpMode: 'coop',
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