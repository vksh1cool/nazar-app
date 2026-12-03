// Location service: a single shared GPS watcher with caching.
//
// - One `watchPosition` is shared by every subscriber and stopped when the
//   last one unsubscribes (previously a second caller silently killed the
//   first caller's watch).
// - Concurrent one-shot lookups are de-duplicated.
// - The last fix is persisted so the map can centre instantly on reload,
//   with writes throttled to avoid hammering localStorage on every tick.
// - Speed and heading fall back to values derived from consecutive fixes
//   when the device does not report them (common on desktop and iOS).

import type { Coordinates, Location, LocationFix } from '../types';
import { calculateBearing, calculateDistance } from '../utils/geo';
import { DAY, PersistentCache } from '../lib/cache';
import { geocodingService } from './geocoding.service';

type FixListener = (fix: LocationFix) => void;
type ErrorListener = (error: Error) => void;

interface Subscriber {
  onFix: FixListener;
  onError?: ErrorListener;
}

export interface CurrentLocationOptions {
  highAccuracy?: boolean;
  /** Resolve a human-readable address (cached). Off by default for speed. */
  withAddress?: boolean;
}

const PERSIST_MIN_DISTANCE_M = 50;
const PERSIST_MIN_INTERVAL_MS = 60_000;
const HEADING_MIN_MOVEMENT_M = 5;
const REPLAY_MAX_AGE_MS = 10_000;
/** Faster than this between two fixes is a GPS jump, not a real ride. */
const MAX_PLAUSIBLE_KMH = 150;
/** Fixes coarser than this do not drive voice alerts (Wi-Fi or cell positions). */
export const MAX_ALERT_ACCURACY_M = 50;

class LocationService {
  private watchId: number | null = null;
  private readonly subscribers = new Set<Subscriber>();
  private lastFix: LocationFix | null = null;
  private lastPersisted: LocationFix | null = null;
  /** A far-away fix waiting for a second one to agree before it is believed. */
  private pendingJump: Coordinates | null = null;
  private readonly pending = new Map<boolean, Promise<LocationFix>>();
  /** Demo ride: real GPS is ignored and fixes come from injectFix(). */
  private simulating = false;
  private readonly lastKnown = new PersistentCache<Coordinates & { at?: number }>('location', {
    version: 1,
    defaultTtlMs: DAY,
  });

  isSupported(): boolean {
    return typeof navigator !== 'undefined' && 'geolocation' in navigator;
  }

  async requestPermission(): Promise<boolean> {
    try {
      const result = await navigator.permissions.query({ name: 'geolocation' });
      return result.state === 'granted' || result.state === 'prompt';
    } catch {
      return new Promise((resolve) => {
        navigator.geolocation.getCurrentPosition(
          () => resolve(true),
          () => resolve(false)
        );
      });
    }
  }

  /** Last fix from this session, else the persisted one from a previous visit. `at` is when it was taken. */
  getCachedLocation(): (Coordinates & { at?: number }) | null {
    if (this.lastFix) return { lat: this.lastFix.lat, lng: this.lastFix.lng, at: this.lastFix.timestamp };
    return this.lastKnown.get('last') ?? null;
  }

  getLastFix(): LocationFix | null {
    return this.lastFix;
  }

  /** Demo only: ignore real GPS and accept injected fixes instead. */
  setSimulation(on: boolean): void {
    this.simulating = on;
  }

  isSimulating(): boolean {
    return this.simulating;
  }

  /** Demo only: hand a simulated fix to every subscriber (not persisted). */
  injectFix(fix: LocationFix): void {
    this.lastFix = fix;
    for (const s of this.subscribers) s.onFix(fix);
  }

  /** One-shot position lookup. Concurrent calls share a single request. */
  async getCurrentLocation(options: CurrentLocationOptions = {}): Promise<Location> {
    const highAccuracy = options.highAccuracy ?? false;
    const fix = await this.requestFix(highAccuracy);
    const location: Location = { lat: fix.lat, lng: fix.lng, accuracy: fix.accuracy };
    if (options.withAddress) location.address = await geocodingService.reverse(location);
    return location;
  }

  /**
   * Subscribe to continuous updates. Returns an unsubscribe function.
   * A recent fix is replayed immediately so new subscribers render at once.
   */
  subscribe(onFix: FixListener, onError?: ErrorListener): () => void {
    const subscriber: Subscriber = { onFix, onError };
    this.subscribers.add(subscriber);

    if (this.lastFix && Date.now() - this.lastFix.timestamp < REPLAY_MAX_AGE_MS) {
      onFix(this.lastFix);
    }
    this.ensureWatching();

    return () => {
      this.subscribers.delete(subscriber);
      if (this.subscribers.size === 0) this.stopWatching();
    };
  }

  isAccuracyAcceptable(accuracy: number): boolean {
    return accuracy <= MAX_ALERT_ACCURACY_M;
  }

  private requestFix(highAccuracy: boolean): Promise<LocationFix> {
    if (this.simulating && this.lastFix) return Promise.resolve(this.lastFix);
    const inflight = this.pending.get(highAccuracy);
    if (inflight) return inflight;

    const request = new Promise<LocationFix>((resolve, reject) => {
      if (!this.isSupported()) {
        reject(new Error('Geolocation not supported'));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (position) => resolve(this.record(position)),
        (error) => reject(new Error(this.getErrorMessage(error.code))),
        { enableHighAccuracy: highAccuracy, timeout: 30_000, maximumAge: 10_000 }
      );
    }).finally(() => this.pending.delete(highAccuracy));

    this.pending.set(highAccuracy, request);
    return request;
  }

  private ensureWatching(): void {
    if (this.watchId !== null || !this.isSupported()) return;

    this.watchId = navigator.geolocation.watchPosition(
      (position) => {
        if (this.simulating) return;
        const fix = this.record(position);
        for (const s of this.subscribers) s.onFix(fix);
      },
      (error) => {
        if (this.simulating) return;
        const err = new Error(this.getErrorMessage(error.code));
        for (const s of this.subscribers) s.onError?.(err);
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 5_000 }
    );
  }

  private stopWatching(): void {
    if (this.watchId !== null) {
      navigator.geolocation.clearWatch(this.watchId);
      this.watchId = null;
    }
  }

  private record(position: GeolocationPosition): LocationFix {
    const { latitude, longitude, accuracy, speed, heading } = position.coords;
    const prev = this.lastFix;
    const here = { lat: latitude, lng: longitude };
    const moved = prev ? calculateDistance(prev, here) : 0;
    const dtSeconds = prev ? (position.timestamp - prev.timestamp) / 1000 : 0;

    // A teleport (Wi-Fi fix swap, GPS glitch) is held back until a second fix agrees,
    // so Drive Mode never alerts for a place the rider is not at.
    const impliedKmh = prev && dtSeconds > 0 ? (moved / dtSeconds) * 3.6 : 0;
    if (prev && impliedKmh > MAX_PLAUSIBLE_KMH && moved > prev.accuracy + accuracy) {
      const agrees = this.pendingJump && calculateDistance(this.pendingJump, here) <= Math.max(50, accuracy);
      if (!agrees) {
        this.pendingJump = here;
        return { ...prev, accuracy, timestamp: position.timestamp, jump: true };
      }
    }
    const confirmedJump = this.pendingJump !== null && impliedKmh > MAX_PLAUSIBLE_KMH;
    this.pendingJump = null;

    let speedKmh: number | null = null;
    if (typeof speed === 'number' && Number.isFinite(speed) && speed >= 0) {
      speedKmh = speed * 3.6;
    } else if (prev && dtSeconds > 0) {
      // Ignore movement within GPS noise so a parked phone does not "drive".
      speedKmh = moved < Math.min(accuracy, 20) ? 0 : (moved / dtSeconds) * 3.6;
    }
    // A jump between two fixes is not a speed: keep the previous reading.
    if (speedKmh !== null && speedKmh > MAX_PLAUSIBLE_KMH) speedKmh = prev?.speedKmh ?? null;

    let derivedHeading: number | null = prev?.heading ?? null;
    if (typeof heading === 'number' && Number.isFinite(heading)) {
      derivedHeading = heading;
    } else if (prev && moved >= HEADING_MIN_MOVEMENT_M && !confirmedJump) {
      derivedHeading = calculateBearing(prev, here);
    }

    const fix: LocationFix = {
      ...here,
      accuracy,
      timestamp: position.timestamp,
      speedKmh: speedKmh === null ? null : Math.round(speedKmh * 10) / 10,
      heading: derivedHeading,
    };

    this.lastFix = fix;
    this.maybePersist(fix);
    return fix;
  }

  private maybePersist(fix: LocationFix): void {
    const last = this.lastPersisted;
    if (
      last &&
      fix.timestamp - last.timestamp < PERSIST_MIN_INTERVAL_MS &&
      calculateDistance(last, fix) < PERSIST_MIN_DISTANCE_M
    ) {
      return;
    }
    this.lastKnown.set('last', { lat: fix.lat, lng: fix.lng, at: fix.timestamp });
    this.lastPersisted = fix;
  }

  private getErrorMessage(code: number): string {
    switch (code) {
      case 1:
        return 'Location permission denied';
      case 2:
        return 'Location unavailable';
      case 3:
        return 'Location request timed out';
      default:
        return 'Unknown location error';
    }
  }
}

export const locationService = new LocationService();
