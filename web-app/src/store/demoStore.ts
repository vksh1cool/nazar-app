// Demo-only state: simulated riders for jam detection and the officer inbox.
// Everything here is fake data for the hackathon demo and is labelled so in the UI.

import { create } from 'zustand';
import type { Coordinates } from '../types';
import { detectJam, JAM_RULE, type RiderSample } from '../lib/jam/detectJam';
import { useMapStore } from './mapStore';
import { toast } from './toastStore';
import { generateId } from '../utils/helpers';

const M_PER_DEG = 111_320;
const RIDER_COUNT = 8;
const TICK_MS = 700;
const MAX_TICKS = 10;
const JAM_AHEAD_M = 350;
const CLEAR_RIDERS_AFTER_MS = 20_000;

export interface JamAlert {
  id: string;
  reportId: string;
  location: Coordinates;
  riders: number;
  avgSpeedKmh: number;
  detectedAt: number;
  status: 'new' | 'acknowledged';
}

interface DemoState {
  riders: RiderSample[];
  simulating: boolean;
  alerts: JamAlert[];
  officerOpen: boolean;
  startJamSimulation: (around: Coordinates, reportedBy: string) => void;
  acknowledge: (id: string) => void;
  setOfficerOpen: (open: boolean) => void;
}

function offset(c: Coordinates, northM: number, eastM: number): Coordinates {
  return {
    lat: c.lat + northM / M_PER_DEG,
    lng: c.lng + eastM / (M_PER_DEG * Math.cos((c.lat * Math.PI) / 180)),
  };
}

export const useDemoStore = create<DemoState>((set, get) => ({
  riders: [],
  simulating: false,
  alerts: [],
  officerOpen: false,

  startJamSimulation: (around, reportedBy) => {
    if (get().simulating) return;
    // Fake riders on the road ahead, spread over ~120 m, starting at normal speed.
    const site = offset(around, JAM_AHEAD_M, 0);
    let riders: RiderSample[] = Array.from({ length: RIDER_COUNT }, (_, i) => ({
      id: `demo-rider-${i}`,
      ...offset(site, (i - RIDER_COUNT / 2) * 15, (Math.random() - 0.5) * 30),
      speedKmh: 28 + Math.random() * 10,
    }));
    set({ riders, simulating: true });
    toast.info('Simulating traffic', `${RIDER_COUNT} demo riders are on the road ahead.`);

    let tick = 0;
    let detected = false;
    const timer = setInterval(() => {
      tick++;
      // Riders brake hard: speed drops each tick, position creeps north.
      riders = riders.map((r) => {
        const speedKmh = Math.max(1, r.speedKmh * 0.55 - Math.random() * 2);
        return { ...r, ...offset(r, (speedKmh / 3.6) * (TICK_MS / 1000), 0), speedKmh };
      });
      set({ riders });

      const jam = detected ? null : detectJam(riders);
      if (jam) {
        detected = true;
        const report = useMapStore.getState().addReport({
          type: 'jam',
          location: { ...jam.center, accuracy: JAM_RULE.radiusM },
          imageUrl: '',
          imageHash: '',
          description: `Detected from ${jam.riders} riders under ${JAM_RULE.maxSpeedKmh} km/h (simulated for the demo).`,
          // Many riders agreeing counts as community confirmation.
          status: 'verified',
          reportedBy,
        });
        const alert: JamAlert = {
          id: generateId(),
          reportId: report.id,
          location: jam.center,
          riders: jam.riders,
          avgSpeedKmh: jam.avgSpeedKmh,
          detectedAt: Date.now(),
          status: 'new',
        };
        set({ alerts: [alert, ...get().alerts] });
        toast.warning(
          'Traffic jam detected',
          `${jam.riders} riders crawling. The traffic officer was alerted.`
        );
      }

      if (tick >= MAX_TICKS) {
        clearInterval(timer);
        set({ simulating: false });
        if (!detected) toast.info('No jam detected', 'Riders did not slow down enough.');
        setTimeout(() => {
          if (!get().simulating) set({ riders: [] });
        }, CLEAR_RIDERS_AFTER_MS);
      }
    }, TICK_MS);
  },

  acknowledge: (id) =>
    set({ alerts: get().alerts.map((a) => (a.id === id ? { ...a, status: 'acknowledged' } : a)) }),

  setOfficerOpen: (officerOpen) => set({ officerOpen }),
}));
