import { create } from 'zustand';

export const useMapStore = create((set) => ({
  map: null,
  tokens: [],
  zones: [],
  dragPreviews: {},
  pings: [],
  vfxList: [],
  positionSyncNonce: 0,

  setMap: (map) =>
    set((state) => ({
      map,
      tokens: map?.tokens || [],
      zones: map?.zones || [],
      dragPreviews: {},
      positionSyncNonce: state.positionSyncNonce + 1,
    })),

  setTokens: (tokens, zones) =>
    set((state) => ({
      tokens: tokens || [],
      zones: zones !== undefined ? zones || [] : state.zones,
      positionSyncNonce: state.positionSyncNonce + 1,
    })),

  setZones: (zones) => set({ zones: zones || [] }),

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
        positionSyncNonce: state.positionSyncNonce + 1,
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

  addVfx: (vfx) =>
    set((state) => ({
      vfxList: [...state.vfxList, vfx],
    })),

  removeVfx: (vfxId) =>
    set((state) => ({
      vfxList: state.vfxList.filter((v) => v.id !== vfxId),
    })),

  resetMap: () =>
    set({
      map: null,
      tokens: [],
      zones: [],
      dragPreviews: {},
      pings: [],
      vfxList: [],
      positionSyncNonce: 0,
    }),
}));