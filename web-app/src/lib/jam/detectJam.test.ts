import { describe, it, expect } from 'vitest';
import { detectJam, type RiderSample } from './detectJam';

const BASE = { lat: 25.3176, lng: 82.9739 };
const M_PER_DEG = 111_320;

function rider(i: number, northM: number, speedKmh: number): RiderSample {
  return { id: `r${i}`, lat: BASE.lat + northM / M_PER_DEG, lng: BASE.lng, speedKmh };
}

describe('detectJam', () => {
  it('flags five or more slow riders close together', () => {
    const riders = [0, 20, 40, 60, 80].map((m, i) => rider(i, m, 4));
    const jam = detectJam(riders);
    expect(jam).not.toBeNull();
    expect(jam?.riders).toBe(5);
    expect(jam?.avgSpeedKmh).toBe(4);
    expect(jam?.center.lat).toBeCloseTo(BASE.lat + 40 / M_PER_DEG, 6);
  });

  it('ignores riders moving at normal speed', () => {
    const riders = [0, 20, 40, 60, 80].map((m, i) => rider(i, m, 30));
    expect(detectJam(riders)).toBeNull();
  });

  it('ignores slow riders who are spread out', () => {
    const riders = [0, 400, 800, 1200, 1600].map((m, i) => rider(i, m, 3));
    expect(detectJam(riders)).toBeNull();
  });

  it('needs the minimum number of riders', () => {
    const riders = [0, 20, 40, 60].map((m, i) => rider(i, m, 2));
    expect(detectJam(riders)).toBeNull();
  });
});
