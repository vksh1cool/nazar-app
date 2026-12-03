// ROAD-QUALITY-SPEC 8: demo seeds move onto roads and grow small clusters.
import { describe, expect, it } from 'vitest';
import type { Report } from '../../types';
import { planSeedMoves } from './demoSeeds';
import { distM, nearestOnLine, type LngLat, type RoadPiece } from './roadQuality';

const LAT = 25.3109;
const LNG = 83.0107;
const M_LAT = 110_540;
const M_LNG = 111_320 * Math.cos((LAT * Math.PI) / 180);
const line: LngLat[] = [
  [LNG, LAT],
  [LNG + 1000 / M_LNG, LAT],
];
const road: RoadPiece = { wayId: 1, cls: 'minor', surface: null, coords: line };
const now = Date.UTC(2026, 11, 3);

function seed(id: string, northM: number, type: Report['type'] = 'pothole'): Report {
  return {
    id, type, location: { lat: LAT + northM / M_LAT, lng: LNG + 500 / M_LNG, accuracy: 15 },
    imageUrl: '', imageHash: id, status: 'verified', confirmations: 3, confirmedBy: [],
    reportedBy: 'demo-user-0', timestamp: now, ward: 'Ward 7',
  };
}

describe('planSeedMoves', () => {
  it('moves an off-road seed onto the nearest road within 300 m', () => {
    const { moves } = planSeedMoves([seed('seed-a-1', 120)], [road], now);
    expect(moves).toHaveLength(1);
    expect(nearestOnLine([moves[0].lng, moves[0].lat], line).d).toBeLessThan(0.5);
  });

  it('leaves seeds with no road within 300 m, on-road seeds and non-seeds alone', () => {
    const r = planSeedMoves([seed('seed-a-2', 400), seed('seed-a-3', 5), seed('user-1', 120)], [road], now);
    expect(r.moves).toHaveLength(0);
    expect(r.done).toEqual(['seed-a-2', 'seed-a-3']);
  });

  it('every pothole seed gets 0-4 siblings 60 m apart on the same road', () => {
    const ids = Array.from({ length: 30 }, (_, i) => `seed-t-${i}`);
    const { extras } = planSeedMoves(ids.map((id) => seed(id, 50)), [road], now);
    const parents = ids;
    const sizes = parents.map((p) => extras.filter((e) => e.id.startsWith(`${p}-s`)).length);
    expect(Math.max(...sizes)).toBeGreaterThanOrEqual(3); // some clusters make Poor or Very poor
    expect(sizes.some((n) => n === 0)).toBe(true); // some potholes stay single (Good)
    for (const p of parents) {
      const kids = extras.filter((e) => e.id.startsWith(`${p}-s`));
      expect(kids.length).toBeLessThanOrEqual(4);
      if (!kids.length) continue;
      for (const k of kids) {
        expect(k.description).toBe('Demo data');
        expect(nearestOnLine([k.location.lng, k.location.lat], line).d).toBeLessThan(0.5);
      }
      const a: LngLat = [kids[0].location.lng, kids[0].location.lat];
      expect(Math.abs(distM(a, [LNG + 500 / M_LNG, LAT]) - 60)).toBeLessThan(1);
    }
    expect(extras.every((e) => parents.some((p) => e.id.startsWith(p)))).toBe(true);
  });
});
