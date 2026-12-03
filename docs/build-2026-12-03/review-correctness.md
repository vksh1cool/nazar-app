# Correctness review: claude/submission-2026-12-03 (0f88ff9..caecf7a)

Read-only review. Lens: logic errors, broken state, crashes, scores and bands against ROAD-QUALITY-SPEC section 3, GPS and voice races, the offline outbox, and tests that test the wrong thing.

## Checks run (once each)
- `tsc --noEmit`: passed with 0 errors.
- `vitest run`: 22 files and 148 tests passed.
- `vite build` (output went to the scratchpad, not `dist/`): built in 3.9 s. The precache is 17 entries (495.61 KiB) and MapLibre is excluded from it.

## Section 3 check (roadQuality.ts against the spec)
- The tiers and k values match 3.1.
- The chunking (400 m, with a last chunk under 60 m merged into the one before) matches 3.2. So does the dedupe key.
- `weight()`, the 200 m length floor, P/S/G, the cap of 84 and the band floors 85/70/50/30 match 3.4.
- Every worked example in 3.5 is a unit test, and each one gives the expected score and band (for example 80 Good, 64 Average, 40 Poor, 20 Very poor, 100 Excellent for a fixed pothole).
- The reason codes and sort keys match 3.6.
- The band names (Excellent / Good / Average / Poor / Very poor) stand in for the owner's "good better average bad poor". He said renaming was fine.
- Offline pending reports are created with status `unverified`, so trust 0.5 applies to them, as the spec requires.

No wrong score or band was found.

## Findings

### MAJOR 1. In `npm run dev` the demo ride and the Drive Mode voice do nothing (React StrictMode)
- `web-app/src/main.tsx:11` wraps the app in `<React.StrictMode>`. In dev, React 18 mounts every new component, runs its effect cleanups once, then mounts it again.
- `web-app/src/components/DriveMode/DriveModeView.tsx:30` has `useEffect(() => () => useDemoStore.getState().stopDemoRide(), [])`. That dev-only cleanup calls `stopDemoRide()` right after Drive Mode mounts, which does `rideToken++` and `riding: false`. `startDemoRide` is still waiting on the route, and at `demoStore.ts:99` it sees `token !== rideToken` and returns. The ride never moves.
- `web-app/src/hooks/useDriveAlerts.ts:224-231` (this one is older than the branch): the unmount cleanup sets `alive.current = false`, and nothing sets it back to true when the component mounts again. In dev, `evaluateRef` therefore returns at once on every fix: no Ahead list and no voice.
- The browser checks in `ux-flow.md` ran on `vite preview` (a production build), which is why they passed. Anyone rehearsing the demo on the dev server sees a dead ride and silence.
- Fix:
  - In `useDriveAlerts`, use `useEffect(() => { alive.current = true; return () => { alive.current = false; clearTimeout(replanTimer.current); speechService.stop(); }; }, [])`.
  - In `DriveModeView`, stop the ride when `driveMode` turns false, not on unmount. For example, in `mapStore.setDriveMode(false)`, or with an effect that reads `useMapStore.getState().driveMode` inside a `setTimeout(0)` before stopping.
  - Or keep the cleanup and only stop when `!useMapStore.getState().driveMode`.

### MINOR 2. A simulated bump next to a resolved pothole is lost
- `web-app/src/hooks/useSimulateBump.ts:29` looks for nearby potholes with `(r) => r.type === 'pothole'`, which includes `resolved` ones.
- `withConfirmation` (`reports.repository.ts:58-69`) only promotes `unverified` reports, so a resolved pothole stays resolved. The rider's new pothole gets no report, and the road can still read "A pothole was fixed recently" / Excellent.
- Fix: use the filter `(r) => r.type === 'pothole' && r.status !== 'resolved'`, so the bump logs a new unverified pothole.

### MINOR 3. Junction tie-break depends on segment order, which breaks the spec's "deterministic"
- In `web-app/src/lib/roads/roadQuality.ts:266-275`, when a bigger road wins a tie, `bestD` becomes its larger distance. Later candidates are then compared against that larger value.
- Example: minor 0 m, primary 2.9 m, trunk 5.5 m. If they arrive in the order minor, primary, trunk, the report goes to the trunk, which is 5.5 m away and outside the 3 m window of the nearest road. In the order minor, trunk, primary it goes to the primary.
- `segCache` is reordered as an LRU on every compute (`useRoadRatings.ts:200-201`), so the same report can move between roads from one compute to the next.
- Fix: two passes. First find `minD` over the candidates within 18 m. Then, among candidates with `d <= minD + tieBreakM`, pick the largest k, and on equal k the smaller key.

### MINOR 4. A road's rating changes as you pan
- `web-app/src/hooks/useRoadRatings.ts:170` and `:207`: only reports inside the padded view are matched. A segment can be up to 400 m long and run past the view edge, so its reports outside the view are left out. The same road shows a different score or band depending on where the camera is. The officer list inherits this.
- Fix: match against the reports within (view bbox grown by `chunkM`), or against every report whose position falls inside the cached segments' grown bboxes. Keep `inView` only for deciding which roads to extract.

### MINOR 5. An open road card goes stale when its segment leaves the rated list
- In `web-app/src/components/Map/NazarMap.tsx:217-219` and `:601`: when you pan away so that the segment's reports are out of view, `liveRated` becomes undefined. The card then shows the rating from the moment you tapped, and the outline (`sel`) disappears.
- Fix: follows from finding 4. Or keep the selected key in the rated list, or close the card when `liveRated` turns undefined after having been set.

## Not a bug, noted
- `stretchAhead` and `roadAheadLine` are tested but not wired into Drive Mode. The spec marks them P1 (7.5), so this is expected.
- Officer mode unmounts the map. After a reload in officer mode, Worst roads shows the empty-state line. This is already noted in `road-quality.md` row 12.
- `rateCache` in `useRoadRatings` is never evicted. `segCache` is capped at 4000. The growth is small for a demo session.

## Not checked
- No browser run. The dev-server failure in finding 1 comes from reading the code against React 18 StrictMode semantics; it was not reproduced.
- The HTTP data source and the real `/api` outbox flush were not checked, apart from confirming that the branch's diff to `reports.repository.ts` only adds `placeDemoSeeds`.
