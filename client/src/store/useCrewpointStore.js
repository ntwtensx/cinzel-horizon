import { create } from 'zustand';

export const useCrewpointStore = create((set) => ({
  sceneId: '',
  crewpoints: [],
  templates: [],
  activeCrewpointId: null,
  studioOpen: false,
  studioEditingCrewpointId: null,
  studioEditingTemplateId: null,
  placingPayload: null,
  gmScriptQueue: [], // คิวบทพูด NPC / คำบรรยายที่แสดงเฉพาะหน้าเว็บ GM

  setSceneCrewpoints: (sceneId, crewpoints = []) =>
    set((state) => {
      const nextList = Array.isArray(crewpoints) ? crewpoints : [];
      const keepActive =
        state.activeCrewpointId && nextList.some((c) => c.id === state.activeCrewpointId)
          ? state.activeCrewpointId
          : null;
      return {
        sceneId: sceneId || state.sceneId,
        crewpoints: nextList,
        activeCrewpointId: keepActive,
      };
    }),

  setTemplates: (templates = []) =>
    set({ templates: Array.isArray(templates) ? templates : [] }),

  openCrewpoint: (crewpointId) =>
    set({ activeCrewpointId: crewpointId || null }),

  closeCrewpoint: () =>
    set({ activeCrewpointId: null }),

  openStudio: ({ crewpointId = null, templateId = null } = {}) =>
    set({
      studioOpen: true,
      studioEditingCrewpointId: crewpointId,
      studioEditingTemplateId: templateId,
    }),

  closeStudio: () =>
    set({
      studioOpen: false,
      studioEditingCrewpointId: null,
      studioEditingTemplateId: null,
    }),

  startPlacing: (payload) =>
    set({
      placingPayload: payload || null,
      studioOpen: false,
    }),

  cancelPlacing: () =>
    set({ placingPayload: null }),

  pushGmScriptCue: (cue) =>
    set((state) => {
      if (!cue || !cue.gmScript) return state;
      const next = [cue, ...state.gmScriptQueue.filter((x) => x.id !== cue.id)].slice(0, 20);
      return { gmScriptQueue: next };
    }),

  dismissGmScriptCue: (cueId) =>
    set((state) => ({
      gmScriptQueue: state.gmScriptQueue.filter((x) => x.id !== cueId),
    })),

  clearGmScriptCues: () =>
    set({ gmScriptQueue: [] }),

  resetCrewpoints: () =>
    set({
      sceneId: '',
      crewpoints: [],
      activeCrewpointId: null,
      placingPayload: null,
      gmScriptQueue: [],
    }),
}));
