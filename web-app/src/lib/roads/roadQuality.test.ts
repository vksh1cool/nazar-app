// ROAD-QUALITY-SPEC section 9.1 (cases 1-25). Pinned clock, no DOM.
import { describe, expect, it } from 'vitest';
import type { Report, ReportStatus, ReportType } from '../../types';
import {
  NOT_RATED,
  bandFor,
  chunkLine,
  distM,
  lineLengthM,
  matchReports,
  nearestOnLine,
  piecesToSegments,
  rankWorst,
  rateSegment,
  ratingSig,
  stretchAhead,
  type Band,
  type Evidence,
  type LngLat,
  type RatedSegment,
  type RoadClass,
  type RoadPiece,
  type Segment,
  type Surface,
} from './roadQuality';

const now = Date.UTC(2026, 11, 3);
const DAY = 86_400_000;
const LAT = 25.3109;
const LNG = 83.0107;
const M_LNG = 111_320 * Math.cos((LAT * Math.PI) / 180);
const M_LAT = 110_540;

/** Straight east-going line of `metres`, sampled every 100 m. */
function eastLine(lat: number, lng: number, metres: number): LngLat[] {
  const out: LngLat[] = [];
  const mLng = 111_320 * Math.cos((lat * Math.PI) / 180);
  for (let m = 0; m < metres; m += 100) out.push([lng + m / mLng, lat]);
  out.push([lng + metres / mLng, lat]);
  return out;
}
const north = (p: LngLat, m: number): LngLat => [p[0], p[1] + m / M_LAT];
const east = (p: LngLat, m: number): LngLat => [p[0] + m / M_LNG, p[1]];

function report(id: string, at: LngLat, o: Partial<Report> & { type?: ReportType } = {}): Report {
  return {
    id,
    type: 'pothole',
    location: { lat: at[1], lng: at[0], accuracy: 10 },
    imageUrl: '',
    imageHash: '',
    status: 'verified',
    confirmations: 3,
    confirmedBy: [],
    reportedBy: 'u',
    timestamp: now,
    ...o,
  };
}

function ev(o: Partial<Evidence> = {}): Evidence {
  const status: ReportStatus = o.status ?? 'verified';
  return {
    id: o.id ?? Math.random().toString(36).slice(2),
    kind: 'pothole',
    status,
    confirmations: 3,
    at: now,
    resolved: status === 'resolved',
    ...o,
  };
}
const many = (n: number, o: Partial<Evidence> = {}) =>
  Array.from({ length: n }, (_, i) => ev({ id: `e${i}`, ...o }));
const seg = (cls: RoadClass, lengthM = 400, surface: Surface = null) => ({ cls, lengthM, surface });

function piece(wayId: number, cls: RoadClass, coords: LngLat[], surface: Surface = null): RoadPiece {
  return { wayId, cls, surface, coords };
}

describe('geometry', () => {
  it('1. distM of 0.001 deg latitude is 110.5 m', () => {
    expect(Math.abs(distM([LNG, LAT], [LNG, LAT + 0.001]) - 110.54)).toBeLessThan(0.5);
  });

  it('2. nearestOnLine: 10 m north of the middle of a 400 m line', () => {
    const line = eastLine(LAT, LNG, 400);
    const p = north(east(line[0], 200), 10);
    const { d, at } = nearestOnLine(p, line);
    expect(Math.abs(d - 10)).toBeLessThan(0.5);
    expect(Math.abs(at[1] - LAT)).toBeLessThan(1e-9);
    expect(distM(at, east(line[0], 200))).toBeLessThan(0.5);
  });

  it('3. chunkLine lengths', () => {
    const lens = (m: number) => chunkLine(eastLine(LAT, LNG, m)).map(lineLengthM);
    const close = (got: number[], want: number[]) => {
      expect(got.length).toBe(want.length);
      got.forEach((g, i) => expect(Math.abs(g - want[i])).toBeLessThan(1));
    };
    close(lens(1000), [400, 400, 200]);
    close(lens(830), [400, 430]);
    close(lens(50), [50]);
    expect(chunkLine([[LNG, LAT]])).toEqual([]);
  });

  it('4. piecesToSegments dedupes the same piece seen twice', () => {
    const p = piece(266831240, 'minor', eastLine(LAT, LNG, 1000));
    const segs = piecesToSegments([p, { ...p, coords: [...p.coords] }]);
    expect(segs).toHaveLength(3);
    expect(new Set(segs.map((s) => s.key)).size).toBe(3);
    for (const s of segs) expect(s.key.startsWith('266831240:')).toBe(true);
  });
});

describe('matching', () => {
  const a = eastLine(LAT, LNG, 400);
  const b = eastLine(LAT + 40 / M_LAT, LNG, 400); // 40 m north of A
  const segsAB = piecesToSegments([piece(1, 'minor', a), piece(2, 'minor', b)]);
  const keyOf = (segs: Segment[], wayId: number) => segs.find((s) => s.wayId === wayId)!.key;

  it('5. report 10 m from A and 30 m from B goes to A', () => {
    const m = matchReports([report('r', north(east(a[0], 200), 10))], segsAB, now);
    expect(m.get(keyOf(segsAB, 1))).toHaveLength(1);
    expect(m.get(keyOf(segsAB, 2))).toBeUndefined();
  });

  it('6. report 25 m from every line is unmatched', () => {
    const far = eastLine(LAT, LNG, 400);
    const segs = piecesToSegments([piece(1, 'minor', far)]);
    expect(matchReports([report('r', north(east(far[0], 200), 25))], segs, now).size).toBe(0);
  });

  it('7. a 1 m difference at a junction: the bigger road wins', () => {
    const minor = eastLine(LAT, LNG, 400);
    const primary = eastLine(LAT + 11 / M_LAT, LNG, 400); // report 5 m from minor, 6 m from primary
    const segs = piecesToSegments([piece(1, 'minor', minor), piece(2, 'primary', primary)]);
    const m = matchReports([report('r', north(east(minor[0], 200), 5))], segs, now);
    expect(m.get(keyOf(segs, 2))).toHaveLength(1);
    expect(m.get(keyOf(segs, 1))).toBeUndefined();
  });

  it('7b. junction tie-break does not depend on segment order', () => {
    const minor = eastLine(LAT, LNG, 400); // report on it: 0 m
    const primary = eastLine(LAT + 2.9 / M_LAT, LNG, 400); // 2.9 m: within tieBreakM of the nearest
    const trunk = eastLine(LAT + 5.5 / M_LAT, LNG, 400); // 5.5 m: outside it
    const ps = [piece(1, 'minor', minor), piece(2, 'primary', primary), piece(3, 'trunk', trunk)];
    const at = east(minor[0], 200);
    for (const order of [ps, [...ps].reverse(), [ps[2], ps[0], ps[1]]]) {
      const segs = piecesToSegments(order);
      const m = matchReports([report('r', at)], segs, now);
      expect(m.get(keyOf(segs, 2))).toHaveLength(1);
      expect(m.size).toBe(1);
    }
  });

  it('8. overlapping duplicate chunks (tile overlap): counted once', () => {
    const l1 = eastLine(LAT, LNG, 400);
    const l2 = eastLine(LAT, LNG + 20 / M_LNG, 400); // same road, shifted 20 m: a different key
    const segs = piecesToSegments([piece(7, 'minor', l1), piece(7, 'minor', l2)]);
    expect(segs).toHaveLength(2);
    const m = matchReports([report('r', north(east(l1[0], 200), 5))], segs, now);
    const total = [...m.values()].reduce((n, l) => n + l.length, 0);
    expect(total).toBe(1);
  });

  it('9. jam, poor accuracy and 120-day-old reports are ignored', () => {
    const line = eastLine(LAT, LNG, 400);
    const segs = piecesToSegments([piece(1, 'minor', line)]);
    const p = east(line[0], 200);
    const m = matchReports(
      [
        report('jam', p, { type: 'jam' }),
        report('fuzzy', p, { location: { lat: p[1], lng: p[0], accuracy: 60 } }),
        report('old', p, { timestamp: now - 120 * DAY }),
      ],
      segs,
      now
    );
    expect(m.size).toBe(0);
  });
});

describe('scoring (section 3.5)', () => {
  it('10. bandFor', () => {
    const cases: Array<[number, Band]> = [
      [100, 0],
      [85, 0],
      [84, 1],
      [70, 1],
      [69, 2],
      [50, 2],
      [49, 3],
      [30, 3],
      [29, 4],
      [0, 4],
    ];
    for (const [s, b] of cases) expect(bandFor(s), String(s)).toBe(b);
  });

  it('11. no evidence -> Not rated', () => {
    const r = rateSegment(seg('minor'), [], now);
    expect(r).toEqual(NOT_RATED);
    expect(r.score).toBeNull();
    expect(r.band).toBeNull();
  });

  it('12. street, 1 verified -> 80 Good', () => {
    const r = rateSegment(seg('minor'), [ev()], now);
    expect(r.score).toBe(80);
    expect(r.band).toBe(1);
    expect(r.reasons[0]).toMatchObject({ code: 'potholes', n: 1 });
  });

  it('13. street, 1 unverified -> 84 (capped)', () => {
    const r = rateSegment(seg('minor'), [ev({ status: 'unverified', confirmations: 1 })], now);
    expect(r.score).toBe(84);
    expect(r.band).toBe(1);
    expect(r.reasons.map((x) => x.code)).toContain('unverified');
  });

  it('14. same evidence, bigger road, lower score', () => {
    expect(rateSegment(seg('primary'), [ev()], now).score).toBe(70);
    const hw = rateSegment(seg('motorway'), [ev()], now);
    expect(hw.score).toBe(64);
    expect(hw.band).toBe(2);
    expect(hw.reasons.map((x) => x.code)).toContain('strict');
  });

  it('15. street with 2 / 3 / 4 / 5 verified', () => {
    expect([2, 3, 4, 5].map((n) => rateSegment(seg('minor'), many(n), now).score)).toEqual([60, 40, 20, 20]);
  });

  it('16. 8 confirmations -> 70 (trust capped at 1.5)', () => {
    expect(rateSegment(seg('minor'), [ev({ confirmations: 8 })], now).score).toBe(70);
  });

  it('17. 60 days old -> 84; 120 days old -> Not rated', () => {
    expect(rateSegment(seg('minor'), [ev({ at: now - 60 * DAY })], now).score).toBe(84);
    expect(rateSegment(seg('minor'), [ev({ at: now - 120 * DAY })], now)).toEqual(NOT_RATED);
  });

  it('18. service road 50 m -> 68 (length floor)', () => {
    expect(rateSegment(seg('service', 50), [ev()], now).score).toBe(68);
  });

  it('19. unpaved street -> 60; track unknown surface -> 78', () => {
    const u = rateSegment(seg('minor', 400, 'unpaved'), [ev()], now);
    expect(u.score).toBe(60);
    expect(u.reasons.map((x) => x.code)).toContain('unpaved');
    const t = rateSegment(seg('track'), [ev()], now);
    expect(t.score).toBe(78);
    expect(t.reasons.map((x) => x.code)).toContain('likelyUnpaved');
  });

  it('20. garbage only -> 84; fixed pothole only -> 100 Excellent', () => {
    expect(rateSegment(seg('minor'), [ev({ kind: 'garbage' })], now).score).toBe(84);
    const f = rateSegment(seg('minor'), [ev({ status: 'resolved', at: now - 10 * DAY })], now);
    expect(f.score).toBe(100);
    expect(f.band).toBe(0);
    expect(f.reasons).toEqual([{ code: 'fixed' }]);
  });

  it('21. unpaved with no reports -> Not rated', () => {
    expect(rateSegment(seg('minor', 400, 'unpaved'), [], now)).toEqual(NOT_RATED);
    expect(rateSegment(seg('track'), [], now)).toEqual(NOT_RATED);
  });

  it('22. ratingSig', () => {
    const a = ev({ id: 'a' });
    const b = ev({ id: 'b', status: 'unverified', confirmations: 1 });
    expect(ratingSig([a, b], now)).toBe(ratingSig([b, a], now));
    expect(ratingSig([a, { ...b, confirmations: 2 }], now)).not.toBe(ratingSig([a, b], now));
    expect(ratingSig([a, b], now + DAY)).not.toBe(ratingSig([a, b], now));
  });
});

function rated(
  wayId: number,
  score: number,
  o: Partial<RatedSegment> & { potholes?: number } = {}
): RatedSegment {
  const coords = o.coords ?? eastLine(LAT, LNG, 400);
  return {
    key: `${wayId}:${score}:${o.mid?.[0] ?? 0}`,
    wayId,
    cls: 'minor',
    name: null,
    nameHi: null,
    mid: o.mid ?? coords[Math.floor(coords.length / 2)],
    coords,
    lengthM: 400,
    ...o,
    rating: {
      ...NOT_RATED,
      score,
      band: bandFor(score),
      potholes: o.potholes ?? 1,
    },
  };
}

describe('ranking and ahead', () => {
  it('23. rankWorst', () => {
    const list = [rated(1, 70), rated(2, 20), rated(3, 45)];
    expect(rankWorst(list).map((s) => s.rating.score)).toEqual([20, 45, 70]);
    const twoSegs = rankWorst([rated(5, 60), rated(5, 30)]);
    expect(twoSegs).toHaveLength(1);
    expect(twoSegs[0].rating.score).toBe(30);
    const tie = rankWorst([rated(8, 40, { potholes: 1 }), rated(9, 40, { potholes: 3 })]);
    expect(tie[0].wayId).toBe(9);
    expect(rankWorst(list, 2)).toHaveLength(2);
  });

  it('24. stretchAhead', () => {
    const start: LngLat = [LNG, LAT];
    const s1 = rated(11, 40, { coords: [start, east(start, 400)], mid: east(start, 200), potholes: 2 });
    const s2 = rated(11, 20, {
      coords: [east(start, 400), east(start, 800)],
      mid: east(start, 600),
      potholes: 2,
    });
    const cur = { wayId: 11, name: null };
    const hit = stretchAhead(start, 90, cur, [s1, s2]);
    expect(hit).not.toBeNull();
    expect([3, 4]).toContain(hit!.band);
    expect(hit!.potholes).toBe(4);
    expect(hit!.distM % 500).toBe(0);
    expect(hit!.distM).toBeLessThanOrEqual(2000);

    expect(stretchAhead(start, 270, cur, [s1, s2])).toBeNull();
    const one = rated(11, 20, { coords: s1.coords, mid: s1.mid, potholes: 1 });
    expect(stretchAhead(start, 90, cur, [one])).toBeNull();
    const avg = [rated(11, 60, { mid: s1.mid, potholes: 2 }), rated(11, 60, { mid: s2.mid, potholes: 2 })];
    expect(stretchAhead(start, 90, cur, avg)).toBeNull();
    expect(stretchAhead(start, 90, { wayId: 99, name: 'Other Road' }, [s1, s2])).toBeNull();
  });
});

describe('performance smoke', () => {
  it('25. 3,000 pieces + 300 reports under 200 ms', () => {
    let seed = 42;
    const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
    const pieces: RoadPiece[] = [];
    for (let i = 0; i < 3000; i++) {
      const lat = LAT + (rand() - 0.5) * 0.05;
      const lng = LNG + (rand() - 0.5) * 0.05;
      pieces.push(piece(1000 + i, i % 3 ? 'minor' : 'primary', eastLine(lat, lng, 100 + rand() * 900)));
    }
    const reports: Report[] = [];
    for (let i = 0; i < 300; i++) {
      const p = pieces[Math.floor(rand() * pieces.length)];
      reports.push(report(`r${i}`, north(p.coords[0], 5), { status: i % 2 ? 'verified' : 'unverified' }));
    }
    const t0 = performance.now();
    const segs = piecesToSegments(pieces);
    const byKey = new Map(segs.map((s) => [s.key, s]));
    const m = matchReports(reports, segs, now);
    let ratedN = 0;
    for (const [k, list] of m) if (rateSegment(byKey.get(k)!, list, now).score !== null) ratedN++;
    const ms = performance.now() - t0;
    console.log(`[roads] perf: ${segs.length} segs, ${ratedN} rated, ${ms.toFixed(1)} ms`);
    expect(ratedN).toBeGreaterThan(100);
    // Wall-clock limits flake under parallel test load; PERF=1 npx vitest run checks the budget.
    const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env;
    if (env?.PERF) expect(ms).toBeLessThan(200);
  });
});
