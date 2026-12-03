// MapLibre source + layer specs for hazard pins and demo riders (MAP-SPEC 4.3, 4.4).
// Grey = unverified, red = confirmed. The glyph inside the pin shows the type.
// Selection and the Drive Mode halo are GeoJSON properties (sel, alert), not
// feature-state, so they survive a day/night style swap with no extra code.

import type {
  ExpressionSpecification,
  GeoJSONSourceSpecification,
  LayerSpecification,
} from 'maplibre-gl';
import { MAP } from '../../theme/tokens';

export const HAZARD_RED = MAP.hazardConfirmed;
export const HAZARD_GREY = MAP.hazardUnverified;

const EMPTY: GeoJSONSourceSpecification['data'] = { type: 'FeatureCollection', features: [] };
const notCluster: ExpressionSpecification = ['!', ['has', 'point_count']];
const tone: ExpressionSpecification = ['case', ['==', ['get', 'c'], 1], HAZARD_RED, HAZARD_GREY];
const clusterTone: ExpressionSpecification = ['case', ['>', ['get', 'confirmed'], 0], HAZARD_RED, HAZARD_GREY];

/** Layers the map listens to for taps. */
export const INTERACTIVE_LAYERS = ['hz-hit', 'hz-cluster'];

export const hazardSources = (): Record<string, GeoJSONSourceSpecification> => ({
  hazards: {
    type: 'geojson',
    data: EMPTY,
    cluster: true,
    clusterRadius: 48,
    // Above 15 every pin stands alone, so Drive Mode (zoom 15-17) never clusters.
    clusterMaxZoom: 15,
    clusterProperties: { confirmed: ['+', ['get', 'c']] },
  },
  riders: { type: 'geojson', data: EMPTY },
});

export const hazardLayers = ({ lite = false }: { lite?: boolean } = {}): LayerSpecification[] =>
  allLayers().filter((l) => !(lite && l.id === 'hz-alerting')); // Lite: no halo

const allLayers = (): LayerSpecification[] => [
  {
    id: 'riders-dot',
    type: 'circle',
    source: 'riders',
    paint: {
      'circle-radius': 5,
      'circle-color': MAP.rider,
      'circle-stroke-color': MAP.stroke,
      'circle-stroke-width': 2,
    },
  },
  {
    id: 'hz-cluster',
    type: 'circle',
    source: 'hazards',
    filter: ['has', 'point_count'],
    paint: {
      'circle-color': clusterTone,
      'circle-stroke-color': MAP.stroke,
      'circle-stroke-width': 2,
      'circle-radius': ['step', ['get', 'point_count'], 15, 10, 19, 50, 24],
    },
  },
  {
    id: 'hz-cluster-count',
    type: 'symbol',
    source: 'hazards',
    filter: ['has', 'point_count'],
    layout: {
      'text-field': ['get', 'point_count_abbreviated'],
      'text-font': ['Noto Sans Bold'],
      'text-size': 13,
      'text-allow-overlap': true,
    },
    paint: { 'text-color': MAP.stroke },
  },
  // Halo while Drive Mode is announcing this hazard.
  {
    id: 'hz-alerting',
    type: 'circle',
    source: 'hazards',
    filter: ['all', notCluster, ['==', ['get', 'alert'], 1]],
    paint: { 'circle-radius': 26, 'circle-color': HAZARD_RED, 'circle-opacity': 0.28 },
  },
  {
    id: 'hz-pin',
    type: 'circle',
    source: 'hazards',
    filter: notCluster,
    paint: {
      'circle-color': tone,
      'circle-stroke-color': MAP.stroke,
      'circle-stroke-width': 2,
      'circle-radius': ['case', ['==', ['get', 'sel'], 1], 16, 12],
      'circle-opacity': ['case', ['==', ['get', 'resolved'], 1], 0.45, 1],
      'circle-stroke-opacity': ['case', ['==', ['get', 'resolved'], 1], 0.45, 1],
    },
  },
  {
    id: 'hz-glyph',
    type: 'symbol',
    source: 'hazards',
    filter: notCluster,
    layout: {
      'icon-image': ['concat', 'hz-', ['get', 'type']],
      'icon-size': ['case', ['==', ['get', 'sel'], 1], 1.15, 0.9],
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
    },
  },
  // Amber dot: still in the offline outbox.
  {
    id: 'hz-pending',
    type: 'circle',
    source: 'hazards',
    filter: ['all', notCluster, ['==', ['get', 'pending'], 1]],
    paint: {
      'circle-radius': 4,
      'circle-color': MAP.pending,
      'circle-stroke-color': MAP.stroke,
      'circle-stroke-width': 1.5,
      'circle-translate': [9, -9],
    },
  },
  // Invisible 44 px touch target, always on top.
  {
    id: 'hz-hit',
    type: 'circle',
    source: 'hazards',
    filter: notCluster,
    paint: { 'circle-radius': 22, 'circle-opacity': 0 },
  },
];
