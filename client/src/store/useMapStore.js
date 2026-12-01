import { create } from 'zustand';

export const useMapStore = create((set) => ({
  map: null,
  tokens: [],
  zones: [],
  dragPreviews: {},
  pings: [],
  vfxList: [],
  vfxOverrides: {},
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
      dragPreviews: {},
      positionSyncNonce: state.positionSyncNonce + 1,
    })),

  addToken: (token) =>
    set((state) => {
      if (!token?.id) return state;
      const exists = state.tokens.some((t) => t.id === token.id);
      return {
        tokens: exists
          ? state.tokens.map((t) => (t.id === token.id ? token : t))
          : [...state.tokens, token],
      };
    }),

  removeToken: (tokenId) =>
    set((state) => {
      const nextPreviews = { ...state.dragPreviews };
      delete nextPreviews[tokenId];
      return {
        tokens: state.tokens.filter((t) => t.id !== tokenId),
        dragPreviews: nextPreviews,
      };
    }),

  setDragPreview: (tokenId, x, y) =>
    set((state) => ({
      dragPreviews: {
        ...state.dragPreviews,
        [tokenId]: { x, y },
      },
    })),

  commitTokenMove: (tokenId, col, row) =>
    set((state) => {
      const nextPreviews = { ...state.dragPreviews };
      delete nextPreviews[tokenId];
      return {
        tokens: state.tokens.map((t) =>
          t.id === tokenId ? { ...t, col, row } : t
        ),
        dragPreviews: nextPreviews,
        positionSyncNonce: state.positionSyncNonce + 1,
      };
    }),

  addPing: (ping) =>
    set((state) => ({
      pings: [...state.pings, ping],
    })),

  removePing: (id) =>
    set((state) => ({
      pings: state.pings.filter((p) => p.id !== id),
    })),

  addVfx: (vfx) =>
    set((state) => ({
      vfxList: [...state.vfxList, vfx],
    })),

  removeVfx: (id) =>
    set((state) => {
      const nextOverrides = { ...state.vfxOverrides };
      const hadOverride = Boolean(nextOverrides[id]);
      delete nextOverrides[id];
      return {
        vfxList: state.vfxList.filter((v) => v.id !== id),
        vfxOverrides: nextOverrides,
        positionSyncNonce: hadOverride
          ? state.positionSyncNonce + 1
          : state.positionSyncNonce,
      };
    }),

  setVfxOverride: (vfxId, override) =>
    set((state) => ({
      vfxOverrides: {
        ...state.vfxOverrides,
        [vfxId]: override,
      },
      positionSyncNonce: state.positionSyncNonce + 1,
    })),

  // ปลดล็อกตำแหน่งพุ่ง/วาร์ปของผู้ร่าย และเปิดแสดงอาณาเขตใหม่ตรงจังหวะปล่อยสกิล (launchMs)
  releaseVfxLaunch: (vfxId) =>
    set((state) => {
      const cur = state.vfxOverrides[vfxId];
      if (!cur) return state;
      return {
        vfxOverrides: {
          ...state.vfxOverrides,
          [vfxId]: {
            ...cur,
            casterMove: null,
            hiddenZoneId: '',
          },
        },
        positionSyncNonce: state.positionSyncNonce + 1,
      };
    }),

  // ปลดล็อก HP, ความตาย, แรงดึง-ผลัก และสถานะของเป้าหมายตรงจังหวะปะทะ (impactMs)
  clearVfxOverride: (vfxId) =>
    set((state) => {
      if (!state.vfxOverrides[vfxId]) return state;
      const nextOverrides = { ...state.vfxOverrides };
      delete nextOverrides[vfxId];
      return {
        vfxOverrides: nextOverrides,
        positionSyncNonce: state.positionSyncNonce + 1,
      };
    }),

  resetMap: () =>
    set({
      map: null,
      tokens: [],
      zones: [],
      dragPreviews: {},
      pings: [],
      vfxList: [],
      vfxOverrides: {},
      positionSyncNonce: 0,
    }),
}));