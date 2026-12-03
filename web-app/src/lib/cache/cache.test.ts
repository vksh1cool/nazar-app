import { describe, it, expect, vi } from 'vitest';
import { MemoryCache, PersistentCache, TieredCache, QueryCache, type StorageLike } from './index';

function fakeClock(start = 1_000_000) {
  let t = start;
  const clock = () => t;
  clock.advance = (ms: number) => {
    t += ms;
  };
  return clock;
}

class FakeStorage implements StorageLike {
  data = new Map<string, string>();
  quota = Infinity;
  get length() {
    return this.data.size;
  }
  key(i: number) {
    return [...this.data.keys()][i] ?? null;
  }
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    if (!this.data.has(k) && this.data.size >= this.quota) {
      throw new DOMException('full', 'QuotaExceededError');
    }
    this.data.set(k, v);
  }
  removeItem(k: string) {
    this.data.delete(k);
  }
}

describe('MemoryCache', () => {
  it('expires entries after their TTL but keeps them readable as stale', () => {
    const clock = fakeClock();
    const cache = new MemoryCache<string>({ clock });
    cache.set('a', 'x', 100);

    expect(cache.get('a')).toBe('x');
    clock.advance(100);
    expect(cache.get('a')).toBeUndefined();
    expect(cache.getEntry('a')?.value).toBe('x');
  });

  it('evicts the least recently used entry when full', () => {
    const cache = new MemoryCache<number>({ maxEntries: 2 });
    cache.set('a', 1);
    cache.set('b', 2);
    cache.get('a'); // touch a -> b is now LRU
    cache.set('c', 3);

    expect(cache.keys().sort()).toEqual(['a', 'c']);
  });

  it('prunes expired entries', () => {
    const clock = fakeClock();
    const cache = new MemoryCache<number>({ clock });
    cache.set('a', 1, 10);
    cache.set('b', 2, 1000);
    clock.advance(50);

    expect(cache.prune()).toBe(1);
    expect(cache.keys()).toEqual(['b']);
  });
});

describe('PersistentCache', () => {
  it('round-trips values through storage', () => {
    const storage = new FakeStorage();
    const clock = fakeClock();
    new PersistentCache<{ n: number }>('t', { storage, clock }).set('k', { n: 1 }, 1000);

    const reopened = new PersistentCache<{ n: number }>('t', { storage, clock });
    expect(reopened.get('k')).toEqual({ n: 1 });
  });

  it('purges entries written by other schema versions', () => {
    const storage = new FakeStorage();
    new PersistentCache('t', { storage, version: 1 }).set('k', 1);
    new PersistentCache('other', { storage }).set('k', 1);

    const v2 = new PersistentCache('t', { storage, version: 2 });
    expect(v2.get('k')).toBeUndefined();
    expect([...storage.data.keys()]).toEqual(['nazar:other:v1:k']);
  });

  it('treats corrupt JSON as a miss and removes it', () => {
    const storage = new FakeStorage();
    storage.data.set('nazar:t:v1:k', '{not json');
    const cache = new PersistentCache('t', { storage });

    expect(cache.get('k')).toBeUndefined();
    expect(storage.data.size).toBe(0);
  });

  it('evicts oldest entries and retries when quota is exceeded', () => {
    const storage = new FakeStorage();
    storage.quota = 2;
    const clock = fakeClock();
    const cache = new PersistentCache<number>('t', { storage, clock });

    cache.set('old', 1);
    clock.advance(1);
    cache.set('mid', 2);
    clock.advance(1);
    cache.set('new', 3);

    expect(cache.keys().sort()).toEqual(['mid', 'new']);
  });

  it('frees disposable area copies before touching a single-key store, and never deletes the key being written', () => {
    const storage = new FakeStorage();
    storage.quota = 3;
    const clock = fakeClock();
    const areas = new PersistentCache<number>('reports', { storage, clock });
    const server = new PersistentCache<number>('mock-server', { storage, clock });

    server.set('state', 1);
    areas.set('a', 1);
    areas.set('b', 2);
    server.set('extra', 2); // storage full: the area copies go, the server state stays

    expect(server.get('state')).toBe(1);
    expect(server.get('extra')).toBe(2);
    expect(areas.keys()).toEqual([]);
  });

  it('is a safe no-op when storage is unavailable', () => {
    const cache = new PersistentCache<number>('t', { storage: null });
    cache.set('k', 1);
    expect(cache.get('k')).toBeUndefined();
    expect(cache.isAvailable).toBe(false);
  });
});

describe('TieredCache', () => {
  it('promotes L2 hits into L1 with original timestamps', () => {
    const clock = fakeClock();
    const storage = new FakeStorage();
    new PersistentCache<number>('t', { storage, clock }).set('k', 7, 500);
    clock.advance(100);

    const l1 = new MemoryCache<number>({ clock });
    const tiered = new TieredCache(l1, new PersistentCache<number>('t', { storage, clock }), clock);

    expect(tiered.get('k')).toBe(7);
    expect(l1.getEntry('k')?.expiresAt).toBe(1_000_000 + 500);
  });
});

describe('QueryCache', () => {
  it('de-duplicates concurrent fetches for the same key', async () => {
    const q = new QueryCache<number>(new MemoryCache(), { ttlMs: 1000 });
    const fetcher = vi.fn(async () => 42);

    const [a, b] = await Promise.all([q.fetch('k', fetcher), q.fetch('k', fetcher)]);
    expect([a, b]).toEqual([42, 42]);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('serves fresh values without calling the fetcher', async () => {
    const q = new QueryCache<number>(new MemoryCache(), { ttlMs: 1000 });
    await q.fetch('k', async () => 1);
    const fetcher = vi.fn(async () => 2);

    expect(await q.fetch('k', fetcher)).toBe(1);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('serves stale values and revalidates in the background', async () => {
    const clock = fakeClock();
    const q = new QueryCache<number>(new MemoryCache({ clock }), { ttlMs: 100, staleMs: 1000, clock });
    await q.fetch('k', async () => 1);
    clock.advance(200);

    const listener = vi.fn();
    q.subscribe(listener);
    const result = await q.fetch('k', async () => 2);

    expect(result).toBe(1);
    await vi.waitFor(() => expect(listener).toHaveBeenCalledWith('k', 2));
    expect(q.peek('k')).toBe(2);
  });

  it('awaits the fetcher once a value is beyond the stale window', async () => {
    const clock = fakeClock();
    const q = new QueryCache<number>(new MemoryCache({ clock }), { ttlMs: 100, staleMs: 100, clock });
    await q.fetch('k', async () => 1);
    clock.advance(500);

    expect(await q.fetch('k', async () => 2)).toBe(2);
  });

  it('keeps the previous value when a fetch fails', async () => {
    const clock = fakeClock();
    const q = new QueryCache<number>(new MemoryCache({ clock }), { ttlMs: 100, clock });
    await q.fetch('k', async () => 1);
    clock.advance(200);

    await expect(
      q.fetch('k', async () => {
        throw new Error('offline');
      })
    ).rejects.toThrow('offline');
    expect(q.peek('k')).toBe(1);
    expect(q.isInflight('k')).toBe(false);
  });
});
