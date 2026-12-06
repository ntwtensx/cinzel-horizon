import { create } from 'zustand';

export const useEventChoiceStore = create((set) => ({
  templates: [],
  activeSession: null,
  privateDialogue: null,
  lastActionNotice: null,

  setTemplates: (templates) => set({ templates: Array.isArray(templates) ? templates : [] }),

  setActiveSession: (session) =>
    set((state) => {
      let notice = state.lastActionNotice;
      if (session?.type === 'action_choice') {
        if (session.lastPicked && session.selectionMode === 'single') {
          notice = session.lastPicked;
        } else if (!session.lastPicked) {
          notice = null;
        }
      } else if (session?.type === 'dice_choice') {
        notice = null;
      }
      return { activeSession: session || null, lastActionNotice: notice };
    }),

  clearLastActionNotice: () => set({ lastActionNotice: null }),

  setPrivateDialogue: (dialogue) => set({ privateDialogue: dialogue || null }),

  clearPrivateDialogue: () => set({ privateDialogue: null }),

  revealPrivateDialogue: () =>
    set((state) => {
      if (!state.privateDialogue) return state;
      return {
        privateDialogue: {
          ...state.privateDialogue,
          forceReveal: true,
          revealNonce: (state.privateDialogue.revealNonce || 0) + 1,
        },
      };
    }),

  advancePrivateDialogue: () =>
    set((state) => {
      const dlg = state.privateDialogue;
      if (!dlg) return state;
      const lines = dlg.lines || [];
      const nextIdx = (dlg.index || 0) + 1;
      if (nextIdx >= lines.length) {
        return { privateDialogue: null };
      }
      return {
        privateDialogue: {
          ...dlg,
          index: nextIdx,
          forceReveal: false,
          revealNonce: (dlg.revealNonce || 0) + 1,
        },
      };
    }),

  prevPrivateDialogue: () =>
    set((state) => {
      const dlg = state.privateDialogue;
      if (!dlg || (dlg.index || 0) <= 0) return state;
      return {
        privateDialogue: {
          ...dlg,
          index: dlg.index - 1,
          forceReveal: true,
          revealNonce: (dlg.revealNonce || 0) + 1,
        },
      };
    }),
}));
