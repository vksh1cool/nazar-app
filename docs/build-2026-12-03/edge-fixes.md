# Edge-case fixes (3 Dec 2026)

Branch `claude/submission-2026-12-03`. Not pushed, not deployed.
Gate run from `web-app/`: `npm run type-check && npx vitest run && npm run lint && npm run build && npm run size`. Exit 0. 22 files and 153 tests pass, lint is clean, the build has 17 precache entries, and size is inside budget (initial JS 82.3/85 KB, lazy JS 314.2/320 KB).

## Blocker and majors

| # | Finding | Result |
|---|---|---|
| 1 | Stale chunk after a redeploy blanks the screen (App.tsx:75, ReportButton.tsx:3, AppHeader.tsx:8). Two hunters reported it. | **Fixed in 73fd437.** `LazyBoundary` wraps each lazy screen (Report, Profile, Drive, Officer). On a chunk-load error it reloads once (sessionStorage guard of 30 s, only when online). Otherwise it shows a small "Nazar was updated / Reload" card, and SOS stays on screen. There is also a root boundary in main.tsx and a `vite:preloadError` listener. I did **not** add a reload on `controllerchange`, because that could reload mid-SOS. |
| 2 | Full localStorage: a report is filed twice and the mock state is wiped (userStore.ts:116, persistentCache.ts:174). Two hunters reported it. | **Fixed in f4a5a39 + 4f24697.** zustand persist now uses a storage that never throws. `ReportModal.submit` closes before its side effects. `PersistentCache` evicts the `reports` and `geocode` copies first, then this namespace's expired and oldest entries. It never deletes the key being written or the only other entry. New test in cache.test.ts. **Skipped part:** removing `imageUrl` from the area-cache copies. A fresh area cache is served after a reload without a refetch, so photos would vanish for up to a day. |
| 3 | SOS with no GPS: no sms link, and an old fix is shown as current (SOSOverlay.tsx:94/95). Two hunters reported it. | **Fixed in e71dbf5.** The sms link is always built. With no fix the text says "Location unavailable. Please call me." and the button reads "Text my contacts". SOS waits at most 8 s for a live fix, then uses the last known fix. The fix time is now persisted, and the text reads "Last known location (HH:MM, N min ago)". The Location row is neutral, not a green tick. A live fix that arrives late replaces it. A late fix cannot attach to a newer SOS (minor #5 of state-and-input). |
| 4 | Drive Mode alerts on fixes of any accuracy and on GPS jumps (useDriveAlerts.ts:183). | **Fixed in e586155.** A fix worse than ±50 m updates the strip but pauses alerts, shown as "GPS weak (±N m): alerts paused". A fix that implies more than 150 km/h, beyond both fixes' accuracy, is held as `jump` until a second fix agrees. Test added to location.service.test.ts. |
| 5 | "Lost GPS" on a phone at rest (useDriveAlerts.ts:173) | **Fixed in e586155.** When the timer expires, the hook probes once with `getCurrentLocation`. It declares GPS lost only if that probe fails. The strip then shows "GPS lost: alerts paused". Not checked on a device. |
| 6 | Report cannot be submitted with location denied (ReportModal.tsx:159) | **Fixed in ba2bdb8.** The error row now offers "Use map centre instead", labelled "Approximate, from the map centre", plus a hint to allow location in the address bar. |
| 7 | SOS SMS says "Demo User" (sosMessage.ts:8, App.tsx:33). Two hunters reported it. | **Fixed in e71dbf5.** New users are created with name `''`. `buildSosMessage` maps an empty name or 'Demo User' to "A Nazar user". The header shows `G` instead of `DU`. Tests added. |
| 8 | Self-confirm through the duplicate box (ReportModal.tsx:307) | **Fixed in ba2bdb8.** The reporter sees "You already reported this", and `ReportsRepository.confirm` returns null for the reporter. |
| 9 | Demo hazard and demo jam show "Verified" with 0 confirmations (demoStore.ts:81/159) | **Fixed in ba2bdb8.** `NewReport.confirmedBy` is now optional and the count follows it. The demo hazard gets 3 demo confirmers; the jam gets max(riders, 3). I left `reportedBy` as the rider, so the sheet reads "You reported this" with 3 confirmations, which is consistent. Changing it would have meant changing the store signature and ProfileSheet. |
| 10 | Road ratings are invisible at the default zoom (NazarMap.tsx:620) | **Fixed in 1d34190.** Below z14 with nothing rated, the legend slot shows a "Zoom in to see road ratings" chip (Hindi too). Tapping it zooms to 500 m. |
| 11 | Officer "Worst roads" is empty after a reload (WorstRoads.tsx:33) | **Fixed in 51342b2.** The 30 worst roads are persisted (`lastWorst`) and the list falls back to them. The empty-state text now tells the officer how to fill it (EN and HI). |

## Minors

| Finding | Result |
|---|---|
| Hindi voice silent offline (voicePicker.ts:16) | **Fixed in a40c5d9.** Offline, network voices score −80, so a local voice wins. |
| Street map never comes back after one failed chunk (mapSupport.ts:6) | **Fixed in 73fd437.** MapView builds a fresh `lazy()` when the probe recovers. |
| "Voice alerts still work" with no speech | **Fixed in a40c5d9.** The line is shown only when `speechSynthesis` exists. |
| No `public/_headers` | **Fixed in a40c5d9.** `/assets/*` is cached for a year, immutable. `dist/_headers` is present after the build. |
| SW cache misses OFM `backup_planet` | **Fixed in a40c5d9.** Both runtime-cache regexes now match it. |
| `.wrangler/` not ignored | **Fixed in a40c5d9.** |
| Long unbroken description overflows the detail sheet | **Fixed in a40c5d9** with `break-words`. |
| Old SOS run attaches to a newer SOS | **Fixed in e71dbf5** (event-id guard). |
| "Dialer opened" claimed where no dialer exists | Skipped. A browser cannot tell whether `tel:` opened anything, so this needs a copy decision. |
| Demo ride takes about 95 s to the first alert | Skipped. It needs ride-tuning and a re-test, which is more than 5 min. |
| Map attribution clipped at 360 px | Skipped. It needs a visual check. |
| SMS link with more than one contact on iPhone | Skipped. iOS needs the `sms:/open?addresses=` form, which I cannot verify without a device. |
| Phone numbers that pass the check but cannot be dialled | Skipped. It needs a validation rule decision. |
| Manifest has only an SVG icon | Skipped. It needs PNG assets. |
| QUICKSTART.md names AWS services | Skipped. It is a docs edit outside the app; the main session should decide. |
| Console warnings at load | Skipped. There are no errors. |

## Not verified
- No headless browser run. Playwright is missing from `~/Library/Caches/hairline-look/node_modules` and from the project, and I did not install it. The stale-chunk fix is checked only by reading the code, type-check and build. The live probe after deploy is in edge-pages-deploy.md ("Post-deploy probe").
- Drive GPS-lost probe and jump guard not tried on a phone.
- edge-shots/ (23 MB) not committed: over the 5 MB limit.
