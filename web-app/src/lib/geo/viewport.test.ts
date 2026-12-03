import { describe, it, expect } from 'vitest';
import { driveZoom, lerpAngle, radiusToZoom, snapRadius, zoomToRadius } from './viewport';

const RADII = [500, 1000, 2000, 5000];

describe('viewport maths', () => {
  it('maps 2 km to a city zoom and larger radii to smaller zoom', () => {
    const z = radiusToZoom(2000, 25.3, 300);
    expect(z).toBeGreaterThan(12);
    expect(z).toBeLessThan(13.5);
    expect(radiusToZoom(5000, 25.3, 300)).toBeLessThan(z);
  });

  it('round-trips radius -> zoom -> radius within 1 %', () => {
    for (const r of RADII) {
      const back = zoomToRadius(radiusToZoom(r, 25.3, 340), 25.3, 340);
      expect(Math.abs(back - r) / r).toBeLessThan(0.01);
    }
  });

  it('snaps on a log scale', () => {
    expect(snapRadius(1400, RADII)).toBe(1000);
    expect(snapRadius(1500, RADII)).toBe(2000);
    expect(snapRadius(90_000, RADII)).toBe(5000);
  });

  it('blends angles the short way round', () => {
    expect(lerpAngle(350, 10, 0.5)).toBeCloseTo(0);
    expect(lerpAngle(10, 350, 0.5)).toBeCloseTo(0);
    expect(lerpAngle(90, 180, 0.5)).toBeCloseTo(135);
  });

  it('picks the drive zoom step by speed', () => {
    const steps = { zoomSlow: 17, zoomMid: 16, zoomFast: 15 };
    expect(driveZoom(10, steps)).toBe(17);
    expect(driveZoom(35, steps)).toBe(16);
    expect(driveZoom(70, steps)).toBe(15);
  });
});
