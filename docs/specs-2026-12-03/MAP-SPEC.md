# Nazar map spec: MapLibre street map (free, no key)

Date: 2026-12-03. Deadline: Kiroween, about 4 Dec 2026. Build time target: 4 to 5 hours.
Base code read: `nazar-app-wt/submit/web-app` (branch `claude/submission-2026-12-03`). Read only, nothing there was changed.

Owner ask (3 Dec): a free, open-source map with a detailed street layout and road structure, a data flow that is not confusing, an app that is not jumbled, and features that are properly implemented. Voice wording is a separate piece of work. This spec only covers the map and the one hook the voice needs (section 8).

## 0. Decisions in one screen

| Topic | Decision |
|---|---|
| Renderer | `maplibre-gl` **5.24.1** (exact pin) |
| React wrapper | `react-map-gl` **8.1.3**, imported from `react-map-gl/maplibre` |
| Tiles and styles | OpenFreeMap public instance, no key: day = `liberty`, night = `dark` |
| Hazard pins | One GeoJSON source with clustering. Grey = unverified, red = confirmed. Glyph shows the type |
| User dot | React-map-gl `Marker`, fed from the existing store. We do **not** use MapLibre's GeolocateControl (it opens a second GPS watcher) |
| Drive Mode | Map card with follow camera, heading-up, tilt 55 degrees, speed-based zoom |
| Fallback | If style or WebGL fails: the current radar view stays in the repo as `LegacyProximityMap` and is shown with a one-line notice |
| Loading | `React.lazy`, so first paint does not pay for the map chunk |
| Not chosen | maplibre-gl 6.20.0 (latest, builds fine, but a new major 6 days before the deadline); Protomaps and VersaTiles (need hosting or a key for good coverage) |

Why 5.24.1 and not 6.20.0: both built cleanly in a scratch Vite project with react-map-gl 8.1.3 (checked 3 Dec). 5.24.1 is smaller (284 KB gzip vs 309 KB) and one major older, which means fewer unknowns on a hard deadline. Upgrade to 6.x after the submission by changing one version number and re-running section 11.

## 1. What touches the map today

The current map is a hand-drawn SVG "radar": no tiles, no roads. Reports are placed by distance and bearing from `center` on a dotted grid (`MapView.tsx` header comment says it was meant to be swapped for a tiled map).

Files that read or write map state (all under `web-app/src/`):

| File | Role | Change |
|---|---|---|
| `components/Map/MapView.tsx` | Draws the grid, rings, pins, user dot, zoom buttons, "Location off" pill, demo riders | Becomes a small switch (lazy `NazarMap`, fallback to legacy). Old body moves to `LegacyProximityMap.tsx` unchanged |
| `components/Map/ReportsPanel.tsx` | Side panel and mobile dock list. Reads `viewRadius`, `center`, `filter`, calls `setViewRadius`, `loadReportsAround` | No code change. It must keep working because the map keeps `center` and `viewRadius` in step (section 5) |
| `components/Map/ReportListItem.tsx` | List row | None |
| `hooks/useReportsInView.ts` | Reports within `center` and `viewRadius`, with counts. Used by the list and the old map | Keep for the list. The new map does not use it |
| `store/mapStore.ts` | `center`, `viewRadius`, `filter`, `reports`, `selectedReport`, `driveMode`, `userLocation`, spatial index | No new fields. See section 5 for who writes what |
| `services/location.service.ts` | Single shared GPS watcher, last-fix cache, derived speed and heading | None. The map must go through it |
| `hooks/useDriveAlerts.ts` | Drive Mode GPS subscription, proximity alerts, `lastAlert.reportId` | None, except that its state is read by the Drive map |
| `components/DriveMode/DriveModeView.tsx` | Dark HUD with speed, heading, last alert, hazard list | Add a map card (section 7) |
| `components/DriveMode/DriveModeToggle.tsx` | Switches `driveMode` | None |
| `components/Report/ReportDetailsSheet.tsx` | Bottom sheet for `selectedReport`; distance uses `userLocation ?? center` | None |
| `components/Report/ReportModal.tsx` | Report flow. Takes its own GPS fix, no map | None |
| `components/Report/reportTypes.ts` | `REPORT_TYPE_META` (icon, label, colour per type) | Reused for glyphs. Type colours stay for list and sheet |
| `components/Demo/DemoMenu.tsx`, `store/demoStore.ts` | Jam simulation: fake riders (`riders`), creates a verified `jam` report | None. Map draws `riders` (section 4.4) |
| `App.tsx` | `driveMode ? <DriveModeView/> : <MapView/>`; `loadReportsAround(center)` whenever `center` changes | None |
| `utils/constants.ts` | `MAP_CONFIG` (default centre, radii 500/1000/2000/5000 m), `REGION_CONFIG` | Add keys (section 3.4) |
| `utils/geo.ts` | distance, bearing, side | None |
| `index.css` | `.map-grid` backdrop | Reused as the lazy-load placeholder |
| `tailwind.config.js` | z-index scale `map 0, markers 10, controls 20, dock 30` | None |
| `vite.config.ts` | PWA runtime cache has a `maps.googleapis.com` rule (unused) | Replace with OpenFreeMap rules (section 9) |
| `package.json` | No map library today | Add two dependencies |
| Docs: `docs/ARCHITECTURE.md` (lines 63, 339 to 355), `.kiro/specs/civic-map-spec.md` (lines 11, 336) | Still say Google Maps or Mapbox | One-line edit: "MapLibre GL + OpenFreeMap, keyless" |

Note for the builder: `MapView.tsx`, `App.tsx` and `AppHeader.tsx` have **uncommitted edits** in the worktree (another agent added the demo riders and officer view). Start from the latest commit on that branch, keep the `demoRiders` overlay, and do not overwrite their changes.

## 2. Tile source: what was checked (3 Dec 2026)

Source: OpenFreeMap public instance. Checked with `curl`, no key, no cookie.

| Check | Result |
|---|---|
| `https://tiles.openfreemap.org/styles/liberty` | 200, 43 KB, 111 layers, 61 road layers |
| `.../styles/bright` | 200, 49 KB, 119 layers |
| `.../styles/positron` | 200, 25 KB |
| `.../styles/dark` | 200, 21 KB, 47 layers, 18 road layers |
| TileJSON `https://tiles.openfreemap.org/planet` | 200. `tiles: https://tiles.openfreemap.org/planet/20261122_124456_pt/{z}/{x}/{y}.pbf`, `maxzoom: 14` (MapLibre over-zooms to 19 by itself), version 3.16.0 |
| Tile headers | `access-control-allow-origin: *`, `cache-control: public, max-age=315360000` |
| Glyphs | `.../fonts/Noto Sans Regular/0-255.pbf` and `Noto Sans Bold` 200; Devanagari range `2304-2559.pbf` 200, so Hindi place names render |
| Sprite | `.../sprites/ofm_f384/ofm.json` 200 |

India coverage, z14 tiles fetched at three cities (decoded size, classes found in the tile):

| City | Tile | Size | Road classes present |
|---|---|---|---|
| Varanasi Cantt | 14/11969/7000 | 67 KB | primary, secondary, tertiary, minor, service, path, residential |
| Mumbai Bandra | 14/11507/7309 | 218 KB | trunk, primary, secondary, tertiary, minor, service, path, residential |
| Delhi CP | 14/11706/6831 | 227 KB | secondary, tertiary, minor, service, path, residential |

Each tile also contained `transportation_name` (street names), `building`, `name:hi` (Hindi names) and `oneway`.

**Road structure the tiles carry** (from the TileJSON field list): `class`, `subclass`, `oneway`, `ramp`, `brunnel` (bridge/tunnel/ford), `expressway`, `surface`, `toll`, `network`, plus road names and route refs in `transportation_name`.

**Lane counts are NOT in the data.** The OpenMapTiles schema has no `lanes` field (the one "lane" string found in the style was part of a URL, not a field). Do not promise lane counts in the UI or the pitch. Say "road classes, one-way arrows, flyovers, tunnels, street names".

Attribution (required), quoted from `https://openfreemap.org/`:
> "Attribution is required. If you are using MapLibre, they are automatically added, you have nothing to do. ... OpenFreeMap © OpenMapTiles Data from OpenStreetMap. You do not need to display the OpenFreeMap part, but it is nice if you do."

Our layout hides MapLibre's default attribution corner behind the dock and side panel, so we render our own pill (section 6.4). The text must stay: `© OpenStreetMap contributors · © OpenMapTiles · OpenFreeMap`, each linked.

Usage limits, quoted from the same page:
> "Using our public instance is completely free: there are no limits on the number of map views or requests. There's no registration, no user database, no API keys, and no cookies."
> "Is commercial usage allowed? Yes."
> "Can my app download areas for offline use? Yes, as long as each download is at most 3,000 tiles and at most 50 MB, uses at most 4 parallel requests, and sends a unique User-Agent identifying your app."
> Terms of Service (updated 24 Nov 2026) forbid "collect data from the service in automated ways, except for offline downloads as described".

What this means for us:
- No bulk offline download and no prefetch loops. We only cache tiles the user actually looked at (service worker, section 9).
- "No SLA": the page says "I don't offer SLA guarantees". Hence the fallback in section 6.5 is a requirement, not polish.
- Self-hosting is possible later (weekly PMTiles planet downloads exist). Not needed for the hackathon. The style URLs are config (section 3.4), so swapping is one env var.

## 3. Packages and config

### 3.1 Install (run in `web-app/`, by the builder, not by this spec's author)

```bash
npm i maplibre-gl@5.24.1 react-map-gl@8.1.3 --save-exact
```

No other runtime dependency. `react-map-gl` 8.1.3 pulls `@vis.gl/react-maplibre` 8.1.3 and has `maplibre-gl >=1.13.0` as a peer, so 5.24.1 satisfies it. Types ship with both. The app already has TypeScript 5.9.3 and `skipLibCheck: true`, which is needed (with TS 5.6 the transitive `kdbush` types error out; the app is not affected).

### 3.2 Measured bundle cost (scratch Vite 5.4.11 build, 3 Dec)

| Chunk | Raw | Gzip |
|---|---|---|
| maplibre-gl 5.24.1 JS (own chunk) | 1,055 KB | 284 KB |
| maplibre-gl CSS | 70 KB | 10 KB |
| react-map-gl glue (in app chunk) | about 8 KB | about 2 KB |
| (for reference) maplibre-gl 6.20.0 JS | 1,126 KB | 309 KB |

The map is a heavy chunk. Rules:
- Load it with `React.lazy(() => import('./NazarMap'))` so the shell, SOS and report button render first. SOS must never wait on the map.
- Import the CSS inside `NazarMap.tsx` (`import 'maplibre-gl/dist/maplibre-gl.css'`) so it travels with the lazy chunk.
- Workbox default precache limit is 2 MiB per file; the 1.05 MB chunk fits. If the build warns, set `workbox.maximumFileSizeToCacheInBytes: 3 * 1024 * 1024`.
- Acceptance check in section 11 fails if the main entry chunk grows by more than 20 KB gzip.

### 3.3 Mobile 375 px notes

- Map fills its parent (`absolute inset-0`), parent is already full-bleed.
- Use `padding` on camera moves (same insets the old view used) so the "centre" is the middle of the visible area, not under the side panel or the dock:
  - desktop: `{ top: 88, right: 72, bottom: 24, left: 380 }`
  - mobile (under 768 px): `{ top: 84, right: 56, bottom: 200, left: 16 }`
- Mid-range Android: `antialias: false`, `fadeDuration: 0` in Drive Mode, `maxPitch: 60`, no 3D buildings (section 4.2).
- Touch targets: pin hit circles are 44 px wide (section 4.3). Map controls keep the existing 44 px buttons.

### 3.4 Config additions (`utils/constants.ts`)

No hard-coded URLs in components. Add to `MAP_CONFIG`:

```ts
export const MAP_CONFIG = {
  defaultCenter: REGION_CONFIG.mapCenter,
  viewRadii: [500, 1000, 2000, 5000],
  defaultViewRadius: 2000,
  // new:
  styleUrls: {
    day: import.meta.env.VITE_MAP_STYLE_DAY ?? 'https://tiles.openfreemap.org/styles/liberty',
    night: import.meta.env.VITE_MAP_STYLE_NIGHT ?? 'https://tiles.openfreemap.org/styles/dark',
  },
  styleTimeoutMs: 8000,
  minZoom: 9,
  maxZoom: 19,
  noLocationZoom: REGION_CONFIG.mapZoom, // India overview until we have a fix
  nightFromHour: 19,  // local device time, India is one time zone
  nightToHour: 6,
  drive: { pitch: 55, resumeFollowMs: 8000, zoomSlow: 17, zoomMid: 16, zoomFast: 15 },
};
```

Add the two optional keys (names only) to `web-app/.env.example`: `VITE_MAP_STYLE_DAY`, `VITE_MAP_STYLE_NIGHT`. Both are optional; the defaults work with no `.env` at all.

## 4. Map component

### 4.1 New and changed files

```
src/components/Map/MapView.tsx            switch: lazy NazarMap, fallback to LegacyProximityMap
src/components/Map/LegacyProximityMap.tsx old MapView body, export renamed, otherwise untouched
src/components/Map/NazarMap.tsx           the MapLibre view (browse and drive modes)
src/components/Map/mapStyle.ts            fetch, clean, and extend the OpenFreeMap style
src/components/Map/hazardLayers.ts        source + layer specs + glyph images
src/components/Map/MapAttribution.tsx     attribution pill
src/lib/geo/hazardsGeoJSON.ts             reports -> FeatureCollection (+ test)
src/lib/geo/viewport.ts                   radius <-> zoom, snap, bearing smoothing (+ test)
src/hooks/useMapTheme.ts                  day / night / auto, persisted
src/hooks/useFollowCamera.ts              Drive Mode camera
```

### 4.2 Style loading (`mapStyle.ts`)

We fetch the style JSON ourselves, not via URL, for three reasons: a timeout we control, a place to clean the style, and hazard layers baked into the style so they survive a day/night switch.

```ts
import type { StyleSpecification } from 'maplibre-gl';
import { MAP_CONFIG } from '../../utils/constants';
import { hazardSource, hazardLayers } from './hazardLayers';

export type MapTheme = 'day' | 'night';

export async function loadStyle(theme: MapTheme): Promise<StyleSpecification> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), MAP_CONFIG.styleTimeoutMs);
  try {
    const res = await fetch(MAP_CONFIG.styleUrls[theme], { signal: controller.signal });
    if (!res.ok) throw new Error(`Map style ${res.status}`);
    const base = (await res.json()) as StyleSpecification;
    return withNazarLayers(cleanStyle(base));
  } finally {
    clearTimeout(timer);
  }
}

function cleanStyle(style: StyleSpecification): StyleSpecification {
  return {
    ...style,
    layers: style.layers.filter(
      (l) =>
        // heavy on mid-range phones; flat buildings stay
        l.id !== 'building-3d' &&
        // India map-policy caution: no country/state borders drawn (owner to confirm, see section 12)
        !('source-layer' in l && l['source-layer'] === 'boundary')
    ),
  };
}

function withNazarLayers(style: StyleSpecification): StyleSpecification {
  return {
    ...style,
    sources: { ...style.sources, hazards: hazardSource() },
    layers: [...style.layers, ...hazardLayers()],
  };
}
```

The service worker caches the style (section 9), so the second visit works offline.

Baking `hazards` into the style means a `setStyle` for day/night keeps the pins with no re-adding code. Data is pushed with `setData` (section 4.3).

### 4.3 Hazard pins (`hazardsGeoJSON.ts`, `hazardLayers.ts`)

Colour rule (matches the plan: "grey unverified, red confirmed"):

| Report status | Pin colour | Notes |
|---|---|---|
| `unverified` | grey `#71717a` | |
| `verified`, `in-progress` | red `#dc2626` | |
| `resolved` | red at 45 % opacity | only if the repository still returns them |

The type (pothole, garbage, jam) is shown by a white glyph inside the pin. The glyph comes from `REPORT_TYPE_META[type].icon`, so there is one source of truth for icons. The per-type colours stay in the list and the detail sheet only.

`hazardsGeoJSON.ts`:

```ts
import type { FeatureCollection, Point } from 'geojson';
import type { Report, ReportType } from '../../types';

export interface HazardProps {
  id: string;
  type: ReportType;
  c: 0 | 1;          // 1 = confirmed (verified or in-progress or resolved)
  pending: 0 | 1;    // still in the offline outbox
  resolved: 0 | 1;
}

export function toHazardFeatures(
  reports: Report[],
  filter: ReportType | 'all'
): FeatureCollection<Point, HazardProps> {
  return {
    type: 'FeatureCollection',
    features: reports
      .filter((r) => filter === 'all' || r.type === filter)
      .map((r) => ({
        type: 'Feature' as const,
        id: r.id,
        geometry: { type: 'Point' as const, coordinates: [r.location.lng, r.location.lat] },
        properties: {
          id: r.id,
          type: r.type,
          c: r.status === 'unverified' ? 0 : 1,
          pending: r.syncState === 'pending' ? 1 : 0,
          resolved: r.status === 'resolved' ? 1 : 0,
        },
      })),
  };
}
```

Note the GeoJSON order is `[lng, lat]`. Unit test below checks it.

`hazardLayers.ts` (ids are prefixed `hz-`):

```ts
const RED = '#dc2626', GREY = '#71717a';
const tone: ExpressionSpecification = ['case', ['==', ['get', 'c'], 1], RED, GREY];
const clusterTone: ExpressionSpecification = ['case', ['>', ['get', 'confirmed'], 0], RED, GREY];

export const hazardSource = (): GeoJSONSourceSpecification => ({
  type: 'geojson',
  data: { type: 'FeatureCollection', features: [] },
  promoteId: 'id',                 // string ids work with feature-state
  cluster: true,
  clusterRadius: 48,
  clusterMaxZoom: 15,              // above 15 every pin is shown on its own
  clusterProperties: { confirmed: ['+', ['get', 'c']] },
});

export const hazardLayers = (): LayerSpecification[] => [
  { id: 'hz-cluster', type: 'circle', source: 'hazards', filter: ['has', 'point_count'],
    paint: { 'circle-color': clusterTone, 'circle-stroke-color': '#fff', 'circle-stroke-width': 2,
             'circle-radius': ['step', ['get', 'point_count'], 15, 10, 19, 50, 24] } },
  { id: 'hz-cluster-count', type: 'symbol', source: 'hazards', filter: ['has', 'point_count'],
    layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': ['Noto Sans Bold'], 'text-size': 13,
              'text-allow-overlap': true },
    paint: { 'text-color': '#fff' } },
  // pulse ring while Drive Mode is announcing this hazard
  { id: 'hz-alerting', type: 'circle', source: 'hazards', filter: ['!', ['has', 'point_count']],
    paint: { 'circle-radius': 26, 'circle-color': RED,
             'circle-opacity': ['case', ['boolean', ['feature-state', 'alerting'], false], 0.28, 0] } },
  { id: 'hz-pin', type: 'circle', source: 'hazards', filter: ['!', ['has', 'point_count']],
    paint: { 'circle-color': tone, 'circle-stroke-color': '#fff', 'circle-stroke-width': 2,
             'circle-radius': ['case', ['boolean', ['feature-state', 'selected'], false], 16, 12],
             'circle-opacity': ['case', ['==', ['get', 'resolved'], 1], 0.45, 1] } },
  { id: 'hz-glyph', type: 'symbol', source: 'hazards', filter: ['!', ['has', 'point_count']],
    layout: { 'icon-image': ['concat', 'hz-', ['get', 'type']], 'icon-size': 0.8,
              'icon-allow-overlap': true, 'icon-ignore-placement': true } },
  { id: 'hz-pending', type: 'circle', source: 'hazards',
    filter: ['all', ['!', ['has', 'point_count']], ['==', ['get', 'pending'], 1]],
    paint: { 'circle-radius': 4, 'circle-color': '#fbbf24', 'circle-stroke-color': '#fff',
             'circle-stroke-width': 1.5, 'circle-translate': [9, -9] } },
  // invisible 44 px touch target, always on top
  { id: 'hz-hit', type: 'circle', source: 'hazards', filter: ['!', ['has', 'point_count']],
    paint: { 'circle-radius': 22, 'circle-opacity': 0 } },
];
```

Glyph images are generated from the lucide components so icons are never duplicated. Register them lazily so they survive style switches:

```ts
import { renderToStaticMarkup } from 'react-dom/server';
import { REPORT_TYPE_META } from '../Report/reportTypes';

export function registerGlyphs(map: maplibregl.Map) {
  map.on('styleimagemissing', (e) => {
    const type = e.id.startsWith('hz-') ? (e.id.slice(3) as ReportType) : null;
    if (!type || !(type in REPORT_TYPE_META)) return;
    const Icon = REPORT_TYPE_META[type].icon;
    const svg = renderToStaticMarkup(<Icon size={32} color="#fff" strokeWidth={2.5} />);
    const img = new Image(32, 32);
    img.onload = () => { if (!map.hasImage(e.id)) map.addImage(e.id, img, { pixelRatio: 2 }); };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}
```

(If the lucide SVG lacks `xmlns`, add it in the string; builder checks once in devtools: the glyphs must appear.)

Feeding data (inside `NazarMap`):

```ts
const reports = useMapStore((s) => s.reports);
const filter = useMapStore((s) => s.filter);
const fc = useMemo(() => toHazardFeatures(reports, filter), [reports, filter]);
const fcRef = useRef(fc); fcRef.current = fc;

const push = useCallback(() => {
  (mapRef.current?.getMap().getSource('hazards') as GeoJSONSource | undefined)?.setData(fcRef.current);
}, []);
useEffect(push, [fc, push]);          // data changed
// style (re)loaded: <Map onStyleData={push} onLoad={push} />
```

Unclustered selection state:

```ts
const prev = useRef<string | null>(null);
useEffect(() => {
  const map = mapRef.current?.getMap(); if (!map?.getSource('hazards')) return;
  if (prev.current) map.setFeatureState({ source: 'hazards', id: prev.current }, { selected: false });
  if (selectedId)   map.setFeatureState({ source: 'hazards', id: selectedId },   { selected: true });
  prev.current = selectedId ?? null;
}, [selectedId, fc]);
```

Click handling (`<Map onClick interactiveLayerIds={['hz-hit','hz-cluster']}>`):

```ts
const onClick = (e: MapLayerMouseEvent) => {
  const f = e.features?.[0]; if (!f) return;
  if (f.layer.id === 'hz-cluster') {
    const src = map.getSource('hazards') as GeoJSONSource;
    src.getClusterExpansionZoom(f.properties.cluster_id).then((zoom) =>
      map.easeTo({ center: (f.geometry as Point).coordinates as [number, number], zoom: zoom + 0.5 }));
    return;
  }
  const report = useMapStore.getState().reports.find((r) => r.id === f.properties.id);
  if (report) setSelectedReport(report);
};
```

Cursor: `onMouseEnter/Leave` on those layers set `cursor="pointer"` (desktop only, optional).

### 4.4 Other overlays

- **Demo riders** (`useDemoStore((s) => s.riders)`): a second small GeoJSON source `riders` (circle, violet `#8b5cf6`, radius 5, white stroke) added in `withNazarLayers` the same way as `hazards`; `setData` in an effect on `riders`. Keep visible in browse mode only.
- **View radius ring** (optional, P2): not needed. The list says "N reports within 2 km"; the ring is the one thing the old view had that helps explain this. If time allows, draw one dashed circle layer from `turf`-free math (64-point polygon around `center` with radius `viewRadius`) in source `radius-ring`. Skip if short on time.

### 4.5 User dot and heading

Not a layer. One `Marker`, so it is easy to style and label:

```tsx
{userLocation && (
  <Marker longitude={userLocation.lng} latitude={userLocation.lat}
          rotation={heading ?? 0} rotationAlignment="map" pitchAlignment="map" anchor="center">
    <div role="img" aria-label="Your location" className="relative">
      <span className="absolute inset-0 -m-3 animate-ping rounded-full bg-sky-400/30" />
      {heading !== null && <HeadingCone />}      {/* small CSS triangle, sky-500 */}
      <span className="relative block h-4 w-4 rounded-full bg-sky-500 shadow-md ring-[3px] ring-white" />
    </div>
  </Marker>
)}
```

`heading` comes from `locationService.getLastFix()?.heading` (null when unknown, then no cone). In browse mode the map stays north-up, so the cone points the real direction. In Drive Mode the map rotates heading-up, so use `rotation={0}` there (the cone points up the screen). `userLocation` is written by the existing code, not by the map (section 5).

Accuracy circle: skip for the hackathon (the Drive HUD already shows "GPS ±N m").

### 4.6 Component API

```ts
interface NazarMapProps {
  mode: 'browse' | 'drive';
  /** drive mode only: id of the hazard being announced right now */
  alertingId?: string | null;
  /** drive mode only: live heading in degrees, or null */
  heading?: number | null;
  /** drive mode only: live speed km/h, for zoom steps */
  speedKmh?: number;
  className?: string;
  onUnavailable?: (reason: 'style' | 'webgl' | 'tiles') => void;
}
export default function NazarMap(props: NazarMapProps): JSX.Element;
```

`MapView.tsx` after the change:

```tsx
const NazarMap = lazy(() => import('./NazarMap'));

export function MapView() {
  const [broken, setBroken] = useState<null | 'style' | 'webgl'>(null);
  if (broken || !hasWebGL()) return <LegacyProximityMap notice={noticeFor(broken)} />;
  return (
    <Suspense fallback={<div className="map-grid absolute inset-0 z-map" aria-busy />}>
      <NazarMap mode="browse" onUnavailable={(r) => r !== 'tiles' && setBroken(r)} />
    </Suspense>
  );
}
```

`hasWebGL()`: create a canvas, `getContext('webgl2') || getContext('webgl')`. (MapLibre 5 no longer exports `supported()`.)

Map options passed to `<Map>`:

```tsx
<Map
  ref={mapRef}
  mapStyle={style}                      // object from loadStyle
  initialViewState={initial}            // see below
  minZoom={MAP_CONFIG.minZoom} maxZoom={MAP_CONFIG.maxZoom}
  maxPitch={mode === 'drive' ? 60 : 0}
  dragRotate={mode === 'drive'}
  touchPitch={mode === 'drive'}
  attributionControl={false}            // we render MapAttribution ourselves
  antialias={false}
  fadeDuration={mode === 'drive' ? 0 : 300}
  interactiveLayerIds={['hz-hit', 'hz-cluster']}
  onLoad={onLoad} onStyleData={push} onError={onError}
  onMoveEnd={onMoveEnd} onMoveStart={onMoveStart} onClick={onClick}
  style={{ position: 'absolute', inset: 0 }}
/>
```

In browse mode also call `map.touchZoomRotate.disableRotation()` in `onLoad` so a two-finger twist does not rotate the map.

Initial view: if `userLocation ?? locationService.getCachedLocation()` exists, `{ center, zoom: radiusToZoom(viewRadius, ...), padding }`; otherwise `{ center: MAP_CONFIG.defaultCenter, zoom: MAP_CONFIG.noLocationZoom }` and the existing "Location off · last known area" pill.

## 5. Data flow (one direction, one writer per field)

The old view did its own geolocation, centring and radius changes. The new map must not add a second brain. Rule: **the Zustand store is the only source of truth; the map is a view that reports user gestures back through the store's existing setters.**

```
locationService (one watchPosition)
   │ fixes
   ├─> browse: NazarMap.locate()  ──> store.setUserLocation + setCenter
   └─> drive : useDriveAlerts     ──> store.setUserLocation

reportsRepository ──> store.reports ──> toHazardFeatures ──> map source "hazards"   (map never writes reports)
                              └──────> useReportsInView ──> ReportsPanel list       (unchanged)

user pans/zooms the map ──(debounced moveend, user-made only)──> store.setCenter / setViewRadius
buttons (+, -, locate) ───> store setters ───> map.easeTo({...}) with programmatic guard
tap on pin ───> store.setSelectedReport ───> ReportDetailsSheet + feature-state "selected"
```

Who writes what:

| Field | Written by | Read by the map |
|---|---|---|
| `reports`, `filter` | repository, filter chips | yes, to build GeoJSON |
| `center` | map moveend (user gesture), locate button | yes: moves camera when changed from outside |
| `viewRadius` | zoom buttons, list panel "show larger area", map pinch (snapped) | yes: sets zoom when changed from outside |
| `userLocation` | `NazarMap.locate()` in browse, `useDriveAlerts` in drive | yes: dot |
| `selectedReport` | pin tap, list tap | yes: feature-state |
| `driveMode` | toggle | no |

Guards that stop feedback loops (the usual cause of a jumpy map):

1. **Programmatic flag.** Every `easeTo/flyTo/jumpTo` we call sets `programmatic.current = true`, cleared in the next `moveend`. `onMoveEnd` ignores events while the flag is set, and also ignores events where `e.originalEvent` is undefined.
2. **Debounce and threshold.** After a user gesture, wait 500 ms, then call `setCenter` only if the new centre is more than `0.25 * viewRadius` from the store's centre. This keeps `loadReportsAround(center)` in `App.tsx` from firing on every nudge.
3. **Radius snapping.** After a user zoom, compute the radius the visible area represents, snap it to the nearest of `MAP_CONFIG.viewRadii` on a log scale, and call `setViewRadius` only when it changes. Beyond 5 km the list stays at 5 km; the map just shows more clusters.
4. **Store to map.** Effects on `center` and `viewRadius` call `easeTo` only when the camera is not already within 1 % of the target.

`viewport.ts` (pure, unit tested):

```ts
const M_PER_PX_Z0 = 78271.51696;   // MapLibre uses 512 px tiles
export const metersPerPixel = (lat: number, zoom: number) =>
  (M_PER_PX_Z0 * Math.cos((lat * Math.PI) / 180)) / 2 ** zoom;

/** Zoom at which `radiusM` spans half of the smaller usable dimension. */
export function radiusToZoom(radiusM: number, lat: number, usablePx: number): number {
  const halfPx = Math.max(64, usablePx / 2 - 8);       // same 64 px floor and 8 px margin as the old view
  return Math.log2((M_PER_PX_Z0 * Math.cos((lat * Math.PI) / 180) * halfPx) / radiusM);
}
export function zoomToRadius(zoom: number, lat: number, usablePx: number): number {
  const halfPx = Math.max(64, usablePx / 2 - 8);
  return metersPerPixel(lat, zoom) * halfPx;
}
export function snapRadius(r: number, radii: readonly number[]): number {
  return radii.reduce((best, x) => (Math.abs(Math.log(x / r)) < Math.abs(Math.log(best / r)) ? x : best), radii[0]);
}
/** shortest-path angle blend, result in [0, 360) */
export function lerpAngle(from: number, to: number, t: number): number {
  const d = ((to - from + 540) % 360) - 180;
  return (from + d * t + 360) % 360;
}
```

`usablePx` = the smaller of the usable width and height after insets, as in the old `MapView` (`usableW`, `usableH`).

Zoom buttons keep their current meaning: `+` picks the next smaller radius, `-` the next larger, then `easeTo({ zoom: radiusToZoom(...), duration: 350 })`. The locate button calls `locationService.getCurrentLocation()` as today, then `setCenter` and `setUserLocation`; the effect moves the camera.

## 6. Behaviour details

### 6.1 Day and night (`useMapTheme.ts`)

```ts
type ThemePref = 'auto' | 'day' | 'night';
// auto: night between nightFromHour and nightToHour by device clock; also night in Drive Mode after dark
// persisted in localStorage 'nazar.mapTheme' inside try/catch (private mode can throw)
```

- Browse mode: `auto` follows the clock. A small sun/moon button joins the existing control column and cycles auto, day, night. Use lucide `SunMoon`, `Sun`, `Moon`; `aria-label` says the current setting.
- Drive mode: same hook, no extra control (no touching while riding). Night = `dark` style.
- Switching theme calls `setStyle` with the other prebuilt style object (fetch both lazily, keep the last in a ref). The pins stay because `hazards` is part of the style.
- Dark style has 18 road layers against 61 in `liberty`. It is intentionally simpler; street names still show. That is acceptable for night glance use. If roads look too faint, raise `line-opacity` of layers whose id starts with `road` in `cleanStyle` for night (one `map` over layers). Not required.

### 6.2 Clustering

Defined in `hazardSource` above. Cluster colour is red if any member is confirmed, otherwise grey. Count label is the abbreviated count. Tap zooms into the cluster (`getClusterExpansionZoom`). Above zoom 15 nothing clusters, so in Drive Mode (zoom 15 to 17) every hazard is its own pin.

### 6.3 Selection and the details sheet

Tap pin: `setSelectedReport(report)`; `ReportDetailsSheet` opens as today. Camera: if the pin is outside the visible area, `easeTo({ center, duration: 400 })` keeping the current zoom (never zoom out). Sheet height is not compensated in this version (P2: add `padding.bottom` while a report is selected).

### 6.4 Attribution pill (`MapAttribution.tsx`)

Fixed text, always visible, never covered by the dock:
- desktop: `absolute z-controls`, top 96 px, left 396 px (right of the 380 px side panel)
- mobile: `absolute z-controls`, top 84 px, left 12 px, `text-[10px]`
- content: `© OpenStreetMap contributors · © OpenMapTiles · OpenFreeMap`, each a link (`target="_blank" rel="noopener"`)
- dark variant (`bg-zinc-900/80 text-zinc-300`) when theme is night

### 6.5 Fallback when tiles fail

Three levels, each with a plain message and no dead end:

| Failure | Detect | What the user sees |
|---|---|---|
| WebGL missing, or style JSON fails or times out (8 s) | `hasWebGL()` false, `loadStyle` rejects, or `error` event before first `load` | `LegacyProximityMap` (the old radar view, fully working with pins) plus a pill: "Street map unavailable. Showing the simple radar view." Retries the style fetch on the `online` event and every 30 s; on success it swaps back |
| Tiles fail after the map loaded (user went offline) | 3 or more `error` events with `e.sourceId === 'openmaptiles'` in 10 s and no tile `data` event | Already-loaded tiles stay. Pins and the user dot keep working (GeoJSON is local). Small pill: "Offline. Roads may be incomplete." Hidden when a tile loads again |
| Whole app offline | `useOnlineStatus()` false | Same pill as above; service worker serves cached tiles where it has them |

SOS and report never depend on the map, so they are unaffected in all three cases.

## 7. Drive Mode map

`DriveModeView.tsx` keeps its structure (status strip, speed, alert card, hazard list, bump button). Add one framed map card between the status strip and the alert card; remove nothing.

```tsx
<div className="relative my-3 min-h-[200px] flex-1 overflow-hidden rounded-3xl ring-1 ring-white/10">
  <Suspense fallback={<div className="absolute inset-0 bg-zinc-900" aria-busy />}>
    <NazarMap mode="drive" heading={heading} speedKmh={speedKmh}
              alertingId={showAlert ? lastAlert?.reportId : null} />
  </Suspense>
  {/* speed moves onto the map card, top-left, large but compact */}
  <div className="absolute left-3 top-3 rounded-2xl bg-zinc-950/70 px-3 py-1.5 backdrop-blur">
    <span className="text-5xl font-bold tabular">{Math.round(speedKmh)}</span>
    <span className="ml-1 text-sm text-zinc-400">km/h</span>
  </div>
</div>
```

- The existing big centred speed block (`text-[6.5rem]`) is replaced by the overlay above, otherwise the map card has no room at 375 x 667. The "Slow down" pill and heading line move to the right of the status strip or under the speed overlay (builder's choice; keep both).
- Layout budget at 375 x 667: header pad 96, status 36, hazard card at most 130 (limit list to 2 rows on small screens with `max-h-24`), bump button 44, bottom pad 112. Map card must stay at least 200 px tall; if not, hide the "Mount your phone..." footnote in the hazard card.
- **Follow camera** (`useFollowCamera.ts`):
  - On every GPS fix (`userLocation` changes) call `map.easeTo({ center, bearing, pitch: 55, zoom, duration: 900, easing: (t) => t, essential: true, offset: [0, mapHeight * 0.2] })`. The offset puts the user dot in the lower third so there is more road ahead.
  - `bearing`: only when `speedKmh >= 5` and `heading !== null`, smoothed with `lerpAngle(current, heading, 0.35)`. Below 5 km/h keep the last bearing (a GPS heading at a standstill is noise and makes the map spin).
  - `zoom` by speed: under 20 km/h = 17, 20 to 50 = 16, over 50 = 15 (config `drive.zoomSlow/Mid/Fast`). Change zoom only when the step changes, to avoid breathing.
  - Dot rotation is 0 in this mode (map is heading-up).
- **User drags the map**: follow pauses, a "Re-centre" pill appears (48 px high), and follow resumes automatically after 8 s without touch or on pill tap.
- **Alerting pin**: when `alertingId` is set, `setFeatureState({ source: 'hazards', id }, { alerting: true })`; cleared when it becomes null or changes. This is the only link between voice and map (section 8).
- No GeolocateControl: `useDriveAlerts` already owns the single `locationService.subscribe`.
- Night: auto theme applies, so a ride after 19:00 is dark with no tapping.

## 8. Contract with the voice work

Voice wording, tone and sentiment are specified elsewhere. This spec only requires:
1. The map reads `lastAlert.reportId` from `useDriveAlerts` and highlights that pin while the alert card is visible.
2. The map never plays sound and never calls `speechService`.
3. The map must not add GPS subscriptions (it would double the battery use and could confuse heading).

## 9. PWA and caching (`vite.config.ts`)

Replace the unused `maps.googleapis.com` rule with these. Only tiles the user actually viewed get cached; no prefetch, no loops (OpenFreeMap terms, section 2).

```ts
{ urlPattern: /^https:\/\/tiles\.openfreemap\.org\/(styles|planet)(\/[^/]*)?$/i,   // style JSON + TileJSON
  handler: 'NetworkFirst',
  options: { cacheName: 'ofm-style', networkTimeoutSeconds: 3, expiration: { maxEntries: 10, maxAgeSeconds: 7 * 86400 } } },
{ urlPattern: /^https:\/\/tiles\.openfreemap\.org\/(planet\/.+\.pbf|fonts\/.+|sprites\/.+)$/i,
  handler: 'CacheFirst',                                    // versioned URLs, 10-year cache-control upstream
  options: { cacheName: 'ofm-tiles', expiration: { maxEntries: 600, maxAgeSeconds: 7 * 86400 },
             cacheableResponse: { statuses: [0, 200] } } },
```

Also add `https://tiles.openfreemap.org` to any CSP `connect-src` and `img-src` if the host adds a CSP (none in `index.html` today; check before deploying). MapLibre uses blob workers: if a CSP is ever added it needs `worker-src blob:`.

## 10. Tests to add

`src/lib/geo/hazardsGeoJSON.test.ts` (Vitest, no DOM):
- `[lng, lat]` order is correct for a Varanasi report (82.99, 25.32).
- `unverified` gives `c: 0`; `verified` and `in-progress` give `c: 1`.
- `filter: 'pothole'` drops garbage and jam.
- `syncState: 'pending'` gives `pending: 1`.

`src/lib/geo/viewport.test.ts`:
- `radiusToZoom(2000, 25.3, 300)` is between 12 and 13.5; larger radius gives smaller zoom.
- `zoomToRadius(radiusToZoom(r, lat, px), lat, px)` returns `r` within 1 %.
- `snapRadius(1400, [500,1000,2000,5000])` returns 1000; `snapRadius(1500, ...)` returns 2000 (log midpoint is about 1414).
- `lerpAngle(350, 10, 0.5)` returns 0 (wraps the short way), `lerpAngle(10, 350, 0.5)` returns 0.

Existing suites (`npm test`) must still pass; nothing in them touches the map.

## 11. Acceptance checks (builder runs all, in this order)

Setup (in `web-app/`):

1. `npm i maplibre-gl@5.24.1 react-map-gl@8.1.3 --save-exact` finishes with no peer error.
2. `npm run type-check` and `npm run lint` pass with zero warnings (the repo uses `--max-warnings 0`; `noUnusedLocals` is on, so delete anything unused).
3. `npm test` passes, including the two new test files.
4. `npm run build` passes. In the output: a separate `maplibre-gl-*.js` chunk of about 1.0 to 1.1 MB (about 284 KB gzip) exists, and the entry `index-*.js` grew by less than 20 KB gzip compared with the last build. If the maplibre code is inside the entry chunk, `React.lazy` is not wired right.
5. Keyless proof: `curl -s -o /dev/null -w "%{http_code}\n" https://tiles.openfreemap.org/styles/liberty` prints 200. `grep -rn "api_key\|apikey\|access_token\|key=" src/components/Map src/utils/constants.ts` finds nothing.

In the browser (`npm run dev`, Chrome devtools):

6. Desktop 1280 x 800: streets, street names, one-way arrows and building outlines are visible around Varanasi (25.32, 82.99) at zoom 15. Use devtools Sensors to override location to Varanasi, Mumbai (19.06, 72.83) and Delhi (28.63, 77.22): each shows roads and names.
7. Mobile 375 x 812 emulation: no horizontal scroll, the map controls are tappable (44 px), the attribution pill is visible and not covered by the dock or the report panel, SOS button is reachable.
8. Demo data: pins appear for reports; unverified ones are grey, verified ones red; each has the right glyph (pothole, trash, car). Pending-sync pins show the amber dot. Network tab shows no Google or Mapbox requests.
9. Cluster: zoom out to the 5 km zoom: nearby pins merge into numbered circles; tapping one zooms in and splits it.
10. Tap a pin: the details sheet opens for that report; the pin grows. Tap "Confirm": the pin turns red when the count reaches the threshold (3).
11. Flow check: drag the map about 1 km: after 0.5 s the list refreshes for the new area (one `loadReportsAround` call, not many); pressing "+" and "-" changes the list radius text ("within 1 km") and the zoom together; the locate button recentres and the dot is in the middle of the usable area (not under the side panel).
12. Day and night: cycle the theme button; the pins and user dot survive each switch without a reload. In `auto`, change the system clock or the hook's hour override and see `dark`.
13. Drive Mode: toggle it on, with Sensors location simulating movement (or the "Simulate bump" button for the pothole pin). The map card appears at least 200 px tall at 375 x 667, the map tilts, the dot stays in the lower third, speed shows on the card. Drag the map: "Re-centre" appears; wait 8 s: follow resumes. When a spoken alert fires the pin gets the red halo for as long as the alert card shows.
14. GPS discipline: with Drive Mode on, `chrome://webrtc-internals` is not needed; instead check in the console that `navigator.geolocation.watchPosition` was called once (wrap it with a counter in devtools before toggling). Count must be 1.
15. Failure drill A: devtools Network, block `tiles.openfreemap.org/styles/*`, reload: within 8 s the legacy radar view appears with the "Street map unavailable" pill and pins still work. Unblock: within 30 s it swaps back to the street map.
16. Failure drill B: map loaded, then devtools "Offline": the "Offline. Roads may be incomplete." pill appears after a few seconds, pins and SOS still work; back online: pill disappears.
17. Failure drill C: disable WebGL (`chrome://flags` "WebGL" off or `--disable-gpu` launch): the legacy view shows, no console error loop.
18. Lighthouse (mobile) on the preview build: performance does not drop by more than 10 points compared with the commit before the change (map is lazy, so first load should be near equal).
19. Docs: update the two doc lines in `docs/ARCHITECTURE.md` and `.kiro/specs/civic-map-spec.md` (section 1), and add one line to `README.md` stack list: "MapLibre GL + OpenFreeMap (keyless)".

## 12. Risks and open items

| # | Item | Mitigation or who decides |
|---|---|---|
| 1 | OpenFreeMap has no SLA | Fallback to the legacy radar (6.5); style and tiles are cached by the service worker; self-hosting is possible later |
| 2 | Lane counts are not in the data | Do not claim them. Pitch line: "road classes, one-way, flyovers, tunnels, street names" |
| 3 | India boundary depiction (Kashmir and others): OSM-based borders may differ from India's official map | `cleanStyle` drops all `boundary` layers, so no borders are drawn at city zoom (min zoom is 9). **Owner confirms**; if he wants borders shown, remove that filter and check them against official data first |
| 4 | Dark style is simpler than `liberty` | Acceptable for night glance. Optional contrast bump in `cleanStyle` |
| 5 | `onMoveEnd` `originalEvent` after inertia is not guaranteed on every browser | The programmatic flag plus threshold in section 5 make it safe; acceptance check 11 covers it |
| 6 | Lucide SVG `xmlns` for glyph images | Check in devtools once (check 8); add `xmlns` in the string if missing |
| 7 | Uncommitted edits by another agent in `MapView.tsx`, `App.tsx`, `AppHeader.tsx` | Build on the latest commit of the branch, coordinate before touching those three files |
| 8 | Heading from `location.service` is derived from movement on desktop and iOS, and null when stationary | Cone hidden when null; bearing frozen below 5 km/h |
| 9 | Map cannot be seen by a driver on a rough road | Voice stays the primary channel; map is glanceable and optional (Drive Mode keeps working if the map is unavailable) |

Not in this spec on purpose: turn-by-turn routing, geocoding search box, offline region download, accuracy circle, measuring lane counts. All are post-hackathon.
