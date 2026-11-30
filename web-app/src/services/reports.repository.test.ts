import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  ReportsRepository,
  areaBounds,
  areaKeyFor,
  type Mutation,
  type NewReport,
} from './reports.repository';
import type { ReportsDataSource } from './api/reports.source';
import { NetworkError, ApiError } from './api/http';
import { MemoryCache } from '../lib/cache';
import type { Report } from '../types';

const BLR = { lat: 12.9716, lng: 77.5946 };

function makeReport(overrides: Partial<Report> = {}): Report {
  return {
    id: 'r1',
    type: 'pothole',
    location: { ...BLR, accuracy: 10 },
    imageUrl: '',
    imageHash: 'h',
    status: 'unverified',
    confirmations: 0,
    confirmedBy: [],
    reportedBy: 'u0',
    timestamp: 1,
    ...overrides,
  };
}

const newReport: NewReport = {
  type: 'garbage',
  location: { ...BLR, accuracy: 5 },
  imageUrl: '',
  imageHash: 'x',
  status: 'unverified',
  reportedBy: 'me',
};

function fakeSource(initial: Report[] = []) {
  const server = new Map(initial.map((r) => [r.id, r]));
  const source = {
    list: vi.fn(async () => [...server.values()]),
    create: vi.fn(async (r: Report) => {
      server.set(r.id, r);
      return r;
    }),
    confirm: vi.fn(async (id: string, userId: string) => {
      const r = server.get(id)!;
      const next = { ...r, confirmations: r.confirmations + 1, confirmedBy: [...r.confirmedBy, userId] };
      server.set(id, next);
      return next;
    }),
  } satisfies ReportsDataSource;
  return { source, server };
}

function makeRepo(source: ReportsDataSource, outboxStore = new MemoryCache<Mutation[]>()) {
  return new ReportsRepository(source, { areaCache: new MemoryCache<Report[]>(), outboxStore });
}

describe('area tiling', () => {
  it('loads a 3x3 neighbourhood that contains the centre', () => {
    const b = areaBounds(areaKeyFor(BLR));
    expect(BLR.lat).toBeGreaterThan(b.minLat);
    expect(BLR.lat).toBeLessThan(b.maxLat);
    expect(b.maxLat - b.minLat).toBeCloseTo(0.15, 6);
  });
});

describe('ReportsRepository', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('serves repeat area loads from cache', async () => {
    const { source } = fakeSource([makeReport()]);
    const repo = makeRepo(source);

    await repo.loadArea(BLR);
    await repo.loadArea({ lat: BLR.lat + 0.001, lng: BLR.lng }); // same tile
    expect(source.list).toHaveBeenCalledTimes(1);
    expect(repo.peekArea(BLR)).toHaveLength(1);
  });

  it('creates optimistically and syncs through the outbox', async () => {
    const { source, server } = fakeSource();
    const repo = makeRepo(source);
    const events = vi.fn();
    repo.subscribe(events);

    const created = repo.create(newReport);
    expect(created.syncState).toBe('pending');
    expect(events).toHaveBeenCalledWith({ upserted: [created], removed: [] });

    await repo.flush();
    expect(server.has(created.id)).toBe(true);
    expect(repo.pendingCount).toBe(0);
    expect(events.mock.lastCall?.[0].upserted[0].syncState).toBeUndefined();
  });

  it('keeps writes queued on transient failure and replays them later', async () => {
    const { source } = fakeSource();
    source.create.mockRejectedValueOnce(new NetworkError());
    const outbox = new MemoryCache<Mutation[]>();
    const repo = makeRepo(source, outbox);

    repo.create(newReport);
    await repo.flush();
    expect(repo.pendingCount).toBe(1);
    expect(outbox.get('queue')).toHaveLength(1); // survives a reload

    // A fresh repository over the same outbox (i.e. after reload) drains it.
    const reloaded = makeRepo(source, outbox);
    await reloaded.flush();
    expect(reloaded.pendingCount).toBe(0);
    expect(source.create).toHaveBeenCalledTimes(2);
  });

  it('shows queued creates in area results while offline', async () => {
    const { source } = fakeSource();
    source.create.mockRejectedValue(new NetworkError());
    const repo = makeRepo(source);

    const created = repo.create(newReport);
    await repo.flush();
    const area = await repo.loadArea(BLR);
    expect(area.map((r) => r.id)).toContain(created.id);
  });

  it('re-applies pending confirmations over a server refresh', async () => {
    const { source } = fakeSource([makeReport({ confirmations: 2, confirmedBy: ['a', 'b'] })]);
    source.confirm.mockRejectedValue(new NetworkError());
    const repo = makeRepo(source);
    const [report] = await repo.loadArea(BLR);

    const optimistic = repo.confirm(report, 'me');
    expect(optimistic?.confirmations).toBe(3);
    expect(optimistic?.status).toBe('verified');
    await repo.flush();

    const refreshed = await repo.loadArea(BLR, { force: true });
    expect(refreshed[0].confirmations).toBe(3);
    expect(refreshed[0].confirmedBy).toContain('me');
  });

  it('ignores duplicate confirmations from the same user', async () => {
    const { source } = fakeSource([makeReport({ confirmedBy: ['me'], confirmations: 1 })]);
    const repo = makeRepo(source);
    const [report] = await repo.loadArea(BLR);
    expect(repo.confirm(report, 'me')).toBeNull();
    expect(repo.pendingCount).toBe(0);
  });

  it('drops permanently rejected creates and rolls them back', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { source } = fakeSource();
    source.create.mockRejectedValueOnce(new ApiError('bad', 422));
    const repo = makeRepo(source);
    await repo.loadArea(BLR);
    const events = vi.fn();
    repo.subscribe(events);

    const created = repo.create(newReport);
    await repo.flush();

    expect(repo.pendingCount).toBe(0);
    expect(events).toHaveBeenLastCalledWith({ upserted: [], removed: [created.id] });
    expect(repo.peekArea(BLR)?.some((r) => r.id === created.id)).toBe(false);
  });

  it('notifies outbox listeners', async () => {
    const { source } = fakeSource();
    const repo = makeRepo(source);
    const counts: number[] = [];
    repo.onOutboxChange((n) => counts.push(n));

    repo.create(newReport);
    await repo.flush();
    expect(counts).toEqual([1, 0]);
  });
});
