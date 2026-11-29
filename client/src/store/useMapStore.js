import { create } from 'zustand';

export const useMapStore = create((set) => ({
  map: null,
  tokens: [],
  dragPreviews: {}, // { [tokenId]: { x, y } }
  pings: [],        // [{ id, x, y, color, playerName }]

  setMap: (map) =>
    set({
      map,
      tokens: map?.tokens || [],
      dragPreviews: {},
    }),

  addToken: (token) =>
    set((state) => ({
      tokens: [...state.tokens.filter((t) => t.id !== token.id), token],
    })),

  removeToken: (tokenId) =>
    set((state) => ({
      tokens: state.tokens.filter((t) => t.id !== tokenId),
    })),

  setDragPreview: (tokenId, x, y) =>
    set((state) => ({
      dragPreviews: { ...state.dragPreviews, [tokenId]: { x, y } },
    })),

  commitTokenMove: (tokenId, col, row) =>
    set((state) => {
      const nextPreviews = { ...state.dragPreviews };
      delete nextPreviews[tokenId];
      return {
        dragPreviews: nextPreviews,
        tokens: state.tokens.map((t) =>
          t.id === tokenId ? { ...t, col, row } : t
        ),
      };
    }),

  addPing: (ping) =>
    set((state) => ({
      pings: [...state.pings, ping],
    })),

  removePing: (pingId) =>
    set((state) => ({
      pings: state.pings.filter((p) => p.id !== pingId),
    })),

  resetMap: () => set({ map: null, tokens: [], dragPreviews: {}, pings: [] }),
}));