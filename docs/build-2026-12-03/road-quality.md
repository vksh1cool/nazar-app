# Road quality build log (3 Dec 2026)

Spec: `docs/specs-2026-12-03/ROAD-QUALITY-SPEC.md` (copied in commit 5cff937). Branch `claude/submission-2026-12-03`. Not pushed, not deployed.

## What was built (P0 steps 1-7)

| Step | Commit | Files |
|---|---|---|
| 1 ROAD_CONFIG + Road Score maths + tests 9.1 | 5cff937 | `utils/constants.ts` (ROAD_CONFIG), `lib/roads/roadQuality.ts`, `lib/roads/roadQuality.test.ts` |
| 2 EN/HI words + tests 9.2 | 93e912f | `lib/roads/roadText.ts`, `lib/roads/roadText.test.ts` |
| 3 Map layers under the road labels | 9b2f952 | `components/Map/roadLayers.ts`, `components/Map/mapStyle.ts`, `components/Map/roadLayers.test.ts` |
| 4 Hook + store | 070eb7a | `hooks/useRoadRatings.ts`, `store/roadRatingStore.ts` |
| 5 Toggle, legend, tap card | b7a18f7 | `components/Map/NazarMap.tsx`, `RoadLegend.tsx`, `RoadRatingCard.tsx` |
| 6 Demo seeds on roads + clusters (mock only) | 11e76c8 | `lib/roads/demoSeeds.ts` (+test), `services/api/reports.source.ts`, `services/reports.repository.ts`, `store/mapStore.ts`, hook |
| 7 Officer "Worst roads" | d2679b9 | `components/Officer/WorstRoads.tsx`, `components/Demo/OfficerView.tsx` |

- Bands: Excellent / Good / Average / Poor / Very poor (Hindi बहुत अच्छी / अच्छी / ठीक-ठाक / खराब / बहुत खराब), plus Not rated. Score 0-100, floors 85/70/50/30.
- Road size = OSM road class only. No copy claims width or lanes.
- **The 5 band colours live in one constant: `ROAD_CONFIG.bandColors` (`web-app/src/utils/constants.ts`), `day` and `night`.** `roadLayers.ts` (`ROAD_PALETTE`), `RoadLegend`, `RoadRatingCard` and `WorstRoads` all read it. Used only on road lines, the legend, the card bar and the officer row bar.
- Not rated roads get no colour. Good/Excellent drawn at 0.55 opacity; width grows with badness (greyscale-safe).
- Toggle: 44 px button with `aria-pressed`, `localStorage` key `nazar.roadRatings` in try/catch, default on.
- Taps: hazards win; rated line opens the card and outlines the segment; a plain road shows "Not rated · No reports in the last 90 days"; Esc or empty map closes.
- Demo (mock only): off-road `seed-*` reports in the strict view at zoom 14+ move to the nearest road within 300 m; every third pothole seed (FNV hash) gets 1-4 siblings 60 m apart, ids `seed-...-sN`, description "Demo data". The repository clears its area cache after the move so a refresh cannot undo it. HTTP source untouched.
- Deviation from spec 4: the repository got a `placeDemoSeeds` method (the spec only named the source and mapStore). Without it the area cache could put old seed positions back.

## Acceptance checks (spec section 10), in order

| # | Check | Result |
|---|---|---|
| 1 | `npm run type-check`; `npm run lint` zero warnings | type-check PASS. Lint: 0 errors, 2 warnings, both in `src/components/Profile/TrustedContactsForm.tsx` (react-refresh/only-export-components). That file was not touched here, so the warnings were already there. All new and edited road files lint clean |
| 2 | `npx vitest run` | PASS: 18 files, 131 tests. Includes roadQuality 25/25 (9.1 cases 1-25), roadText 7/7 (9.2 cases 1-6 + updatedText), demoSeeds 3/3, roadLayers 2/2. Perf smoke (case 25): 5,292 segments, 289 rated, about 22 ms in Node |
| 3 | `npm run build`; entry grows < 8 KB gzip | PASS. Entry `index-*.js` 43,395 B gzip (build from 18:33, before this work) to 48,234 B (+4.8 KB). The officer list pulls the pure module into the entry; NazarMap lazy chunk 38.6 KB gzip |
| 4 | grep for api_key / apikey / access_token / key= | PASS: no match (grep exit 1) |
| 5 | Browser, zoom 15, coloured roads near pins | PARTIAL. Dev server + Chrome devtools at 375x812, Godowlia 25.3109, 83.0107, viewRadius 500 m (camera set through the store in the page because geolocation permission stayed "prompt"). Debug log: `170 feats, 4 segs, 2 rated, 11.0 ms`; legend rendered (`role=note`). Only Good (band 1) seen: the mock has about 14 seeds per 5.5 km tile, so few reports land in a z14+ view. "3 bands within 2 km" NOT seen |
| 6 | Tap card, outline, Not rated tap, pin wins | NOT RUN in the browser (code path only) |
| 7 | Zoom out 13 / 11 / back, no compute loop | PARTIAL: debug log shows one compute per settle (no continuous lines); zoom 13/11 visuals not checked |
| 8 | Theme swap keeps lines, legend, card palettes | NOT RUN |
| 9 | 4x CPU, long tasks | NOT RUN. Laptop compute times seen: 0.2-24 ms (24 ms is the first run that also moves seeds; later runs 0.2-11 ms) |
| 10 | Vision deficiency emulation | NOT RUN |
| 11 | Toggle off/on, survives reload | NOT RUN in the browser |
| 12 | Officer Worst roads | NOT RUN in the browser. Note: officer mode unmounts the map, so the list shows the last map view of this session (store is in memory; a reload empties it, which shows the empty-state line) |
| 13 | Drive Mode bumps change the line within 5 s | NOT ACHIEVABLE BY DESIGN (review 3 Dec). A repeat bump on your own pothole adds no vote, a new unverified pothole counts half and the score is capped at 84 while an issue is open, and the bump button is in Profile > Demo, not in Drive Mode. Keep this moment out of the video. |
| 14 | Offline | NOT RUN |
| 15 | 360x640 | NOT RUN. Legend shows end words only under 380 px by CSS (`min-[380px]`) |

Console: 3x MapLibre warning "Expected value to be of type number, but found null instead" appeared before the road source held any data, so it is not from the road layers (not traced further).

## What is left

- P1 step 8 (Drive Mode road-ahead voice line and text): not built. `stretchAhead` and `roadAheadLine` exist and are tested; the planner hook-up in `useDriveAlerts` / `src/voice/planner.ts` is the missing part.
- Browser checks 6, 8-15 above.
- The demo is sparse: at zoom 14+ a view holds only a few seed reports, so most screens show 0-2 rated roads. Options: more seeds per tile in mock mode, or cluster every pothole seed instead of every third. That is an owner/demo call; not changed here.
- Road names: the 2 rated segments seen were unnamed. Name lookup was not checked on a named road.
- `src/services/speech.service*.ts` and `src/voice/*.test.ts` had uncommitted changes from another workflow before this run; they were left alone and are not in any commit here.
