// Road layers sit under the road labels; hazard layers stay on top (ROAD-QUALITY-SPEC 7.1).
import { describe, expect, it } from 'vitest';
import type { StyleSpecification } from 'maplibre-gl';
import { withNazarLayers } from './mapStyle';
import { ROAD_LAYER_IDS, roadLayers } from './roadLayers';
import { ROAD_CONFIG } from '../../utils/constants';

const base = (): StyleSpecification => ({
  version: 8,
  sources: {},
  layers: [
    { id: 'bg', type: 'background' },
    { id: 'road', type: 'line', source: 'openmaptiles', 'source-layer': 'transportation' },
    { id: 'poi', type: 'symbol', source: 'openmaptiles', 'source-layer': 'poi' },
    { id: 'road-name', type: 'symbol', source: 'openmaptiles', 'source-layer': 'transportation_name' },
  ],
});

describe('road layers', () => {
  it('insert before the first road-name layer, hazards last', () => {
    const ids = withNazarLayers(base(), 'day').layers.map((l) => l.id);
    const at = ids.indexOf('rr-sel');
    expect(ids.slice(at, at + 3)).toEqual([...ROAD_LAYER_IDS]);
    expect(at).toBeLessThan(ids.indexOf('road-name'));
    expect(at).toBeGreaterThan(ids.indexOf('poi'));
    expect(ids[ids.length - 1]).toBe('hz-hit');
  });

  it('use the 5 band colours from ROAD_CONFIG per theme', () => {
    for (const theme of ['day', 'night'] as const) {
      const line = roadLayers(theme).find((l) => l.id === 'rr-line')!;
      const json = JSON.stringify(line);
      for (const c of ROAD_CONFIG.bandColors[theme]) expect(json).toContain(c);
    }
  });
});
