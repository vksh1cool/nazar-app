// Road rating line layers (ROAD-QUALITY-SPEC 7.1). Only rated segments are pushed into
// 'road-ratings'; unrated roads keep the base map look. Colours come from
// ROAD_CONFIG.bandColors (the only colours this feature adds). Width also grows with
// badness, so bands differ in greyscale. Selection is a GeoJSON property (sel), like hazards.

import type {
  ExpressionSpecification,
  GeoJSONSourceSpecification,
  LayerSpecification,
} from 'maplibre-gl';
import { ROAD_CONFIG } from '../../utils/constants';
import { DARK, LIGHT } from '../../theme/tokens';
import type { MapTheme } from './mapStyle';

export const ROAD_PALETTE = ROAD_CONFIG.bandColors;
export const ROAD_SOURCE = 'road-ratings';
export const ROAD_LAYER_IDS = ['rr-sel', 'rr-line', 'rr-hit'] as const;
export const ROAD_HIT_LAYER = 'rr-hit';

export const roadSource = (): Record<string, GeoJSONSourceSpecification> => ({
  [ROAD_SOURCE]: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
});

/** Legend and map share this: px width of a band's line at zoom 16. */
export const bandWidthPx = (band: number): number => 2.5 + 1.25 * band;

export function roadLayers(theme: MapTheme): LayerSpecification[] {
  const p = ROAD_PALETTE[theme];
  const minzoom = ROAD_CONFIG.minShowZoom;
  const color: ExpressionSpecification = ['match', ['get', 'b'], 0, p[0], 1, p[1], 2, p[2], 3, p[3], p[4]];
  // zoom must be the top-level interpolate input, so the outline gets its own ramp (+4 px)
  const width = (add: number): ExpressionSpecification => [
    'interpolate',
    ['linear'],
    ['zoom'],
    12,
    ['+', 1 + add, ['*', 0.5, ['get', 'b']]], // 1 to 3 px
    16,
    ['+', 2.5 + add, ['*', 1.25, ['get', 'b']]], // 2.5 to 7.5 px
  ];
  return [
    {
      id: 'rr-sel',
      type: 'line',
      source: ROAD_SOURCE,
      minzoom,
      filter: ['==', ['get', 'sel'], 1],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': theme === 'night' ? DARK.ink : LIGHT.ink, 'line-width': width(4) },
    },
    {
      id: 'rr-line',
      type: 'line',
      source: ROAD_SOURCE,
      minzoom,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': color,
        'line-width': width(0),
        // Good and Excellent are faint: only bad roads catch the eye.
        'line-opacity': ['match', ['get', 'b'], 0, 0.55, 1, 0.55, 0.9],
      },
    },
    {
      // Invisible wide touch target along the line.
      id: 'rr-hit',
      type: 'line',
      source: ROAD_SOURCE,
      minzoom,
      paint: { 'line-width': 18, 'line-opacity': 0 },
    },
  ];
}
