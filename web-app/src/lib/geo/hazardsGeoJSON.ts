// Reports -> GeoJSON for the MapLibre "hazards" source (MAP-SPEC 4.3).
// Colour rule lives in the layer: c = 1 (confirmed) is red, c = 0 is grey.

import type { Feature, FeatureCollection, Point } from 'geojson';
import type { Coordinates, Report, ReportType } from '../../types';

export interface HazardProps {
  id: string;
  type: ReportType;
  /** 1 = confirmed (verified, in progress or resolved). */
  c: 0 | 1;
  /** 1 = still waiting in the offline outbox. */
  pending: 0 | 1;
  resolved: 0 | 1;
  /** 1 = open in the details sheet (pin grows). */
  sel: 0 | 1;
  /** 1 = Drive Mode is announcing it right now (red halo). */
  alert: 0 | 1;
}

export interface HazardHighlight {
  selectedId?: string | null;
  alertingId?: string | null;
}

export function toHazardFeatures(
  reports: readonly Report[],
  filter: ReportType | 'all',
  highlight: HazardHighlight = {}
): FeatureCollection<Point, HazardProps> {
  return {
    type: 'FeatureCollection',
    features: reports
      .filter((r) => filter === 'all' || r.type === filter)
      .map(
        (r): Feature<Point, HazardProps> => ({
          type: 'Feature',
          id: r.id,
          // GeoJSON order is [lng, lat].
          geometry: { type: 'Point', coordinates: [r.location.lng, r.location.lat] },
          properties: {
            id: r.id,
            type: r.type,
            c: r.status === 'unverified' ? 0 : 1,
            pending: r.syncState === 'pending' ? 1 : 0,
            resolved: r.status === 'resolved' ? 1 : 0,
            sel: r.id === highlight.selectedId ? 1 : 0,
            alert: r.id === highlight.alertingId ? 1 : 0,
          },
        })
      ),
  };
}

/** Simulated riders (jam demo) as points. */
export function toPointFeatures(
  points: readonly (Coordinates & { id: string })[]
): FeatureCollection<Point, { id: string }> {
  return {
    type: 'FeatureCollection',
    features: points.map((p) => ({
      type: 'Feature',
      id: p.id,
      geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
      properties: { id: p.id },
    })),
  };
}
