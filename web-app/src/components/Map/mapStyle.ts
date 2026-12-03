// Loads the OpenFreeMap style JSON ourselves (MAP-SPEC 4.2): a timeout we
// control, a place to trim heavy layers, and our hazard layers baked into the
// style so they survive a day/night swap.

import type { StyleSpecification } from 'maplibre-gl';
import { MAP_CONFIG } from '../../utils/constants';
import { hazardLayers, hazardSources } from './hazardLayers';

export type MapTheme = 'day' | 'night';

export async function loadStyle(theme: MapTheme): Promise<StyleSpecification> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), MAP_CONFIG.styleTimeoutMs);
  try {
    const res = await fetch(MAP_CONFIG.styleUrls[theme], { signal: controller.signal });
    if (!res.ok) throw new Error(`Map style ${res.status}`);
    const base = (await res.json()) as StyleSpecification;
    return withNazarLayers(cleanStyle(base));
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

function withNazarLayers(style: StyleSpecification): StyleSpecification {
  return {
    ...style,
    sources: { ...style.sources, ...hazardSources() },
    layers: [...style.layers, ...hazardLayers()],
  };
}
