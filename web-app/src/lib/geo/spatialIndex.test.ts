import { describe, it, expect } from 'vitest';
import { SpatialIndex, type SpatialItem } from './spatialIndex';
import { calculateDistance } from '../../utils/geo';
import { geocodeKey } from '../../services/geocoding.service';

const BLR = { lat: 12.9716, lng: 77.5946 };

/** Offset a point by metres north/east (small-distance approximation). */
function offset(origin: { lat: number; lng: number }, north: number, east: number) {
  const dLat = north / 111_320;
  const dLng = east / (111_320 * Math.cos((origin.lat * Math.PI) / 180));
  return { lat: origin.lat + dLat, lng: origin.lng + dLng };
}

describe('SpatialIndex', () => {
  it('returns only items inside the radius, nearest first', () => {
    const index = new SpatialIndex<SpatialItem>(100);
    index.insert({ id: 'near', location: offset(BLR, 50, 0) });
    index.insert({ id: 'mid', location: offset(BLR, 0, 150) });
    index.insert({ id: 'far', location: offset(BLR, 1000, 1000) });

    const hits = index.queryRadius(BLR, 200);
    expect(hits.map((h) => h.item.id)).toEqual(['near', 'mid']);
    expect(hits[0].distance).toBeCloseTo(50, 0);
  });

  it('matches a brute-force scan on random data', () => {
    const index = new SpatialIndex<SpatialItem>(250);
    const items: SpatialItem[] = Array.from({ length: 500 }, (_, i) => ({
      id: String(i),
      location: offset(BLR, (Math.sin(i * 12.9898) * 3000) | 0, (Math.cos(i * 78.233) * 3000) | 0),
    }));
    index.rebuild(items);

    for (const radius of [50, 300, 1200]) {
      const expected = items
        .filter((it) => calculateDistance(BLR, it.location) <= radius)
        .map((it) => it.id)
        .sort();
      const actual = index
        .queryRadius(BLR, radius)
        .map((h) => h.item.id)
        .sort();
      expect(actual).toEqual(expected);
    }
  });

  it('moves items between cells on re-insert and supports removal', () => {
    const index = new SpatialIndex<SpatialItem>(100);
    index.insert({ id: 'a', location: offset(BLR, 5000, 0) });
    expect(index.queryRadius(BLR, 100)).toHaveLength(0);

    index.insert({ id: 'a', location: BLR });
    expect(index.size).toBe(1);
    expect(index.queryRadius(BLR, 100)).toHaveLength(1);

    expect(index.remove('a')).toBe(true);
    expect(index.queryRadius(BLR, 100)).toHaveLength(0);
  });

  it('applies an optional filter', () => {
    const index = new SpatialIndex<SpatialItem & { ok: boolean }>();
    index.insert({ id: 'x', location: BLR, ok: false });
    index.insert({ id: 'y', location: BLR, ok: true });
    expect(index.queryRadius(BLR, 10, (i) => i.ok).map((h) => h.item.id)).toEqual(['y']);
  });
});

describe('geocodeKey', () => {
  it('buckets nearby coordinates (~11 m) into the same key', () => {
    expect(geocodeKey({ lat: 12.97161, lng: 77.59461 })).toBe(geocodeKey({ lat: 12.97164, lng: 77.59458 }));
    expect(geocodeKey(BLR)).not.toBe(geocodeKey(offset(BLR, 100, 0)));
  });
});
