// Demo data on roads (ROAD-QUALITY-SPEC 8, mock mode only). Random seed points rarely touch a
// road, so the demo would show no ratings. This moves each off-road seed to the nearest road
// within 300 m and adds small pothole clusters so every band shows up. Pure and deterministic.

import type { Report } from '../../types';
import { REPORT_CONFIG, ROAD_CONFIG as C } from '../../utils/constants';
import {
  bboxOf,
  distM,
  growBbox,
  lineLengthM,
  nearestOnLine,
  pointAlong,
  type LngLat,
  type RoadPiece,
} from './roadQuality';

export interface SeedMove {
  id: string;
  lat: number;
  lng: number;
}

/** FNV-1a, 32 bit. */
export function hash32(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

const STEP_M = 60;

/** Distance (m) from the start of the line to its point nearest p. */
function alongOf(line: LngLat[], p: LngLat): number {
  let best = Infinity;
  let at = 0;
  let acc = 0;
  for (let i = 1; i < line.length; i++) {
    const { d, at: q } = nearestOnLine(p, [line[i - 1], line[i]]);
    if (d < best) {
      best = d;
      at = acc + distM(line[i - 1], q);
    }
    acc += distM(line[i - 1], line[i]);
  }
  return at;
}

export function planSeedMoves(
  seeds: Report[],
  pieces: RoadPiece[],
  now: number
): { moves: SeedMove[]; extras: Report[]; done: string[] } {
  const boxes = pieces.map((p) => growBbox(bboxOf(p.coords), C.demoSnapM));
  const moves: SeedMove[] = [];
  const extras: Report[] = [];
  const done: string[] = [];
  for (const s of seeds) {
    if (!s.id.startsWith('seed-') || s.type === 'jam' || /-s\d$/.test(s.id)) continue;
    const p: LngLat = [s.location.lng, s.location.lat];
    let best: { d: number; at: LngLat; piece: RoadPiece } | null = null;
    pieces.forEach((piece, i) => {
      const b = boxes[i];
      if (p[0] < b[0] || p[0] > b[2] || p[1] < b[1] || p[1] > b[3]) return;
      const hit = nearestOnLine(p, piece.coords);
      if (!best || hit.d < best.d) best = { ...hit, piece };
    });
    done.push(s.id);
    const near = best as { d: number; at: LngLat; piece: RoadPiece } | null;
    if (!near || near.d > C.demoSnapM) continue; // no road near: stays put, never rated
    if (near.d > C.matchRadiusM) moves.push({ id: s.id, lat: near.at[1], lng: near.at[0] });

    const h = hash32(s.id);
    // Every pothole seed gets 0-4 siblings, so a 2 km view shows several bands (spec 10.5).
    if (s.type !== 'pothole') continue;
    const line = near.piece.coords;
    const len = lineLengthM(line);
    const from = alongOf(line, near.at);
    const n = (h >>> 2) % 5;
    for (let i = 1; i <= n; i++) {
      const fwd = from + STEP_M * i;
      const m = fwd <= len ? fwd : from - STEP_M * i;
      if (m < 0) break;
      const at = pointAlong(line, m);
      const confirmations = (h >>> (4 + i * 3)) % 9;
      const id = `${s.id}-s${i}`;
      extras.push({
        id,
        type: 'pothole',
        location: { lat: at[1], lng: at[0], accuracy: 10 },
        imageUrl: '',
        imageHash: id,
        description: 'Demo data',
        status: confirmations >= REPORT_CONFIG.verificationThreshold ? 'verified' : 'unverified',
        confirmations,
        confirmedBy: Array.from({ length: confirmations }, (_, k) => `demo-user-${k}`),
        reportedBy: 'demo-user-0',
        timestamp: now - ((h >>> 8) % (3 * 24 * 60)) * 60_000,
        ward: s.ward,
      });
    }
  }
  return { moves, extras, done };
}
