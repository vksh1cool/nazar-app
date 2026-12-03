// Rates the roads around the reports in view and paints them (ROAD-QUALITY-SPEC 7.2).
// Reads only tiles MapLibre already loaded (querySourceFeatures): no extra requests, no key.
// Work is throttled (1 s, 2.5 s on low-end devices, 5 s in Drive Mode), waits for the map to
// be idle, and skips every road with no report near it before any maths.

import { useCallback, useEffect, useRef, type RefObject } from 'react';
import type { MapRef } from 'react-map-gl/maplibre';
import type { GeoJSONFeature, GeoJSONSource, Map as MaplibreMap } from 'maplibre-gl';
import type { Feature, FeatureCollection, LineString } from 'geojson';
import type { Report } from '../types';
import { useMapStore } from '../store/mapStore';
import { useRoadRatingStore } from '../store/roadRatingStore';
import { usePerfStore } from '../store/perfStore';
import { DATA_SOURCE, DEBUG, ROAD_CONFIG as C } from '../utils/constants';
import { planSeedMoves } from '../lib/roads/demoSeeds';
import {
  RATED_CLASSES,
  bboxOf,
  growBbox,
  isRatedClass,
  matchReports,
  nearestName,
  piecesToSegments,
  rateSegment,
  ratingSig,
  type Band,
  type Bbox,
  type LngLat,
  type NameLine,
  type Rating,
  type RatedSegment,
  type RoadPiece,
  type Segment,
} from '../lib/roads/roadQuality';
import { ROAD_LAYER_IDS, ROAD_SOURCE } from '../components/Map/roadLayers';

const BASE_SOURCE = 'openmaptiles';

type Props = { k: string; b: Band; sel: 0 | 1 };
type RoadFeature = Feature<LineString, Props>;

interface RateEntry {
  sig: string;
  rating: Rating;
  name: string | null;
  nameHi: string | null;
  named: boolean;
}

const inBbox = (bb: Bbox, lng: number, lat: number) =>
  lng >= bb[0] && lng <= bb[2] && lat >= bb[1] && lat <= bb[3];
const bboxesOverlap = (a: Bbox, b: Bbox) => a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];

/** MapLibre road features -> pieces, keeping only lines with a report within ~20 m (null = all). */
function toPieces(feats: GeoJSONFeature[], reports: Report[] | null): RoadPiece[] {
  const out: RoadPiece[] = [];
  for (const f of feats) {
    if (typeof f.id !== 'number') continue;
    const cls = f.properties.class;
    if (!isRatedClass(cls)) continue;
    const surface =
      f.properties.surface === 'unpaved' ? 'unpaved' : f.properties.surface === 'paved' ? 'paved' : null;
    const g = f.geometry;
    const lines =
      g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
    for (const raw of lines) {
      const coords = raw as LngLat[];
      if (coords.length < 2) continue;
      const bb = growBbox(bboxOf(coords), 20);
      if (reports && !reports.some((r) => inBbox(bb, r.location.lng, r.location.lat))) continue;
      out.push({ wayId: f.id, cls, surface, coords });
    }
  }
  return out;
}

function nameLines(map: MaplibreMap): NameLine[] {
  const out: NameLine[] = [];
  for (const f of map.querySourceFeatures(BASE_SOURCE, { sourceLayer: 'transportation_name' })) {
    const p = f.properties;
    const name = (p['name:en'] ?? p['name:latin'] ?? p.name ?? null) as string | null;
    const nameHi = (p['name:hi'] ?? null) as string | null;
    const g = f.geometry;
    const lines =
      g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
    for (const c of lines) out.push({ cls: String(p.class ?? ''), coords: c as LngLat[], name, nameHi });
  }
  return out;
}

export interface RoadRatingsApi {
  /** Re-push data and visibility (call after a style swap). */
  push: () => void;
}

export function useRoadRatings(
  mapRef: RefObject<MapRef>,
  opts: { enabled: boolean; drive: boolean; selectedKey: string | null; ready: boolean }
): RoadRatingsApi {
  const { enabled, drive, selectedKey, ready } = opts;
  const reports = useMapStore((s) => s.reports);
  const segCache = useRef(new Map<string, Segment>());
  const rateCache = useRef(new Map<string, RateEntry>());
  const rated = useRef<RatedSegment[]>([]);
  const pushed = useRef(new WeakMap<object, string>());
  const lastInput = useRef('');
  const lastRun = useRef(0);
  const timer = useRef<number>();
  const reportsVersion = useRef(0);
  const optsRef = useRef(opts);
  optsRef.current = opts;
  /** Demo seeds already checked against the roads this session. */
  const seedsDone = useRef(new Set<string>());

  /** Push the current rated list into the map source (cheap; deduped per source instance). */
  const push = useCallback(() => {
    const map = mapRef.current?.getMap();
    if (!map) return;
    const on = optsRef.current.enabled;
    for (const id of ROAD_LAYER_IDS) {
      if (map.getLayer(id) && map.getLayoutProperty(id, 'visibility') !== (on ? 'visible' : 'none')) {
        map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
      }
    }
    const source = map.getSource(ROAD_SOURCE) as GeoJSONSource | undefined;
    if (!source) return;
    const sel = optsRef.current.selectedKey;
    const list = on ? rated.current : [];
    const sig = `${on}|${sel}|` + list.map((s) => `${s.key}:${s.rating.band}`).join(',');
    if (pushed.current.get(source) === sig) return;
    pushed.current.set(source, sig);
    const data: FeatureCollection<LineString, Props> = {
      type: 'FeatureCollection',
      features: list.map<RoadFeature>((s) => ({
        type: 'Feature',
        properties: { k: s.key, b: s.rating.band, sel: s.key === sel ? 1 : 0 },
        geometry: { type: 'LineString', coordinates: s.coords },
      })),
    };
    source.setData(data);
  }, [mapRef]);

  const compute = useCallback(() => {
    const map = mapRef.current?.getMap();
    if (!map || !optsRef.current.enabled) return;
    const t0 = performance.now();
    const now = Date.now();
    const zoom = map.getZoom();
    const b = map.getBounds();
    const padLng = (b.getEast() - b.getWest()) * 0.1;
    const padLat = (b.getNorth() - b.getSouth()) * 0.1;
    const view: Bbox = [
      b.getWest() - padLng,
      b.getSouth() - padLat,
      b.getEast() + padLng,
      b.getNorth() + padLat,
    ];
    const extract =
      zoom >= C.minExtractZoom && !!map.getSource(BASE_SOURCE) && map.isSourceLoaded(BASE_SOURCE);
    const input = `${reportsVersion.current}|${view.map((v) => v.toFixed(4)).join(',')}|${extract}|${Math.floor(now / 86_400_000)}`;
    if (input === lastInput.current) return;
    lastInput.current = input;

    const all = useMapStore.getState().reports;
    const inView = all.filter((r) => r.type !== 'jam' && inBbox(view, r.location.lng, r.location.lat));
    let feats = 0;
    if (inView.length && extract) {
      const raw = map.querySourceFeatures(BASE_SOURCE, {
        sourceLayer: 'transportation',
        filter: ['in', ['get', 'class'], ['literal', RATED_CLASSES]],
      });
      feats = raw.length;
      if (DATA_SOURCE === 'mock') {
        // Demo only (spec 8): put seeds that sit in the strict view onto roads, once each.
        const strict: Bbox = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()];
        const fresh = inView.filter(
          (r) =>
            r.id.startsWith('seed-') &&
            !seedsDone.current.has(r.id) &&
            inBbox(strict, r.location.lng, r.location.lat)
        );
        if (fresh.length) {
          const plan = planSeedMoves(fresh, toPieces(raw, null), now);
          for (const id of plan.done) seedsDone.current.add(id);
          const known = new Set(all.map((r) => r.id));
          const extras = plan.extras.filter((e) => !known.has(e.id));
          if (plan.moves.length || extras.length) {
            useMapStore.getState().applyDemoSeedMoves(plan.moves, extras);
            lastInput.current = ''; // the store change schedules a fresh compute
          }
        }
      }
      const cache = segCache.current;
      for (const s of piecesToSegments(toPieces(raw, inView))) {
        cache.delete(s.key); // re-insert = most recent last
        cache.set(s.key, s);
      }
      while (cache.size > C.maxCachedSegments) cache.delete(cache.keys().next().value as string);
    }

    // Rate every cached road that touches the view, with all of its reports: a segment is at
    // most chunkM long, so its reports sit within chunkM + matchRadiusM of the view. Without
    // this a road's score would change as the camera pans past its far end.
    const segs = [...segCache.current.values()].filter((s) => bboxesOverlap(s.bbox, view));
    const near = growBbox(view, C.chunkM + C.matchRadiusM);
    const matchable = all.filter((r) => r.type !== 'jam' && inBbox(near, r.location.lng, r.location.lat));
    const evidence = matchReports(matchable, segs, now);
    const byKey = new Map(segs.map((s) => [s.key, s]));
    const next: RatedSegment[] = [];
    let names: NameLine[] | null = null;
    for (const [key, ev] of evidence) {
      const seg = byKey.get(key);
      if (!seg) continue;
      const sig = ratingSig(ev, now);
      let entry = rateCache.current.get(key);
      if (!entry || entry.sig !== sig) {
        entry = {
          sig,
          rating: rateSegment(seg, ev, now),
          name: entry?.name ?? null,
          nameHi: entry?.nameHi ?? null,
          named: entry?.named ?? false,
        };
        rateCache.current.set(key, entry);
      }
      const r = entry.rating;
      if (r.score === null || r.band === null) continue;
      if (!entry.named && extract) {
        names ??= nameLines(map);
        Object.assign(entry, nearestName(seg.mid, seg.cls, names), { named: true });
      }
      next.push({
        key,
        wayId: seg.wayId,
        cls: seg.cls,
        name: entry.name,
        nameHi: entry.nameHi,
        mid: seg.mid,
        coords: seg.coords,
        lengthM: seg.lengthM,
        rating: { ...r, score: r.score, band: r.band },
      });
    }
    rated.current = next;
    push();
    useRoadRatingStore.getState().set(next, now);
    if (DEBUG) {
      console.debug(
        '[roads] %d feats, %d segs, %d rated, %s ms',
        feats,
        segs.length,
        next.length,
        (performance.now() - t0).toFixed(1)
      );
    }
  }, [mapRef, push]);

  /** Trailing throttle, run when the browser is idle. */
  const schedule = useCallback(() => {
    if (timer.current !== undefined) return;
    const every = optsRef.current.drive
      ? C.driveComputeEveryMs
      : usePerfStore.getState().lite // one answer with Lite mode (user toggle, Save-Data, device)
        ? C.computeEveryMsLowEnd
        : C.computeEveryMs;
    const wait = Math.max(0, lastRun.current + every - Date.now());
    timer.current = window.setTimeout(() => {
      const run = () => {
        timer.current = undefined;
        lastRun.current = Date.now();
        compute();
      };
      if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 1000 });
      else run();
    }, wait);
  }, [compute]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  // Reports changed: recompute.
  useEffect(() => {
    reportsVersion.current++;
    if (enabled && ready) schedule();
  }, [reports, enabled, ready, schedule]);

  // Map settled, or base tiles finished loading.
  useEffect(() => {
    const map = mapRef.current?.getMap();
    if (!map || !ready) return;
    const onIdle = () => optsRef.current.enabled && schedule();
    const onData = (e: { sourceId?: string; isSourceLoaded?: boolean }) => {
      if (e.sourceId === BASE_SOURCE && e.isSourceLoaded && optsRef.current.enabled) schedule();
    };
    map.on('idle', onIdle);
    map.on('sourcedata', onData);
    return () => {
      map.off('idle', onIdle);
      map.off('sourcedata', onData);
    };
  }, [mapRef, ready, schedule]);

  // Toggle and selection: push only, no recompute.
  useEffect(() => {
    if (!enabled) lastInput.current = '';
    push();
  }, [enabled, selectedKey, drive, push]);

  return { push };
}
