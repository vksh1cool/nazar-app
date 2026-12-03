# Edge hunt: failure paths (3 Dec 2026)

Read-only review of `web-app/` on `claude/submission-2026-12-03` (HEAD a9642d5). The app was not edited, built or run; every finding comes from reading the code. Deploy target: Cloudflare Pages, static SPA, mock data source (no `VITE_DATA_SOURCE`).

## Findings (most severe first)

### 1. BLOCKER: a stale build after a redeploy blanks the screen
- Where: `web-app/src/App.tsx:18-21,74-77`, `src/components/Report/ReportButton.tsx:3,21`, `src/components/Layout/AppHeader.tsx:8,101`, `src/main.tsx:12` (no error boundary anywhere above these).
- Why: the SW uses `registerType: 'autoUpdate'` (skipWaiting + clientsClaim). The navigation is served by the old SW from its precache, so the page runs the old `index.html`. The new SW then installs, activates at once and removes precache entries that are not in its manifest, including the old `ReportModal-*.js`, `ProfileSheet-*.js`, `DriveModeView-*.js` and `OfficerView-*.js`. `dist/` has no `404.html`, so Cloudflare Pages treats the site as a SPA and answers the missing chunk with `index.html` (200, text/html). The dynamic import fails. These four `lazy()` screens sit only inside `<Suspense>`, with no error boundary, so React 18 unmounts the whole root.
- Repro: open the pages.dev URL (SW installs). Redeploy any change. Reopen the tab, wait about 5 s, then tap Report (or Profile, or Drive). Expected: a white screen, with "Failed to fetch dynamically imported module" or a MIME-type error in the console.
- Fix: (a) in `main.tsx`, add `window.addEventListener('vite:preloadError', (e) => { e.preventDefault(); reloadOnce(); })`, where `reloadOnce` sets a `sessionStorage` flag (in try/catch) and calls `location.reload()` only once. (b) Wrap `<App/>` in an app-level ErrorBoundary. On a chunk-load error it calls `reloadOnce()`. On any other error it shows "Something went wrong" with a Reload button instead of a blank page. (c) Optionally give each lazy screen a `lazyWithRetry` that reloads on rejection.

### 2. MAJOR: a full localStorage creates duplicate reports and wipes the mock server's saved state
- Where: `src/store/userStore.ts:35-119` (persist with no safe storage), `src/components/Report/ReportModal.tsx:102-122` (`submit`), `src/lib/cache/persistentCache.ts:103-115,160-175`, `src/services/api/reports.source.ts:89-98,204-206`.
- Why: each photo report holds a base64 photo of up to 200 KB (about 273 K chars). That photo is stored in `nazar:mock-server:v2:state`, in every cached `nazar:reports:` area that contains it, and briefly in the outbox. Four or five photo reports can reach the about 5 MB origin quota. After that:
  - zustand 4.5.7 `persist` calls `storage.setItem` synchronously with no try/catch (`node_modules/zustand/esm/middleware.mjs:270,467-480`). `addPoints()` at ReportModal.tsx:113 therefore throws QuotaExceededError after `addReport()` has already queued the report. `submit()` aborts before the toast and `onClose()`, so the sheet stays open, and the next tap on "Submit report" files the same hazard again.
  - In `PersistentCache.setEntry`, the "evict and retry" step on the `mock-server` namespace deletes its only key (`state`) and the retry fails too. All user reports and confirmations then disappear on the next reload (data loss).
- Repro: in DevTools, fill localStorage close to quota (or file 5 or 6 reports with large photos), then submit one more report with a photo. The sheet stays open with no toast; tap Submit again and two identical reports appear. Reload: the earlier user reports are gone.
- Fix: give zustand a safe storage: `storage: createJSONStorage(() => ({ getItem: k => { try { return localStorage.getItem(k) } catch { return null } }, setItem: (k, v) => { try { localStorage.setItem(k, v) } catch {} }, removeItem: k => { try { localStorage.removeItem(k) } catch {} } }))`. Keep the photo out of the `reports` area cache, or strip `imageUrl` from the copies the area cache persists so only one copy is stored. In `PersistentCache.setEntry`, do not delete the key being written when it is the namespace's only entry. Evict other namespaces first (`reports`, `geocode`). In `submit()`, call `onClose()` before the side effects or wrap them in try/finally.

### 3. MAJOR: SOS with no GPS gives contacts no message, or sends a fix up to a day old as current
- Where: `src/components/SOS/SOSOverlay.tsx:49-55,91-101`, `src/components/SOS/sosMessage.ts:6-11`, `src/services/location.service.ts:46-49,139`.
- Why:
  - (a) When `getCurrentLocation` fails and no fix is cached, the code sets `contactsState: 'failed'` and returns, so `smsHref` is never built and the rider gets no "Text my contacts" link at all.
  - (b) The cached fallback is the persisted last fix with a TTL of one DAY. It is shown as done (green tick) with "±1000 m", and the SMS reads `Location: https://maps.google.com/?q=...` with no "last known, N hours ago". A rider in another part of the city sends a wrong place as current.
  - (c) The high-accuracy request has `timeout: 30_000`, so with weak GPS the SMS link appears only after up to 30 s.
- Repro: block location for the site, open the app, hold SOS. Wait for the countdown to finish: the Location row shows a failed state and no SMS button appears. Second case: allow location, open the app, block location, wait (or reload the next day), then trigger SOS. A green tick appears and the SMS carries the old coordinates.
- Fix: always build `smsHref`. With no fix, the body reads "Location unavailable, call me." With a cached fix, add "Last known location (HH:MM)" plus the age, and show that wording in the row as well. Persist the fix timestamp, which the `location` cache currently drops. Race `resolveLocation()` against an 8 s timer: on timeout use the cached fix and update the SMS when the real fix lands.

### 4. MAJOR: Drive Mode alerts on low-accuracy fixes and GPS jumps
- Where: `src/hooks/useDriveAlerts.ts:165-183`, `src/services/location.service.ts:172-207` (`isAccuracyAcceptable`, line 122, is never called).
- Why: every fix goes to `evaluateRef.current()`, whatever its accuracy. A Wi-Fi or cell fix of ±800 m, or a single teleport fix, becomes the rider's position, and the app speaks "Pothole 40 m ahead, on the left" with false precision. The jump guard in `record()` only protects speed. Position and heading still come from the jumped fix, so the "ahead" cone and the side are wrong as well.
- Repro: Chrome DevTools, Sensors, set a location next to a verified seed hazard, enter Drive Mode, then change the location by 2 km in one step. Alerts are given for hazards around the new point, and the heading swings. On a laptop without GPS, accuracy is often ±100 to ±2000 m and alerts still fire.
- Fix: in the `subscribe` callback, keep updating the UI (speed, accuracy) but skip `evaluateRef.current` when `fix.accuracy > 50`. In `record()`, mark a fix whose implied speed is above `MAX_PLAUSIBLE_KMH` as `jump: true`. Keep the previous position for one fix and accept the new one only after a second fix agrees. Show "GPS weak: alerts paused" in the status strip.

### 5. MAJOR (plausible, needs a device check): "Lost GPS" is spoken on a stationary phone and hazard speech goes quiet
- Where: `src/hooks/useDriveAlerts.ts:173-182`, `utils/constants.ts:87` (`gpsLostMs: 15_000`).
- Why: the GPS-lost timer is re-armed only when a fix arrives. Desktop Chrome (and some phones at rest) do not deliver `watchPosition` callbacks while the position is unchanged. After 15 s the app says "Lost GPS for now", and `gpsLost.current = true` stops every hazard line until the device moves. Meanwhile the status strip still reads "GPS ±N m", so the screen and the voice contradict each other.
- Repro: on a laptop, enter Drive Mode with real location (no demo ride) and wait 15 s without moving. Expected: "Lost GPS for now" is spoken. Not confirmed on a device in this pass.
- Fix: base GPS loss on watch errors (code 2 or 3), or on the last fix's own `timestamp` being older than 15 s *and* an error or no callback after a fresh `getCurrentPosition` probe. Better: on timer expiry, call `getCurrentLocation()` once and declare loss only if that fails. Show the lost state in the status strip too.

### 6. MAJOR: with location denied, a report cannot be submitted
- Where: `src/components/Report/ReportModal.tsx:62-68,159`.
- Why: Submit is `disabled={!location}`, and the only source of a location is the GPS. With permission denied (common with judges on a desktop), the review step shows "Location permission denied" with a Retry that fails the same way. The main citizen flow is therefore a dead end with no way out.
- Repro: block location for the site, then go Report, pick a category, Continue without photo. Submit stays greyed out permanently.
- Fix: on error, offer "Use map centre instead" (`useMapStore.getState().center`, with `accuracy: 1000`, shown as "Approximate, from map"). Also explain how to re-enable location: "Allow location in the address bar, then Retry".

### 7. MINOR: Hindi voice alerts go silent when offline on desktop Chrome
- Where: `src/voice/voicePicker.ts:15-19`, `src/services/speech.service.ts:150-158`.
- Why: Google voices score +30 against +5 for `localService`, so on macOS Chrome "Google हिन्दी" (a network voice) beats the local "Lekha". Offline, the utterance fires `onerror` ('network'). `done()` resolves, `say()` returns true, and the alert counts as given with no sound.
- Repro: Mac plus Chrome, voice set to Hindi, go offline (DevTools, Offline), start the demo ride. Expected: chimes with no words.
- Fix: when `!navigator.onLine`, choose only from voices with `localService`. On `onerror` with `e.error === 'network' || 'synthesis-failed'`, retry once with the best local voice, or the English twin.

### 8. MINOR: the street map never comes back after one failed chunk load
- Where: `src/components/Map/mapSupport.ts:6`, `src/components/Map/MapView.tsx:18-44`.
- Why: `LazyNazarMap` is a module-level `lazy()`. If its import (or the `maplibre-gl` chunk it pulls) rejects once, for example offline on a second visit because MapLibre was fetched before the SW took control and so never runtime-cached, React caches the rejected promise. When the 30 s probe later succeeds, `setBroken(null)` re-renders the same rejected lazy, the boundary trips again, and the radar view stays until a manual reload.
- Repro: first visit online, then DevTools Offline and reload: the radar fallback appears. Go back online and wait 30 s or more: the street map flickers back to radar and never returns.
- Fix: rebuild the lazy component on recovery (`const [Lazy, setLazy] = useState(() => lazy(() => import('./NazarMap')))`, then create a new one before `setBroken(null)`), or call `location.reload()` when the probe succeeds.

### 9. MINOR: Drive Mode says "Voice alerts still work" when the browser has no speech
- Where: `src/components/DriveMode/DriveModeView.tsx:104-115`.
- Why: when WebGL or the map fails, the text is fixed, and when `speechSynthesis` is missing the next banner says voice alerts are unavailable. Both show at once.
- Fix: write `{speechService.isSupported() ? 'Map unavailable. Voice alerts still work.' : 'Map unavailable.'}`.

## Checked and fine
- localStorage blocked or throwing: every direct read and write is in try/catch (`NazarMap.tsx:77-83,243-248`, `seen.ts`, `useMapTheme.ts`, `lite.ts`, `ProfileSheet.tsx:63-72`). `PersistentCache` probes storage. zustand's `createJSONStorage` returns undefined, so the app runs without persistence. Only quota on *write* is a problem (finding 2).
- Corrupt or old persisted zustand state: `nazar-user-storage` has only ever added top-level keys (`prefs`, `onboarded`), and the shallow merge keeps the defaults. Corrupt JSON fails hydration quietly. `PersistentCache` drops other versions and bad entries.
- WebGL missing: `MapView` goes straight to `LegacyProximityMap` with a notice. In Drive Mode the speed, heading and voice keep working (`mapOk`).
- OpenFreeMap style failing before the first load: falls back to radar and probes again every 30 s or on `online`. Tile errors after the load set `tilesFailing`.
- OSRM failing: `roadPath` aborts on a timeout and uses a straight line (`demoRide.ts:49-66`).
- speechSynthesis missing: `say()` returns false and the banner explains (`DriveModeView.tsx:111-115`).
- Camera or mic denied: the photo step is an `<input type=file capture>`, so the OS picker opens and "Continue without photo" is always available. There is no getUserMedia call.
- Offline outbox: with the mock source (the Pages build) the create succeeds locally. With HTTP, `isTransientError` keeps mutations queued, and they flush on `online` or `visibilitychange`.

## Not checked
- No build, no test run and no browser session were used. Finding 5 depends on device behaviour and needs a real-device check. Finding 1 needs two Pages deploys to reproduce end to end; the parts were checked one by one (the SW has skipWaiting, clientsClaim and cleanupOutdatedCaches, `dist/` has no `404.html`, and there is no ErrorBoundary or `vite:preloadError` handler).
