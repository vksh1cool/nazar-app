// SOS state management with Zustand

import { create } from 'zustand';
import type { SOSEvent, LiveSession } from '../types';
import { generateId } from '../utils/helpers';
import { SOS_CONFIG } from '../utils/constants';

interface SOSState {
  // State
  isActive: boolean;
  countdown: number;
  currentEvent: SOSEvent | null;
  liveSession: LiveSession | null;
  history: SOSEvent[];

  // Actions
  triggerSOS: (triggeredBy: 'button' | 'widget' | 'shake') => void;
  cancelSOS: () => void;
  updateCountdown: (countdown: number) => void;
  activateSOS: (location: { lat: number; lng: number; accuracy: number }) => void;
  deactivateSOS: () => void;
  updateLiveLocation: (location: { lat: number; lng: number; accuracy: number; battery: number }) => void;
  endSession: () => void;
}

export const useSOSStore = create<SOSState>((set, get) => ({
  // Initial state
  isActive: false,
  countdown: SOS_CONFIG.countdownSeconds,
  currentEvent: null,
  liveSession: null,
  history: [],

  // Actions
  triggerSOS: (triggeredBy) => {
    set({
      isActive: true,
      countdown: SOS_CONFIG.countdownSeconds,
      currentEvent: {
        id: generateId(),
        triggeredAt: Date.now(),
        triggeredBy,
        canceled: false,
        location: { lat: 0, lng: 0, accuracy: 0 }, // Will be updated
        contactsNotified: [],
      },
    });
  },

  cancelSOS: () => {
    const { currentEvent } = get();
    
    if (currentEvent) {
      set((state) => ({
        isActive: false,
        countdown: SOS_CONFIG.countdownSeconds,
        currentEvent: null,
        history: [
          ...state.history,
          {
            ...currentEvent,
            canceled: true,
            canceledAt: Date.now(),
          },
        ],
      }));
    }
  },

  updateCountdown: (countdown) => {
    set({ countdown });
  },

  activateSOS: (location) => {
    const { currentEvent } = get();
    
    if (!currentEvent) return;

    const sessionId = generateId();
    const now = Date.now();

    const liveSession: LiveSession = {
      id: sessionId,
      userId: 'current-user', // Replace with actual user ID
      startedAt: now,
      expiresAt: now + SOS_CONFIG.sessionDuration * 1000,
      active: true,
      locations: [
        {
          lat: location.lat,
          lng: location.lng,
          accuracy: location.accuracy,
          timestamp: now,
          battery: 100, // Will be updated
        },
      ],
    };

    set((state) => ({
      currentEvent: currentEvent
        ? {
            ...currentEvent,
            location,
            liveSessionId: sessionId,
          }
        : null,
      liveSession,
    }));
  },

  deactivateSOS: () => {
    const { currentEvent } = get();
    
    if (currentEvent) {
      set((state) => ({
        isActive: false,
        countdown: SOS_CONFIG.countdownSeconds,
        currentEvent: null,
        history: [...state.history, currentEvent],
      }));
    }
  },

  updateLiveLocation: (location) => {
    set((state) => {
      if (!state.liveSession) return state;

      return {
        liveSession: {
          ...state.liveSession,
          locations: [
            ...state.liveSession.locations,
            {
              ...location,
              timestamp: Date.now(),
            },
          ],
        },
      };
    });
  },

  endSession: () => {
    set((state) => ({
      liveSession: state.liveSession
        ? { ...state.liveSession, active: false }
        : null,
    }));
  },
}));
