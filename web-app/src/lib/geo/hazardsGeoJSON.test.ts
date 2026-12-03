import { describe, it, expect } from 'vitest';
import { toHazardFeatures } from './hazardsGeoJSON';
import type { Report, ReportStatus, ReportType } from '../../types';

function report(id: string, type: ReportType, status: ReportStatus, extra: Partial<Report> = {}): Report {
  return {
    id,
    type,
    status,
    location: { lat: 25.32, lng: 82.99 },
    imageUrl: '',
    imageHash: '',
    description: '',
    reportedBy: 'u1',
    confirmedBy: [],
    timestamp: 0,
    ...extra,
  } as Report;
}

describe('toHazardFeatures', () => {
  it('uses [lng, lat] order', () => {
    const fc = toHazardFeatures([report('a', 'pothole', 'unverified')], 'all');
    expect(fc.features[0].geometry.coordinates).toEqual([82.99, 25.32]);
  });

  it('marks unverified as c 0 and verified or in-progress as c 1', () => {
    const fc = toHazardFeatures(
      [report('a', 'pothole', 'unverified'), report('b', 'pothole', 'verified'), report('c', 'jam', 'in-progress')],
      'all'
    );
    expect(fc.features.map((f) => f.properties.c)).toEqual([0, 1, 1]);
  });

  it('applies the type filter', () => {
    const fc = toHazardFeatures(
      [report('a', 'pothole', 'verified'), report('b', 'garbage', 'verified'), report('c', 'jam', 'verified')],
      'pothole'
    );
    expect(fc.features.map((f) => f.properties.id)).toEqual(['a']);
  });

  it('flags pending outbox reports', () => {
    const fc = toHazardFeatures([report('a', 'garbage', 'unverified', { syncState: 'pending' })], 'all');
    expect(fc.features[0].properties.pending).toBe(1);
  });

  it('marks the selected and the alerting hazard', () => {
    const fc = toHazardFeatures([report('a', 'pothole', 'verified'), report('b', 'jam', 'verified')], 'all', {
      selectedId: 'a',
      alertingId: 'b',
    });
    expect(fc.features.map((f) => [f.properties.sel, f.properties.alert])).toEqual([
      [1, 0],
      [0, 1],
    ]);
  });
});
