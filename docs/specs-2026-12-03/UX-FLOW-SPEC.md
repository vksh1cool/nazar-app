# Nazar: UX flow spec (real map, calm voice, clean flow)

3 Dec 2026. Read-only audit of `nazar-app-wt/submit/web-app` at `b585754` (branch `claude/submission-2026-12-03`). Nothing in that worktree was edited.

**What the owner asked for (3 Dec):** a real open-source map (he wrote "meteolib", meaning **MapLibre**) that shows streets and roads. A voice that sounds human, only gives alerts, and adjusts its tone without ever panicking a rider. A data flow that is easy to follow, an app that does not look jumbled, and every service wired up properly.

**Constraints:** about 4 Dec deadline, so this must be buildable in about 5 hours. Free and keyless only (no API keys, no paid tiles, no paid TTS). Do not read `.env` files.

---

## 0. Build order (timeboxed)

| # | Work package | Priority | Time | Section |
|---|---|---|---|---|
| 1 | MapLibre street map replaces the schematic grid | P0 | 90 min | 4.1 |
| 2 | Calm voice: tone engine, Devanagari Hindi, chime, no "Slow down" panic | P0 | 60 min | 4.2 |
| 3 | Demo ride: simulated GPS so the hero feature works on a laptop | P0 | 45 min | 4.3 |
| 4 | Declutter: one Drive button, a profile sheet that holds the mode switch and demo tools | P0 | 45 min | 4.4 |
| 5 | First run in 2 steps, and an SOS contacts form | P0 | 45 min | 4.5 |
| 6 | Honesty and small fixes (speed spikes, false copy, hazards list shows only what is ahead) | P0 | 30 min | 4.6 |
| 7 | P1 list | P1 | as time allows | 5 |

Branch rule: another agent is committing on `claude/submission-2026-12-03` right now. Branch from its tip (`feat/ux-flow-2026-12-03`), keep each work package in its own commit, and rebase before merging.

Verify after every package (from `web-app/`):

```bash
npm run type-check && npx vitest run && npm run build
```

---

## 1. What the app is today

### 1.1 Screens and every control

The app has a single route. `App.tsx` swaps whole views using store flags; there is no router.

| Screen (component) | How you get there | Controls on it |
|---|---|---|
| **Home map** (`Map/MapView.tsx`) | default | Zoom in, Zoom out, Locate me, a tap on any marker. "Location off · last known area" pill |
| Header (`Layout/AppHeader.tsx`) | always | Logo. SyncStatus (only when offline or queued). **Map/Drive segmented toggle** (icon-only on phones). Points badge (hidden on phones). **Avatar "D"**, which opens Demo tools |
| Nearby dock/sidebar (`Map/ReportsPanel.tsx`) | home | Expand/collapse, filter chips (All/Potholes/Garbage/Traffic jams), list rows, Retry, "Search within X km" |
| Report sheet (`Report/ReportModal.tsx`) | "+ Report" | Step 1: 3 category rows. Step 2: Take photo / Retake / "Continue without photo". Step 3: Change, Retry location, "Confirm existing instead", Details textbox, Submit. Back |
| Report details (`Report/ReportDetailsSheet.tsx`) | tap a marker or row | "Confirm it is still there" |
| **Drive Mode** (`DriveMode/DriveModeView.tsx`) | header toggle | EN/हि voice radio, "Simulate bump (demo)". Shows speed, heading, a "Slow down" pill above 60 km/h, the alert card and the hazards list |
| Demo tools sheet (`Demo/DemoMenu.tsx`) | avatar "D" | "Simulate traffic jam", "Open officer screen (n new)" |
| Officer screen (`Demo/OfficerView.tsx`) | Demo tools | Back, "Acknowledge and send a unit" |
| SOS countdown, then SOS active (`SOS/SOSOverlay.tsx`) | red SOS (on every screen) | Countdown: Cancel, Send now, Esc. Active: Silence/Sound, Text my location (sms:), Call 112 again, "I'm safe, end SOS" |
| Toaster (`ui/Toaster.tsx`) | global | none |

### 1.2 Stores, services, hooks

| Module | Owns | Used by |
|---|---|---|
| `services/reports.repository.ts` | Report reads (tiled 3x3, QueryCache: 2 min fresh, 1 day stale, persisted) and writes (a write-ahead outbox in localStorage, auto-flushed when back online) | `mapStore` only (good) |
| `services/api/reports.source.ts` | `MockReportsDataSource` (default: seeds 14 random reports per 5.5 km tile, half of them potholes) or `HttpReportsDataSource` | repository |
| `services/location.service.ts` | One shared `watchPosition`, one-shot fixes, last fix persisted, derived speed and heading | MapView, ReportModal, useDriveAlerts, DriveModeView (reads `getLastFix()` during render), SOSOverlay |
| `services/geocoding.service.ts` | Reverse geocoding. The provider is coordinates only, so it never makes a network call | location.service |
| `services/speech.service.ts` | Web Speech TTS and the EN/HI templates from `utils/constants.ts` | useDriveAlerts, DriveModeView |
| `services/siren.service.ts` | WebAudio siren with `prime()` for the gesture unlock | SOSButton, SOSOverlay |
| `store/mapStore.ts` | A mirror of the reports plus UI state (center, viewRadius, filter, selected, driveMode, userLocation, pendingSync) and a spatial index | almost everything |
| `store/userStore.ts` (persisted) | User, role, trustedContacts, points | header, report flows, SOS |
| `store/sosStore.ts` | Countdown, current event, liveSession, history (in memory) | SOS components |
| `store/demoStore.ts` | Fake riders, jam alerts, `officerOpen` | MapView, DemoMenu, OfficerView |
| `store/toastStore.ts` | toasts | everywhere |
| `hooks/useDriveAlerts.ts` | GPS subscription, then a 300 m verified-hazard query, a 75° ahead cone and a one-alert-per-fix rule | DriveModeView |
| `hooks/useReportsInView.ts` | Markers, list and counts around `center`/`viewRadius` | MapView, ReportsPanel |

### 1.3 Data flow today

```
             +------------------+     create/confirm      +--------------------------+
 ReportModal |  mapStore        |-----------------------> | reports.repository       |
 DetailsSheet|  .addReport()    |                         |  outbox (localStorage)   |
 DriveMode   |  .verifyReport() | <---- subscribe ------- |  QueryCache (mem+disk)   |
 demoStore   |  reports[] +     |   applyReportsEvent     |  -> Mock or Http source  |
  (jam)      |  SpatialIndex    |                         +--------------------------+
             +--------+---------+
                      | getNearbyReports()
        +-------------+-------------------+-------------------------+
        v                                 v                         v
  useReportsInView                  useDriveAlerts             ReportModal
  -> MapView markers                -> verified only, 100 m    (duplicate check 25 m)
  -> ReportsPanel list              -> speechService.speak()
                                    -> DriveModeView card

  locationService --watch--> useDriveAlerts --setUserLocation--> mapStore.userLocation
  locationService --one-shot--> MapView.locate --setCenter--> mapStore.center --> loadReportsAround

  demoStore.startJamSimulation -> riders[] (MapView dots) -> detectJam -> addReport(jam, verified)
                               -> alerts[] -> OfficerView (opened from the avatar menu)

  SOSButton -> sosStore.triggerSOS -> SOSOverlay countdown -> siren + tel:112
            -> resolveLocation -> sosStore.activateSOS -> sms: link (contacts filtered by verified)
```

The core data layer (repository, outbox, cache, spatial index) is sound and well tested. The confusion sits in the UI layer and in features that are only half wired.

---

## 2. What is confusing (findings)

Evidence is given as file:line in `web-app/src`.

| # | Finding | Evidence | Effect |
|---|---|---|---|
| F1 | The home "map" is a schematic grid with rings and no streets or roads. Pins float in empty space | `Map/MapView.tsx:1-4` (comment says "swap for a tiled basemap") | This is the owner's main complaint. Judges cannot tell where a pothole is |
| F2 | Overlapping pins stack on top of each other, with no clustering | QA shot `01-map.png` | Looks jumbled |
| F3 | Demo tools and the officer screen hide behind an avatar letter "D" labelled "Signed in as Demo User". There is no role switch | `Demo/DemoMenu.tsx:30-45` | The plan's "Officer/Worker modes behind a switch" is missing. The officer view looks like a hidden debug page |
| F4 | On phones the Map/Drive toggle shows only icons (map and arrow) | `DriveMode/DriveModeToggle.tsx:44-45` | The main mode is not labelled |
| F5 | Drive Mode shows "Slow down" in amber above 60 km/h. Speed comes from GPS jumps, so it can spike (QA showed **106 km/h**) | `DriveModeView.tsx:16,139-144`, `location.service.ts:record()` | Panic on screen, which is the opposite of what the owner asked for |
| F6 | Every voice line ends in a command: "Pothole straight ahead in 90 meters. Slow down." The jam line says "Consider an alternate route." One tone regardless of distance or speed | `utils/constants.ts:56-68`, QA log | Sounds robotic and naggy ("AI slop") |
| F7 | The Hindi voice text is in Roman script ("50 meter aage, right side pothole hai"). A hi-IN voice reads Latin script badly, and if no hi-IN voice exists `pickVoice` falls back to the default English voice reading Hinglish | `constants.ts:63-68`, `speech.service.ts:pickVoice` | Mispronounced, foreign-sounding Hindi |
| F8 | macOS and Chrome may pick a novelty or robotic voice (`v.default`). No preference for local, natural voices | `speech.service.ts:88-97` | Robotic sound |
| F9 | Speech is never unlocked by a user gesture. iOS Safari stays silent until `speak()` has run inside a tap | `DriveModeToggle` only calls `setDriveMode` | The hero feature can be silent on the phone in the demo |
| F10 | Drive alerts need a moving GPS. On a laptop nothing moves, so there is no alert. QA had to teleport, which caused the 106 km/h spike | `useDriveAlerts.ts` | The hero feature cannot be shown live without a simulator |
| F11 | The "Verified hazards within 300 m" list includes hazards behind you. The alert said 89 m while the list showed a 44 m pothole on top | QA `04b-drive-alert.png`, `useDriveAlerts.ts:52` | Two numbers that disagree |
| F12 | No UI exists to add trusted contacts (`addTrustedContact` is never called), and SOS keeps only `verified` contacts, which nothing ever sets | `SOSOverlay.tsx:104`, `userStore.ts` | The SOS countdown promises "shared with trusted contacts", but there are never any |
| F13 | The report sheet promises "+20 more when it's verified". `POINTS.reportVerified` is never awarded | `ReportModal.tsx:338-341`, `constants.ts:49` | A false promise |
| F14 | The footer says "Built with Kiro AI · Powered by AWS", but the default data source is the in-browser mock and no AWS call exists | `ReportsPanel.tsx`, `constants.ts:DATA_SOURCE` | An untrue claim in front of judges |
| F15 | When the location is denied or unknown, the fallback centre is the middle of India (20.59, 78.96) at a 2 km radius, so seeds land in farmland | `constants.ts:8,14`, `mapStore.ts:initialCenter` | The first screen shows random pins in nowhere |
| F16 | Location permission is asked silently on map mount with no context. A "features are limited" toast fires on start | `MapView.tsx:62`, `App.tsx:33-37` | The permission prompt arrives with no explanation, and the first screen shows a warning |
| F17 | There are three places for "where am I": `locationService.lastFix`, `mapStore.userLocation` and `mapStore.center`. DriveModeView reads `getLastFix()` during render, which is not reactive | `DriveModeView.tsx:64` | GPS accuracy text lags behind |
| F18 | `MapView` unmounts when Drive Mode starts and remounts on exit, and each mount re-runs `locate()` | `App.tsx:56` | With a WebGL map this rebuilds the map each time (slow, and it flashes) |
| F19 | The SOS live session is created but never updated (`updateLiveLocation`/`endSession` are never called) | `sosStore.ts` | "Live location every 30 s" from the plan is not real. Do not claim it |
| F20 | The voice language is chosen only inside Drive Mode, is not persisted, and the UI is English only | `DriveModeView.tsx:61` | The language resets on every visit |
| F21 | Dead config: the PWA caches `maps.googleapis.com`, `amplifyapp.com` and S3, none of which the app calls | `vite.config.ts:runtimeCaching` | Confuses the next builder |
| F22 | Unused constants: `activationSpeed`/`activationDuration` (auto Drive Mode), `stillThere`, `alertRepeatDistance` | `constants.ts` | Features from the plan that appear built but are not |
| F23 | "Simulate bump" creates an **unverified** pothole, which by design never triggers an alert | `DriveModeView.tsx:41-50` | The demo button gives no audible result (the toast explains why) |

The mic permission is not needed. Nothing uses the microphone: SOS audio recording from the plan is not built. **Do not ask for the mic.** A permission prompt for a feature that does not exist confuses users and judges.

---

## 3. Target structure

### 3.1 Screen layout (phone, 390 px)

```
+------------------------------------------+
| [eye] Nazar        [sync?] [Drive >] (VS)|   header: 3 things max
+------------------------------------------+
|                                    [ + ] |
|        MapLibre street map         [ - ] |   own zoom/locate buttons
|        clustered hazard pins       [ o ] |
|        blue dot = you                    |
|                                          |
|                      [ + Report ] (SOS)  |   bottom dock: 2 buttons
| [ Nearby · 7 within 1.2 km   4  3  0  v ]|
+------------------------------------------+
```

- **Home is the map** (plan item 1). One MapLibre instance stays mounted the whole session.
- **One "+ Report"**, which opens the 3 categories (Pothole, Garbage, Jam).
- **One "Drive" button** in the header, with a text label. Drive Mode is a full-screen overlay above the still-mounted map. It has a big "Stop" button in its header.
- **SOS** is a fixed red button on every screen, including officer mode.
- **The profile sheet** (avatar with initials) holds, in this order: Mode (Citizen / Traffic officer), Voice language, SOS contacts, Points, and **Demo tools** (labelled as demo). The points badge leaves the header.
- **Officer mode** is chosen in the profile sheet with a code (`ROLE_CONFIG.demoOfficerCode` in constants, shown as a hint because this is a demo). In officer mode Home becomes the officer inbox. "Back to citizen" sits in its header.

### 3.2 First run (2 steps, about 10 seconds)

1. **"Nazar watches the road with you."** Three short lines (map of hazards, spoken alerts while riding, SOS calls 112). Buttons: **Allow location** (primary, which calls `locationService.getCurrentLocation()` from the tap) and "Not now".
2. **"Who should we text in an emergency?"** (optional). One name plus phone row, "+ add another" (up to 5). Buttons: **Save** and **Skip**.

Then Home. A persisted `onboarded: true` means it never shows again. Voice gets unlocked the first time the rider taps **Drive**, with a one-line sample: "Voice alerts are on." That is the moment to pick EN or हिन्दी. No mic prompt and no notification prompt.

### 3.3 One owner per concern

| Concern | Owner module (the only writer) | Store (mirror) | Rule |
|---|---|---|---|
| GPS | `location.service` (plus `setSimulation`/`injectFix` for the demo ride) | `mapStore.userLocation` | UI never calls `navigator.geolocation`. It subscribes or uses one-shot calls through the service |
| Map camera | `MapView` and `mapController` | `mapStore.center`, `mapStore.viewRadius` (written only on `moveend`) | Programmatic moves go through `mapController.flyTo/zoomIn/zoomOut`, never `setCenter` |
| Reports | `reports.repository` | `mapStore.reports` + SpatialIndex | Unchanged (it already works) |
| Drive alerts | `hooks/useDriveAlerts` | local hook state | Speaks only through `speechService.announce()` |
| Voice text and tone | `services/voice/alertPhrases.ts` (pure) | `userStore.prefs.voiceLanguage` | No template strings left in `constants.ts` |
| Audio output | `speech.service` (TTS plus chime), `siren.service` (SOS) | none | Both unlocked by a user gesture (`prime()`) |
| SOS | `SOSOverlay` + `siren.service` | `sosStore` | Contacts come from `userStore.user.trustedContacts` |
| Role / mode | `userStore.setRole()` | `userStore.user.role` | Replaces `demoStore.officerOpen` |
| Demo (jam, ride) | `demoStore` | `demoStore` | Every demo control lives in the profile sheet's Demo section and is labelled "demo" |

---

## 4. Work packages (P0)

### 4.1 MapLibre street map (P0, 90 min)

**Package (exact):**

```bash
npm install --save-exact maplibre-gl@5.24.1
```

- Why 5.24.1: it is the last 5.x release (11 Nov 2026, about 3 weeks old) with the v5 API this sketch uses. 6.x (6.0.0 came out in July 2026, now 6.20.0) is fine later, but do not take a major-version jump on deadline day.
- No React wrapper. A 100-line component is simpler than `react-map-gl` plus its peer dependencies.
- Types ship with the package.

**Tiles (free, keyless, checked 3 Dec, all HTTP 200):**

| Use | URL | Notes |
|---|---|---|
| Light (home) | `https://tiles.openfreemap.org/styles/liberty` | OpenFreeMap: no key, no signup, OpenMapTiles vector schema with a full `transportation` road hierarchy (motorway, trunk, primary, secondary, minor, service, path) |
| Dark (Drive, P1) | `https://tiles.openfreemap.org/styles/dark` | same source |
| Fallback | `https://basemaps.cartocdn.com/gl/positron-gl-style/style.json` | CARTO, keyless (free tier) |
| Offline last resort | the existing schematic grid | `SchematicMap.tsx` (renamed from today's MapView) |

Glyphs come from the style (`Noto Sans Regular` / `Noto Sans Bold`), so a cluster-count symbol layer works. Attribution is required (OpenFreeMap, OpenMapTiles, OpenStreetMap). Keep the default compact attribution control.

**Files:**

| File | Change |
|---|---|
| `package.json` | add `maplibre-gl` 5.24.1 |
| `src/utils/constants.ts` | add `MAP_STYLES`, `MAP_CONFIG.defaultZoom = 15`, `MAP_CONFIG.fallbackCenter`, `REGION_CONFIG.maxBounds` |
| `src/components/Map/MapView.tsx` | rewrite (sketch below) |
| `src/components/Map/SchematicMap.tsx` | **new**: the current MapView body, moved as is, used only when no style loads |
| `src/components/Map/mapController.ts` | **new**: a module-level handle for flyTo/zoom |
| `src/components/Map/mapLayers.ts` | **new**: adds sources and layers, plus the GeoJSON builders |
| `src/components/Map/ReportsPanel.tsx` | "Search within X km" becomes **"Zoom out"**, which calls `mapController.zoomOut()` |
| `src/App.tsx` | render `<MapView />` always; render `<DriveModeView />` as an overlay when `driveMode` |
| `vite.config.ts` | tile caching plus the `map-vendor` chunk (below); remove the dead Google, Amplify and S3 patterns |

**constants.ts additions:**

```ts
export const MAP_STYLES = {
  light: 'https://tiles.openfreemap.org/styles/liberty',
  dark: 'https://tiles.openfreemap.org/styles/dark',
  fallback: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
} as const;

// MAP_CONFIG
defaultZoom: 15,
/** Shown when location is unknown. Demo city, editable; QA ran in Varanasi. */
fallbackCenter: { lat: 25.3109, lng: 83.0107 },  // Godowlia, Varanasi

// REGION_CONFIG  (lng/lat order, MapLibre convention)
maxBounds: [[66.0, 5.0], [99.0, 37.5]] as [[number, number], [number, number]],
```

`mapStore.initialCenter` becomes `locationService.getCachedLocation() ?? MAP_CONFIG.fallbackCenter` (this fixes F15). Keep `REGION_CONFIG.mapCenter` for anything country-level.

**mapController.ts:**

```ts
import type { Map as MlMap } from 'maplibre-gl';
import type { Coordinates } from '../../types';

let map: MlMap | null = null;
export const mapController = {
  attach(m: MlMap) { map = m; },
  detach() { map = null; },
  flyTo(c: Coordinates, zoom?: number) {
    map?.flyTo({ center: [c.lng, c.lat], zoom: zoom ?? Math.max(map.getZoom(), 15), essential: true });
  },
  zoomIn() { map?.zoomIn(); },
  zoomOut() { map?.zoomOut(); },
  get(): MlMap | null { return map; },
};
```

**mapLayers.ts (sources and layers, added again on every `style.load`):**

```ts
import type { Map as MlMap, GeoJSONSource } from 'maplibre-gl';
import type { Coordinates, Report } from '../../types';
import { REPORT_TYPE_META } from '../Report/reportTypes';

export function reportsFC(reports: Report[]): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: reports.map((r) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [r.location.lng, r.location.lat] },
      properties: {
        id: r.id, type: r.type, color: REPORT_TYPE_META[r.type].hex,
        verified: r.status === 'verified', pending: r.syncState === 'pending',
      },
    })),
  };
}

export function pointsFC(points: Coordinates[]): GeoJSON.FeatureCollection {
  return { type: 'FeatureCollection', features: points.map((p) => ({
    type: 'Feature', geometry: { type: 'Point', coordinates: [p.lng, p.lat] }, properties: {} })) };
}

const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };

export function addNazarLayers(map: MlMap) {
  if (map.getSource('reports')) return;
  map.addSource('reports', { type: 'geojson', data: EMPTY, cluster: true, clusterRadius: 36, clusterMaxZoom: 16 });
  map.addSource('me', { type: 'geojson', data: EMPTY });
  map.addSource('riders', { type: 'geojson', data: EMPTY });

  map.addLayer({ id: 'report-clusters', type: 'circle', source: 'reports', filter: ['has', 'point_count'],
    paint: { 'circle-color': '#18181b', 'circle-opacity': 0.85, 'circle-stroke-color': '#fff', 'circle-stroke-width': 2,
      'circle-radius': ['step', ['get', 'point_count'], 14, 5, 18, 15, 22] } });
  map.addLayer({ id: 'report-cluster-count', type: 'symbol', source: 'reports', filter: ['has', 'point_count'],
    layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': ['Noto Sans Bold'], 'text-size': 12 },
    paint: { 'text-color': '#fff' } });
  // Verified = solid category colour. Unverified = white fill, category ring.
  map.addLayer({ id: 'report-points', type: 'circle', source: 'reports', filter: ['!', ['has', 'point_count']],
    paint: {
      'circle-radius': 9,
      'circle-color': ['case', ['get', 'verified'], ['get', 'color'], '#ffffff'],
      'circle-stroke-color': ['case', ['get', 'verified'], '#ffffff', ['get', 'color']],
      'circle-stroke-width': 3,
    } });
  map.addLayer({ id: 'report-selected', type: 'circle', source: 'reports', filter: ['==', ['get', 'id'], ''],
    paint: { 'circle-radius': 14, 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': '#18181b', 'circle-stroke-width': 3 } });
  map.addLayer({ id: 'report-pending', type: 'circle', source: 'reports',
    filter: ['all', ['!', ['has', 'point_count']], ['get', 'pending']],
    paint: { 'circle-radius': 4, 'circle-color': '#fbbf24', 'circle-translate': [8, -8],
      'circle-stroke-color': '#fff', 'circle-stroke-width': 1.5 } });
  map.addLayer({ id: 'riders', type: 'circle', source: 'riders',
    paint: { 'circle-radius': 5, 'circle-color': '#8b5cf6', 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 } });
  map.addLayer({ id: 'me-halo', type: 'circle', source: 'me', paint: { 'circle-radius': 16, 'circle-color': 'rgba(14,165,233,0.18)' } });
  map.addLayer({ id: 'me-dot', type: 'circle', source: 'me',
    paint: { 'circle-radius': 7, 'circle-color': '#0ea5e9', 'circle-stroke-color': '#fff', 'circle-stroke-width': 3 } });
}

export function setData(map: MlMap, id: 'reports' | 'me' | 'riders', data: GeoJSON.FeatureCollection) {
  (map.getSource(id) as GeoJSONSource | undefined)?.setData(data);
}
```

`GeoJSON` types: if `tsc` complains, `npm i -D --save-exact @types/geojson@7946.0.16`. maplibre-gl normally brings these in through its own dependency, so check `tsc` first.

**MapView.tsx (sketch, replaces the grid):**

```tsx
import { useEffect, useRef, useState } from 'react';
import maplibregl, { type GeoJSONSource } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { LocateFixed, Minus, Plus } from 'lucide-react';
import { useMapStore } from '../../store/mapStore';
import { useDemoStore } from '../../store/demoStore';
import { locationService } from '../../services/location.service';
import { calculateDistance } from '../../utils/geo';
import { MAP_CONFIG, MAP_STYLES, REGION_CONFIG } from '../../utils/constants';
import { toast } from '../../store/toastStore';
import { mapController } from './mapController';
import { addNazarLayers, pointsFC, reportsFC, setData } from './mapLayers';
import { SchematicMap } from './SchematicMap';

const STYLE_TIMEOUT_MS = 8000;

export function MapView() {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [styleReady, setStyleReady] = useState(false);
  const [failed, setFailed] = useState(false);

  const reports = useMapStore((s) => s.reports);
  const filter = useMapStore((s) => s.filter);
  const userLocation = useMapStore((s) => s.userLocation);
  const selectedId = useMapStore((s) => s.selectedReport?.id ?? '');
  const riders = useDemoStore((s) => s.riders);

  // Create once. Never unmounted while the app runs (Drive Mode overlays it).
  useEffect(() => {
    if (!el.current) return;
    const { center } = useMapStore.getState();
    const map = new maplibregl.Map({
      container: el.current,
      style: MAP_STYLES.light,
      center: [center.lng, center.lat],
      zoom: MAP_CONFIG.defaultZoom,
      maxBounds: REGION_CONFIG.maxBounds,
      attributionControl: { compact: true },
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
    });
    map.touchZoomRotate.disableRotation();
    mapRef.current = map;
    mapController.attach(map);

    // Style fallback chain: OpenFreeMap -> CARTO -> schematic grid.
    let stage: 'primary' | 'fallback' = 'primary';
    const tryFallback = () => {
      if (map.isStyleLoaded()) return;
      if (stage === 'primary') { stage = 'fallback'; map.setStyle(MAP_STYLES.fallback); timer = setTimeout(tryFallback, STYLE_TIMEOUT_MS); }
      else setFailed(true);
    };
    let timer = setTimeout(tryFallback, STYLE_TIMEOUT_MS);
    map.on('error', () => { if (!map.isStyleLoaded()) { clearTimeout(timer); tryFallback(); } });

    map.on('style.load', () => { clearTimeout(timer); addNazarLayers(map); setStyleReady(true); });

    // Camera is the source of truth; the store mirrors it.
    map.on('moveend', () => {
      const c = map.getCenter();
      const b = map.getBounds();
      const halfDiag = calculateDistance({ lat: c.lat, lng: c.lng }, { lat: b.getNorth(), lng: b.getEast() });
      useMapStore.setState({
        center: { lat: c.lat, lng: c.lng },
        viewRadius: Math.min(5000, Math.max(300, Math.round(halfDiag * 0.7))),
      });
    });

    map.on('click', 'report-points', (e) => {
      const id = e.features?.[0]?.properties?.id as string | undefined;
      const r = useMapStore.getState().reports.find((x) => x.id === id);
      if (r) useMapStore.getState().setSelectedReport(r);
    });
    map.on('click', 'report-clusters', async (e) => {
      const f = e.features?.[0];
      if (!f) return;
      const zoom = await (map.getSource('reports') as GeoJSONSource).getClusterExpansionZoom(f.properties.cluster_id);
      map.easeTo({ center: (f.geometry as GeoJSON.Point).coordinates as [number, number], zoom });
    });
    for (const layer of ['report-points', 'report-clusters']) {
      map.on('mouseenter', layer, () => (map.getCanvas().style.cursor = 'pointer'));
      map.on('mouseleave', layer, () => (map.getCanvas().style.cursor = ''));
    }

    // Keep the visual centre clear of the header and the bottom dock.
    const applyPadding = () => {
      const desktop = window.matchMedia('(min-width: 768px)').matches;
      map.setPadding(desktop ? { top: 88, right: 72, bottom: 24, left: 380 } : { top: 84, right: 56, bottom: 200, left: 16 });
    };
    applyPadding();
    window.addEventListener('resize', applyPadding);

    // First fix: centre on the user once (silently; the first-run sheet asks with context).
    locationService.getCurrentLocation()
      .then(({ lat, lng }) => { useMapStore.getState().setUserLocation({ lat, lng }); mapController.flyTo({ lat, lng }, MAP_CONFIG.defaultZoom); })
      .catch(() => undefined);

    return () => { clearTimeout(timer); window.removeEventListener('resize', applyPadding); mapController.detach(); map.remove(); };
  }, []);

  // Data -> sources.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleReady) return;
    setData(map, 'reports', reportsFC(filter === 'all' ? reports : reports.filter((r) => r.type === filter)));
  }, [reports, filter, styleReady]);
  useEffect(() => { const m = mapRef.current; if (m && styleReady) setData(m, 'me', pointsFC(userLocation ? [userLocation] : [])); }, [userLocation, styleReady]);
  useEffect(() => { const m = mapRef.current; if (m && styleReady) setData(m, 'riders', pointsFC(riders)); }, [riders, styleReady]);
  useEffect(() => { const m = mapRef.current; if (m && styleReady) m.setFilter('report-selected', ['==', ['get', 'id'], selectedId]); }, [selectedId, styleReady]);

  if (failed) return <SchematicMap />;

  return (
    <div className="absolute inset-0 z-map">
      <div ref={el} className="h-full w-full" aria-label="Map of reported road hazards" role="region" />
      {/* keep today's MapControl stack, wired to mapController.zoomIn/zoomOut and a locate() that flyTo()s */}
    </div>
  );
}
```

Notes for the builder:
- Keep the existing `MapControl` buttons and styling (they look good). Wire them to `mapController.zoomIn()`, `zoomOut()` and a `locate(true)` that does `getCurrentLocation` then `setUserLocation` then `flyTo`.
- `useReportsInView` and `ReportsPanel` keep working, because `center` and `viewRadius` are still written (now from the camera).
- Delete `MAP_CONFIG.viewRadii` usage in ReportsPanel. The empty state's button becomes "Zoom out" (`mapController.zoomOut()`).
- Drive Mode must not unmount the map. In `App.tsx` change `{driveMode ? <DriveModeView /> : <MapView />}` to `<MapView />{driveMode && <DriveModeView />}`. DriveModeView already has `bg-zinc-950` and sits at `z-map`; set its class to `z-drive-mode` (already defined as 40 in tailwind) so it covers the map.
- jsdom has no WebGL. No existing test renders MapView, so nothing breaks. Do not add MapView unit tests; check the map by hand.

**vite.config.ts:**

```ts
// workbox:
maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,   // maplibre chunk is ~1 MB
runtimeCaching: [
  /* keep google-fonts entry */
  { urlPattern: /^https:\/\/tiles\.openfreemap\.org\/.*/i, handler: 'StaleWhileRevalidate',
    options: { cacheName: 'map-tiles', expiration: { maxEntries: 1500, maxAgeSeconds: 7 * 24 * 3600 },
      cacheableResponse: { statuses: [0, 200] } } },
  { urlPattern: /^https:\/\/(basemaps\.cartocdn\.com|[a-d]\.basemaps\.cartocdn\.com)\/.*/i, handler: 'StaleWhileRevalidate',
    options: { cacheName: 'map-tiles-fallback', expiration: { maxEntries: 800, maxAgeSeconds: 7 * 24 * 3600 },
      cacheableResponse: { statuses: [0, 200] } } },
],
// build.rollupOptions.output.manualChunks: add
'map-vendor': ['maplibre-gl'],
```

Remove the `maps.googleapis.com`, `amplifyapp.com` and `s3.amazonaws.com` entries (F21).

**Acceptance (4.1):**
- [ ] Phone viewport 390x844: Home shows real streets with road names at zoom 15 around the user, or around Godowlia, Varanasi when location is off.
- [ ] Overlapping hazards show as a dark cluster with a count. Tapping it zooms in. Tapping a single pin opens ReportDetailsSheet and draws a dark ring around that pin.
- [ ] Pan the map 3 km: new seeded pins appear (reports load around the new centre), and the "Nearby" count updates.
- [ ] Verified pins are solid; unverified pins are white with a coloured ring; queued (offline) pins carry an amber dot.
- [ ] Block `tiles.openfreemap.org` in DevTools: the CARTO map appears within 8 s. Block both: the schematic grid appears. No crash.
- [ ] Toggling Drive on and off does not reload the map (no white flash; Network shows no repeat style.json request).
- [ ] Map attribution is visible (compact "i").
- [ ] `npm run build` passes; `dist/assets/map-vendor-*.js` exists.

---

### 4.2 Calm voice: "alert, don't alarm" (P0, 60 min)

**The idea (the owner's "sentimental analysis"):** the voice reads the situation (time to reach the hazard, how many hazards are close together, how often it has already spoken) and picks a **tone**. It never picks a panicky tone. It speaks only to warn. No greetings, no praise, no "drive safe" chatter, no commands such as "Slow down!".

**Tone engine (pure function):**

| Tone | When | Prosody | Wording style |
|---|---|---|---|
| `calm` | more than 9 s to reach (or speed unknown) | rate 0.95, pitch 1.0 | Full sentence, approximate distance: "Pothole on your left, about 100 metres ahead." |
| `steady` | 4 to 9 s | rate 1.0, pitch 1.0 | Shorter, with a gentle suggestion: "Pothole on your left in 50 metres. Ease off a little." |
| `brief` | under 4 s | rate 1.05, pitch 1.0 | Two or three words, no number: "Pothole, left." |
| `cluster` | 3 or more verified potholes within 300 m ahead | rate 0.95 | One line instead of three: "Rough road for the next few hundred metres." |

- Pitch never rises (a rising pitch sounds alarmed). Volume is 0.9.
- A soft two-note chime (C5 then E5, 90 ms each, gain 0.12) plays before `calm` and `steady`. It replaces the jolt of a voice starting out of silence. `brief` skips it, because time matters then.
- At least 6 s pass between utterances. A newer, closer hazard may interrupt an older one (as today), but nothing else queues.
- Banned in any alert line: `danger`, `warning`, `alert`, `urgent`, `immediately`, `caution`, `!`. A test enforces this.

**Hindi in Devanagari** (fixes F7). A `hi-IN` voice reads it natively. If the device has **no** Hindi voice, speak the English line instead, and show one note in Drive Mode: "Hindi voice not installed on this phone. Using English."

**New file `src/services/voice/alertPhrases.ts`:**

```ts
import type { ReportType } from '../../types';

export type VoiceLanguage = 'en' | 'hi';
export type Side = 'left' | 'right' | 'center';
export type Tone = 'calm' | 'steady' | 'brief' | 'cluster';

export const BANNED = /\b(danger|warning|alert|urgent|immediately|caution)\b|!/i;

/** Time-to-reach decides tone. Unknown or very low speed counts as calm. */
export function pickTone(distanceM: number, speedKmh: number | null, aheadCount: number): Tone {
  if (aheadCount >= 3) return 'cluster';
  const mps = Math.max(speedKmh ?? 0, 10) / 3.6; // floor at 10 km/h so standing still is calm
  const seconds = distanceM / mps;
  if (seconds > 9) return 'calm';
  if (seconds > 4) return 'steady';
  return 'brief';
}

/** Spoken distance: 5 m steps under 20, 10 m steps under 100, 50 m steps above. */
export function spokenDistance(m: number): number {
  if (m < 20) return Math.max(5, Math.round(m / 5) * 5);
  if (m < 100) return Math.round(m / 10) * 10;
  return Math.round(m / 50) * 50;
}

const EN_NOUN: Record<ReportType, string> = { pothole: 'Pothole', garbage: 'Garbage on the road', jam: 'Slow traffic' };
const HI_NOUN: Record<ReportType, string> = { pothole: 'गड्ढा', garbage: 'सड़क पर कचरा', jam: 'ट्रैफ़िक धीमा' };
const EN_SIDE: Record<Side, string> = { left: ' on your left', right: ' on your right', center: '' };
const EN_SHORT: Record<Side, string> = { left: 'left', right: 'right', center: 'ahead' };
const HI_SIDE: Record<Side, string> = { left: 'बाईं तरफ़ ', right: 'दाईं तरफ़ ', center: '' };
const HI_SHORT: Record<Side, string> = { left: 'बाएँ', right: 'दाएँ', center: 'सामने' };

export function phrase(lang: VoiceLanguage, type: ReportType, side: Side, distanceM: number, tone: Tone): string {
  const d = spokenDistance(distanceM);
  if (lang === 'hi') {
    if (tone === 'cluster') return 'आगे कुछ दूर तक सड़क खराब है।';
    if (tone === 'brief') return `${HI_NOUN[type]}, ${HI_SHORT[side]}।`;
    if (type === 'jam') return `लगभग ${d} मीटर आगे ट्रैफ़िक धीमा है।`;
    if (tone === 'steady') return `${HI_SIDE[side]}${HI_NOUN[type]}, ${d} मीटर पर। थोड़ा धीरे।`;
    return `${d} मीटर आगे ${HI_SIDE[side]}${HI_NOUN[type]} है।`;
  }
  if (tone === 'cluster') return 'Rough road for the next few hundred metres.';
  if (tone === 'brief') return `${EN_NOUN[type]}, ${EN_SHORT[side]}.`;
  if (type === 'jam') return `Traffic is slow about ${d} metres ahead.`;
  if (tone === 'steady') return `${EN_NOUN[type]}${EN_SIDE[side]} in ${d} metres. Ease off a little.`;
  return `${EN_NOUN[type]}${EN_SIDE[side]}, about ${d} metres ahead.`;
}

export const SYSTEM_LINES = {
  en: { voiceOn: 'Voice alerts are on.', bumpLogged: 'Got it. Pothole marked.' },
  hi: { voiceOn: 'आवाज़ से सूचना चालू है।', bumpLogged: 'ठीक है, गड्ढा दर्ज हो गया।' },
} as const;
```

The Hindi strings above are the first draft. Have a native speaker hear them once on an Android `hi-IN` voice before recording the demo video.

**Changes to `src/services/speech.service.ts`:**

```ts
// 1. Voice choice: natural and local first, never novelty voices.
const NOVELTY = /(albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox)/i;
private pickVoice(lang: VoiceLanguage): SpeechSynthesisVoice | null {
  const ok = this.voices.filter((v) => !NOVELTY.test(v.name));
  const want = lang === 'hi' ? ['hi-IN'] : ['en-IN', 'en-GB', 'en-US'];
  for (const tag of want) {
    const local = ok.find((v) => v.lang.replace('_', '-') === tag && v.localService);
    const any = ok.find((v) => v.lang.replace('_', '-') === tag);
    if (local ?? any) return (local ?? any)!;
  }
  return lang === 'hi' ? null : ok.find((v) => v.lang.startsWith('en')) ?? null;
}
hasVoiceFor(lang: VoiceLanguage) { return this.pickVoice(lang) !== null; }

// 2. Unlock from a tap (iOS needs a speak() inside a gesture), with the same AudioContext used for the chime.
prime(): void { /* resume/create AudioContext; speak a zero-volume ' ' utterance */ }

// 3. One entry point for Drive Mode.
private lastSpokeAt = 0;
announce(text: string, tone: Tone, opts: { force?: boolean } = {}): void {
  if (!this.synthesis) return;
  const now = Date.now();
  if (!opts.force && tone !== 'brief' && now - this.lastSpokeAt < 6000) return;
  this.lastSpokeAt = now;
  this.synthesis.cancel();
  const lang = this.language === 'hi' && !this.hasVoiceFor('hi') ? 'en' : this.language;
  const u = new SpeechSynthesisUtterance(text);
  const v = this.pickVoice(lang); if (v) u.voice = v;
  u.lang = lang === 'hi' ? 'hi-IN' : (v?.lang ?? 'en-IN');
  u.rate = tone === 'brief' ? 1.05 : tone === 'steady' ? 1.0 : 0.95;
  u.pitch = 1.0; u.volume = 0.9;
  const go = () => this.synthesis!.speak(u);
  if (tone === 'brief') go(); else this.chime().then(go, go);
}
private chime(): Promise<void> { /* two sine notes 523.25 Hz then 659.25 Hz, 90 ms each, gain 0.12, then resolve */ }
```

- Keep `speak()` and `stop()` for compatibility.
- `generateAlert` becomes a thin wrapper over `phrase()`, so old callers still compile.
- When the language is `hi` but no Hindi voice exists, `useDriveAlerts` must call `phrase('en', ...)`. Expose `speechService.effectiveLanguage()` for that.
- Delete `VOICE_TEMPLATES` and `VOICE_SIDE_PHRASES` from `constants.ts` once nothing imports them.

**Changes to `src/hooks/useDriveAlerts.ts`:**
- Read the speed from the fix and pass it into `pickTone`.
- Before speaking, count the verified **potholes ahead** (same 75° cone) within 300 m. If there are 3 or more, use tone `cluster`, and mark all of them as alerted so they do not each speak again.
- Call `speechService.announce(phrase(lang, type, side, distance, tone), tone)`.
- Return `ahead` (hazards inside the cone, nearest first) next to `nearby`. The UI shows `ahead` (fixes F11).
- Store `tone` on `lastAlert` so the card can match it (below).

**Changes to `src/components/DriveMode/DriveModeView.tsx` (visual calm):**
- Delete `SPEED_WARNING_KMH` and the amber "Slow down" pill. The speed number stays white always (F5).
- Alert card: title "Pothole ahead" becomes `{label} · {distance}`, with the side on the second line. Use the category colour at 90% opacity. **No pulsing, no shaking, no red.** For tone `brief` the card can grow (`text-3xl`), but must not flash.
- The list heading "Verified hazards within 300 m" becomes **"Ahead"**, rendered from `ahead`. Empty state: "Road ahead looks clear."
- The language radio moves to the profile sheet (persisted). Drive Mode shows a small read-only chip: "Voice: English" or "Voice: हिन्दी".
- The "Simulate bump" spoken line becomes `SYSTEM_LINES[lang].bumpLogged`.

**Tests (`src/services/voice/alertPhrases.test.ts`, new; update `speech.service.test.ts`):**

```ts
import { describe, it, expect } from 'vitest';
import { BANNED, phrase, pickTone } from './alertPhrases';

describe('alert voice', () => {
  it('picks tone from time to reach', () => {
    expect(pickTone(120, 30, 1)).toBe('calm');   // 14 s
    expect(pickTone(50, 30, 1)).toBe('steady');  // 6 s
    expect(pickTone(25, 40, 1)).toBe('brief');   // 2 s
    expect(pickTone(25, null, 1)).toBe('steady'); // unknown speed: 10 km/h floor -> 9 s, never 'brief'
    expect(pickTone(200, 30, 3)).toBe('cluster');
  });
  it('never uses alarm words, in any language, tone or type', () => {
    for (const lang of ['en', 'hi'] as const)
      for (const type of ['pothole', 'garbage', 'jam'] as const)
        for (const side of ['left', 'right', 'center'] as const)
          for (const tone of ['calm', 'steady', 'brief', 'cluster'] as const)
            expect(phrase(lang, type, side, 83, tone)).not.toMatch(BANNED);
  });
  it('reads naturally', () => {
    expect(phrase('en', 'pothole', 'left', 103, 'calm')).toBe('Pothole on your left, about 100 metres ahead.');
    expect(phrase('en', 'pothole', 'center', 83, 'calm')).toBe('Pothole, about 80 metres ahead.');
    expect(phrase('hi', 'pothole', 'right', 47, 'calm')).toBe('50 मीटर आगे दाईं तरफ़ गड्ढा है।');
  });
});
```

Rewrite the old `speech.service.test.ts` expectations to the new strings. Keep the "safe no-op without speechSynthesis" test.

**Acceptance (4.2):**
- [ ] `npx vitest run` is green, including the banned-word test.
- [ ] During the demo ride (4.3) at 30 km/h you hear one soft chime, then "Pothole on your left, about 100 metres ahead." in an Indian English voice (Chrome on Mac: "Rishi" (en-IN) or the Google en-IN voice; on Android: Google en-IN).
- [ ] Switching to हिन्दी in the profile sheet makes the same ride say "100 मीटर आगे बाईं तरफ़ गड्ढा है।" in a Hindi voice. On a device without a Hindi voice, you hear English and see the one-line note.
- [ ] No amber "Slow down" anywhere. Grep `Slow down` in `src/` returns nothing.
- [ ] Two hazards 40 m apart produce at most one utterance per 6 s.

---

### 4.3 Demo ride: show the hero feature on a laptop (P0, 45 min)

Without this, Drive Mode is silent in any indoor demo (F10). It drives a fake rider along a real road to the nearest verified pothole.

**`src/services/location.service.ts` (add):**

```ts
private simulating = false;
/** Demo only: ignore real GPS and accept injected fixes. */
setSimulation(on: boolean) { this.simulating = on; }
isSimulating() { return this.simulating; }
injectFix(fix: LocationFix) {
  this.lastFix = fix;
  for (const s of this.subscribers) s.onFix(fix);
}
// in ensureWatching()'s success callback, first line:
if (this.simulating) return;
// in requestFix(): if (this.simulating && this.lastFix) return Promise.resolve(this.lastFix);
// in record(): drop GPS jumps (F5)
if (speedKmh !== null && speedKmh > 150) speedKmh = prev?.speedKmh ?? null;
```

**`src/lib/demo/demoRide.ts` (new):**

```ts
import type { Coordinates } from '../../types';
import { calculateBearing, calculateDistance } from '../../utils/geo';

const OSRM = 'https://router.project-osrm.org/route/v1/driving'; // public demo server, keyless, 1 call per ride

/** Road-following path from a to b; straight line if routing fails or is slow. */
export async function roadPath(a: Coordinates, b: Coordinates): Promise<Coordinates[]> {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 4000);
    const res = await fetch(`${OSRM}/${a.lng},${a.lat};${b.lng},${b.lat}?overview=full&geometries=geojson`, { signal: ctrl.signal });
    clearTimeout(t);
    const json = await res.json();
    const coords: [number, number][] = json?.routes?.[0]?.geometry?.coordinates ?? [];
    if (coords.length >= 2) return coords.map(([lng, lat]) => ({ lat, lng }));
  } catch { /* fall through */ }
  return [a, b];
}

/** Points every `stepM` metres along a polyline, with heading. */
export function sample(path: Coordinates[], stepM: number): Array<Coordinates & { heading: number }> {
  const out: Array<Coordinates & { heading: number }> = [];
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i], b = path[i + 1];
    const len = calculateDistance(a, b), heading = calculateBearing(a, b);
    for (let d = 0; d < len; d += stepM) {
      const f = d / len;
      out.push({ lat: a.lat + (b.lat - a.lat) * f, lng: a.lng + (b.lng - a.lng) * f, heading });
    }
  }
  return out;
}
```

**`src/store/demoStore.ts` (add `ride`):**

```ts
riding: false,
startDemoRide: async () => {
  if (get().riding) return;
  const { center } = useMapStore.getState();
  let target = getNearbyReports(center, 3000, (r) => r.type === 'pothole' && r.status === 'verified')[0]?.item.location;
  if (!target) {
    // Seed one clearly labelled demo hazard 450 m north.
    target = offset(center, 450, 0);
    useMapStore.getState().addReport({ type: 'pothole', location: { ...target, accuracy: 10 }, imageUrl: '', imageHash: '',
      description: 'Demo hazard for the simulated ride.', status: 'verified', reportedBy: 'demo' });
  }
  const start = calculateDistance(center, target) > 350 ? center : offset(target, -500, 0);
  const path = await roadPath(start, offset(target, 80, 0) /* ride a little past it */);
  const points = sample(path, 30 / 3.6); // 30 km/h, one fix per second
  set({ riding: true });
  locationService.setSimulation(true);
  useMapStore.getState().setDriveMode(true);
  let i = 0;
  const timer = setInterval(() => {
    const p = points[i++];
    if (!p || !get().riding) {
      clearInterval(timer); locationService.setSimulation(false); set({ riding: false });
      toast.info('Demo ride finished'); return;
    }
    locationService.injectFix({ lat: p.lat, lng: p.lng, accuracy: 8, timestamp: Date.now(), speedKmh: 30, heading: p.heading });
  }, 1000);
},
stopDemoRide: () => set({ riding: false }),
```

- The button that starts the ride must call `speechService.prime()` **first**, inside the tap.
- Exiting Drive Mode calls `stopDemoRide()`.
- Drive Mode shows a small chip "Demo ride" while `riding` is true, so nobody mistakes it for real GPS.

**Acceptance (4.3):**
- [ ] On a laptop with location allowed (or denied), profile, then Demo, then **"Demo ride to the nearest pothole"**: Drive Mode opens, speed reads 30, and within about 60 s one chime plus a spoken alert plays. The alert card matches the spoken distance (about 100 m).
- [ ] The "Ahead" list never shows a hazard the rider has already passed.
- [ ] With the network blocked to `router.project-osrm.org`, the ride still runs (straight line).
- [ ] Real GPS is ignored during the ride and resumes after it.

---

### 4.4 Declutter: header, profile sheet, mode switch (P0, 45 min)

**Header (`Layout/AppHeader.tsx`):** logo, `SyncStatus` (unchanged: hidden when all is well), **one `Drive` button**, and the avatar.
- Remove `DriveModeToggle` from the header. Replace it with `<Button icon={Navigation}>Drive</Button>`. The label is visible at every width (F4). On tap: `speechService.prime()`, then `setDriveMode(true)`, then on the first ever entry speak `SYSTEM_LINES[lang].voiceOn`.
- Remove the points badge from the header. It moves into the profile sheet.
- The avatar shows initials and opens `ProfileSheet`. Its aria-label becomes "Profile and settings" (no more "Signed in as Demo User").

**Drive Mode header:** in Drive Mode the header shows logo, a "Demo ride" chip when applicable, and a large **Stop** button (h-11, white on zinc-800) that calls `setDriveMode(false)` and `stopDemoRide()`. No avatar while driving: nothing to fiddle with.

**`src/components/Profile/ProfileSheet.tsx` (new; replaces `Demo/DemoMenu.tsx`):**

```
Profile
  Mode            ( Citizen | Traffic officer )          <- segmented, officer asks for code
  Voice alerts    ( English | हिन्दी )                    <- persisted, plays a sample on change
  SOS contacts    Ravi · +91 98xxx    [edit]  + Add      <- TrustedContactsForm (4.5)
  Civic points    40
  -- Demo (simulated data, reaches nobody) --
  [ Demo ride to the nearest pothole ]
  [ Simulate traffic jam ]
  [ Reset demo data ]                                    <- clears 'mock-server' + outbox caches, reloads
```

- **Role switch:** add `setRole(role)` to `userStore`. Choosing "Traffic officer" opens a small code input. Compare it with `ROLE_CONFIG.demoOfficerCode` (new constant; value chosen by the team, for example `'1120'`, shown under the input as "Demo code: 1120").
- `App.tsx`: `const role = useUserStore(s => s.user?.role)`. If `role === 'officer'`, render `<OfficerView />` as Home (no map dock and no report button) with the `SOSButton` still present. Delete `demoStore.officerOpen` and `setOfficerOpen`.
- **OfficerView:** the back button becomes **"Citizen mode"**, which calls `setRole('citizen')`. Add an **"Open route"** link per alert: `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`. It is keyless, opens the phone's maps app, and fulfils "send the officer a route" from the plan. Keep "Acknowledge".
- **Ward worker mode** is P1 (5.4). Do not show a disabled option.

**Acceptance (4.4):**
- [ ] The header has at most 4 elements at 390 px, and the Drive button shows the word "Drive".
- [ ] Profile, then Traffic officer, then code `1120`: Home becomes the officer inbox. A reload keeps officer mode. "Citizen mode" returns to the map.
- [ ] A wrong code shows an inline error and the mode is unchanged.
- [ ] SOS is visible and works in citizen mode, Drive Mode and officer mode.
- [ ] Grep `officerOpen` returns nothing.

---

### 4.5 First run (2 steps) and SOS contacts (P0, 45 min)

**`userStore` additions (persisted):**

```ts
onboarded: boolean;                       // default false
prefs: { voiceLanguage: VoiceLanguage };  // default 'en'
setOnboarded(): void;
setVoiceLanguage(l: VoiceLanguage): void; // also calls speechService.setLanguage(l)
setRole(role: UserRole): void;
```

On app start (`useBootstrap`), call `speechService.setLanguage(prefs.voiceLanguage)`.

**`src/components/Onboarding/FirstRunSheet.tsx` (new):** render it in `App.tsx` when `!onboarded && role !== 'officer'`. It uses the existing `Sheet`.
- **Step 1:** title "Nazar watches the road with you". Three rows with icons: "See potholes, garbage and jams on a live map", "Hear a calm spoken alert before you reach one", "SOS calls 112 and texts your people". Primary button **"Allow location"**: call `locationService.getCurrentLocation()` inside the tap, then on success `setUserLocation` and `mapController.flyTo`, then go to step 2. On error, show "You can turn location on later in browser settings" and continue. Secondary button: "Not now", which goes to step 2.
- **Step 2:** title "Who should we text in an emergency?". Render `<TrustedContactsForm />`. Buttons **Save** and **Skip**. Both call `setOnboarded()`.

**`src/components/Profile/TrustedContactsForm.tsx` (new, also used in ProfileSheet):** rows of name plus phone (`type="tel"`, `inputMode="tel"`, placeholder `+91 98765 43210`), at most 5. Save calls `addTrustedContact({ name, phone, verified: true })`. "Verified" here means only "the user typed it": there is no OTP, and the SMS is sent by the user's own phone app.

**SOS fixes:**
- `SOSOverlay.tsx:104`: drop `.filter((c) => c.verified)` and use every saved contact.
- Countdown copy: with contacts, "Calling 112 in {n}s. Your location will be ready to text to {k} contact(s)." Without, "Calling 112 in {n}s. A siren will sound."
- Do not claim live tracking (F19).

**Remove the start-up warning toast** (`App.tsx:33-37`, F16). Show the limitation where it matters instead: in Drive Mode, if `!speechService.isSupported()`, show "Voice alerts are not available in this browser. The screen will still show hazards ahead."

**Acceptance (4.5):**
- [ ] A fresh profile (clear site data) shows step 1, then step 2, then Home: 2 sheets, at most 3 taps with Skip.
- [ ] A reload after finishing never shows the first-run sheet again.
- [ ] Add one contact, trigger SOS, then "Send now": the "Text my location" link is `sms:<that number>?body=...`, and the Trusted contacts row says "1 added to the text below".
- [ ] No toast appears on a normal start.
- [ ] No mic or notification permission prompt appears anywhere in the flow.

---

### 4.6 Honesty and small fixes (P0, 30 min)

| Fix | File | Change | Check |
|---|---|---|---|
| False points promise (F13) | `ReportModal.tsx:338-341` | "You'll earn {reportSubmitted} points." (drop the "+20 when verified" part) | text gone |
| False AWS claim (F14) | `ReportsPanel.tsx` footer | "Built with Kiro" (add "· AWS" only once an AWS call is real) | grep `Powered by AWS` returns 0 |
| Speed spikes (F5) | `location.service.ts` `record()` | clamp at 150 km/h (4.3) | teleport in DevTools does not show 106 |
| "Ahead" list (F11) | `useDriveAlerts.ts`, `DriveModeView.tsx` | 4.2 | list and card agree |
| Non-reactive accuracy (F17) | `DriveModeView.tsx:64` | put `accuracy` in `useDriveAlerts` state from the fix | GPS chip updates live |
| Simulate bump gives no sound (F23) | `DriveModeView.tsx` | move the button into Profile, then Demo ("Simulate a bump here"). Keep the toast. Speak `bumpLogged` | Drive screen has no demo buttons except the ride chip |
| Dead PWA config (F21) | `vite.config.ts` | 4.1 | build ok |
| Unused config (F22) | `constants.ts` | delete `stillThere`, `alertRepeatDistance`, `activationSpeed`/`activationDuration` **unless** 5.1 or 5.2 ships | grep finds no orphan constants |

---

## 5. P1 (only after every P0 box is ticked)

1. **Auto Drive suggestion (plan item 3).** When the GPS speed stays at or above 15 km/h for 10 s on the map screen, show a bottom card: "Looks like you're riding. Start Drive Mode?" with **Start** (a tap, so speech unlocks) and "Not now" (snoozes for 30 min). Do not switch silently: browsers block speech without a gesture. Files: `hooks/useRideDetect.ts` (new), `App.tsx`. Check: the demo ride run from the map with `setDriveMode` skipped shows the card.
2. **"Still there?" (plan item 3).** 20 m after passing a verified hazard, show two big buttons, **Yes, still there** and **Fixed**, which auto-dismiss in 8 s. No voice question while riding. "Yes" calls `verifyReport`; "Fixed" adds a `resolve` mutation (repository `Mutation` kind `resolve`, status `resolved`). Files: `useDriveAlerts.ts`, `reports.repository.ts`, `reports.source.ts`, `types/index.ts`. Check: after 2 "Fixed" votes the pin disappears.
3. **Dark street map in Drive Mode.** Replace the opaque Drive screen's top half with the live map: `map.setStyle(MAP_STYLES.dark)`, follow-user with `easeTo({center, bearing: heading, zoom: 17, pitch: 45})` per fix; layers come back through `style.load`. Speed shrinks to a corner. Check: the map follows during the demo ride, and the pins stay visible after the style switch.
4. **Ward worker mode.** The profile role "Ward worker" uses the same code pattern. Home becomes a list of garbage and pothole reports nearest first, each with "Mark cleaned" and an after-photo, which sets status `resolved`. This uses the same mutation as P1-2.
5. **Pin icons instead of plain circles.** `map.addImage` per category from the lucide SVG path. A symbol layer with `icon-image: ['get','type']` sits on top of the circle.
6. **Seeds on roads.** After `style.load`, snap mock seeds to the nearest rendered `transportation` feature (`map.querySourceFeatures('openmaptiles', { sourceLayer: 'transportation' })`), so no pothole sits in the Ganga.
7. **One-tap report.** Pick a category, then the camera opens immediately (`fileInput.click()` inside the tap), then auto-submit with "Undo" (5 s) and optional details afterwards. This turns 3 steps into 1 tap plus a photo (the plan's "under 5 seconds").
8. **Points when verified.** Award `POINTS.reportVerified` when the repository reports one of your reports turning `verified`. Then restore the copy removed in 4.6.
9. **SOS live updates.** Call `updateLiveLocation` every 30 s from the existing location subscription while SOS is active, with "Text latest location" refreshing the sms body. Only after this ships can the plan's "updates every 30 seconds" be claimed.

---

## 6. Prioritized fix list (one table)

| ID | Pri | Fix | Files | Acceptance |
|---|---|---|---|---|
| A | P0 | MapLibre streets, clusters, camera as the source of truth, style fallback | `MapView.tsx`, `mapLayers.ts`, `mapController.ts`, `SchematicMap.tsx`, `constants.ts`, `App.tsx`, `ReportsPanel.tsx`, `vite.config.ts`, `package.json` | 4.1 boxes |
| B | P0 | Tone engine, Devanagari Hindi, chime, natural voice, 6 s gap, no "Slow down" | `services/voice/alertPhrases.ts`, `speech.service.ts`, `useDriveAlerts.ts`, `DriveModeView.tsx`, tests | 4.2 boxes |
| C | P0 | Demo ride along a real road, GPS injection, speed clamp | `location.service.ts`, `lib/demo/demoRide.ts`, `demoStore.ts` | 4.3 boxes |
| D | P0 | One Drive button, Stop in Drive Mode, ProfileSheet, officer role with code, route link | `AppHeader.tsx`, `ProfileSheet.tsx`, `userStore.ts`, `OfficerView.tsx`, `App.tsx`, delete `DemoMenu.tsx`, `DriveModeToggle.tsx` | 4.4 boxes |
| E | P0 | First run in 2 steps, contacts form, SOS uses saved contacts, no start toast | `FirstRunSheet.tsx`, `TrustedContactsForm.tsx`, `userStore.ts`, `SOSOverlay.tsx`, `App.tsx` | 4.5 boxes |
| F | P0 | Copy honesty, "Ahead" list, reactive accuracy, demo buttons out of Drive Mode, dead config | see 4.6 | 4.6 checks |
| G | P1 | Ride detection card | `useRideDetect.ts` | 5.1 |
| H | P1 | Still there / Fixed | repository, source, types, `useDriveAlerts.ts` | 5.2 |
| I | P1 | Dark follow map in Drive Mode | `MapView.tsx`, `DriveModeView.tsx` | 5.3 |
| J | P1 | Ward worker mode | `WorkerView.tsx` (new), `userStore.ts` | 5.4 |
| K | P1 | Category icons, road-snapped seeds, one-tap report, verified points, SOS live updates | as listed | 5.5 to 5.9 |

---

## 7. End-to-end demo check (run before recording)

Phone viewport 390x844 in Chrome DevTools, site data cleared, location allowed (sensor override: Godowlia 25.3109, 83.0107).

1. The first-run sheet appears. Allow location, add contact "Test, +91 90000 00000", Save. The map flies to Godowlia with real streets and clustered pins.
2. Tap a cluster: it zooms in. Tap a pin: the details sheet opens. "Confirm it is still there": toast and count +1.
3. "+ Report", then Pothole, then "Continue without photo", then Submit: a new white-ringed pin appears where you stand (amber dot if offline).
4. Profile, then Voice हिन्दी (a sample plays), then Demo ride: Drive Mode opens with the "Demo ride" chip, and a chime plus the Hindi line at about 100 m. The card and the "Ahead" list agree. No amber, no "Slow down". Stop returns to the same map without a reload.
5. Profile, then Simulate traffic jam: violet riders move on a real road, and a jam pin appears. Profile, then Traffic officer, then the code: the inbox shows the jam with "Open route" and "Acknowledge". Citizen mode returns to the map.
6. SOS, then Send now: dialer `tel:112`; the "Text my location" link contains `+919000000000`; the siren plays; "I'm safe" ends it.
7. DevTools offline, then reload: the map renders from cached tiles (or the schematic grid if the area was never cached). Reports show, and a new report is queued ("Offline · 1 queued").
8. `npm run type-check && npx vitest run && npm run build` are all green.

## 8. Out of scope (do not build now)

- Mic permission, voice commands, SOS audio recording (none exist; do not prompt).
- Paid TTS (ElevenLabs, Polly) and keyed tiles (Mapbox, Google, MapTiler). The owner asked for free and keyless.
- Snatch-cam, the leaderboard, a real backend. The mock source stays the default; do not claim AWS until a call is real.
- Hindi UI text. The UI stays English for this build; only the voice is bilingual. This is a deliberate choice: one UI language means no mixed screens.
