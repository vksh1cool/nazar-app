import { describe, expect, it, vi } from 'vitest';
import { locationService } from './location.service';

describe('locationService demo simulation', () => {
  it('hands injected fixes to subscribers and answers one-shot lookups from them', async () => {
    const onFix = vi.fn();
    const off = locationService.subscribe(onFix);
    locationService.setSimulation(true);
    const fix = { lat: 25.31, lng: 83.01, accuracy: 8, timestamp: Date.now(), speedKmh: 30, heading: 90 };
    locationService.injectFix(fix);
    expect(onFix).toHaveBeenCalledWith(fix);
    expect(locationService.isSimulating()).toBe(true);
    await expect(locationService.getCurrentLocation()).resolves.toEqual({ lat: 25.31, lng: 83.01, accuracy: 8 });
    locationService.setSimulation(false);
    expect(locationService.isSimulating()).toBe(false);
    off();
  });
});

describe('locationService jump guard', () => {
  it('holds a teleport back until a second fix agrees', async () => {
    let next = { latitude: 0, longitude: 0, timestamp: 0 };
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: (ok: PositionCallback) =>
          ok({
            coords: { latitude: next.latitude, longitude: next.longitude, accuracy: 10, speed: null, heading: null },
            timestamp: next.timestamp,
          } as unknown as GeolocationPosition),
        watchPosition: () => 1,
        clearWatch: () => undefined,
      },
    });
    const t = Date.now() + 10_000;
    next = { latitude: 25.31, longitude: 83.01, timestamp: t };
    await locationService.getCurrentLocation({ highAccuracy: true });

    // 2 km in one second: not believed yet.
    next = { latitude: 25.328, longitude: 83.01, timestamp: t + 1000 };
    const held = await locationService.getCurrentLocation({ highAccuracy: true });
    expect(held.lat).toBeCloseTo(25.31, 5);

    // A second fix in the same place confirms it.
    next = { latitude: 25.3281, longitude: 83.01, timestamp: t + 2000 };
    const moved = await locationService.getCurrentLocation({ highAccuracy: true });
    expect(moved.lat).toBeCloseTo(25.3281, 5);
  });
});
