import { afterEach, describe, expect, it, vi } from 'vitest';
import { calculateDistance } from '../../utils/geo';
import { destination, rideEnds, ridePath, roadPath, sample } from './demoRide';

const GODOWLIA = { lat: 25.3109, lng: 83.0107 };

describe('destination', () => {
  it('moves the given distance', () => {
    const p = destination(GODOWLIA, 90, 500);
    expect(calculateDistance(GODOWLIA, p)).toBeCloseTo(500, -1);
    expect(p.lng).toBeGreaterThan(GODOWLIA.lng);
  });
});

describe('rideEnds', () => {
  it('starts before the target and ends past it, on one line', () => {
    const from = destination(GODOWLIA, 200, 1500);
    const { start, end } = rideEnds(from, GODOWLIA, 500, 80);
    expect(calculateDistance(start, GODOWLIA)).toBeCloseTo(500, -1);
    expect(calculateDistance(end, GODOWLIA)).toBeCloseTo(80, -1);
    expect(calculateDistance(start, end)).toBeCloseTo(580, -1);
  });
});

describe('sample', () => {
  it('spaces points evenly across segments and keeps the end', () => {
    const mid = destination(GODOWLIA, 0, 100);
    const end = destination(mid, 90, 100);
    const pts = sample([GODOWLIA, mid, end], 30);
    expect(pts.length).toBe(8); // 0,30,60,90 | 120,150,180 | end
    for (let i = 1; i < pts.length - 1; i++) {
      expect(calculateDistance(pts[i - 1], pts[i])).toBeLessThan(31);
    }
    expect(pts[0].heading).toBeCloseTo(0, 0);
    expect(pts[pts.length - 1].heading).toBeCloseTo(90, 0);
  });
});

describe('roadPath', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('falls back to a straight line when routing fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const b = destination(GODOWLIA, 0, 300);
    expect(await roadPath(GODOWLIA, b)).toEqual([GODOWLIA, b]);
  });

  it('uses the routed geometry when present', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        json: async () => ({
          routes: [
            {
              geometry: {
                coordinates: [
                  [83.01, 25.31],
                  [83.02, 25.32],
                ],
              },
            },
          ],
        }),
      })
    );
    const path = await roadPath(GODOWLIA, GODOWLIA);
    expect(path).toEqual([
      { lat: 25.31, lng: 83.01 },
      { lat: 25.32, lng: 83.02 },
    ]);
  });
});

describe('ridePath', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('always passes through the hazard and ends past it', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const start = destination(GODOWLIA, 180, 500);
    const path = await ridePath(start, GODOWLIA, 80);
    expect(path).toContainEqual(GODOWLIA);
    expect(calculateDistance(path[path.length - 1], GODOWLIA)).toBeCloseTo(80, -1);
  });

  it('rides straight when the route is a long detour', async () => {
    const start = destination(GODOWLIA, 180, 500);
    const far = destination(GODOWLIA, 90, 3000);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        json: async () => ({
          routes: [{ geometry: { coordinates: [start, far, GODOWLIA].map((p) => [p.lng, p.lat]) } }],
        }),
      })
    );
    const path = await ridePath(start, GODOWLIA, 80);
    expect(path).toHaveLength(3);
    expect(path[0]).toEqual(start);
  });
});
