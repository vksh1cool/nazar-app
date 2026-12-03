# UI diet build log (3 Dec 2026)

Spec: `docs/specs-2026-12-03/UI-DIET-SPEC.md` (copy in this worktree; section 11 filled in).
Branch `claude/submission-2026-12-03`, worktree `nazar-app-wt/submit`. Not pushed, not deployed.

## What was built

| # | Change | Commit |
|---|---|---|
| 1-2 | `theme/tokens.ts` + test, CSS variables light/dark (`prefers-color-scheme` + `data-theme`), Tailwind token colours, red `primary` scale and custom shadows/animations deleted; Inter removed, theme-color metas, font runtime cache dropped; `scripts/ui-audit.py` | 9427b66, 136ca80 |
| 3 | `scripts/ui-diet-codemod.py` (spec section 4 + a `rounded-t-3xl` rule). Dry run read (21 files, 14 review lines), then `--apply`, review lines fixed by hand | 728825b |
| 4 | Hand edits: header, Drive Mode (`data-theme="dark"`, alert card with red left bar), SOS button/overlay, attribution, map colours from `MAP` tokens, one neutral StatusBadge, toasts, Sheet (centred `max-w-md` from 768 px), `useMapTheme` sets `data-theme` and auto follows OS dark | 2c11d87 |
| 5 | Lite mode: `lib/perf/lite.ts` (+10 tests), `store/perfStore.ts`, `initPerf()` in `main.tsx`, map pixel ratio 1 / no tilt / jump camera / no fade / tile cache 64 / no halo / fewer labels, photos 960 px 120 KB, Profile toggle Auto/On/Off | 60b5dd0 |
| 6 | `uuid` and `hash.js` removed; `crypto.randomUUID` + fallback; `crypto.subtle` SHA-256 + FNV-1a fallback on plain http | 3bd564e |
| 7 | 44 px touch targets (Button sizes, chips, Retake, segments, contact buttons, avatar, closes) | 510f2c8 |
| 8 | `scripts/size-report.mjs`, `npm run size`, `.lh/` ignored, measurements below | e41fd9d |
| P1 10 | Lazy Drive, Officer, ReportModal, ProfileSheet (pulled forward: initial JS was 92.5 KB, over the 85 KB budget) | 00d69ff |
| P1 9, 12 | MapLibre out of SW precache (runtime CacheFirst), `sourcemap: 'hidden'` | f8b8577 |

Road-quality colours: kept as the only extra scale. They stay in `ROAD_CONFIG.bandColors`
(owned by the road-quality feature) and are re-exported as `ROAD` from `theme/tokens.ts`; the band
names already chosen by that feature were not changed. Drive Mode stays dark. Red is left only on
SOS, confirmed hazards, the Drive alert bar/icon and error icons.

## Checks run

- `npm run type-check`: pass. `npx vitest run`: 20 files, 143 tests pass. `npm run test:sos`: 4 pass. `npm run build`: pass.
- `npm run size`: exit 0. Initial JS 80.2 KB gzip (budget 85), CSS 5.4 KB (8), map JS 314.4 KB (320).
- Section 10 greps (hues, blur/animations/gradients/shadows, Google Fonts, uuid/hash.js, hex in .tsx, `red-`): all print nothing.
- chrome-devtools MCP Lighthouse (served build): mobile and desktop Accessibility 100, Best practices 100, SEO 91. Performance category is not available in that tool.
- 390 x 844, 4x CPU, Slow 4G: LCP 2.44 s, CLS 0.00, 0 font requests, touch-target script `[]`, no horizontal scroll.
- 1280 x 800: side panel 352 px, sheet 448 px centred, no horizontal scroll.
- `npm run lint`: fails on 2 warnings in `TrustedContactsForm.tsx` (react-refresh only-export-components: the file exports helper functions). These come from the UX-FLOW contacts form, not this diet.

## Not checked / left

- Lighthouse Performance score, TBT, median of 3 runs: not measured (no Lighthouse CLI; no global installs).
- Drive Mode long-task trace, normal and Lite: not measured.
- Reduced-motion, Lite On visual check, WebGL-off radar fallback, Tab focus walk, light-mode screenshot (clock said night, so auto theme was dark): not checked by hand.
- P1 11 (defer map mount), 13 (trim decorative icons such as Bell, Activity), 14 (legend already exists as `RoadLegend`, not moved into the side panel): not done.
- Lite label filter applies on the next style load (a reload), as the spec allows.
- Uncommitted voice/speech changes from another workflow were in the worktree; they were not touched or committed.
