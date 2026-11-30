// In-memory LRU cache with per-entry TTL.

import { type Cache, type CacheEntry, type Clock, systemClock, MINUTE } from './types';

export interface MemoryCacheOptions {
  /** Maximum entries kept before the least-recently-used one is evicted. */
  maxEntries?: number;
  /** TTL applied when `set` is called without one. */
  defaultTtlMs?: number;
  clock?: Clock;
}

export class MemoryCache<V> implements Cache<V> {
  private readonly store = new Map<string, CacheEntry<V>>();
  private readonly maxEntries: number;
  private readonly defaultTtlMs: number;
  private readonly clock: Clock;

  constructor(options: MemoryCacheOptions = {}) {
    this.maxEntries = Math.max(1, options.maxEntries ?? 500);
    this.defaultTtlMs = options.defaultTtlMs ?? 5 * MINUTE;
    this.clock = options.clock ?? systemClock;
  }

  get size(): number {
    return this.store.size;
  }

  getEntry(key: string): CacheEntry<V> | undefined {
    const entry = this.store.get(key);
    if (!entry) return undefined;
    // Re-insert to mark as most recently used (Map preserves insertion order).
    this.store.delete(key);
    this.store.set(key, entry);
    return entry;
  }

  get(key: string): V | undefined {
    const entry = this.getEntry(key);
    if (!entry || entry.expiresAt <= this.clock()) return undefined;
    return entry.value;
  }

  set(key: string, value: V, ttlMs: number = this.defaultTtlMs): void {
    const now = this.clock();
    this.setEntry(key, { value, storedAt: now, expiresAt: now + ttlMs });
  }

  setEntry(key: string, entry: CacheEntry<V>): void {
    this.store.delete(key);
    this.store.set(key, entry);
    this.evictOverflow();
  }

  delete(key: string): void {
    this.store.delete(key);
  }

  clear(): void {
    this.store.clear();
  }

  keys(): string[] {
    return [...this.store.keys()];
  }

  /** Remove entries that expired more than `graceMs` ago. */
  prune(graceMs = 0): number {
    const cutoff = this.clock() - graceMs;
    let removed = 0;
    for (const [key, entry] of this.store) {
      if (entry.expiresAt <= cutoff) {
        this.store.delete(key);
        removed++;
      }
    }
    return removed;
  }

  private evictOverflow(): void {
    while (this.store.size > this.maxEntries) {
      const oldest = this.store.keys().next().value;
      if (oldest === undefined) break;
      this.store.delete(oldest);
    }
  }
}
