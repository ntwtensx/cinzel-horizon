import { create } from 'zustand';

const STORAGE_KEY = 'cinzel_horizon_session_v1';

function loadSavedSession() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveSession(session) {
  try {
    if (session) {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } else {
      sessionStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // ข้ามหากเบราว์เซอร์ปิดการเก็บ sessionStorage
  }
}

export const useAuthStore = create((set) => ({
  session: loadSavedSession(), // { mode: 'player' | 'gm', roomCode, character?, gmPasscode? }

  loginAsPlayer: (character, roomCode) => {
    const next = {
      mode: 'player',
      roomCode: String(roomCode || 'HORIZON01').trim().toUpperCase(),
      character,
    };
    saveSession(next);
    set({ session: next });
  },

  loginAsGm: (roomCode, gmPasscode) => {
    const next = {
      mode: 'gm',
      roomCode: String(roomCode || 'HORIZON01').trim().toUpperCase(),
      gmPasscode,
    };
    saveSession(next);
    set({ session: next });
  },

  logout: () => {
    saveSession(null);
    set({ session: null });
  },
}));