// Shared contracts for the cache layer.

export interface CacheEntry<V> {
  value: V;
  /** Epoch ms when the value was written. */
  storedAt: number;
  /** Epoch ms after which the value is considered stale. */
  expiresAt: number;
}

/**
 * Minimal key/value cache contract implemented by every tier.
 *
 * `getEntry` returns the raw entry even when it is stale so callers
 * (e.g. stale-while-revalidate) can decide what to do with it.
 * `get` only returns fresh values.
 */
export interface Cache<V> {
  getEntry(key: string): CacheEntry<V> | undefined;
  get(key: string): V | undefined;
  set(key: string, value: V, ttlMs?: number): void;
  setEntry(key: string, entry: CacheEntry<V>): void;
  delete(key: string): void;
  clear(): void;
  keys(): string[];
}

export type Clock = () => number;

export const systemClock: Clock = () => Date.now();

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;
