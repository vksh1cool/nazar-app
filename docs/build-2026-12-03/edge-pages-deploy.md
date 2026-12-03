# Edge hunt: Cloudflare Pages readiness (3 Dec 2026)

Lens: production build served as a static SPA from a `*.pages.dev` URL.
Read-only. No app code edited, nothing committed, nothing deployed.

## What I ran
- `npx tsc` passes. `npx vite build --outDir <scratchpad>/nazar-dist` built in 4.9 s, PWA precache 17 entries (497 KiB). `web-app/dist` was left as it was.
- `vite preview` of that build plus headless Playwright Chromium (bundled headless shell 1243), 390x844, geolocation set to Varanasi.
  - `/` loads with 200, 16 demo reports show, the SW registers with scope `/`, is active and controls the page after a reload. `isSecureContext` is true.
  - The deep link `/report/123?x=1` returns 200 and the app.
  - An offline reload works: the page shows "Offline. Roads may be incomplete." and the cached reports.
  - No page errors and no console errors at load. The warnings are listed below.
- Missing-chunk repro (Finding 1): Playwright answers `assets/ReportModal-*.js` with `200 text/html`, which is what Pages does for a file that is gone. Then I clicked Report.

## Clean (no action)
- No client router. The app is one screen with state-driven views, and the URL is never read. Pages already serves `index.html` for unknown paths when there is no `404.html`, so a refresh on any path works. **Do not add `public/_redirects` with `/* /index.html 200`.** It is not needed, and wrangler flags that rule as an infinite loop and ignores it.
- Base path: assets are absolute `/assets/...`, which is right for a site at the root of `*.pages.dev`. `start_url` and `scope` are `/`, and the manifest icon `favicon.svg` resolves to `/favicon.svg`.
- No `localhost`, `127.0.0.1` or dev URLs in the bundle. The only `http://` strings are XML namespaces (`w3.org`). The map style and tiles use `https://tiles.openfreemap.org`.
- Data source defaults to the in-browser mock (`constants.ts:92`), and `API_BASE_URL` defaults to `''`. It needs no backend on Pages unless someone sets `VITE_DATA_SOURCE=http` in the Pages build env.
- HTTPS-only APIs: geolocation is fine on pages.dev. The app uses no mic or getUserMedia (the photo comes from `<input capture>`). `crypto.subtle` has an FNV fallback (`helpers.ts:23`).
- Nothing in the code is CSP-unsafe: no `eval` or `new Function`. Pages sends no CSP by default. If one is added later, MapLibre needs `worker-src blob:` and `child-src blob:`, plus `connect-src https://tiles.openfreemap.org`.
- Pages pretty URLs redirect `/index.html` to `/` with a 308. Workbox precaches `index.html`, and the bundled Workbox copies redirected responses (`redirected` handling is present in `workbox-3482e607.js`), so install should still work. **Not verified live.** Probe it after the deploy (see the checklist).
- No file is near the Pages 25 MiB limit. The largest is `maplibre-gl-*.js.map` at 2.2 MB.
- LICENSE: MIT, "Copyright (c) 2026 Nazar Team", and it matches `package.json` `license`. README run steps work (`cd web-app && npm install && npm run dev`), and the `.kiro/`, `docs/HOW-WE-USED-KIRO.md` and `docs/ARCHITECTURE.md` links all exist.

## Findings

### 1. MAJOR: after any redeploy, a returning visitor gets a white screen on Report, Drive, Officer or Profile
- Where: `web-app/vite.config.ts:11` (`registerType: 'autoUpdate'`, plain `registerSW.js`, no reload on SW update). The chunks are lazy and have no error boundary: `src/components/Report/ReportButton.tsx:3`, `src/App.tsx:18`, `src/App.tsx:21`, `src/components/Layout/AppHeader.tsx:8`.
- Why: Pages deploys atomically, so the new deploy no longer has the old hashed chunks, and a missing `/assets/X-old.js` comes back as **200 text/html** (the SPA fallback). A visitor who opened an earlier deploy gets the old `index.html` from the SW precache. The new SW then installs, calls `skipWaiting` and `clientsClaim`, and `cleanupOutdatedCaches` deletes the old precache. The page is never reloaded. When the visitor taps Report, the old chunk is fetched, the MIME check fails, the error reaches the root because nothing catches it, and React unmounts the whole app.
- Repro, run here: the app loads (root text length 125). Then I served `ReportModal-*.js` as 200 text/html and clicked Report. Result: `TypeError: Failed to fetch dynamically imported module .../ReportModal-BN3eL3Fm.js` and `#root` empty (length 0), a blank page. The same thing happens on a flaky first-visit network.
- Tonight's risk: the owner will redeploy several times. Anyone who opened an earlier deploy (the owner's phone, a judge's tab left open, the demo recording) hits this the first time they tap Report or Drive.
- Fix (small, pick both):
  1. In `src/main.tsx`, reload once when a chunk fails or a new SW takes control:
     ```ts
     window.addEventListener('vite:preloadError', () => { if (!sessionStorage.getItem('nz-reloaded')) { sessionStorage.setItem('nz-reloaded', '1'); location.reload(); } });
     navigator.serviceWorker?.addEventListener('controllerchange', () => { if (!sessionStorage.getItem('nz-reloaded')) { sessionStorage.setItem('nz-reloaded', '1'); location.reload(); } });
     ```
     Wrap the sessionStorage calls in try/catch. Clear the flag after a successful load, for example in a `setTimeout` of 10 s.
  2. Wrap the root `<Suspense>` in `App.tsx` in a small error boundary that shows "Nazar was updated. Tap to reload." with a button that calls `location.reload()`. That replaces the white screen.

### 2. MINOR: no `public/_headers`, so hashed assets are revalidated on every load
- Where: `web-app/public/` (only `favicon.svg`).
- Why: by default Pages sends `Cache-Control: public, max-age=0, must-revalidate` for every file. Nothing breaks, but each cold load makes about 12 conditional requests on Indian mobile networks. The SW hides most of this after the first visit.
- Fix: add `web-app/public/_headers`:
  ```
  /assets/*
    Cache-Control: public, max-age=31536000, immutable
  /index.html
    Cache-Control: no-cache
  /
    Cache-Control: no-cache
  /sw.js
    Cache-Control: no-cache
  /registerSW.js
    Cache-Control: no-cache
  /manifest.webmanifest
    Cache-Control: no-cache
  ```
  `_headers` is not in the precache glob (no extension match), so the PWA is not affected. Do not mark `workbox-*.js` immutable unless the name keeps its hash.

### 3. MINOR: the SW tile cache misses OpenFreeMap's `backup_planet` path, so map tiles are not cached when OFM fails over
- Where: `web-app/vite.config.ts:44` and `:54`. The regexes match `/planet/...pbf` only.
- Repro, run here: in the headless run every vector tile request went to `https://tiles.openfreemap.org/backup_planet/20261122_124456_pt/{z}/{x}/{y}.pbf`. A direct `curl https://tiles.openfreemap.org/planet` a minute later listed `/planet/...`, so OFM switches between the two. When it serves `backup_planet`, no tile is cached, and an offline map shows only what the browser HTTP cache kept.
- Fix: change the regexes to `(backup_)?planet`, for example `/^https:\/\/tiles\.openfreemap\.org\/((backup_)?planet\/.+\.pbf|fonts\/.+|sprites\/.+)$/i` and `/^https:\/\/tiles\.openfreemap\.org\/(styles|(backup_)?planet)(\/[^/]*)?$/i`.

### 4. MINOR: QUICKSTART.md tells judges to set up AWS Amplify, Cognito, DynamoDB and Lambda, which the app does not use
- Where: `QUICKSTART.md:9`, `:35-60`, `:78-135` (AWS account, `aws configure`, `amplify init`, `VITE_AWS_USER_POOL_ID`, ...). Also `SETUP_COMPLETE.md`, `PROJECT_SUMMARY.md` and `PROJECT_STRUCTURE.md` at the repo root.
- Why: the README says "defaults work out of the box, no API keys", and the app has only a mock backend. A judge who opens QUICKSTART first sees a setup the app does not have. That reads as a false claim.
- Fix: replace QUICKSTART.md with the four-line README quick start plus the live pages.dev URL, or delete it and the other stale root docs, and add a "Live demo: https://<project>.pages.dev" line near the top of README.md.

### 5. MINOR: `.wrangler/` is untracked and not in `.gitignore`
- Where: the worktree root. `.wrangler/cache/pages.json` and `wrangler-account.json` hold the Pages project name (`nazar-app`) and the Cloudflare account id.
- Why: a `git add -A` before the submission push would publish the account id in the public repo.
- Fix: add `.wrangler/` to `/.gitignore`.

### 6. MINOR: the manifest has only an SVG icon (no 192/512 PNG, no maskable icon, no apple-touch-icon)
- Where: `web-app/vite.config.ts:20-27`, `web-app/index.html:5`.
- Why: Chrome accepts SVG `sizes: any` as installable, but Lighthouse PWA flags the missing maskable icon. iOS "Add to Home Screen" uses a page screenshot as the icon, and Android may show the SVG with a white border.
- Fix: export `favicon.svg` to `pwa-192.png`, `pwa-512.png` and `maskable-512.png` (rounded rect already, so pad it for the maskable one), add them to `manifest.icons`, and add `<link rel="apple-touch-icon" href="/pwa-192.png">` to `index.html`.

### 7. MINOR: console warnings at load (no errors)
- `Image "hz-pothole" / "hz-garbage" / "hz-jam" could not be loaded`: `glyphs.ts:29` adds the icon asynchronously in `styleimagemissing`, so MapLibre warns once per icon before the image arrives. The pins do render. Fix: call `ensureGlyph` for the three types before `hazardLayers` adds the symbol layer.
- `Image "wood-pattern" could not be loaded`: this comes from the OpenFreeMap liberty style's sprite (upstream), so it is harmless.
- WebGL "GPU stall due to ReadPixels" appears only in headless swiftshader.

## Not checked
- The live pages.dev deploy itself: response headers, the `/index.html` 308 against the Workbox install, and the real SW update after a second deploy. Nothing was deployed.
- iOS Safari and a real Android install prompt.
- Lighthouse.

## Post-deploy probe (for the main session)
```bash
U=https://<project>.pages.dev
curl -sI "$U/?cb=$(date +%s)" | grep -i -E 'HTTP|cache-control|content-type'
curl -sI "$U/sw.js" | grep -i cache-control
curl -sI "$U/some/deep/link" | head -1        # expect 200
curl -sI "$U/assets/does-not-exist.js" | grep -i content-type   # text/html = Finding 1 exposure
```
Then open the URL twice in a phone browser, redeploy, reopen it and tap Report. A blank screen means Finding 1 is not fixed.
