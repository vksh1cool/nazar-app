// Two-tier cache: fast in-memory L1 in front of a persistent L2.
//
// Reads hit L1 first; an L2 hit is promoted into L1 with its original
// timestamps so freshness is preserved across reloads. Writes go to both.

import type { Cache, CacheEntry } from './types';

export class TieredCache<V> implements Cache<V> {
  constructor(
    private readonly l1: Cache<V>,
    private readonly l2?: Cache<V>,
    private readonly clock: () => number = Date.now
  ) {}

  getEntry(key: string): CacheEntry<V> | undefined {
    const hot = this.l1.getEntry(key);
    if (hot) return hot;

    const cold = this.l2?.getEntry(key);
    if (cold) this.l1.setEntry(key, cold);
    return cold;
  }

  get(key: string): V | undefined {
    const entry = this.getEntry(key);
    if (!entry || entry.expiresAt <= this.clock()) return undefined;
    return entry.value;
  }

  set(key: string, value: V, ttlMs?: number): void {
    this.l1.set(key, value, ttlMs);
    // Mirror the exact entry so both tiers agree on timestamps.
    const entry = this.l1.getEntry(key);
    if (entry) this.l2?.setEntry(key, entry);
  }

  setEntry(key: string, entry: CacheEntry<V>): void {
    this.l1.setEntry(key, entry);
    this.l2?.setEntry(key, entry);
  }

  delete(key: string): void {
    this.l1.delete(key);
    this.l2?.delete(key);
  }

  clear(): void {
    this.l1.clear();
    this.l2?.clear();
  }

  keys(): string[] {
    return [...new Set([...this.l1.keys(), ...(this.l2?.keys() ?? [])])];
  }
}
