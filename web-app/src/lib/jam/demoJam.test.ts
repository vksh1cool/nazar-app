import { describe, expect, it } from 'vitest';
import { DEMO_JAM_NOTE, isDemoJam } from './demoJam';

describe('isDemoJam', () => {
  it('matches the jam report the demo writes', () => {
    expect(isDemoJam({ type: 'jam', description: `Detected from 6 riders ${DEMO_JAM_NOTE}.` })).toBe(true);
  });

  it('leaves real jam reports and other types alone', () => {
    expect(isDemoJam({ type: 'jam', description: 'Stuck near the bridge' })).toBe(false);
    expect(isDemoJam({ type: 'jam' })).toBe(false);
    expect(isDemoJam({ type: 'pothole', description: DEMO_JAM_NOTE })).toBe(false);
  });
});
