import { create } from 'zustand';

// ผสาน Pre-Impact Snapshot เข้ากับ tokens จริงเพื่อให้ทุกหน้าจอเห็นภาพตรงจังหวะปะทะไม่สปอยล์ล่วงหน้า
export function applyVfxOverrides(tokens = [], vfxOverrides = {}) {
  const entries = Object.values(vfxOverrides || {});
  if (entries.length === 0) return tokens;

  const patchByToken = {};
  for (const entry of entries) {
    if (entry?.casterMove?.tokenId) {
      const cid = entry.casterMove.tokenId;
      if (!patchByToken[cid]) patchByToken[cid] = {};
      if (patchByToken[cid].col === undefined) {
        patchByToken[cid].col = entry.casterMove.col;
        patchByToken[cid].row = entry.casterMove.row;
      }
    }
    for (const snap of entry?.targets || []) {
      if (!snap?.tokenId) continue;
      if (!patchByToken[snap.tokenId]) patchByToken[snap.tokenId] = {};
      const dst = patchByToken[snap.tokenId];
      if (dst.hp === undefined && snap.hp !== undefined) dst.hp = snap.hp;
      if (dst.shield === undefined && snap.shield !== undefined) dst.shield = snap.shield;
      if (dst.statuses === undefined && snap.statuses !== undefined) dst.statuses = snap.statuses;
      if (dst.col === undefined && snap.col !== undefined) {
        dst.col = snap.col;
        dst.row = snap.row;
      }
    }
  }

  return tokens.map((tok) => {
    const patch = patchByToken[tok.id];
    return patch ? { ...tok, ...patch } : tok;
  });
}

// ซ่อนพื้นอาณาเขตที่เพิ่งเสกไว้จนถึงจังหวะปล่อยสกิล (launchMs)
export function applyZoneOverrides(zones = [], vfxOverrides = {}) {
  const hiddenIds = new Set(
    Object.values(vfxOverrides || {})
      .map((e) => e?.hiddenZoneId)
      .filter(Boolean)
  );
  if (hiddenIds.size === 0) return zones;
  return zones.filter((z) => !hiddenIds.has(z.id));
}

export const useMapStore = create((set) => ({
  map: null,
  scenes: [],
  activeSceneId: '',
  sceneTransition: null, // { id, sceneId, name, icon, presetId, carriedCount }
  presets: [],           // คลังแม่แบบมอนสเตอร์ & NPC ประจำห้อง
  activeDialogue: null,  // กล่องบทสนทนาที่ GM กำลังเปิดให้ทั้งห้องอ่าน
  tokens: [],
  zones: [],
  dragPreviews: {},
  pings: [],
  vfxList: [],
  vfxOverrides: {},
  positionSyncNonce: 0,
  // โหมดเครื่องมือ GM: 'none' | 'wall_add' | 'low_obstacle_add' | 'wall_remove' | 'door' | 'fog_hide' | 'fog_reveal' | 'spawn' | 'portal'
  mapToolMode: 'none',
  portalTargetSceneId: '',

  setMapToolMode: (mode) => set({ mapToolMode: mode || 'none' }),
  setPortalTargetSceneId: (sceneId) => set({ portalTargetSceneId: sceneId || '' }),

  setScenes: (scenes = [], activeSceneId = '') =>
    set((state) => ({
      scenes: Array.isArray(scenes) ? scenes : state.scenes,
      activeSceneId: activeSceneId || state.activeSceneId,
    })),

  setPresets: (presets = []) =>
    set({ presets: Array.isArray(presets) ? presets : [] }),

  setActiveDialogue: (dialogue) => set({ activeDialogue: dialogue || null }),
  clearActiveDialogue: () => set({ activeDialogue: null }),

  setSceneTransition: (payload) => set({ sceneTransition: payload || null }),
  clearSceneTransition: () => set({ sceneTransition: null }),

  setMap: (map, scenes, activeSceneId, presets) =>
    set((state) => ({
      map,
      scenes: Array.isArray(scenes) ? scenes : state.scenes,
      activeSceneId: activeSceneId || map?.sceneId || state.activeSceneId,
      presets: Array.isArray(presets) ? presets : state.presets,
      tokens: map?.tokens || [],
      zones: map?.zones || [],
      dragPreviews: {},
      pings: [],
      vfxList: [],
      vfxOverrides: {},
      mapToolMode: 'none',
      positionSyncNonce: state.positionSyncNonce + 1,
    })),

  // อัปเดตข้อมูลฉาก (หรือสลับฉากใหม่) — หากเปลี่ยน sceneId จะล้างสถานะค้างจากฉากเก่าทั้งหมด
  updateMapScene: (nextMap) =>
    set((state) => {
      if (!nextMap) return state;
      const switchedScene = Boolean(
        nextMap.sceneId && state.map?.sceneId && nextMap.sceneId !== state.map.sceneId
      );

      return {
        map: switchedScene ? nextMap : { ...(state.map || {}), ...nextMap },
        tokens: Array.isArray(nextMap.tokens) ? nextMap.tokens : state.tokens,
        zones: Array.isArray(nextMap.zones) ? nextMap.zones : state.zones,
        dragPreviews: switchedScene ? {} : state.dragPreviews,
        pings: switchedScene ? [] : state.pings,
        vfxList: switchedScene ? [] : state.vfxList,
        vfxOverrides: switchedScene ? {} : state.vfxOverrides,
        mapToolMode: switchedScene ? 'none' : state.mapToolMode,
        positionSyncNonce: state.positionSyncNonce + 1,
      };
    }),

  // แพตช์น้ำหนักเบาเฉพาะกำแพง, สิ่งกีดขวางเตี้ย, ประตู, หมอก และพื้นที่สำรวจแล้ว
  patchMapVision: (patch) =>
    set((state) => {
      if (!patch || !state.map) return state;
      if (patch.sceneId && state.map.sceneId && patch.sceneId !== state.map.sceneId) {
        return state;
      }
      return {
        map: {
          ...state.map,
          ...patch,
        },
      };
    }),

  setExploredTiles: (sceneId, exploredTiles = []) =>
    set((state) => {
      if (!state.map) return state;
      if (sceneId && state.map.sceneId && sceneId !== state.map.sceneId) {
        return state;
      }
      return {
        map: {
          ...state.map,
          exploredTiles: Array.isArray(exploredTiles) ? exploredTiles : [],
        },
      };
    }),

  setTokens: (tokens, zones) =>
    set((state) => ({
      tokens: tokens || [],
      zones: zones !== undefined ? zones || [] : state.zones,
      dragPreviews: {},
      positionSyncNonce: state.positionSyncNonce + 1,
    })),

  // อัปเดตเฉพาะข้อความกล่องความคิด/บริบทของโทเคนเดี่ยว (ไม่กระทบพิกัดลากหรือเอฟเฟกต์)
  setTokenThought: (tokenId, thoughtText = '', thoughtType = 'thought') =>
    set((state) => ({
      tokens: state.tokens.map((t) =>
        t.id === tokenId
          ? {
              ...t,
              thoughtText: String(thoughtText || ''),
              thoughtType: thoughtType === 'action' ? 'action' : 'thought',
            }
          : t
      ),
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
      scenes: [],
      activeSceneId: '',
      sceneTransition: null,
      presets: [],
      activeDialogue: null,
      tokens: [],
      zones: [],
      dragPreviews: {},
      pings: [],
      vfxList: [],
      vfxOverrides: {},
      positionSyncNonce: 0,
      mapToolMode: 'none',
      portalTargetSceneId: '',
    }),
}));