import { create } from 'zustand';

export const useRoomStore = create((set) => ({
  isConnected: false,
  room: null,
  players: [],
  playerName: '',
  isGM: false,
  gmBypass: false, // false = บังคับกติกาจริงบนมอนสเตอร์, true = โหมดจัดฉาก GM ข้ามกติกาได้
  selectedTokenId: null,
  error: '',

  setConnected: (isConnected) => set({ isConnected }),

  setIdentity: ({ playerName, isGM }) =>
    set({
      playerName: playerName || '',
      isGM: Boolean(isGM),
    }),

  setRoomData: ({ room, players }) =>
    set({
      room: room || null,
      players: players || [],
      error: '',
    }),

  setPlayers: (players) => set({ players: players || [] }),

  selectToken: (tokenId) => set({ selectedTokenId: tokenId }),

  setError: (error) => set({ error: error || '' }),

  setGmBypass: (gmBypass) => set({ gmBypass: Boolean(gmBypass) }),

  toggleGmBypass: () => set((state) => ({ gmBypass: !state.gmBypass })),

  leaveRoom: () =>
    set({
      room: null,
      players: [],
      selectedTokenId: null,
      gmBypass: false,
      error: '',
    }),
}));