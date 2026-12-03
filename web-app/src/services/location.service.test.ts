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
