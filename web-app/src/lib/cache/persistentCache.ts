// Storage-backed cache (localStorage by default) that survives reloads.
//
// Keys are namespaced and versioned: `nazar:<namespace>:v<version>:<key>`.
// Bumping `version` invalidates everything previously written for the
// namespace, and stale versions are purged on construction.

import { type Cache, type CacheEntry, type Clock, systemClock, HOUR } from './types';

/** The subset of the Web Storage API the cache relies on. */
export interface StorageLike {
  readonly length: number;
  key(index: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface PersistentCacheOptions {
  /** Defaults to `window.localStorage` when available, else a no-op. */
  storage?: StorageLike | null;
  defaultTtlMs?: number;
  /** Bump when the shape of cached values changes. */
  version?: number;
  clock?: Clock;
}

const ROOT_PREFIX = 'nazar:';

/** Namespaces that only hold copies (area lists, place names): evicted first when storage is full. */
const DISPOSABLE_NAMESPACES = ['reports', 'geocode'];

/**
 * Resolve localStorage defensively: it can be missing (SSR, workers) or throw
 * on access (Safari private mode, storage disabled by policy).
 */
export function resolveDefaultStorage(): StorageLike | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const probe = `${ROOT_PREFIX}__probe__`;
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    return null;
  }
}

export class PersistentCache<V> implements Cache<V> {
  private readonly storage: StorageLike | null;
  private readonly namespacePrefix: string;
  private readonly prefix: string;
  private readonly defaultTtlMs: number;
  private readonly clock: Clock;

  constructor(namespace: string, options: PersistentCacheOptions = {}) {
    this.storage = options.storage === undefined ? resolveDefaultStorage() : options.storage;
    this.namespacePrefix = `${ROOT_PREFIX}${namespace}:`;
    this.prefix = `${this.namespacePrefix}v${options.version ?? 1}:`;
    this.defaultTtlMs = options.defaultTtlMs ?? HOUR;
    this.clock = options.clock ?? systemClock;
    this.purgeOtherVersions();
  }

  get isAvailable(): boolean {
    return this.storage !== null;
  }

  getEntry(key: string): CacheEntry<V> | undefined {
    if (!this.storage) return undefined;
    try {
      const raw = this.storage.getItem(this.prefix + key);
      if (!raw) return undefined;
      const parsed = JSON.parse(raw) as CacheEntry<V>;
      if (typeof parsed?.expiresAt !== 'number' || typeof parsed?.storedAt !== 'number') {
        this.delete(key);
        return undefined;
      }
      return parsed;
    } catch {
      // Corrupt JSON or storage access error: treat as a miss.
      this.delete(key);
      return undefined;
    }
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
    if (!this.storage) return;
    let raw: string;
    try {
      raw = JSON.stringify(entry);
    } catch {
      return; // Value is not serialisable; skip persistence.
    }

    const fullKey = this.prefix + key;
    try {
      this.storage.setItem(fullKey, raw);
    } catch {
      // Most likely QuotaExceededError: drop expired + oldest entries and retry once.
      this.evictForSpace(fullKey);
      try {
        this.storage.setItem(fullKey, raw);
      } catch {
        // Give up silently; the memory tier still serves this session.
      }
    }
  }

  delete(key: string): void {
    try {
      this.storage?.removeItem(this.prefix + key);
    } catch {
      /* ignore */
    }
  }

  clear(): void {
    for (const key of this.rawKeys(this.namespacePrefix)) this.removeRaw(key);
  }

  keys(): string[] {
    return this.rawKeys(this.prefix).map((k) => k.slice(this.prefix.length));
  }

  private rawKeys(prefix: string): string[] {
    if (!this.storage) return [];
    const out: string[] = [];
    try {
      for (let i = 0; i < this.storage.length; i++) {
        const k = this.storage.key(i);
        if (k && k.startsWith(prefix)) out.push(k);
      }
    } catch {
      /* ignore */
    }
    return out;
  }

  private removeRaw(fullKey: string): void {
    try {
      this.storage?.removeItem(fullKey);
    } catch {
      /* ignore */
    }
  }

  private purgeOtherVersions(): void {
    for (const key of this.rawKeys(this.namespacePrefix)) {
      if (!key.startsWith(this.prefix)) this.removeRaw(key);
    }
  }

  /**
   * Free space for `keepFullKey`: first the disposable namespaces (copies that can be
   * refetched), then expired entries here, then the oldest half of the rest. The key
   * being written is never deleted, so a single-key namespace (the mock server's state,
   * the outbox) cannot wipe itself.
   */
  private evictForSpace(keepFullKey: string): void {
    for (const ns of DISPOSABLE_NAMESPACES) {
      for (const raw of this.rawKeys(`${ROOT_PREFIX}${ns}:`)) {
        if (raw !== keepFullKey) this.removeRaw(raw);
      }
    }

    const now = this.clock();
    const live: Array<{ key: string; storedAt: number }> = [];

    for (const key of this.keys()) {
      if (this.prefix + key === keepFullKey) continue;
      const entry = this.getEntry(key);
      if (!entry) continue;
      if (entry.expiresAt <= now) this.delete(key);
      else live.push({ key, storedAt: entry.storedAt });
    }

    live.sort((a, b) => a.storedAt - b.storedAt);
    for (const { key } of live.slice(0, Math.ceil(live.length / 2))) this.delete(key);
  }
}
