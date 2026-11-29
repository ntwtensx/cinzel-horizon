import { create } from 'zustand';

export const useRoomStore = create((set) => ({
  room: null,
  players: [],
  playerName: '',
  isGM: false,
  isConnected: false,
  error: '',
  selectedTokenId: null,

  setConnected: (isConnected) => set({ isConnected }),
  setError: (error) => set({ error }),
  setIdentity: ({ playerName, isGM }) => set({ playerName, isGM }),
  setRoomData: ({ room, players }) => set({ room, players, error: '' }),
  setPlayers: (players) => set({ players }),
  selectToken: (selectedTokenId) => set({ selectedTokenId }),
  leaveRoom: () =>
    set({
      room: null,
      players: [],
      selectedTokenId: null,
      error: '',
    }),
}));