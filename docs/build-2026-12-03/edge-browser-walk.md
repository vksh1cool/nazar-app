# Nazar edge-case browser walk (3 Dec 2026)

Read-only. Branch `claude/submission-2026-12-03`, `web-app/` production build (`npm run build`, OK in 4.6 s, PWA 17 precache entries) served with `npx vite preview --port 4317 --strictPort`, then stopped.
Browser: Playwright `playwright-core@1.56.1` (installed into the session scratchpad because `~/Library/Caches/hairline-look/node_modules` no longer exists) driving the cached `chromium_headless_shell-1243`, headless, SwiftShader WebGL. Every browser was closed.

Contexts: 360x780 phone (touch, DPR 2) and 1280x800 laptop. Geolocation granted at Godowlia (25.3109, 83.0107), plus one run with geolocation denied, one dark-scheme run per size, and an offline-after-first-load run.
Screenshots: `docs/build-2026-12-03/edge-shots/` (78 files; `360-*`, `1280-*`, `dark-*`, `nogeo-*`).

## What passed

- ✅ First run, 2 steps: Allow location → contacts form. An invalid phone ("12") shows "Enter a full phone number, for example +91 98765 43210." A valid one saves and is stored as `+919876543210`.
- ✅ Map loads at Godowlia: 15 reports within 2 km, clusters, Nearby dock (phone) and sidebar (laptop). No horizontal overflow at 360.
- ✅ Report a pothole: type → photo → review → submit. "Continue without photo" works. A PNG attaches ("Photo attached"). A .txt file is ignored. Toast: "Pothole reported +10 points". Without location, Submit is disabled and the sheet shows "Location permission denied … Retry".
- ✅ Profile: Hindi switches the road legend and the toggle label (सड़क रेटिंग चालू). Lite On/Auto, wrong officer code ("Wrong code. Mode not changed."), code 1120 switches to Officer, and officer mode survives a reload.
- ✅ Demo ride reaches an alert: "Pothole ahead 89 m · on the right", "1 alert" (`360-19-drive-alert.png`). Stop returns to the map.
- ✅ SOS: 5 s countdown with Cancel / Send now, then `tel:112` (headless aborts it, as expected), and the overlay shows "Text my location" and "Call 112 again". sms href: `sms:+919876543210?body=EMERGENCY: Demo User needs help.%0ALocation: https://maps.google.com/?q=25.31090,83.01070%0ASent from the Nazar app.`
- ✅ Reload keeps the user, contacts, language, lite mode and role. The report count stays stable over 2 reloads (15/15/15).
- ✅ Offline after first load: the service worker controls the page, a reload offline renders the map and Nearby list ("Offline. Roads may be incomplete."), and an offline report is queued ("Saved offline … will upload automatically") and kept when the page goes back online.
- ✅ Console: no page errors and no console errors on any run. The only warnings are MapLibre `styleimagemissing` (wood-pattern, hz-*) and SwiftShader GPU-stall warnings.

## Findings

### 1. MAJOR: SOS text names the rider "Demo User"
- Where: `web-app/src/App.tsx:33` creates every user with `name: 'Demo User'`, and no screen lets the user change it. `web-app/src/components/SOS/sosMessage.ts:8` puts that name into the SMS.
- Repro: complete the first run with a contact, press SOS, and wait 5 s. The "Text my location" href body reads `EMERGENCY: Demo User needs help.` (seen on 360 and 1280). The header avatar also reads "DU".
- Impact: the rider's real family gets a message about "Demo User". Judges reading the SMS see placeholder data.
- Fix: create the user with no name (`name: ''`), or make `buildSosMessage` fall back to `'A Nazar user'` when the name is empty or equals `'Demo User'`. Optionally add an "Your name" field to the first-run contacts step or to Profile.

### 2. MAJOR: With no location, SOS offers no way to text contacts at all
- Where: `web-app/src/components/SOS/SOSOverlay.tsx:95-99` returns early with `contactsState: 'failed'` and never sets `smsHref`, so the "Text my location" link (line ~302) is not rendered. The detail line at :280 reads "Could not text without a location".
- Repro: run with geolocation denied (fresh profile, so no cached fix), press SOS, and wait 8 s. The screen offers only "Call 112 again" and "I'm safe" (`nogeo-sos-active.png`, `a[href^=sms:]` count = 0).
- Impact: in a real emergency indoors, underground or with permission off, the rider cannot even send "I need help" to the saved contacts. That is the moment they need it most.
- Fix: always build `smsHref`. When there is no location, use a body like `EMERGENCY: <name> needs help. Location unavailable, call me.` and set the detail to "Text sent without location". Keep the failed mark only on the Location row.

### 3. MAJOR: Road ratings are invisible at the default zoom, so the toggle and legend look broken
- Where: `web-app/src/utils/constants.ts:131` (`minExtractZoom: 14`) against the default 2 km view radius. The legend renders only when `ratedCount > 0` (`web-app/src/components/Map/NazarMap.tsx:620-627`).
- Repro: on 360x780, finish the first run. The "Road ratings on" control is pressed, but no coloured roads and no legend appear (`360-04-map.png`; `[role=note]` count 0). It takes 2 Zoom-in taps on phone (`360-05-roads-zoomed.png`) and 1 on the laptop before lines and the legend appear.
- Impact: a judge toggles "Road ratings" and nothing changes on screen.
- Fix: when `roadsOn && zoom < minExtractZoom`, show a small chip in place of the legend: "Zoom in to see road ratings" (and the Hindi string), or tap it to zoom to 14. Alternatively start the browse view at the 1 km radius (`viewRadii[1]`), which reached z14 on the laptop.

### 4. MAJOR: Officer "Worst roads" is empty after any reload, and its hint cannot be followed from officer mode
- Where: `web-app/src/store/roadRatingStore.ts` holds `rated` in memory only (no persist). `web-app/src/components/Officer/WorstRoads.tsx:33-34` shows `worstEmpty`. Officer mode has no map (`App.tsx:56-69`).
- Repro A: zoom the citizen map in twice, then switch to officer (1120). The list fills ("Unnamed street · Poor · 49 …", `360-06b-officer-after-zoom.png`).
- Repro B: reload or start fresh, then switch to officer. It shows "Worst roads in your last map view. Open the map and pan to an area to rank its roads." (`360-23-officer.png`, `1280` the same). Officer mode survives reload, so a judge who reloads in officer mode always sees this empty state. To fill it they must go to Citizen, zoom in twice, and re-enter the code.
- Fix: persist `rated` and `updatedAt` in the road-rating store (zustand `persist`, capped at the `rankWorst` limit or about 200 segments), or show the empty state with a "Rate roads around me" button that switches to Citizen and zooms to 14. Also reword the hint for officer mode ("Switch to Citizen mode and zoom in on an area").

### 5. MINOR: "Dialer opened ✓" is claimed even where no dialer exists
- Where: `web-app/src/components/SOS/SOSOverlay.tsx:251-255` hard-codes `detail="Dialer opened" state="done"`.
- Repro: run SOS on the 1280 laptop. `tel:112` fails (`net::ERR_ABORTED` in headless; on desktop Chrome it is at best an OS handler prompt), yet the row shows a tick and "Dialer opened".
- Impact: a judge demoing on a laptop sees a success tick for a call that never happened.
- Fix: on non-touch devices (`!matchMedia('(pointer: coarse)').matches`), show "Dial 112 from your phone" with a neutral state. Otherwise say "Dialer opening…" rather than claiming done.

### 6. MINOR: The demo ride takes about 95 s to reach its first alert
- Where: `web-app/src/store/demoStore.ts:21-23` (`RIDE_SPEED_KMH = 30`, `RIDE_LEAD_M = 500`).
- Repro: Profile → "Demo ride to the nearest pothole". The screen shows "Road looks clear. Ride safe." for about 65 s. "Pothole 282 m" appears around 65 s, and the "Pothole ahead 89 m" alert around 95 s (sampled every 1.5 s, the same on 360 and 1280). By the constants it should take about 50 s. I did not find the cause of the gap; headless timer pacing may contribute.
- Impact: in a 3-minute judging video or live demo, it is a long wait with nothing on screen.
- Fix: `RIDE_LEAD_M = 250` (about 25 s at 30 km/h), or start the ride 150 m before the alert distance.

### 7. MINOR: The map attribution is clipped on a 360 px phone
- Where: `web-app/src/components/Map/NazarMap.tsx:607-610` (`MapAttribution` at `left-3 top-[84px]`, one line).
- Repro: 360x780 map (`360-04-map.png`). "© OpenStreetMap contributors · © OpenMapTiles · OpenFreeMap" runs past the right edge, so "OpenFreeMap" is cut off. There is no page overflow, because it is clipped.
- Impact: the OSM/OpenFreeMap credit is required by their terms and is partly hidden.
- Fix: allow wrapping (`whitespace-normal max-w-[calc(100%-1.5rem)]`), or shorten it to "© OSM · OpenMapTiles · OpenFreeMap" below 380 px.

## Not checked
- Real devices, real dialing and SMS apps, and voice/TTS audio output (headless has no speech engine; the voice toggle was only exercised through the language switch).
- Map theme in daylight: "Map theme: automatic" rendered the dark map at the local evening run time in both the light and dark scheme contexts, so a daytime light map was not seen.
- Camera permission denial: the photo step uses `<input type=file capture>`, which has no permission prompt. "Deny" was tested as "Continue without photo" and as a non-image file.
- Behaviour on the real `*.pages.dev` host (not deployed, by task rule).
