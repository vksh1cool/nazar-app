// Data sources for reports.
//
// The repository depends only on `ReportsDataSource`, so the transport can
// change (REST, AppSync, mock) without touching caching or UI code.

import type { Bounds, Report } from '../../types';
import { HttpClient } from './http';
import { PersistentCache } from '../../lib/cache';
import { REPORT_CONFIG } from '../../utils/constants';

export interface ReportsDataSource {
  list(bounds: Bounds): Promise<Report[]>;
  /** Must be idempotent on `report.id` so offline replays are safe. */
  create(report: Report): Promise<Report>;
  /** Must be idempotent on (reportId, userId). */
  confirm(reportId: string, userId: string): Promise<Report>;
}

/**
 * REST contract:
 *   GET  /reports?minLat&minLng&maxLat&maxLng      -> Report[]
 *   POST /reports                    (Idempotency-Key: report.id)
 *   POST /reports/:id/confirmations  (Idempotency-Key: `${id}:${userId}`)
 */
export class HttpReportsDataSource implements ReportsDataSource {
  private readonly http: HttpClient;

  constructor(baseUrl: string) {
    this.http = new HttpClient(baseUrl);
  }

  list(bounds: Bounds): Promise<Report[]> {
    return this.http.request<Report[]>('/reports', { query: { ...bounds } });
  }

  create(report: Report): Promise<Report> {
    return this.http.request<Report>('/reports', {
      method: 'POST',
      // syncState is client-only; undefined fields are dropped by JSON.stringify.
      body: { ...report, syncState: undefined },
      idempotencyKey: report.id,
    });
  }

  confirm(reportId: string, userId: string): Promise<Report> {
    return this.http.request<Report>(`/reports/${encodeURIComponent(reportId)}/confirmations`, {
      method: 'POST',
      body: { userId },
      idempotencyKey: `${reportId}:${userId}`,
    });
  }
}

// ---------------------------------------------------------------------------
// Mock source: an in-browser stand-in for the backend used in demos and dev.
// ---------------------------------------------------------------------------

const SEED_TILE_DEG = 0.05; // ~5.5 km
const SEED_PER_TILE = 30; // ~1 per km2: enough for several road bands in a 2 km view

/** Small deterministic PRNG so seeded demo data is stable across reloads. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) h = Math.imul(h ^ input.charCodeAt(i), 16777619);
  return h >>> 0;
}

function withinBounds(r: Report, b: Bounds): boolean {
  const { lat, lng } = r.location;
  return lat >= b.minLat && lat <= b.maxLat && lng >= b.minLng && lng <= b.maxLng;
}

interface MockState {
  reports: Record<string, Report>;
  seededTiles: string[];
}

export class MockReportsDataSource implements ReportsDataSource {
  private readonly store = new PersistentCache<MockState>('mock-server', {
    version: 2,
    defaultTtlMs: 30 * 24 * 60 * 60 * 1000,
  });
  private state: MockState;

  constructor(private readonly latencyMs: [number, number] = [250, 600]) {
    this.state = this.store.get('state') ?? { reports: {}, seededTiles: [] };
  }

  async list(bounds: Bounds): Promise<Report[]> {
    await this.delay();
    this.seed(bounds);
    return Object.values(this.state.reports).filter((r) => withinBounds(r, bounds));
  }

  async create(report: Report): Promise<Report> {
    await this.delay();
    const existing = this.state.reports[report.id];
    if (existing) return existing; // idempotent replay
    const saved: Report = { ...report, syncState: undefined };
    this.state.reports[saved.id] = saved;
    this.persist();
    return saved;
  }

  async confirm(reportId: string, userId: string): Promise<Report> {
    await this.delay();
    const report = this.state.reports[reportId];
    if (!report) throw new Error(`Report ${reportId} not found`);
    if (!report.confirmedBy.includes(userId)) {
      const confirmations = report.confirmations + 1;
      this.state.reports[reportId] = {
        ...report,
        confirmations,
        confirmedBy: [...report.confirmedBy, userId],
        status: confirmations >= REPORT_CONFIG.verificationThreshold ? 'verified' : report.status,
      };
      this.persist();
    }
    return this.state.reports[reportId];
  }

  /**
   * Demo only (ROAD-QUALITY-SPEC 8): move seed reports onto roads and add small pothole
   * clusters. Only seed-* ids are touched; extras that already exist are skipped.
   * Returns the reports that changed.
   */
  placeSeedsOnRoads(moves: Array<{ id: string; lat: number; lng: number }>, extras: Report[]): Report[] {
    const changed: Report[] = [];
    for (const m of moves) {
      const r = this.state.reports[m.id];
      if (!r || !m.id.startsWith('seed-')) continue;
      const next = { ...r, location: { ...r.location, lat: m.lat, lng: m.lng } };
      this.state.reports[m.id] = next;
      changed.push(next);
    }
    for (const e of extras) {
      if (!e.id.startsWith('seed-') || this.state.reports[e.id]) continue;
      this.state.reports[e.id] = e;
      changed.push(e);
    }
    if (changed.length) this.persist();
    return changed;
  }

  /** Lazily generate demo reports for each tile the first time it is viewed. */
  private seed(bounds: Bounds): void {
    const rowMin = Math.floor(bounds.minLat / SEED_TILE_DEG);
    const rowMax = Math.floor(bounds.maxLat / SEED_TILE_DEG);
    const colMin = Math.floor(bounds.minLng / SEED_TILE_DEG);
    const colMax = Math.floor(bounds.maxLng / SEED_TILE_DEG);
    const seeded = new Set(this.state.seededTiles);
    let changed = false;

    for (let row = rowMin; row <= rowMax; row++) {
      for (let col = colMin; col <= colMax; col++) {
        const tile = `${row}:${col}`;
        if (seeded.has(tile)) continue;
        seeded.add(tile);
        changed = true;

        const rand = mulberry32(hashString(tile));
        for (let i = 0; i < SEED_PER_TILE; i++) {
          const roll = rand();
          const type: Report['type'] = roll < 0.5 ? 'pothole' : roll < 0.85 ? 'garbage' : 'jam';
          const confirmations = Math.floor(rand() * 9);
          const id = `seed-${tile}-${i}`;
          this.state.reports[id] = {
            id,
            type,
            location: {
              lat: (row + rand()) * SEED_TILE_DEG,
              lng: (col + rand()) * SEED_TILE_DEG,
              accuracy: 10 + Math.round(rand() * 20),
            },
            imageUrl: '',
            imageHash: id,
            status: confirmations >= REPORT_CONFIG.verificationThreshold ? 'verified' : 'unverified',
            confirmations,
            confirmedBy: Array.from({ length: confirmations }, (_, n) => `demo-user-${n}`),
            reportedBy: 'demo-user-0',
            timestamp: Date.now() - Math.floor(rand() * 5 * 24 * 60) * 60_000,
            ward: `Ward ${1 + Math.floor(rand() * 198)}`,
          };
        }
      }
    }

    if (changed) {
      this.state.seededTiles = [...seeded];
      this.persist();
    }
  }

  private persist(): void {
    this.store.set('state', this.state);
  }

  private delay(): Promise<void> {
    const [min, max] = this.latencyMs;
    const ms = min + Math.random() * (max - min);
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
