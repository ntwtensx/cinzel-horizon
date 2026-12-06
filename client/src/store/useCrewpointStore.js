import { create } from 'zustand';

export const useCrewpointStore = create((set) => ({
  sceneId: '',
  crewpoints: [],
  templates: [],
  activeCrewpointId: null,
  studioOpen: false,
  studioEditingCrewpointId: null,
  studioEditingTemplateId: null,
  placingPayload: null, // { templateId?, crewpoint?, title } เมื่อ GM อยู่ในโหมดจิ้มวางบนแผนที่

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

  resetCrewpoints: () =>
    set({
      sceneId: '',
      crewpoints: [],
      activeCrewpointId: null,
      placingPayload: null,
    }),
}));
