# Review: phone, perf, a11y lens (3 Dec 2026)

Branch `claude/submission-2026-12-03` at `caecf7a`, diff `0f88ff9..HEAD`. Read-only: no edits, no commits.
Paths are relative to `web-app/`.

## Checks run (once each)

| Check | Result |
|---|---|
| `tsc --noEmit` | pass |
| `vitest run` | **1 failed / 147 passed**: `roadQuality.test.ts:350` perf smoke, 228.8 ms vs a 200 ms limit |
| `vite build` | pass |
| `npm run size` | initial JS **80.3 KB** gzip (budget 85) ok; initial CSS 5.4 KB (8) ok; map JS 314.4 KB (320) ok, 5.6 KB of headroom left |
| `scripts/ui-audit.py` | 2 hue families (white 35, black 1). No glass, blur or gradients. Shadows: only `shadow-overlay`. Animations: `sheet-up` once, `spin` 4 times. No web font |
| Touch targets (grep for every `<button>`) | all interactive controls are 44 px or more. The h-8 and h-9 items left are non-interactive spans |

Colour noise is gone: the only extra colours are the 5 road-band swatches (`utils/constants.ts:128-129`).

## Findings

### Major

1. **Reduced motion is ignored by the Drive follow camera.** `src/hooks/useFollowCamera.ts:59-61`
   calls `easeTo` with `duration: 900` and `essential: true`. In MapLibre, `essential` skips its
   prefers-reduced-motion check, so the map keeps gliding and rotating on every GPS fix. UI-DIET-SPEC
   says no motion at all under reduced motion.
   Fix: `const still = isLite() || matchMedia('(prefers-reduced-motion: reduce)').matches;` then
   `duration: still ? 0 : 900`. The other `easeTo` calls in NazarMap.tsx do not set `essential`, so
   MapLibre already handles them.

2. **The count on the active filter chip is unreadable.** `src/components/Map/ReportsPanel.tsx:175`
   uses `text-ink-3` on `bg-accent` in both branches (`active ? 'text-ink-3' : 'text-ink-3'`, so one branch is dead).
   Contrast is about 1.6:1 in light mode and 1.5:1 in dark mode.
   Fix: `active ? 'text-white/80' : 'text-ink-2'`.

3. **Light-mode `ink-3` text fails WCAG AA.** `src/index.css:9` (`--ink-3: 113 113 122`, which is #71717a)
   gives 4.44:1 on `canvas` and 4.24:1 on `subtle`. It is used as body text in
   `components/Demo/OfficerView.tsx:28,43,56,61,66,69`, `components/Officer/WorstRoads.tsx:24,27,34,42,47,63,71`
   and `components/Report/ReportModal.tsx:324,326`. The build log's "Accessibility 100" ran in dark mode
   only (ui-diet.md: "clock said night"). Judges in PT daytime will see light mode.
   Fix: set light ink-3 to `#6b6b73` (`107 107 115`). That gives about 4.6:1 on subtle and 4.9:1 on canvas.
   Change it in both `theme/tokens.ts` LIGHT.ink3 and `index.css`, because tokens.test.ts checks that they match.

4. **The test suite fails.** `src/lib/roads/roadQuality.test.ts:350` has a wall-clock limit of
   `expect(ms).toBeLessThan(200)`. In the full parallel `vitest run` it took 228.8 ms, so the suite
   shows 1 failure. The build log reported it green, which suggests the test is flaky under load.
   Fix: raise the limit to 500 ms, or run the test only when `process.env.PERF` is set. Separately,
   this is about 230 ms on an M1. On an old phone the same 3,000-segment worst case would be a
   1 s or longer long task. The runtime only rates roads near reports, so a real ride is far smaller.

### Minor

5. **Red error text fails contrast in dark mode.** `#dc2626` on surface `#18181b` is about 3.6:1.
   It appears in `components/Profile/ProfileSheet.tsx:167` and `components/Profile/TrustedContactsForm.tsx:139`.
   Fix: add a `--danger-ink` token (dark `248 113 113`, #f87171). Use it for text and keep `danger` for fills.

6. **Drive Mode overflows on short phones.** On a 360 x 640 phone (about 580 px inner height),
   `components/DriveMode/DriveModeView.tsx:48,68` leaves 96 px at the top and 112 px at the bottom,
   and the map has `min-h-[200px]`. When the alert card shows, the content is about 520 px in roughly 375 px of space.
   The "Ahead" list slides under the SOS button and the bottom edge.
   Fix: add `[@media(max-height:700px)]:min-h-[120px]` on the map card, or hide the "Ahead" section while `showAlert` is true on short screens.

7. **The app theme is set late.** `src/hooks/useMapTheme.ts:63-65` sets `html[data-theme]` only after the lazy
   NazarMap chunk (about 315 KB) has loaded. At night on a light-OS phone, the UI paints light and then flips dark
   seconds later. On the WebGL-off fallback (LegacyProximityMap) it never follows the clock at all.
   Fix: work out the initial theme in `main.tsx` (as `initPerf` does) before the first render.
   In the same effect, also update `<meta name="theme-color">` (`index.html:8`), because it stays white over dark screens and Drive Mode.

8. **A second low-end check ignores the Lite setting.** `src/hooks/useRoadRatings.ts:38-42` has its own
   `isLowEndDevice()`. It ignores the user's Lite On/Off choice and Save-Data.
   Fix: use `usePerfStore.getState().lite` (or `lowEnd`).

9. **Lite may switch on for capable devices.** In `src/lib/perf/lite.ts:14`, `hardwareConcurrency <= 4`
   turns Lite on automatically for every 4-thread laptop or phone, and some browsers cap the reported count.
   Lite means a pixel ratio of 1 (a blurry map on retina screens) and no Drive tilt during the demo.
   Fix: check the judging device's `navigator.hardwareConcurrency`. Consider `<= 2`, or require 2 signals.

10. **The road legend and card can overlap the action buttons.** `src/components/Map/NazarMap.tsx:606,613`
    place them at a fixed `bottom-[168px]`. The dock is 156 px plus the safe area, so on an iPhone with a
    home indicator it is about 174 px, and the legend or card overlaps the Report and SOS buttons by about 6 px.
    Fix: `bottom-[calc(152px+max(1rem,env(safe-area-inset-bottom)))]`.

11. **The night road palette is out of order.** In `src/utils/constants.ts:129`, Good (`#4a6b7c`) is darker than
    Excellent (`#6d9cb3`), which contradicts the comment "on dark, worse = brighter". The legend draws the
    top two bands at 0.7 opacity (`components/Map/RoadLegend.tsx:17`), but the map uses 0.55 (`roadLayers.ts:53`).
    Fix: reorder the night swatches so lightness rises with badness, and use the same opacity in both places.

12. **Leftover dot on the filter chips.** `src/components/Map/ReportsPanel.tsx:173` still draws a dot from
    `REPORT_TYPE_META.hex`, which is now the same grey for every category. It carries no information.
    Fix: delete the dot span.

## Not checked

- Real low-end device, Lighthouse Performance score, long-task trace in Drive Mode.
- Screen-reader walk-through and keyboard focus order.
- Hindi text overflow in RoadRatingCard (`max-h-40 overflow-hidden`).
