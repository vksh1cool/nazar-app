// Reverse geocoding with a persistent cache in front of a pluggable provider.
//
// Paid providers (Google Geocoding, AWS Location Service) charge per call,
// and a user standing still re-requests the same address repeatedly. Keys
// are coordinates rounded to 4 decimals (~11 m), cached for 7 days across
// reloads, and concurrent lookups for the same spot share one request.

import type { Coordinates } from '../types';
import { DAY, MemoryCache, PersistentCache, QueryCache, TieredCache } from '../lib/cache';

export interface GeocodeProvider {
  reverse(coords: Coordinates): Promise<string>;
}

/** Offline fallback: a readable coordinate string, no network involved. */
export const coordinateProvider: GeocodeProvider = {
  async reverse({ lat, lng }) {
    return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
  },
};

const PRECISION = 4;

export function geocodeKey({ lat, lng }: Coordinates): string {
  return `${lat.toFixed(PRECISION)},${lng.toFixed(PRECISION)}`;
}

class GeocodingService {
  private provider: GeocodeProvider = coordinateProvider;
  private readonly query = new QueryCache<string>(
    new TieredCache(
      new MemoryCache<string>({ maxEntries: 200 }),
      new PersistentCache<string>('geocode', { version: 1 })
    ),
    { ttlMs: 7 * DAY, staleMs: 7 * DAY }
  );

  /** Swap in a real provider (Google, AWS Location) at app start-up. */
  setProvider(provider: GeocodeProvider): void {
    this.provider = provider;
    this.query.invalidateAll();
  }

  async reverse(coords: Coordinates): Promise<string> {
    const key = geocodeKey(coords);
    try {
      return await this.query.fetch(key, () => this.provider.reverse(coords));
    } catch {
      // Never block a report or SOS on geocoding.
      return coordinateProvider.reverse(coords);
    }
  }

  peek(coords: Coordinates): string | undefined {
    return this.query.peek(geocodeKey(coords));
  }
}

export const geocodingService = new GeocodingService();
