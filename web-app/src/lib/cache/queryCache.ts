// Query cache: stale-while-revalidate + in-flight request de-duplication.
//
//   fresh  (now < expiresAt)            -> return cached value, no network
//   stale  (now < expiresAt + staleMs)  -> return cached value, refresh in background
//   miss / expired beyond stale window  -> await the fetcher
//
// Concurrent calls for the same key share a single fetcher promise, and a
// failed fetch never overwrites a good cached value.

import type { Cache, Clock } from './types';
import { systemClock } from './types';

export interface QueryCacheOptions {
  /** How long a value is fresh. */
  ttlMs: number;
  /** Extra window during which a stale value is served while revalidating. */
  staleMs?: number;
  clock?: Clock;
}

export interface FetchOptions {
  /** Skip the cache and always hit the fetcher. */
  force?: boolean;
}

export type QueryListener<V> = (key: string, value: V) => void;

export class QueryCache<V> {
  private readonly inflight = new Map<string, Promise<V>>();
  private readonly listeners = new Set<QueryListener<V>>();
  private readonly ttlMs: number;
  private readonly staleMs: number;
  private readonly clock: Clock;

  constructor(
    private readonly cache: Cache<V>,
    options: QueryCacheOptions
  ) {
    this.ttlMs = options.ttlMs;
    this.staleMs = options.staleMs ?? 0;
    this.clock = options.clock ?? systemClock;
  }

  async fetch(key: string, fetcher: () => Promise<V>, options: FetchOptions = {}): Promise<V> {
    if (!options.force) {
      const entry = this.cache.getEntry(key);
      if (entry) {
        const now = this.clock();
        if (now < entry.expiresAt) return entry.value;
        if (now < entry.expiresAt + this.staleMs) {
          // Serve stale immediately; background errors are swallowed because
          // the caller already has usable data.
          this.revalidate(key, fetcher).catch(() => undefined);
          return entry.value;
        }
      }
    }
    return this.revalidate(key, fetcher);
  }

  /** Run the fetcher (de-duplicated) and store the result. */
  revalidate(key: string, fetcher: () => Promise<V>): Promise<V> {
    const pending = this.inflight.get(key);
    if (pending) return pending;

    const request = (async () => {
      try {
        const value = await fetcher();
        this.cache.set(key, value, this.ttlMs);
        this.emit(key, value);
        return value;
      } finally {
        this.inflight.delete(key);
      }
    })();

    this.inflight.set(key, request);
    return request;
  }

  /** Read whatever is cached (fresh or stale) without fetching. */
  peek(key: string): V | undefined {
    return this.cache.getEntry(key)?.value;
  }

  /** Write a value directly, e.g. after an optimistic mutation. */
  prime(key: string, value: V): void {
    this.cache.set(key, value, this.ttlMs);
    this.emit(key, value);
  }

  /**
   * Patch a cached value in place, keeping its original timestamps so a local
   * optimistic edit does not masquerade as fresh server data. Returns false
   * when nothing is cached for `key`.
   */
  update(key: string, updater: (previous: V) => V): boolean {
    const entry = this.cache.getEntry(key);
    if (!entry) return false;
    this.cache.setEntry(key, { ...entry, value: updater(entry.value) });
    return true;
  }

  /** Keys currently held by the underlying cache. */
  keys(): string[] {
    return this.cache.keys();
  }

  invalidate(key: string): void {
    this.cache.delete(key);
  }

  invalidateAll(): void {
    this.cache.clear();
  }

  isInflight(key: string): boolean {
    return this.inflight.has(key);
  }

  subscribe(listener: QueryListener<V>): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(key: string, value: V): void {
    for (const listener of this.listeners) {
      try {
        listener(key, value);
      } catch (error) {
        console.error('[QueryCache] listener failed', error);
      }
    }
  }
}
