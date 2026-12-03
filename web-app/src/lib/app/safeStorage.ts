// zustand persist storage that never throws: a full or blocked localStorage
// leaves the in-memory state working and the next successful write saves it.

import { createJSONStorage } from 'zustand/middleware';

export const safeJSONStorage = createJSONStorage(() => ({
  getItem: (key: string) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem: (key: string, value: string) => {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* quota or private mode: keep the session copy */
    }
  },
  removeItem: (key: string) => {
    try {
      localStorage.removeItem(key);
    } catch {
      /* ignore */
    }
  },
}));
