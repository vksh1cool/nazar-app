// Reports repository: the single entry point for reading and writing reports.
//
// Reads
//   The world is split into ~5.5 km tiles. Loading an area fetches the 3x3
//   tile neighbourhood around the centre so movement near a tile edge does
//   not miss reports. Results go through a tiered QueryCache:
//     - fresh for 2 minutes (no network at all),
//     - served stale for up to a day while revalidating in the background,
//     - persisted, so a reload or an offline start paints instantly.
//
// Writes (write-ahead outbox)
//   Every mutation is appended to a persisted outbox *before* any network
//   call and applied optimistically to cached areas. The outbox drains in
//   order; transient failures leave it queued for the next `online` event,
//   permanent failures are dropped (and optimistic creates rolled back).
//   Pending mutations are re-applied on top of server refreshes so a
//   background revalidation never makes the user's own edits flicker away.

import type { Bounds, Coordinates, Report } from '../types';
import { type Cache, DAY, MINUTE, MemoryCache, PersistentCache, QueryCache, TieredCache } from '../lib/cache';
import { generateId } from '../utils/helpers';
import { API_BASE_URL, DATA_SOURCE, REPORT_CONFIG } from '../utils/constants';
import { isTransientError } from './api/http';
import { HttpReportsDataSource, MockReportsDataSource, type ReportsDataSource } from './api/reports.source';

export type NewReport = Omit<Report, 'id' | 'timestamp' | 'confirmations' | 'confirmedBy' | 'syncState'> & {
  /** Demo only: reports that arrive already confirmed (the count follows the list). */
  confirmedBy?: string[];
};

export type Mutation =
  | { kind: 'create'; id: string; report: Report }
  | { kind: 'confirm'; id: string; reportId: string; userId: string };

export interface ReportsEvent {
  upserted: Report[];
  removed: string[];
}

const AREA_TILE_DEG = 0.05;

export function areaKeyFor({ lat, lng }: Coordinates): string {
  return `${Math.floor(lat / AREA_TILE_DEG)}:${Math.floor(lng / AREA_TILE_DEG)}`;
}

/** Bounds of the 3x3 tile neighbourhood centred on the area key's tile. */
export function areaBounds(key: string): Bounds {
  const [row, col] = key.split(':').map(Number);
  return {
    minLat: (row - 1) * AREA_TILE_DEG,
    maxLat: (row + 2) * AREA_TILE_DEG,
    minLng: (col - 1) * AREA_TILE_DEG,
    maxLng: (col + 2) * AREA_TILE_DEG,
  };
}

function inBounds({ location: { lat, lng } }: Report, b: Bounds): boolean {
  return lat >= b.minLat && lat <= b.maxLat && lng >= b.minLng && lng <= b.maxLng;
}

function withConfirmation(report: Report, userId: string): Report {
  if (report.confirmedBy.includes(userId)) return report;
  const confirmations = report.confirmations + 1;
  return {
    ...report,
    confirmations,
    confirmedBy: [...report.confirmedBy, userId],
    status:
      report.status === 'unverified' && confirmations >= REPORT_CONFIG.verificationThreshold
        ? 'verified'
        : report.status,
  };
}

function upsert(list: Report[], report: Report): Report[] {
  const index = list.findIndex((r) => r.id === report.id);
  if (index === -1) return [...list, report];
  const next = list.slice();
  next[index] = report;
  return next;
}

export interface ReportsRepositoryOptions {
  areaCache?: Cache<Report[]>;
  outboxStore?: Cache<Mutation[]>;
}

export class ReportsRepository {
  private readonly query: QueryCache<Report[]>;
  private readonly outboxStore: Cache<Mutation[]>;
  private outbox: Mutation[];
  private flushing: Promise<void> | null = null;
  private readonly reportListeners = new Set<(event: ReportsEvent) => void>();
  private readonly outboxListeners = new Set<(pending: number) => void>();

  constructor(
    private readonly source: ReportsDataSource,
    options: ReportsRepositoryOptions = {}
  ) {
    this.query = new QueryCache(
      options.areaCache ??
        new TieredCache(
          new MemoryCache<Report[]>({ maxEntries: 50 }),
          new PersistentCache<Report[]>('reports', { version: 1, defaultTtlMs: DAY })
        ),
      { ttlMs: 2 * MINUTE, staleMs: DAY }
    );
    this.outboxStore =
      options.outboxStore ??
      new PersistentCache<Mutation[]>('outbox', { version: 1, defaultTtlMs: 30 * DAY });
    this.outbox = this.outboxStore.get('queue') ?? [];

    // Background (stale-while-revalidate) refreshes reach the UI through here.
    this.query.subscribe((key, reports) => {
      this.emit({ upserted: this.applyPending(reports, areaBounds(key)), removed: [] });
    });
  }

  get pendingCount(): number {
    return this.outbox.length;
  }

  // ---- reads -------------------------------------------------------------

  async loadArea(center: Coordinates, options: { force?: boolean } = {}): Promise<Report[]> {
    const key = areaKeyFor(center);
    const reports = await this.query.fetch(key, () => this.source.list(areaBounds(key)), options);
    return this.applyPending(reports, areaBounds(key));
  }

  /**
   * Demo only: move seed reports onto roads (mock data source). A no-op on the HTTP source.
   * Clears the area cache so a refresh cannot bring the old positions back.
   */
  placeDemoSeeds(moves: Array<{ id: string; lat: number; lng: number }>, extras: Report[]): void {
    const src = this.source as Partial<{ placeSeedsOnRoads: (m: typeof moves, e: Report[]) => Report[] }>;
    if (typeof src.placeSeedsOnRoads !== 'function') return;
    const changed = src.placeSeedsOnRoads(moves, extras);
    if (!changed.length) return;
    this.query.invalidateAll();
    this.emit({ upserted: changed, removed: [] });
  }

  /** Cached reports for an area (fresh or stale) without touching the network. */
  peekArea(center: Coordinates): Report[] | undefined {
    const key = areaKeyFor(center);
    const cached = this.query.peek(key);
    return cached ? this.applyPending(cached, areaBounds(key)) : undefined;
  }

  // ---- writes ------------------------------------------------------------

  create(input: NewReport): Report {
    const report: Report = {
      ...input,
      id: generateId(),
      timestamp: Date.now(),
      confirmations: input.confirmedBy?.length ?? 0,
      confirmedBy: input.confirmedBy ?? [],
      syncState: 'pending',
    };
    this.enqueue({ kind: 'create', id: report.id, report });
    this.patchCachedAreas(report);
    this.emit({ upserted: [report], removed: [] });
    void this.flush();
    return report;
  }

  /** Returns the optimistic report, or null if the user already confirmed it. */
  confirm(report: Report, userId: string): Report | null {
    // The reporter cannot count toward their own report's verification.
    if (report.confirmedBy.includes(userId) || report.reportedBy === userId) return null;
    const optimistic = withConfirmation(report, userId);
    this.enqueue({ kind: 'confirm', id: generateId(), reportId: report.id, userId });
    this.patchCachedAreas(optimistic);
    this.emit({ upserted: [optimistic], removed: [] });
    void this.flush();
    return optimistic;
  }

  /** Drain the outbox in order. Safe to call repeatedly; runs one drain at a time. */
  flush(): Promise<void> {
    if (!this.flushing) {
      this.flushing = this.drain().finally(() => {
        this.flushing = null;
      });
    }
    return this.flushing;
  }

  // ---- subscriptions -----------------------------------------------------

  subscribe(listener: (event: ReportsEvent) => void): () => void {
    this.reportListeners.add(listener);
    return () => this.reportListeners.delete(listener);
  }

  onOutboxChange(listener: (pending: number) => void): () => void {
    this.outboxListeners.add(listener);
    return () => this.outboxListeners.delete(listener);
  }

  /** Flush when connectivity returns or the tab becomes visible again. */
  startAutoSync(): () => void {
    if (typeof window === 'undefined') return () => undefined;
    const onOnline = () => void this.flush();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void this.flush();
    };
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisible);
    void this.flush();
    return () => {
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }

  // ---- internals ---------------------------------------------------------

  private async drain(): Promise<void> {
    while (this.outbox.length > 0) {
      const mutation = this.outbox[0];
      try {
        const saved =
          mutation.kind === 'create'
            ? await this.source.create(mutation.report)
            : await this.source.confirm(mutation.reportId, mutation.userId);
        this.dequeue(mutation.id);
        const synced = this.applyPending([{ ...saved, syncState: undefined }])[0];
        this.patchCachedAreas(synced);
        this.emit({ upserted: [synced], removed: [] });
      } catch (error) {
        if (isTransientError(error)) return; // stay queued; retried on next flush
        console.error('[reports] dropping mutation after permanent failure', mutation, error);
        this.dequeue(mutation.id);
        if (mutation.kind === 'create') this.rollbackCreate(mutation.report.id);
      }
    }
  }

  /** Overlay queued creates/confirms onto server data. */
  private applyPending(reports: Report[], bounds?: Bounds): Report[] {
    if (this.outbox.length === 0) return reports;
    let result = reports;
    for (const m of this.outbox) {
      if (m.kind === 'create') {
        if ((!bounds || inBounds(m.report, bounds)) && !result.some((r) => r.id === m.report.id)) {
          result = [...result, m.report];
        }
      } else {
        const index = result.findIndex((r) => r.id === m.reportId);
        if (index !== -1) {
          const confirmed = withConfirmation(result[index], m.userId);
          if (confirmed !== result[index]) {
            result = result.slice();
            result[index] = confirmed;
          }
        }
      }
    }
    return result;
  }

  /** Update every cached area containing this report, keeping cache freshness. */
  private patchCachedAreas(report: Report): void {
    for (const key of this.query.keys()) {
      if (inBounds(report, areaBounds(key))) this.query.update(key, (list) => upsert(list, report));
    }
  }

  private rollbackCreate(reportId: string): void {
    for (const key of this.query.keys()) {
      this.query.update(key, (list) => list.filter((r) => r.id !== reportId));
    }
    this.emit({ upserted: [], removed: [reportId] });
  }

  private enqueue(mutation: Mutation): void {
    this.outbox = [...this.outbox, mutation];
    this.persistOutbox();
  }

  private dequeue(id: string): void {
    this.outbox = this.outbox.filter((m) => m.id !== id);
    this.persistOutbox();
  }

  private persistOutbox(): void {
    this.outboxStore.set('queue', this.outbox);
    for (const listener of this.outboxListeners) listener(this.outbox.length);
  }

  private emit(event: ReportsEvent): void {
    for (const listener of this.reportListeners) listener(event);
  }
}

function createDataSource(): ReportsDataSource {
  if (DATA_SOURCE === 'http' && API_BASE_URL) return new HttpReportsDataSource(API_BASE_URL);
  return new MockReportsDataSource();
}

export const reportsRepository = new ReportsRepository(createDataSource());
