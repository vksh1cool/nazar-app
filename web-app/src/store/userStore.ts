// User state management with Zustand

import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { User, TrustedContact, UserRole } from '../types';
import { generateId } from '../utils/helpers';
import { speechService, type VoiceLanguage } from '../services/speech.service';

export interface UserPrefs {
  voiceLanguage: VoiceLanguage;
}

interface UserState {
  // State
  user: User | null;
  isAuthenticated: boolean;
  prefs: UserPrefs;
  /** First-run sheet finished (or skipped). Never shown again. */
  onboarded: boolean;

  // Actions
  setOnboarded: () => void;
  setRole: (role: UserRole) => void;
  /** Persisted, and applied to the voice at once. */
  setVoiceLanguage: (lang: VoiceLanguage) => void;
  setUser: (user: User) => void;
  updateUser: (updates: Partial<User>) => void;
  logout: () => void;
  addTrustedContact: (contact: Omit<TrustedContact, 'id' | 'addedAt'>) => void;
  removeTrustedContact: (id: string) => void;
  verifyContact: (id: string) => void;
  addPoints: (points: number) => void;
}

export const useUserStore = create<UserState>()(
  persist(
    (set) => ({
      // Initial state
      user: null,
      isAuthenticated: false,
      prefs: { voiceLanguage: 'en' },
      onboarded: false,

      // Actions
      setOnboarded: () => set({ onboarded: true }),

      setRole: (role) => set((state) => ({ user: state.user ? { ...state.user, role } : null })),

      setVoiceLanguage: (voiceLanguage) => {
        speechService.setLanguage(voiceLanguage);
        set((state) => ({ prefs: { ...state.prefs, voiceLanguage } }));
      },

      setUser: (user) => set({ user, isAuthenticated: true }),

      updateUser: (updates) => {
        set((state) => ({
          user: state.user ? { ...state.user, ...updates } : null,
        }));
      },

      logout: () => set({ user: null, isAuthenticated: false }),

      addTrustedContact: (contactData) => {
        const contact: TrustedContact = {
          ...contactData,
          id: generateId(),
          addedAt: Date.now(),
        };

        set((state) => ({
          user: state.user
            ? {
                ...state.user,
                trustedContacts: [...state.user.trustedContacts, contact],
              }
            : null,
        }));
      },

      removeTrustedContact: (id) => {
        set((state) => ({
          user: state.user
            ? {
                ...state.user,
                trustedContacts: state.user.trustedContacts.filter((c) => c.id !== id),
              }
            : null,
        }));
      },

      verifyContact: (id) => {
        set((state) => ({
          user: state.user
            ? {
                ...state.user,
                trustedContacts: state.user.trustedContacts.map((c) =>
                  c.id === id ? { ...c, verified: true } : c
                ),
              }
            : null,
        }));
      },

      addPoints: (points) => {
        set((state) => ({
          user: state.user
            ? {
                ...state.user,
                points: state.user.points + points,
              }
            : null,
        }));
      },
    }),
    {
      name: 'nazar-user-storage',
      // A full or blocked localStorage must not throw out of set(): the in-memory
      // state still updates and the next successful write saves it.
      storage: createJSONStorage(() => ({
        getItem: (key) => {
          try {
            return localStorage.getItem(key);
          } catch {
            return null;
          }
        },
        setItem: (key, value) => {
          try {
            localStorage.setItem(key, value);
          } catch {
            /* quota or private mode: keep the session copy */
          }
        },
        removeItem: (key) => {
          try {
            localStorage.removeItem(key);
          } catch {
            /* ignore */
          }
        },
      })),
    }
  )
);
