// Loads the OpenFreeMap style JSON ourselves (MAP-SPEC 4.2): a timeout we
// control, a place to trim heavy layers, and our hazard layers baked into the
// style so they survive a day/night swap.

import type { StyleSpecification } from 'maplibre-gl';
import { MAP_CONFIG } from '../../utils/constants';
import { hazardLayers, hazardSources } from './hazardLayers';
import { roadLayers, roadSource } from './roadLayers';

export type MapTheme = 'day' | 'night';

export async function loadStyle(theme: MapTheme): Promise<StyleSpecification> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), MAP_CONFIG.styleTimeoutMs);
  try {
    const res = await fetch(MAP_CONFIG.styleUrls[theme], { signal: controller.signal });
    if (!res.ok) throw new Error(`Map style ${res.status}`);
    const base = (await res.json()) as StyleSpecification;
    return withNazarLayers(cleanStyle(base), theme);
  } finally {
    clearTimeout(timer);
  }
}

function cleanStyle(style: StyleSpecification): StyleSpecification {
  return {
    ...style,
    layers: style.layers.filter(
      (l) =>
        // Heavy on mid-range phones; flat building outlines stay.
        l.id !== 'building-3d' &&
        // India map-policy caution: no country or state borders (owner to confirm).
        !('source-layer' in l && l['source-layer'] === 'boundary')
    ),
  };
}

/**
 * Road rating lines go under the road labels (first 'transportation_name' layer, else the
 * first symbol layer) so street names stay readable. Hazard layers stay on top.
 */
export function withNazarLayers(style: StyleSpecification, theme: MapTheme): StyleSpecification {
  const layers = [...style.layers];
  let at = layers.findIndex((l) => 'source-layer' in l && l['source-layer'] === 'transportation_name');
  if (at === -1) at = layers.findIndex((l) => l.type === 'symbol');
  if (at === -1) at = layers.length;
  layers.splice(at, 0, ...roadLayers(theme));
  return {
    ...style,
    sources: { ...style.sources, ...hazardSources(), ...roadSource() },
    layers: [...layers, ...hazardLayers()],
  };
}
