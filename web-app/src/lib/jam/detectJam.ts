// Crowd-sourced jam detection: a jam is several riders crawling close together.
// Pure function so the rule can be tested without a map or a timer.

import type { Coordinates } from '../../types';
import { calculateDistance } from '../../utils/geo';

export interface RiderSample extends Coordinates {
  id: string;
  speedKmh: number;
}

export interface JamCluster {
  center: Coordinates;
  riders: number;
  avgSpeedKmh: number;
}

export const JAM_RULE = {
  /** Riders slower than this count as stuck. */
  maxSpeedKmh: 10,
  /** At least this many stuck riders... */
  minRiders: 5,
  /** ...within this distance of one of them. */
  radiusM: 150,
};

export function detectJam(riders: RiderSample[], rule = JAM_RULE): JamCluster | null {
  const slow = riders.filter((r) => r.speedKmh < rule.maxSpeedKmh);
  let best: RiderSample[] | null = null;

  for (const seed of slow) {
    const group = slow.filter((r) => calculateDistance(seed, r) <= rule.radiusM);
    if (group.length >= rule.minRiders && (!best || group.length > best.length)) best = group;
  }
  if (!best) return null;

  const n = best.length;
  return {
    center: {
      lat: best.reduce((sum, r) => sum + r.lat, 0) / n,
      lng: best.reduce((sum, r) => sum + r.lng, 0) / n,
    },
    riders: n,
    avgSpeedKmh: best.reduce((sum, r) => sum + r.speedKmh, 0) / n,
  };
}
