// Demo-only state: simulated riders for jam detection and the officer inbox.
// Everything here is fake data for the hackathon demo and is labelled so in the UI.

import { create } from 'zustand';
import type { Coordinates } from '../types';
import { detectJam, JAM_RULE, type RiderSample } from '../lib/jam/detectJam';
import { DEMO_JAM_NOTE, DEMO_JAM_REUSE_M, isDemoJam } from '../lib/jam/demoJam';
import { getNearbyReports, useMapStore } from './mapStore';
import { toast } from './toastStore';
import { generateId } from '../utils/helpers';
import { REPORT_CONFIG } from '../utils/constants';
import { locationService } from '../services/location.service';
import { rideEnds, ridePath, sample } from '../lib/demo/demoRide';

/** Placeholder ids for the simulated riders who confirm a demo report. */
function demoConfirmers(n: number): string[] {
  return Array.from({ length: n }, (_, i) => `demo-user-${i + 1}`);
}

const M_PER_DEG = 111_320;
const RIDER_COUNT = 8;
const TICK_MS = 700;
const MAX_TICKS = 10;
const JAM_AHEAD_M = 350;
const CLEAR_RIDERS_AFTER_MS = 20_000;
/** Demo ride: 30 km/h, one fix per second, starting 500 m before the hazard. */
const RIDE_SPEED_KMH = 30;
const RIDE_TICK_MS = 1000;
const RIDE_LEAD_M = 500;
const RIDE_PAST_M = 80;
const RIDE_SEARCH_M = 3000;
const DEMO_HAZARD_NORTH_M = 450;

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
  /** A simulated rider is driving Drive Mode (real GPS is ignored). */
  riding: boolean;
  startDemoRide: (reportedBy: string) => Promise<void>;
  stopDemoRide: () => void;
  startJamSimulation: (around: Coordinates, reportedBy: string) => void;
  acknowledge: (id: string) => void;
}

function offset(c: Coordinates, northM: number, eastM: number): Coordinates {
  return {
    lat: c.lat + northM / M_PER_DEG,
    lng: c.lng + eastM / (M_PER_DEG * Math.cos((c.lat * Math.PI) / 180)),
  };
}

let rideTimer: ReturnType<typeof setInterval> | null = null;
/** Bumped on every start/stop so a ride still fetching its route can tell it was cancelled. */
let rideToken = 0;

export const useDemoStore = create<DemoState>((set, get) => ({
  riders: [],
  simulating: false,
  alerts: [],
  riding: false,

  startDemoRide: async (reportedBy) => {
    if (get().riding) return;
    const token = ++rideToken;
    const map = useMapStore.getState();
    const from = map.userLocation ?? map.center;

    let target: Coordinates | undefined = getNearbyReports(
      from,
      RIDE_SEARCH_M,
      (r) => r.type === 'pothole' && r.status === 'verified'
    )[0]?.item.location;
    if (!target) {
      // No verified pothole nearby: add one clearly labelled demo hazard.
      target = offset(from, DEMO_HAZARD_NORTH_M, 0);
      map.addReport({
        type: 'pothole',
        location: { ...target, accuracy: 10 },
        imageUrl: '',
        imageHash: '',
        description: 'Demo hazard for the simulated ride.',
        // "Verified" must match the confirmation count shown in the detail sheet.
        status: 'verified',
        confirmedBy: demoConfirmers(REPORT_CONFIG.verificationThreshold),
        reportedBy,
      });
    }

    const { start } = rideEnds(from, target, RIDE_LEAD_M, RIDE_PAST_M);
    set({ riding: true });
    locationService.setSimulation(true);
    locationService.injectFix({ ...start, accuracy: 8, timestamp: Date.now(), speedKmh: 0, heading: null });
    map.setDriveMode(true);

    const path = await ridePath(start, target, RIDE_PAST_M);
    if (token !== rideToken || !get().riding) return; // stopped while routing
    const points = sample(path, (RIDE_SPEED_KMH / 3.6) * (RIDE_TICK_MS / 1000));

    let i = 0;
    rideTimer = setInterval(() => {
      const p = points[i++];
      if (!p) {
        get().stopDemoRide();
        toast.info('Demo ride finished');
        return;
      }
      locationService.injectFix({
        lat: p.lat,
        lng: p.lng,
        accuracy: 8,
        timestamp: Date.now(),
        speedKmh: RIDE_SPEED_KMH,
        heading: p.heading,
      });
    }, RIDE_TICK_MS);
  },

  stopDemoRide: () => {
    rideToken++;
    if (rideTimer) clearInterval(rideTimer);
    rideTimer = null;
    locationService.setSimulation(false);
    if (get().riding) set({ riding: false });
  },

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
        // A re-run at the same spot reuses the earlier demo jam instead of stacking another.
        const earlier = getNearbyReports(jam.center, DEMO_JAM_REUSE_M, isDemoJam)[0]?.item;
        const report =
          earlier ??
          useMapStore.getState().addReport({
            type: 'jam',
            location: { ...jam.center, accuracy: JAM_RULE.radiusM },
            imageUrl: '',
            imageHash: '',
            description: `Detected from ${jam.riders} riders under ${JAM_RULE.maxSpeedKmh} km/h ${DEMO_JAM_NOTE}.`,
            // Many riders agreeing counts as community confirmation.
            status: 'verified',
            confirmedBy: demoConfirmers(Math.max(jam.riders, REPORT_CONFIG.verificationThreshold)),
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
          `${jam.riders} riders crawling. It shows on the officer demo screen.`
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
}));
