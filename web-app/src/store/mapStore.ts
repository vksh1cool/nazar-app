// Map state (Zustand). Report data is owned by the reports repository; this
// store is a normalised, render-friendly view of it plus UI state.

import { create } from 'zustand';
import type { Report, ReportType, Coordinates } from '../types';
import { MAP_CONFIG } from '../utils/constants';
import { SpatialIndex, type SpatialHit } from '../lib/geo/spatialIndex';
import { locationService } from '../services/location.service';
import { reportsRepository, type NewReport, type ReportsEvent } from '../services/reports.repository';

export type LoadStatus = 'idle' | 'loading' | 'ready' | 'error';

interface MapState {
  center: Coordinates;
  /** Radius (m) shown by the proximity map and the nearby list. */
  viewRadius: number;
  filter: ReportType | 'all';
  /** All known reports, newest first. */
  reports: Report[];
  reportsStatus: LoadStatus;
  reportsError: string | null;
  /** Writes waiting in the offline outbox. */
  pendingSync: number;
  selectedReport: Report | null;
  driveMode: boolean;
  userLocation: Coordinates | null;

  setCenter: (center: Coordinates) => void;
  setViewRadius: (meters: number) => void;
  setFilter: (filter: ReportType | 'all') => void;
  setSelectedReport: (report: Report | null) => void;
  setDriveMode: (enabled: boolean) => void;
  setUserLocation: (location: Coordinates | null) => void;
  loadReportsAround: (center: Coordinates, options?: { force?: boolean }) => Promise<void>;
  addReport: (input: NewReport) => Report;
  verifyReport: (id: string, userId: string) => void;
  applyReportsEvent: (event: ReportsEvent) => void;
  /** Demo only: seed reports moved onto roads plus pothole clusters (ROAD-QUALITY-SPEC 8). */
  applyDemoSeedMoves: (moves: Array<{ id: string; lat: number; lng: number }>, extras: Report[]) => void;
}

// Spatial index kept in step with `reports` for O(k) proximity queries.
const reportIndex = new SpatialIndex<Report>(250);

function sortNewestFirst(reports: Iterable<Report>): Report[] {
  return [...reports].sort((a, b) => b.timestamp - a.timestamp);
}

function mergeInto(current: Report[], event: ReportsEvent): Report[] | null {
  if (event.upserted.length === 0 && event.removed.length === 0) return null;
  const byId = new Map(current.map((r) => [r.id, r]));
  let changed = false;

  for (const report of event.upserted) {
    if (byId.get(report.id) !== report) {
      byId.set(report.id, report);
      reportIndex.insert(report);
      changed = true;
    }
  }
  for (const id of event.removed) {
    if (byId.delete(id)) {
      reportIndex.remove(id);
      changed = true;
    }
  }
  return changed ? sortNewestFirst(byId.values()) : null;
}

const initialCenter = locationService.getCachedLocation() ?? MAP_CONFIG.defaultCenter;
const initialReports = sortNewestFirst(reportsRepository.peekArea(initialCenter) ?? []);
reportIndex.rebuild(initialReports);

export const useMapStore = create<MapState>((set, get) => ({
  center: initialCenter,
  viewRadius: MAP_CONFIG.defaultViewRadius,
  filter: 'all',
  reports: initialReports,
  reportsStatus: initialReports.length > 0 ? 'ready' : 'idle',
  reportsError: null,
  pendingSync: reportsRepository.pendingCount,
  selectedReport: null,
  driveMode: false,
  userLocation: null,

  setCenter: (center) => set({ center }),
  setViewRadius: (viewRadius) => set({ viewRadius }),
  setFilter: (filter) => set({ filter }),
  setSelectedReport: (report) => set({ selectedReport: report }),
  setDriveMode: (enabled) => set({ driveMode: enabled }),
  setUserLocation: (location) => set({ userLocation: location }),

  loadReportsAround: async (center, options) => {
    // Keep showing what we have; only flag "loading" when the list is empty.
    if (get().reports.length === 0) set({ reportsStatus: 'loading' });
    try {
      const reports = await reportsRepository.loadArea(center, options);
      get().applyReportsEvent({ upserted: reports, removed: [] });
      set({ reportsStatus: 'ready', reportsError: null });
    } catch (error) {
      set({
        reportsStatus: get().reports.length > 0 ? 'ready' : 'error',
        reportsError: error instanceof Error ? error.message : 'Failed to load reports',
      });
    }
  },

  addReport: (input) => reportsRepository.create(input),

  verifyReport: (id, userId) => {
    const report = get().reports.find((r) => r.id === id);
    if (report) reportsRepository.confirm(report, userId);
  },

  applyDemoSeedMoves: (moves, extras) => reportsRepository.placeDemoSeeds(moves, extras),

  applyReportsEvent: (event) => {
    const { reports, selectedReport } = get();
    const next = mergeInto(reports, event);
    if (!next) return;
    const selected = selectedReport ? (next.find((r) => r.id === selectedReport.id) ?? null) : null;
    set({ reports: next, selectedReport: selected });
  },
}));

/** Reports within `radiusMeters` of `center`, nearest first. */
export function getNearbyReports(
  center: Coordinates,
  radiusMeters: number,
  filter?: (report: Report) => boolean
): SpatialHit<Report>[] {
  return reportIndex.queryRadius(center, radiusMeters, filter);
}

/**
 * Wire repository events into the store and start outbox auto-sync.
 * Call once at app start; returns a cleanup function.
 */
export function initReportsSync(): () => void {
  const offReports = reportsRepository.subscribe((event) => useMapStore.getState().applyReportsEvent(event));
  const offOutbox = reportsRepository.onOutboxChange((pending) =>
    useMapStore.setState({ pendingSync: pending })
  );
  const stopAutoSync = reportsRepository.startAutoSync();
  return () => {
    offReports();
    offOutbox();
    stopAutoSync();
  };
}
