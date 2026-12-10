import { create } from 'zustand';

export type Mode = 'demos' | 'builder';
const KEY = 'bl-canvas00:mode';
const initial = (): Mode => {
  try {
    return localStorage.getItem(KEY) === 'builder' ? 'builder' : 'demos';
  } catch {
    return 'demos';
  }
};

export const useMode = create<{ mode: Mode; setMode: (m: Mode) => void }>((set) => ({
  mode: initial(),
  setMode: (mode) => {
    try {
      localStorage.setItem(KEY, mode);
    } catch {
      /* ignore */
    }
    set({ mode });
  },
}));
