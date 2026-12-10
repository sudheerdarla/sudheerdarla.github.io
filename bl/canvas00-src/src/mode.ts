import { create } from 'zustand';

export type Mode = 'simple' | 'builder' | 'demos';
const KEY = 'bl-canvas00:mode';
const initial = (): Mode => {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'builder' || v === 'demos' ? v : 'simple';
  } catch {
    return 'simple';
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
