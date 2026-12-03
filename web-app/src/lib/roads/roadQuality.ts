// Road rating maths (docs/specs-2026-12-03/ROAD-QUALITY-SPEC.md, sections 3 and 5).
// Pure: no DOM, no MapLibre, no store. Every function runs in Node.
import type { Report, ReportStatus } from '../../types';
import { REPORT_CONFIG, ROAD_CONFIG as C } from '../../utils/constants';

export type LngLat = [number, number]; // GeoJSON order
export type Band = 0 | 1 | 2 | 3 | 4; // 0 Excellent ... 4 Very poor
export type RoadClass =
  'motorway' | 'trunk' | 'primary' | 'secondary' | 'tertiary' | 'minor' | 'service' | 'track';
export type Tier = 'highway' | 'main' | 'link' | 'street' | 'service' | 'track';
export type Surface = 'paved' | 'unpaved' | null;
export type Bbox = [number, number, number, number]; // minLng, minLat, maxLng, maxLat

export const RATED_CLASSES: readonly RoadClass[] = [
  'motorway',
  'trunk',
  'primary',
  'secondary',
  'tertiary',
  'minor',
  'service',
  'track',
];

/** Road size tier from the OSM class. Bigger roads are judged more strictly (k). */
export const TIERS: Record<RoadClass, { tier: Tier; k: number }> = {
  motorway: { tier: 'highway', k: 1.8 },
  trunk: { tier: 'highway', k: 1.8 },
  primary: { tier: 'main', k: 1.5 },
  secondary: { tier: 'main', k: 1.5 },
  tertiary: { tier: 'link', k: 1.2 },
  minor: { tier: 'street', k: 1.0 },
  service: { tier: 'service', k: 0.8 },
  track: { tier: 'track', k: 0.6 },
};

export const isRatedClass = (c: unknown): c is RoadClass =>
  typeof c === 'string' && (RATED_CLASSES as readonly string[]).includes(c);

export interface RoadPiece {
  wayId: number;
  cls: RoadClass;
  surface: Surface;
  coords: LngLat[];
}
export interface Segment extends Omit<RoadPiece, 'coords'> {
  key: string;
  coords: LngLat[];
  lengthM: number;
  mid: LngLat;
  bbox: Bbox;
}
export interface Evidence {
  id: string;
  kind: 'pothole' | 'garbage';
  status: ReportStatus;
  confirmations: number;
  at: number;
  resolved: boolean;
  ward?: string;
}
export type ReasonCode =
  'potholes' | 'unpaved' | 'likelyUnpaved' | 'garbage' | 'strict' | 'unverified' | 'fixed';
export interface Reason {
  code: ReasonCode;
  n?: number;
  lengthM?: number;
  tier?: Tier;
}
export interface Rating {
  score: number | null;
  band: Band | null;
  reasons: Reason[];
  potholes: number;
  confirmed: number;
  evidence: number;
  lastAt: number | null;
  ward: string | null;
}
export const NOT_RATED: Rating = {
  score: null,
  band: null,
  reasons: [],
  potholes: 0,
  confirmed: 0,
  evidence: 0,
  lastAt: null,
  ward: null,
};

const DAY = 86_400_000;
const M_LAT = 110_540;
const M_LNG = 111_320;

/** Metres east/north of origin o (flat local projection, < 0.5 % error at city scale). */
function xy(o: LngLat, q: LngLat): [number, number] {
  return [(q[0] - o[0]) * M_LNG * Math.cos((o[1] * Math.PI) / 180), (q[1] - o[1]) * M_LAT];
}
export const distM = (a: LngLat, b: LngLat): number => Math.hypot(...xy(a, b));

export function lineLengthM(c: LngLat[]): number {
  let s = 0;
  for (let i = 1; i < c.length; i++) s += distM(c[i - 1], c[i]);
  return s;
}

/** Nearest point on a polyline and its distance in metres. */
export function nearestOnLine(p: LngLat, line: LngLat[]): { d: number; at: LngLat } {
  if (line.length === 1) return { d: distM(p, line[0]), at: line[0] };
  let d = Infinity;
  let at = line[0];
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = xy(p, line[i - 1]);
    const [bx, by] = xy(p, line[i]);
    const dx = bx - ax;
    const dy = by - ay;
    const L2 = dx * dx + dy * dy;
    const t = L2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L2)) : 0;
    const dd = Math.hypot(ax + t * dx, ay + t * dy);
    if (dd < d) {
      d = dd;
      at = [
        line[i - 1][0] + (line[i][0] - line[i - 1][0]) * t,
        line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t,
      ];
    }
  }
  return { d, at };
}

/** Point at m metres along the line (clamped to its ends). */
export function pointAlong(coords: LngLat[], m: number): LngLat {
  let left = Math.max(0, m);
  for (let i = 1; i < coords.length; i++) {
    const seg = distM(coords[i - 1], coords[i]);
    if (left <= seg && seg > 0) {
      const t = left / seg;
      return [
        coords[i - 1][0] + (coords[i][0] - coords[i - 1][0]) * t,
        coords[i - 1][1] + (coords[i][1] - coords[i - 1][1]) * t,
      ];
    }
    left -= seg;
  }
  return coords[coords.length - 1];
}

export function bboxOf(coords: LngLat[]): Bbox {
  let a = Infinity;
  let b = Infinity;
  let c = -Infinity;
  let d = -Infinity;
  for (const [x, y] of coords) {
    if (x < a) a = x;
    if (y < b) b = y;
    if (x > c) c = x;
    if (y > d) d = y;
  }
  return [a, b, c, d];
}

/** Grow a bbox by m metres on every side. */
export function growBbox(bb: Bbox, m: number): Bbox {
  const dLat = m / M_LAT;
  const dLng = m / (M_LNG * Math.cos((((bb[1] + bb[3]) / 2) * Math.PI) / 180));
  return [bb[0] - dLng, bb[1] - dLat, bb[2] + dLng, bb[3] + dLat];
}

/** Cut a line into chunks of at most maxM; a last chunk shorter than minM joins the previous one. */
export function chunkLine(coords: LngLat[], maxM: number = C.chunkM, minM: number = C.minChunkM): LngLat[][] {
  if (coords.length < 2) return [];
  const out: LngLat[][] = [];
  let cur: LngLat[] = [coords[0]];
  let acc = 0;
  for (let i = 1; i < coords.length; i++) {
    let a = coords[i - 1];
    const b = coords[i];
    let seg = distM(a, b);
    while (acc + seg > maxM) {
      const t = (maxM - acc) / seg;
      const cut: LngLat = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      cur.push(cut);
      out.push(cur);
      cur = [cut];
      seg -= maxM - acc;
      a = cut;
      acc = 0;
    }
    cur.push(b);
    acc += seg;
  }
  if (cur.length > 1) {
    if (acc < minM && out.length) out[out.length - 1].push(...cur.slice(1));
    else out.push(cur);
  }
  return out;
}

export function segmentKey(wayId: number, mid: LngLat): string {
  return `${wayId}:${mid[1].toFixed(4)},${mid[0].toFixed(4)}`;
}

export function piecesToSegments(pieces: RoadPiece[]): Segment[] {
  const seen = new Map<string, Segment>();
  for (const p of pieces) {
    for (const coords of chunkLine(p.coords)) {
      const lengthM = lineLengthM(coords);
      const mid = pointAlong(coords, lengthM / 2);
      const key = segmentKey(p.wayId, mid);
      if (!seen.has(key)) {
        seen.set(key, {
          wayId: p.wayId,
          cls: p.cls,
          surface: p.surface,
          key,
          coords,
          lengthM,
          mid,
          bbox: bboxOf(coords),
        });
      }
    }
  }
  return [...seen.values()];
}

// ---- Spatial grid (cell = 0.001 deg, about 110 m) ----

const CELL = 0.001;
const cellOf = (lng: number, lat: number) => `${Math.floor(lng / CELL)},${Math.floor(lat / CELL)}`;

/** Each segment goes into every cell its bbox (grown by the match radius) touches. */
export function buildGrid(segs: Segment[], growM: number = C.matchRadiusM): Map<string, Segment[]> {
  const grid = new Map<string, Segment[]>();
  for (const s of segs) {
    const [a, b, c, d] = growBbox(s.bbox, growM);
    for (let x = Math.floor(a / CELL); x <= Math.floor(c / CELL); x++) {
      for (let y = Math.floor(b / CELL); y <= Math.floor(d / CELL); y++) {
        const k = `${x},${y}`;
        const list = grid.get(k);
        if (list) list.push(s);
        else grid.set(k, [s]);
      }
    }
  }
  return grid;
}

function nearCells(grid: Map<string, Segment[]>, p: LngLat): Segment[] {
  return grid.get(cellOf(p[0], p[1])) ?? [];
}

/** Reports -> evidence per segment key. Each report goes to at most one segment. */
export function matchReports(reports: Report[], segs: Segment[], now: number): Map<string, Evidence[]> {
  const grid = buildGrid(segs);
  const out = new Map<string, Evidence[]>();
  for (const r of reports) {
    if (r.type === 'jam' || r.location.accuracy > C.maxReportAccuracyM) continue;
    if (now - r.timestamp > C.maxAgeDays * DAY) continue;
    const p: LngLat = [r.location.lng, r.location.lat];
    // Two passes so the result does not depend on segment order (spec 3.3): first the nearest
    // distance, then among roads within tieBreakM of it the biggest class, then the smaller key.
    const cands: Array<{ s: Segment; d: number }> = [];
    let minD = Infinity;
    for (const s of nearCells(grid, p)) {
      const { d } = nearestOnLine(p, s.coords);
      if (d > C.matchRadiusM) continue;
      cands.push({ s, d });
      if (d < minD) minD = d;
    }
    let best: Segment | null = null;
    for (const { s, d } of cands) {
      if (d > minD + C.tieBreakM) continue;
      const k = TIERS[s.cls].k;
      if (!best || k > TIERS[best.cls].k || (k === TIERS[best.cls].k && s.key < best.key)) best = s;
    }
    if (!best) continue;
    const list = out.get(best.key) ?? [];
    list.push({
      id: r.id,
      kind: r.type as 'pothole' | 'garbage',
      status: r.status,
      confirmations: r.confirmations,
      at: r.timestamp,
      resolved: r.status === 'resolved',
      ward: r.ward,
    });
    out.set(best.key, list);
  }
  return out;
}

/** trust x freshness for one report (section 3.4). */
export function weight(e: Evidence, now: number): number {
  const trust =
    e.status === 'unverified'
      ? C.unverifiedWeight
      : Math.min(
          C.maxTrust,
          1 + C.extraPerConfirmation * Math.max(0, e.confirmations - REPORT_CONFIG.verificationThreshold)
        );
  const age = (now - e.at) / DAY;
  const fresh =
    age <= C.fullWeightDays
      ? 1
      : age >= C.maxAgeDays
        ? 0
        : 1 - (1 - C.oldWeight) * ((age - C.fullWeightDays) / (C.maxAgeDays - C.fullWeightDays));
  return trust * fresh;
}

export function bandFor(score: number): Band {
  const i = C.bandFloors.findIndex((f) => score >= f);
  return (i === -1 ? 4 : i) as Band;
}

function mostCommon(xs: Array<string | undefined>): string | null {
  const n = new Map<string, number>();
  let best: string | null = null;
  let bestN = 0;
  for (const x of xs) {
    if (!x) continue;
    const c = (n.get(x) ?? 0) + 1;
    n.set(x, c);
    if (c > bestN || (c === bestN && best !== null && x < best)) {
      best = x;
      bestN = c;
    }
  }
  return best;
}

export function rateSegment(
  seg: Pick<Segment, 'cls' | 'surface' | 'lengthM'>,
  ev: Evidence[],
  now: number
): Rating {
  const live = ev.filter((e) => weight(e, now) > 0 || (e.resolved && now - e.at < C.maxAgeDays * DAY));
  const open = live.filter((e) => !e.resolved);
  const pot = open.filter((e) => e.kind === 'pothole');
  const gar = open.filter((e) => e.kind === 'garbage');
  const fixed = live.filter((e) => e.resolved && e.kind === 'pothole');
  if (!open.length && !fixed.length) return NOT_RATED;

  const { k, tier } = TIERS[seg.cls];
  const lenKm = Math.max(seg.lengthM, C.minLengthForDensityM) / 1000;
  const W = pot.reduce((s, e) => s + weight(e, now), 0);
  const P = Math.min(C.potholeCap, C.potholePenalty * k * (W / lenKm));
  const S =
    seg.surface === 'unpaved' ? C.unpavedPenalty : seg.cls === 'track' && !seg.surface ? C.trackPenalty : 0;
  const G = Math.min(C.garbageCap, C.garbagePenalty * gar.reduce((s, e) => s + weight(e, now), 0));
  let score = Math.round(Math.max(0, Math.min(100, 100 - P - S - G)));
  if (open.length) score = Math.min(score, C.openIssueCap);

  const unv = pot.filter((e) => e.status === 'unverified').length;
  const ranked: Array<[number, Reason]> = [];
  if (pot.length) ranked.push([P, { code: 'potholes', n: pot.length, lengthM: seg.lengthM }]);
  if (S) ranked.push([S, { code: seg.surface === 'unpaved' ? 'unpaved' : 'likelyUnpaved' }]);
  if (gar.length) ranked.push([G, { code: 'garbage', n: gar.length }]);
  if (pot.length && k >= 1.5) ranked.push([P / 2, { code: 'strict', tier }]);
  if (unv) ranked.push([1, { code: 'unverified', n: unv }]);
  if (fixed.length) ranked.push([0.5, { code: 'fixed' }]);
  ranked.sort((a, b) => b[0] - a[0]);

  return {
    score,
    band: bandFor(score),
    reasons: ranked.slice(0, 3).map(([, r]) => r),
    potholes: pot.length,
    confirmed: pot.length - unv,
    evidence: live.length,
    lastAt: Math.max(...live.map((e) => e.at)),
    ward: mostCommon(live.map((e) => e.ward)),
  };
}

/** Cache signature: changes when evidence changes, or once a day (freshness). */
export const ratingSig = (ev: Evidence[], now: number): string =>
  `${Math.floor(now / DAY)}|` +
  ev
    .map((e) => `${e.id}:${e.status}:${e.confirmations}`)
    .sort()
    .join(',');

export interface RatedSegment {
  key: string;
  wayId: number;
  cls: RoadClass;
  name: string | null;
  nameHi: string | null;
  mid: LngLat;
  coords: LngLat[];
  lengthM: number;
  rating: Rating & { score: number; band: Band };
}

/** Worst first, one row per way (its worst segment), Not rated excluded. */
export function rankWorst(rated: RatedSegment[], limit = 10): RatedSegment[] {
  const byWay = new Map<number, RatedSegment>();
  for (const s of rated) {
    if (s.rating.score === null) continue;
    const cur = byWay.get(s.wayId);
    if (!cur || s.rating.score < cur.rating.score) byWay.set(s.wayId, s);
  }
  return [...byWay.values()]
    .sort(
      (a, b) =>
        a.rating.score - b.rating.score || b.rating.potholes - a.rating.potholes || b.lengthM - a.lengthM
    )
    .slice(0, limit);
}

export interface NameLine {
  cls: string;
  coords: LngLat[];
  name: string | null;
  nameHi: string | null;
}

/** Nearest road name for a segment, from 'transportation_name' lines within 30 m (same class first). */
export function nearestName(
  mid: LngLat,
  cls: RoadClass,
  names: NameLine[],
  capM = 30
): { name: string | null; nameHi: string | null } {
  let same: NameLine | null = null;
  let sameD = Infinity;
  let any: NameLine | null = null;
  let anyD = Infinity;
  for (const n of names) {
    if (!n.name && !n.nameHi) continue;
    const { d } = nearestOnLine(mid, n.coords);
    if (d > capM) continue;
    if (n.cls === cls && d < sameD) {
      same = n;
      sameD = d;
    }
    if (d < anyD) {
      any = n;
      anyD = d;
    }
  }
  const hit = same ?? any;
  return hit ? { name: hit.name, nameHi: hit.nameHi } : { name: null, nameHi: null };
}

/** Compass bearing from a to b, degrees clockwise from north. */
export function bearingDeg(a: LngLat, b: LngLat): number {
  const [x, y] = xy(a, b);
  return ((Math.atan2(x, y) * 180) / Math.PI + 360) % 360;
}

/** Smallest absolute difference between two bearings (0..180). */
export function angleDiff(a: number, b: number): number {
  const d = Math.abs((((a - b) % 360) + 360) % 360);
  return d > 180 ? 360 - d : d;
}

/** P1. Rated stretch ahead on the road the rider is on. Only Poor and Very poor return a value. */
export function stretchAhead(
  pos: LngLat,
  headingDeg: number,
  current: { wayId: number; name: string | null },
  rated: RatedSegment[],
  cfg: { lookM: number; coneDeg: number; minPotholes: number } = C.ahead
): { band: Band; potholes: number; distM: number } | null {
  const ahead = rated.filter(
    (s) =>
      (s.wayId === current.wayId || (current.name !== null && s.name === current.name)) &&
      distM(pos, s.mid) <= cfg.lookM &&
      angleDiff(bearingDeg(pos, s.mid), headingDeg) <= cfg.coneDeg
  );
  const potholes = ahead.reduce((n, s) => n + s.rating.potholes, 0);
  if (!ahead.length || potholes < cfg.minPotholes) return null;
  const len = ahead.reduce((m, s) => m + s.lengthM, 0);
  const band = bandFor(Math.round(ahead.reduce((m, s) => m + s.rating.score * s.lengthM, 0) / len));
  if (band < 3) return null;
  const far = Math.max(...ahead.map((s) => distM(pos, s.mid) + s.lengthM / 2));
  return { band, potholes, distM: Math.min(cfg.lookM, Math.ceil(far / 500) * 500) };
}
