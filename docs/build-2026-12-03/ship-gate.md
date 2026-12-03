# Nazar ship gate (3 Dec 2026)

Branch `claude/submission-2026-12-03` at `4dfc011`. Read-only for app code. Nothing pushed or deployed.

## Verdict: HOLD (one blocker, docs only)

The production build in `web-app/dist` passed every check. Nothing in the app stops a Cloudflare Pages deploy.
The hold is for the repo push: four root docs make the claims that check 4 rules out (AWS used, SMS sent automatically).

**Blocker B1: stale root docs claim AWS and automatic SMS**
- `QUICKSTART.md:9` asks for an AWS account (and `:8` a Google Maps key). `:78-135` covers `aws configure`, `amplify init`, DynamoDB, Lambda, S3 and Cognito. `:190` says "SMS sent to contacts" when the SOS countdown ends. `:360` has "SMS sent to test contact".
- `PROJECT_SUMMARY.md` (28 AWS mentions): `:199` "SNS (SMS to trusted contacts)" and `:269` "✅ SOS SMS delivery < 3s".
- `SETUP_COMPLETE.md` (13 AWS mentions; `:280` AWS SNS for SMS) and `PROJECT_STRUCTURE.md` (16 AWS mentions).
- The app sends no SMS by itself: it opens the SMS app with the text filled in. It has no AWS backend, only a mock. `README.md:13` already says this correctly, so these docs contradict it. `edge-pages-deploy.md` finding 4 flagged this, and `edge-fixes.md` skipped it for the main session to decide.
- Fix (about 5 minutes, no rebuild): `git mv` the four files into `docs/archive/` and put a line at the top of each: "Early planning notes. Not what was built." Or delete them. Leave `README.md:74` as it is ("planned AWS backend" links `docs/ARCHITECTURE.md`; it says planned, not used).

## 1. Build checks (web-app/)

| Check | Result |
|---|---|
| `npm run type-check` | ✅ exit 0 |
| `npx vitest run` | ✅ 22 files, 153 tests passed (1.08 s) |
| `npm run lint` | ✅ exit 0, 0 warnings (max-warnings 0) |
| `npm run build` | ✅ built in 3.02 s; PWA precache 17 entries (503.20 KiB). Vite warns that `maplibre-gl` is over 500 kB (1,055 kB, 284 kB gzip). It is lazy-loaded, so this is expected. |
| `npm run size` | ✅ initial JS 82.3 KB of 85, initial CSS 5.5 KB of 8, lazy JS 314.2 KB of 320 |

## 2. End-to-end pass (production build on `vite preview :4318`)

Headless Chromium shell 1243 (SwiftShader), `playwright-core@1.56.1` in the session scratchpad. `~/Library/Caches/hairline-look/node_modules` does not exist. Geolocation was granted at 25.3109, 83.0107. Both the browser and the preview server were closed afterwards.

| Context | Step | Result |
|---|---|---|
| 360x780 phone | Load | ✅ HTTP 200, title "Nazar - The City's Third Eye" |
| 360 | First run | ✅ Allow location, contact form (Name + phone) saved, map canvas up |
| 360 | Map with rated roads | ✅ "Zoom in to see road ratings" chip is shown before zooming in; 2 zoom-ins bring up the coloured roads and the legend "Excellent … Very poor"; no horizontal overflow (0 px) |
| 360 | Report | ✅ Report, Pothole, Continue without photo, Submit report: toast "Pothole reported" |
| 360 | Demo ride | ✅ "Pothole ahead · 89 m · on the right", "1 alert", **102 s** after start |
| 360 | SOS | ✅ Countdown, Send now, SOS active screen: location 25.31090, 83.01070 (±12 m), 1 trusted contact, siren, "Text my location", "Call 112 again", "I'm safe". The SMS body starts "EMERGENCY: A Nazar user needs help." (no "Demo User"). |
| 1280x800 laptop | Load, first run | ✅ |
| 1280 | Officer mode | ✅ Code 1120 switches to Officer. "Worst roads" lists Ward 69 Very poor · 20, Ward 170 Poor · 49, and is still filled after a reload. |

- Console errors: **0** (360) and **0** (1280). Page errors: **0** and **0**. Warnings: 8 and 1 (MapLibre `styleimagemissing` and SwiftShader GPU stalls).
- Failed requests: `tel:112` (net::ERR_ABORTED, 360). The app sets `location.href = tel:112` when the countdown ends (`SOSOverlay.tsx:63`), headless Chromium aborts it, and nothing is dialled. The script never clicked a `tel:` link. On 1280, 7 OpenFreeMap tile requests were cancelled by MapLibre during zoom, which is normal.
- Screenshots in `gate-shots/`: `01-360-firstrun`, `02-360-map-rated-roads`, `03-360-report-submitted`, `04-360-drive-alert`, `05-360-sos-active`, `06-1280-officer`.

## 3. `git diff a9642d5..HEAD` (10 commits, 37 files, +950/-129)

- Everything in the diff is an edge-case fix: chunk-reload after a redeploy (`reloadOnce.ts`, `LazyBoundary`), localStorage that never throws (`safeStorage.ts`), SOS text without a location or with a last known one, Drive alerts muted on coarse or jumping fixes, report filed at the map centre without GPS, a persisted officer "Worst roads", the zoom-in chip, Pages `_headers` (immutable `/assets/*` only), and Workbox caching for the OFM `backup_planet` tiles. `.gitignore` adds `.wrangler/`.
- No new features, dependencies or UI screens. The added lines have no `console.log`, `debugger`, `TODO`, `@ts-ignore`, `as any` or `http://` URLs.
- No regressions found. Tests, the e2e pass and the size budgets above all pass.

## 4. Repo checks

| Check | Result |
|---|---|
| LICENSE | ✅ MIT, "Copyright (c) 2026 Nazar Team" |
| `.kiro/` at repo root, tracked, not ignored | ✅ 4 tracked files (hooks, 2 specs, steering); `git check-ignore` gives no match; `.gitignore` has no `kiro` line |
| Secrets | ✅ `gitleaks git --redact --log-opts=--all`: 88 commits scanned, "no leaks found" |
| README run steps | ✅ `cd web-app`, `npm install`, `npm run dev`, plus a script table |
| Claims in the app UI and README | ✅ No police alert, no automatic SMS, no AWS-in-use, no width or lane measurement. `constants.ts:99` says width and lanes are not in the data. |
| Claims in other root docs | ❌ see B1 |

## Not blocking (known, minor)

- The demo ride takes 102 s to its first alert (`demoStore.ts:29`, `RIDE_LEAD_M = 500`). That is a long wait in a 3-minute video. `RIDE_LEAD_M = 250` would make it about 50 s.
- The SOS row still says "Dialer opened" with a tick on a laptop, where no dialer exists.
- At 360 px the map attribution is cut off at "OpenFreeMa…" (`02-360-map-rated-roads.png`). It is still clipped in the Drive Mode mini-map.
- `dist/` ships 13 `.map` source maps to Pages. The repo is MIT-licensed, so they reveal nothing new.

## Not checked

- The live `*.pages.dev` host (not deployed, by task rule). Real phones, real dialling and the SMS app, and TTS audio. Daytime light map theme. Offline mode (covered in `edge-browser-walk.md`).
