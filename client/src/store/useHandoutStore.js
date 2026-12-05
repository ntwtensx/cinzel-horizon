import { create } from 'zustand';

export const useHandoutStore = create((set) => ({
  activeHandout: null,
  library: [],
  minimized: false,

  setActiveHandout: (handout) =>
    set((state) => {
      if (!handout) {
        return { activeHandout: null, minimized: false };
      }
      const isNew = !state.activeHandout || state.activeHandout.id !== handout.id;
      return {
        activeHandout: handout,
        minimized: isNew ? false : state.minimized,
      };
    }),

  setLibrary: (list = []) =>
    set({ library: Array.isArray(list) ? list : [] }),

  setMinimized: (minimized) => set({ minimized: Boolean(minimized) }),

  resetHandouts: () =>
    set({
      activeHandout: null,
      library: [],
      minimized: false,
    }),
}));
