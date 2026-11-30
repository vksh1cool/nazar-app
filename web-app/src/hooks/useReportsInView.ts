// Reports around the map centre, derived once and shared by map + list.

import { useMemo } from 'react';
import type { Report, ReportType } from '../types';
import { getNearbyReports, useMapStore } from '../store/mapStore';
import type { SpatialHit } from '../lib/geo/spatialIndex';

/** Markers are drawn a bit beyond the radius so the screen corners are not empty. */
const MARKER_OVERSCAN = 1.6;

export interface ReportsInView {
  /** Within the view radius, matching the active filter, nearest first. */
  listed: SpatialHit<Report>[];
  /** Within the overscanned area, matching the active filter (for markers). */
  markers: SpatialHit<Report>[];
  /** Per-category counts within the view radius (ignores the filter). */
  counts: Record<ReportType | 'all', number>;
}

export function useReportsInView(): ReportsInView {
  const reports = useMapStore((s) => s.reports);
  const center = useMapStore((s) => s.center);
  const viewRadius = useMapStore((s) => s.viewRadius);
  const filter = useMapStore((s) => s.filter);

  return useMemo(() => {
    // `reports` is a dependency because the spatial index mirrors it.
    void reports;
    const all = getNearbyReports(center, viewRadius * MARKER_OVERSCAN);
    const counts = { all: 0, pothole: 0, garbage: 0, jam: 0 };
    const listed: SpatialHit<Report>[] = [];
    const markers: SpatialHit<Report>[] = [];

    for (const hit of all) {
      const matches = filter === 'all' || hit.item.type === filter;
      if (matches) markers.push(hit);
      if (hit.distance <= viewRadius) {
        counts.all++;
        counts[hit.item.type]++;
        if (matches) listed.push(hit);
      }
    }
    return { listed, markers, counts };
  }, [reports, center, viewRadius, filter]);
}
