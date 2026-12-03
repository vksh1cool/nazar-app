// Street map (MapLibre GL + OpenFreeMap, keyless). Loaded lazily so the shell,
// SOS and Report render before this ~280 KB gzip chunk arrives (MAP-SPEC 3.2).
//
// Data flow (MAP-SPEC 5): the store is the only source of truth. The map reads
// reports, filter, selection, centre and radius from it, and writes back only
// on user gestures (debounced pan/zoom, pin taps) through the store's setters.
// GPS comes from the existing location service; the map never opens its own.

import 'maplibre-gl/dist/maplibre-gl.css';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Map as MapGL,
  Marker,
  type MapLayerMouseEvent,
  type MapRef,
  type MapSourceDataEvent,
  type ViewStateChangeEvent,
} from 'react-map-gl/maplibre';
import type { GeoJSONSource, StyleSpecification } from 'maplibre-gl';
import type { Point } from 'geojson';
import { LocateFixed, Minus, Moon, Navigation, Plus, Route, Sun, SunMoon, WifiOff } from 'lucide-react';
import type { Coordinates } from '../../types';
import { useMapStore } from '../../store/mapStore';
import { useDemoStore } from '../../store/demoStore';
import { toast } from '../../store/toastStore';
import { locationService } from '../../services/location.service';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { useMapTheme } from '../../hooks/useMapTheme';
import { useFollowCamera } from '../../hooks/useFollowCamera';
import { useRoadRatings } from '../../hooks/useRoadRatings';
import { useRoadRatingStore } from '../../store/roadRatingStore';
import { useUserStore } from '../../store/userStore';
import { isRatedClass } from '../../lib/roads/roadQuality';
import { UI_TEXT } from '../../lib/roads/roadText';
import { toHazardFeatures, toPointFeatures } from '../../lib/geo/hazardsGeoJSON';
import { driveZoom, radiusToZoom, snapRadius, zoomToRadius } from '../../lib/geo/viewport';
import { calculateDistance } from '../../utils/geo';
import { MAP_CONFIG, ROAD_CONFIG } from '../../utils/constants';
import { cx } from '../../utils/cx';
import { loadStyle, type MapTheme } from './mapStyle';
import { INTERACTIVE_LAYERS } from './hazardLayers';
import { registerGlyphs } from './glyphs';
import { MapAttribution } from './MapAttribution';
import { ROAD_HIT_LAYER, ROAD_SOURCE } from './roadLayers';
import { RoadLegend } from './RoadLegend';
import { isLite, usePerfStore } from '../../store/perfStore';
import { RoadRatingCard, type RoadCardData } from './RoadRatingCard';

export interface NazarMapProps {
  mode: 'browse' | 'drive';
  /** Drive mode: id of the hazard being announced right now. */
  alertingId?: string | null;
  /** Drive mode: live heading in degrees, or null. */
  heading?: number | null;
  /** Drive mode: live speed in km/h, for zoom steps. */
  speedKmh?: number;
  className?: string;
  onUnavailable?: (reason: 'style' | 'webgl') => void;
}

interface Box {
  width: number;
  height: number;
  desktop: boolean;
}

type Padding = { top: number; right: number; bottom: number; left: number };

const NO_PADDING: Padding = { top: 0, right: 0, bottom: 0, left: 0 };
const TILE_ERRORS_FOR_OFFLINE = 3;
const TILE_ERROR_WINDOW_MS = 10_000;
const PAN_SETTLE_MS = 500;
const THEME_LABEL = { auto: 'Map theme: automatic', day: 'Map theme: day', night: 'Map theme: night' };
const ROADS_PREF_KEY = 'nazar.roadRatings';
const OWN_SOURCES = new Set(['hazards', 'riders', ROAD_SOURCE]);

function readRoadsPref(): boolean {
  try {
    return localStorage.getItem(ROADS_PREF_KEY) !== 'off';
  } catch {
    return true;
  }
}

type RoadCardState = RoadCardData & { key: string | null };

/** Insets for the header, side panel and dock (same as the old radar view). */
function paddingFor(box: Box, drive: boolean): Padding {
  if (drive) return NO_PADDING;
  return box.desktop
    ? { top: 88, right: 72, bottom: 24, left: 380 }
    : { top: 84, right: 56, bottom: 200, left: 16 };
}

function isDefaultCenter(c: Coordinates): boolean {
  return c.lat === MAP_CONFIG.defaultCenter.lat && c.lng === MAP_CONFIG.defaultCenter.lng;
}

export default function NazarMap({
  mode,
  alertingId = null,
  heading = null,
  speedKmh = 0,
  className,
  onUnavailable,
}: NazarMapProps) {
  const drive = mode === 'drive';
  const mapRef = useRef<MapRef>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<Box>({ width: 0, height: 0, desktop: false });
  const [style, setStyle] = useState<StyleSpecification | null>(null);
  const styleCache = useRef<Partial<Record<MapTheme, StyleSpecification>>>({});
  const loaded = useRef(false);
  // Map instance exists and its first style has loaded (camera effects wait for it).
  const [ready, setReady] = useState(false);
  const unavailableRef = useRef(onUnavailable);
  unavailableRef.current = onUnavailable;
  const [locating, setLocating] = useState(false);
  const [tilesFailing, setTilesFailing] = useState(false);
  const tileErrors = useRef<number[]>([]);
  const online = useOnlineStatus();
  const { theme, pref, cycle } = useMapTheme();
  const lite = usePerfStore((s) => s.lite);

  const center = useMapStore((s) => s.center);
  const viewRadius = useMapStore((s) => s.viewRadius);
  const userLocation = useMapStore((s) => s.userLocation);
  const reports = useMapStore((s) => s.reports);
  const filter = useMapStore((s) => s.filter);
  const selected = useMapStore((s) => s.selectedReport);
  const setCenter = useMapStore((s) => s.setCenter);
  const setUserLocation = useMapStore((s) => s.setUserLocation);
  const setViewRadius = useMapStore((s) => s.setViewRadius);
  const setSelectedReport = useMapStore((s) => s.setSelectedReport);
  const riders = useDemoStore((s) => s.riders);

  const padding = paddingFor(box, drive);
  const usablePx = Math.max(
    1,
    Math.min(box.width - padding.left - padding.right, box.height - padding.top - padding.bottom)
  );
  const usablePxRef = useRef(usablePx);
  usablePxRef.current = usablePx;

  // ---- container size -------------------------------------------------------
  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () =>
      setBox({
        width: el.clientWidth,
        height: el.clientHeight,
        desktop: window.matchMedia('(min-width: 768px)').matches,
      });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // ---- style (day / night), fetched once per theme -------------------------
  useEffect(() => {
    let alive = true;
    const cached = styleCache.current[theme];
    if (cached) {
      setStyle(cached);
      return;
    }
    loadStyle(theme)
      .then((s) => {
        styleCache.current[theme] = s;
        if (alive) setStyle(s);
      })
      .catch(() => {
        // Before the first load this means no street map at all: fall back.
        // After it, keep showing the style we already have.
        if (alive && !loaded.current) unavailableRef.current?.('style');
      });
    return () => {
      alive = false;
    };
  }, [theme]);

  // ---- hazard + rider data ---------------------------------------------------
  const hazards = useMemo(
    () =>
      toHazardFeatures(reports, filter, {
        selectedId: selected?.id ?? null,
        alertingId: drive ? alertingId : null,
      }),
    [reports, filter, selected?.id, alertingId, drive]
  );
  const riderPoints = useMemo(() => toPointFeatures(drive ? [] : riders), [riders, drive]);
  const dataRef = useRef({ hazards, riders: riderPoints });
  dataRef.current = { hazards, riders: riderPoints };
  // Last data object pushed into each source instance (a style swap makes new ones).
  const pushed = useRef(new WeakMap<object, unknown>());

  const push = useCallback(() => {
    const map = mapRef.current?.getMap();
    if (!map) return;
    for (const id of ['hazards', 'riders'] as const) {
      const source = map.getSource(id) as GeoJSONSource | undefined;
      const data = dataRef.current[id];
      if (!source || pushed.current.get(source) === data) continue;
      pushed.current.set(source, data);
      source.setData(data);
    }
  }, []);
  useEffect(push, [hazards, riderPoints, push]);

  // ---- road ratings (ROAD-QUALITY-SPEC 7) ---------------------------------------
  const [roadsOn, setRoadsOn] = useState(readRoadsPref);
  const [roadCard, setRoadCard] = useState<RoadCardState | null>(null);
  const lang = useUserStore((s) => s.prefs.voiceLanguage);
  const ratedCount = useRoadRatingStore((s) => s.rated.length);
  const liveRated = useRoadRatingStore((s) =>
    roadCard?.key ? s.rated.find((r) => r.key === roadCard.key) : undefined
  );
  // A rated road that drops out of the rated list (panned away, reports aged out) closes its
  // card, so the card never shows a stale rating without its outline.
  const hadLive = useRef(false);
  useEffect(() => {
    // Runs before the check below, so a newly selected road starts fresh.
    hadLive.current = false;
  }, [roadCard?.key]);
  useEffect(() => {
    if (liveRated) hadLive.current = true;
    else if (hadLive.current) {
      hadLive.current = false;
      setRoadCard((c) => (c?.key ? null : c));
    }
  }, [liveRated]);
  const roads = useRoadRatings(mapRef, {
    enabled: roadsOn,
    drive,
    selectedKey: drive ? null : (roadCard?.key ?? null),
    ready,
  });
  const toggleRoads = () => {
    const next = !roadsOn;
    setRoadsOn(next);
    if (!next) setRoadCard(null);
    try {
      localStorage.setItem(ROADS_PREF_KEY, next ? 'on' : 'off');
    } catch {
      // private mode: the toggle still works for this session
    }
  };
  // Base road and road-name layer ids, for taps on roads with no rating.
  const baseRoadLayers = useMemo(() => {
    const ids = (sl: string, type?: string) =>
      (style?.layers ?? [])
        .filter((l) => 'source-layer' in l && l['source-layer'] === sl && (!type || l.type === type))
        .map((l) => l.id);
    return { roads: ids('transportation', 'line'), names: ids('transportation_name') };
  }, [style]);
  const onStyleData = useCallback(() => {
    push();
    roads.push();
  }, [push, roads]);
  useEffect(() => {
    if (!roadCard) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setRoadCard(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [roadCard]);

  // ---- browse: GPS once on open (same as the old view) ------------------------
  const locate = useCallback(
    async (announceErrors: boolean) => {
      setLocating(true);
      try {
        const { lat, lng } = await locationService.getCurrentLocation();
        setCenter({ lat, lng });
        setUserLocation({ lat, lng });
      } catch (error) {
        if (announceErrors) {
          toast.error('Could not find your location', error instanceof Error ? error.message : undefined);
        }
      } finally {
        setLocating(false);
      }
    },
    [setCenter, setUserLocation]
  );

  useEffect(() => {
    if (!drive) void locate(false);
  }, [drive, locate]);

  // ---- browse: store -> camera -------------------------------------------------
  // The (center, radius) pair the map itself last wrote; skip echoing it back.
  const mapWrote = useRef<{ center: Coordinates; radius: number } | null>(null);

  useEffect(() => {
    if (drive || !box.width || !ready) return;
    const map = mapRef.current?.getMap();
    if (!map) return;
    const echo = mapWrote.current;
    if (echo && echo.center === center && echo.radius === viewRadius) return;
    if (isDefaultCenter(center)) return; // no fix yet: stay on the India overview
    const zoom = radiusToZoom(viewRadius, center.lat, usablePx);
    const cam = map.getCenter();
    const off = calculateDistance({ lat: cam.lat, lng: cam.lng }, center);
    if (off < viewRadius * 0.01 && Math.abs(map.getZoom() - zoom) < 0.015) return;
    map.easeTo({ center: [center.lng, center.lat], zoom, padding, duration: isLite() ? 0 : 350 });
    // padding is derived from box; listing box keeps the deps honest.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [center, viewRadius, usablePx, drive, box, ready]);

  // ---- user gestures -> store (browse) / pause follow (drive) ---------------
  const follow = useFollowCamera(mapRef, {
    enabled: drive && ready,
    location: userLocation,
    heading,
    speedKmh,
    mapHeight: box.height,
  });
  const userMoving = useRef(false);
  const settleTimer = useRef<number>();
  useEffect(() => () => window.clearTimeout(settleTimer.current), []);

  const onMoveStart = (e: ViewStateChangeEvent) => {
    if (!e.originalEvent) return; // our own easeTo, not a gesture
    userMoving.current = true;
    if (drive) follow.pause();
  };

  const onMoveEnd = () => {
    if (!userMoving.current) return;
    userMoving.current = false;
    if (drive) {
      follow.scheduleResume();
      return;
    }
    window.clearTimeout(settleTimer.current);
    settleTimer.current = window.setTimeout(() => {
      const map = mapRef.current?.getMap();
      if (!map) return;
      const cam = map.getCenter();
      const st = useMapStore.getState();
      const radius = snapRadius(
        zoomToRadius(map.getZoom(), cam.lat, usablePxRef.current),
        MAP_CONFIG.viewRadii
      );
      const camCenter = { lat: cam.lat, lng: cam.lng };
      const moved = calculateDistance(camCenter, st.center) > 0.25 * st.viewRadius;
      if (radius === st.viewRadius && !moved) return;
      if (radius !== st.viewRadius) st.setViewRadius(radius);
      if (moved) st.setCenter(camCenter);
      const after = useMapStore.getState();
      mapWrote.current = { center: after.center, radius: after.viewRadius };
    }, PAN_SETTLE_MS);
  };

  // ---- taps ---------------------------------------------------------------------
  const onClick = (e: MapLayerMouseEvent) => {
    const map = mapRef.current?.getMap();
    if (!map) return;
    const feats = e.features ?? [];
    // Hazards win over roads.
    const f = feats.find((x) => x.layer.id === 'hz-hit' || x.layer.id === 'hz-cluster');
    if (f) {
      setRoadCard(null);
      if (f.layer.id === 'hz-cluster') {
        const source = map.getSource('hazards') as GeoJSONSource;
        const coords = (f.geometry as Point).coordinates as [number, number];
        void source
          .getClusterExpansionZoom(f.properties.cluster_id as number)
          .then((zoom) =>
            map.easeTo({ center: coords, zoom: zoom + 0.5, padding, duration: isLite() ? 0 : 500 })
          );
        return;
      }
      const report = useMapStore.getState().reports.find((r) => r.id === f.properties.id);
      if (report) setSelectedReport(report);
      return;
    }
    if (!roadsOn) return;
    const hit = feats.find((x) => x.layer.id === ROAD_HIT_LAYER);
    const seg = hit && useRoadRatingStore.getState().rated.find((r) => r.key === hit.properties.k);
    if (seg) {
      setSelectedReport(null);
      setRoadCard({ key: seg.key, cls: seg.cls, name: seg.name, nameHi: seg.nameHi, rating: seg.rating });
      return;
    }
    // A plain road: show it as Not rated. Anything else: close the card.
    const { x, y } = e.point;
    const box = (r: number): [[number, number], [number, number]] => [
      [x - r, y - r],
      [x + r, y + r],
    ];
    const layers = baseRoadLayers.roads.filter((id) => map.getLayer(id));
    const road = layers.length
      ? map.queryRenderedFeatures(box(8), { layers }).find((x) => isRatedClass(x.properties.class))
      : undefined;
    if (!road || !isRatedClass(road.properties.class)) {
      setRoadCard(null);
      return;
    }
    const cls = road.properties.class;
    const nameLayers = baseRoadLayers.names.filter((id) => map.getLayer(id));
    const names = nameLayers.length ? map.queryRenderedFeatures(box(24), { layers: nameLayers }) : [];
    const named = names.find((n) => n.properties.class === cls) ?? names[0];
    const p = named?.properties ?? {};
    setSelectedReport(null);
    setRoadCard({
      key: null,
      cls,
      name: (p['name:en'] ?? p['name:latin'] ?? p.name ?? null) as string | null,
      nameHi: (p['name:hi'] ?? null) as string | null,
      rating: null,
    });
  };

  // A report sheet opening closes the road card.
  useEffect(() => {
    if (selected) setRoadCard(null);
  }, [selected]);

  // Bring a selected pin into view if it is off screen (never zoom out).
  useEffect(() => {
    const map = mapRef.current?.getMap();
    if (drive || !map || !selected) return;
    const { lat, lng } = selected.location;
    if (!map.getBounds().contains([lng, lat]))
      map.easeTo({ center: [lng, lat], duration: isLite() ? 0 : 400, padding });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.id, drive]);

  // ---- load and failure handling ----------------------------------------------
  const onLoad = () => {
    loaded.current = true;
    setReady(true);
    const map = mapRef.current?.getMap();
    if (!map) return;
    registerGlyphs(map);
    if (!drive) map.touchZoomRotate.disableRotation();
    push();
  };

  const onError = (e: { error?: Error; sourceId?: string }) => {
    const sourceId = e.sourceId;
    if (!loaded.current && !sourceId) {
      unavailableRef.current?.(/webgl/i.test(e.error?.message ?? '') ? 'webgl' : 'style');
      return;
    }
    if (!sourceId || OWN_SOURCES.has(sourceId)) return;
    const now = Date.now();
    tileErrors.current = [...tileErrors.current.filter((t) => now - t < TILE_ERROR_WINDOW_MS), now];
    if (tileErrors.current.length >= TILE_ERRORS_FOR_OFFLINE) setTilesFailing(true);
  };

  const onSourceData = (e: MapSourceDataEvent) => {
    if (!tilesFailing || !e.tile || OWN_SOURCES.has(e.sourceId)) return;
    tileErrors.current = [];
    setTilesFailing(false);
  };

  // ---- initial camera ----------------------------------------------------------
  const initialViewState = useMemo(() => {
    const st = useMapStore.getState();
    const fix = st.userLocation ?? locationService.getCachedLocation();
    if (drive) {
      const at = fix ?? st.center;
      return {
        longitude: at.lng,
        latitude: at.lat,
        zoom: driveZoom(speedKmh, MAP_CONFIG.drive),
        pitch: lite ? 0 : MAP_CONFIG.drive.pitch,
      };
    }
    const at = !isDefaultCenter(st.center) ? st.center : fix;
    if (!at) {
      return {
        longitude: MAP_CONFIG.defaultCenter.lng,
        latitude: MAP_CONFIG.defaultCenter.lat,
        zoom: MAP_CONFIG.noLocationZoom,
      };
    }
    return {
      longitude: at.lng,
      latitude: at.lat,
      zoom: radiusToZoom(st.viewRadius, at.lat, usablePx),
      padding,
    };
    // Computed once, when the container has a size.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [box.width > 0]);

  // ---- render --------------------------------------------------------------------
  const radii = MAP_CONFIG.viewRadii;
  const radiusIndex = Math.max(0, radii.indexOf(viewRadius));
  const night = theme === 'night';
  const fixHeading = drive ? null : (locationService.getLastFix()?.heading ?? null);
  const offline = !online || tilesFailing;
  const ThemeIcon = pref === 'auto' ? SunMoon : pref === 'day' ? Sun : Moon;
  const usableCenterX = padding.left + (box.width - padding.left - padding.right) / 2;

  return (
    <div
      ref={containerRef}
      className={cx('absolute inset-0 overflow-hidden', drive ? 'bg-canvas' : 'map-grid z-map', className)}
      aria-label={drive ? 'Road map, follows you' : 'Street map of nearby reports'}
    >
      {style && box.width > 0 && (
        <MapGL
          ref={mapRef}
          mapStyle={style}
          initialViewState={initialViewState}
          minZoom={MAP_CONFIG.minZoom - (isDefaultCenter(center) ? 5 : 0)}
          maxZoom={MAP_CONFIG.maxZoom}
          maxPitch={drive && !lite ? 60 : 0}
          pixelRatio={lite ? 1 : Math.min(window.devicePixelRatio || 1, 2)}
          maxTileCacheSize={lite ? 64 : null}
          dragRotate={drive}
          touchPitch={drive}
          attributionControl={false}
          canvasContextAttributes={{ antialias: false }}
          fadeDuration={lite || drive ? 0 : 300}
          interactiveLayerIds={
            drive ? undefined : roadsOn ? [...INTERACTIVE_LAYERS, ROAD_HIT_LAYER] : INTERACTIVE_LAYERS
          }
          onLoad={onLoad}
          onStyleData={onStyleData}
          onError={onError}
          onSourceData={onSourceData}
          onMoveStart={onMoveStart}
          onMoveEnd={onMoveEnd}
          onClick={onClick}
          cursor="auto"
          style={{ position: 'absolute', inset: 0 }}
        >
          {userLocation && (
            <Marker
              longitude={userLocation.lng}
              latitude={userLocation.lat}
              rotation={fixHeading ?? 0}
              rotationAlignment={drive ? 'viewport' : 'map'}
              pitchAlignment="map"
              anchor="center"
            >
              <span className="pointer-events-none relative block" role="img" aria-label="Your location">
                <span className="absolute inset-0 -m-3 rounded-full bg-accent/20" />
                {(drive ? heading !== null : fixHeading !== null) && (
                  <span
                    className="absolute left-1/2 -top-3 h-0 w-0 -translate-x-1/2 border-x-[6px] border-b-[10px] border-x-transparent border-b-accent"
                    aria-hidden
                  />
                )}
                <span className="relative block h-4 w-4 rounded-full bg-accent ring-[3px] ring-white" />
              </span>
            </Marker>
          )}
        </MapGL>
      )}

      {drive ? (
        <>
          {follow.paused && (
            <button
              type="button"
              onClick={follow.recenter}
              className="absolute bottom-3 left-1/2 z-controls inline-flex h-12 -translate-x-1/2 items-center gap-2 rounded-full bg-accent px-5 text-sm font-semibold text-white shadow-overlay"
            >
              <Navigation size={18} aria-hidden />
              Re-centre
            </button>
          )}
          <MapAttribution dark className="bottom-1 right-2 !text-[11px] opacity-80" />
        </>
      ) : (
        <>
          <div
            className="absolute right-3 z-controls flex flex-col overflow-hidden rounded-xl bg-surface shadow-overlay ring-1 ring-line "
            style={{ top: box.desktop ? 96 : 128 }}
          >
            <MapControl
              label="Zoom in"
              onClick={() => setViewRadius(radii[Math.max(0, radiusIndex - 1)])}
              disabled={radiusIndex === 0}
            >
              <Plus size={18} aria-hidden />
            </MapControl>
            <MapControl
              label="Zoom out"
              onClick={() => setViewRadius(radii[Math.min(radii.length - 1, radiusIndex + 1)])}
              disabled={radiusIndex === radii.length - 1}
            >
              <Minus size={18} aria-hidden />
            </MapControl>
            <MapControl label="Centre on my location" onClick={() => void locate(true)} busy={locating}>
              <LocateFixed size={18} aria-hidden className={cx(userLocation && 'text-accent')} />
            </MapControl>
            <MapControl label={THEME_LABEL[pref]} onClick={cycle}>
              <ThemeIcon size={18} aria-hidden />
            </MapControl>
            <MapControl
              label={roadsOn ? UI_TEXT[lang].toggleOn : UI_TEXT[lang].toggleOff}
              onClick={toggleRoads}
              pressed={roadsOn}
            >
              <Route size={18} aria-hidden className={cx(!roadsOn && 'text-ink-3')} />
            </MapControl>
          </div>

          <MapAttribution
            dark={night}
            className={box.desktop ? 'left-[396px] top-24' : 'left-3 top-[84px]'}
          />

          {roadCard ? (
            <RoadRatingCard
              road={liveRated ? { ...roadCard, rating: liveRated.rating } : roadCard}
              theme={theme}
              lang={lang}
              onClose={() => setRoadCard(null)}
              className={box.desktop ? 'bottom-4 left-[396px] w-[360px]' : 'bottom-[calc(152px+max(1rem,env(safe-area-inset-bottom)))] left-4 right-4'}
            />
          ) : (
            roadsOn &&
            (ratedCount > 0 ? (
              <RoadLegend
                theme={theme}
                lang={lang}
                className={box.desktop ? 'bottom-4 left-[396px]' : 'bottom-[calc(152px+max(1rem,env(safe-area-inset-bottom)))] left-3'}
              />
            ) : (
              // Ratings only extract at z14+: say so instead of a silent, empty toggle.
              radiusToZoom(viewRadius, center.lat, usablePx) < ROAD_CONFIG.minExtractZoom && (
                <button
                  type="button"
                  onClick={() => setViewRadius(MAP_CONFIG.viewRadii[0])}
                  className={cx(
                    'absolute z-controls h-11 whitespace-nowrap rounded-full bg-surface px-3 text-xs font-medium text-ink shadow-overlay ring-1 ring-line',
                    box.desktop ? 'bottom-4 left-[396px]' : 'bottom-[calc(152px+max(1rem,env(safe-area-inset-bottom)))] left-3'
                  )}
                >
                  {UI_TEXT[lang].zoomIn}
                </button>
              )
            ))
          )}

          <div
            className="pointer-events-none absolute z-controls flex -translate-x-1/2 flex-col items-center gap-1.5"
            style={{ top: box.desktop ? 124 : 110, left: box.desktop ? usableCenterX : '50%' }}
          >
            {!userLocation && !locating && box.width > 0 && (
              <p className="whitespace-nowrap rounded-full bg-surface px-3 py-1.5 text-xs font-medium text-ink-2 shadow-overlay ring-1 ring-line">
                Location off · last known area
              </p>
            )}
            {offline && <OfflinePill />}
          </div>
        </>
      )}
      {drive && offline && (
        <div className="absolute left-1/2 top-3 z-controls -translate-x-1/2">
          <OfflinePill />
        </div>
      )}
    </div>
  );
}

function OfflinePill() {
  return (
    <p className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-ink px-3 py-1.5 text-xs font-medium text-surface shadow-overlay">
      <WifiOff size={14} aria-hidden />
      Offline. Roads may be incomplete.
    </p>
  );
}

function MapControl({
  label,
  onClick,
  disabled,
  busy,
  pressed,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  busy?: boolean;
  pressed?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      aria-busy={busy || undefined}
      aria-pressed={pressed}
      className={cx(
        'grid h-11 w-11 place-items-center border-b border-line text-ink transition-colors last:border-b-0 hover:bg-subtle disabled:text-ink-3',
        busy && ''
      )}
    >
      {children}
    </button>
  );
}
