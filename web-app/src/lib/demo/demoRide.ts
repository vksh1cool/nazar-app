// Demo ride: a road-following path for a simulated rider, so Drive Mode
// alerts can be shown on a laptop that never moves. Demo only.

import type { Coordinates } from '../../types';
import { calculateBearing, calculateDistance } from '../../utils/geo';

/** Public OSRM demo server: free, keyless, one call per ride. */
const OSRM = 'https://router.project-osrm.org/route/v1/driving';
const ROUTE_TIMEOUT_MS = 4000;
const EARTH_RADIUS_M = 6_371_000;
/** A route longer than this many times the straight line is a detour: ride straight instead. */
const MAX_DETOUR_RATIO = 2;

export interface RidePoint extends Coordinates {
  heading: number;
}

/** The point `distanceM` metres from `from` along `bearingDeg` (clockwise from north). */
export function destination(from: Coordinates, bearingDeg: number, distanceM: number): Coordinates {
  const d = distanceM / EARTH_RADIUS_M;
  const b = (bearingDeg * Math.PI) / 180;
  const lat1 = (from.lat * Math.PI) / 180;
  const lng1 = (from.lng * Math.PI) / 180;
  const lat2 = Math.asin(Math.sin(lat1) * Math.cos(d) + Math.cos(lat1) * Math.sin(d) * Math.cos(b));
  const lng2 =
    lng1 +
    Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(lat1), Math.cos(d) - Math.sin(lat1) * Math.sin(lat2));
  return { lat: (lat2 * 180) / Math.PI, lng: (lng2 * 180) / Math.PI };
}

/**
 * Start and end of a ride that passes `target`: `leadM` metres before it on the
 * line from `from`, and `pastM` metres beyond it.
 */
export function rideEnds(
  from: Coordinates,
  target: Coordinates,
  leadM = 500,
  pastM = 80
): { start: Coordinates; end: Coordinates } {
  const bearing = calculateDistance(from, target) < 5 ? 0 : calculateBearing(from, target);
  return {
    start: destination(target, (bearing + 180) % 360, leadM),
    end: destination(target, bearing, pastM),
  };
}

/** Road-following path from a to b; a straight line if routing fails or is slow. */
export async function roadPath(a: Coordinates, b: Coordinates): Promise<Coordinates[]> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ROUTE_TIMEOUT_MS);
  try {
    const res = await fetch(`${OSRM}/${a.lng},${a.lat};${b.lng},${b.lat}?overview=full&geometries=geojson`, {
      signal: ctrl.signal,
    });
    const json = (await res.json()) as { routes?: { geometry?: { coordinates?: [number, number][] } }[] };
    const coords = json?.routes?.[0]?.geometry?.coordinates ?? [];
    if (coords.length >= 2) return coords.map(([lng, lat]) => ({ lat, lng }));
  } catch {
    // Offline, blocked or slow: fall through to the straight line.
  } finally {
    clearTimeout(timer);
  }
  return [a, b];
}

function pathLength(path: Coordinates[]): number {
  let m = 0;
  for (let i = 1; i < path.length; i++) m += calculateDistance(path[i - 1], path[i]);
  return m;
}

/**
 * The ride: along the road from `start` towards the hazard, then straight
 * through the hazard itself and `pastM` metres beyond it. Mock hazards are
 * often off the road graph, so the last stretch is always a straight line
 * that passes the hazard; a long detour falls back to a straight ride.
 */
export async function ridePath(
  start: Coordinates,
  target: Coordinates,
  pastM: number
): Promise<Coordinates[]> {
  let path = await roadPath(start, target);
  if (pathLength(path) > MAX_DETOUR_RATIO * calculateDistance(start, target)) path = [start, target];
  const last = path[path.length - 1];
  const from = calculateDistance(last, target) > 5 ? last : (path[path.length - 2] ?? start);
  const bearing =
    calculateDistance(from, target) < 1 ? calculateBearing(start, target) : calculateBearing(from, target);
  if (calculateDistance(last, target) > 1) path = [...path, target];
  return [...path, destination(target, bearing, pastM)];
}

/** Points every `stepM` metres along a polyline, each with its heading. */
export function sample(path: Coordinates[], stepM: number): RidePoint[] {
  const out: RidePoint[] = [];
  if (stepM <= 0) return out;
  let carry = 0; // distance already travelled into the next segment
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i];
    const b = path[i + 1];
    const len = calculateDistance(a, b);
    if (len === 0) continue;
    const heading = calculateBearing(a, b);
    let d = carry;
    for (; d < len; d += stepM) {
      const f = d / len;
      out.push({ lat: a.lat + (b.lat - a.lat) * f, lng: a.lng + (b.lng - a.lng) * f, heading });
    }
    carry = d - len;
  }
  const last = path[path.length - 1];
  if (last && out.length) out.push({ ...last, heading: out[out.length - 1].heading });
  return out;
}
