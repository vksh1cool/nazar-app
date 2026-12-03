import { describe, expect, it } from 'vitest';
import { isLowEnd, resolveLite, type Nav } from './lite';

const nav = (n: Partial<Nav> = {}): Nav => ({ hardwareConcurrency: 8, deviceMemory: 4, ...n });

describe('isLowEnd', () => {
  it('4 GB and 8 cores with WebGL is not low end', () => expect(isLowEnd(nav(), true)).toBe(false));
  it('2 GB memory is low end', () => expect(isLowEnd(nav({ deviceMemory: 2 }), true)).toBe(true));
  it('4 cores is low end', () => expect(isLowEnd(nav({ hardwareConcurrency: 4 }), true)).toBe(true));
  it('Save-Data is low end', () => expect(isLowEnd(nav({ connection: { saveData: true } }), true)).toBe(true));
  it('slow-2g is low end', () => expect(isLowEnd(nav({ connection: { effectiveType: 'slow-2g' } }), true)).toBe(true));
  it('no WebGL is low end', () => expect(isLowEnd(nav(), false)).toBe(true));
  it('no deviceMemory (Firefox, Safari) decides from cores', () => {
    expect(isLowEnd({ hardwareConcurrency: 8 }, true)).toBe(false);
    expect(isLowEnd({ hardwareConcurrency: 2 }, true)).toBe(true);
  });
});

describe('resolveLite', () => {
  it('on is always lite', () => expect(resolveLite('on', false)).toBe(true));
  it('off is never lite', () => expect(resolveLite('off', true)).toBe(false));
  it('auto follows the device', () => {
    expect(resolveLite('auto', true)).toBe(true);
    expect(resolveLite('auto', false)).toBe(false);
  });
});
