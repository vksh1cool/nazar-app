# Review fixes, round 2 (3 Dec 2026)

Source: the three review files in this folder (`review-correctness.md`, `review-phone-perf-a11y.md`,
`review-spec-honesty.md`). Branch `claude/submission-2026-12-03`, worktree `nazar-app-wt/submit`.
Not pushed, not deployed. I read the code for every finding before changing it. All the findings
below were real, except where the table says skipped.

## Before the fixes

The worktree held uncommitted changes from another session. They were Prettier line-wrapping
only, with no logic change: NazarMap, useRoadRatings, roads lib and tests, speech.service and
voice tests. I committed them on their own as `2160a4c` so the fix commits below show only the
fixes.

## Findings

| # | Sev | File | Result |
|---|---|---|---|
| 1 | major | DriveModeView.tsx:30, useDriveAlerts.ts | Fixed in `615141b`. The ride stops on unmount only when `driveMode` is false. `alive.current = true` is now set in effect setup. The review files were committed here too. |
| 2 | minor | useSimulateBump.ts:29 | Fixed in `14e91a9`. The lookup skips `status === 'resolved'`. |
| 3 | minor | roadQuality.ts:266 | Fixed in `37854ff`. Two passes: the nearest distance, then the biggest class within `tieBreakM`, then the smaller key. New test 7b covers minor at 0 m, primary at 2.9 m and trunk at 5.5 m in 3 orders. The old code picked the trunk in one of those orders. |
| 4 | minor | useRoadRatings.ts:207 | Fixed in `7f8891e`. Only cached segments whose bbox overlaps the view are rated. They are matched against every report within view + `chunkM + matchRadiusM`. `inView` still decides which roads are extracted. |
| 5 | minor | NazarMap.tsx:217 | Fixed in `7f8891e`. The card closes when its rated road drops out of the list (`hadLive` ref, reset when the key changes). |
| 6 | major | OfficerView.tsx:84 | Fixed in `b43b4d4`. The button now says "Acknowledge". |
| 7 | major | HOW-WE-USED-KIRO.md:29 + .kiro specs | Fixed in `2102927`. Both `.kiro/specs/*.md` now start with a "Status" block that lists what is built and what is not: live tracking, auto SMS, recording, snatch-cam, shake/widget, OTP, backend, authority/ward notification, any AWS service, real-time sync. Line 29 now points to those blocks. |
| 8 | major | roadQuality.test.ts:350 (perf, 399 ms) | Fixed in `37854ff` + `01256f8`. The timing assert runs only with `PERF=1`, and the log line stays. `PERF=1` run: 26 pass. |
| 9 | major | demoSeeds.ts (check 10.5) | Code fixed in `da876c0`, not checked in a browser. Every pothole seed now gets 0-4 siblings (the `hash % 3` gate is gone), so roads range from Good (single pothole) to Very poor. `SEED_PER_TILE` went from 14 to 30 (about 1 per km²). **Before recording, reset the demo data**, because seeded tiles persist in localStorage. Then re-run check 10.5 at Godowlia. |
| 10 | minor | civic-map-spec.md:308 | Fixed in `2102927`. The note is rewritten: Profile > Demo > Simulate a bump here, and it never adds a vote to your own pothole. |
| 11 | minor | useSimulateBump.ts (live demo moment) | Fixed (docs) in `2102927`. `road-quality.md` check 13 is now "NOT ACHIEVABLE BY DESIGN, keep out of the video". |
| 12 | minor | FirstRunSheet.tsx:76 | Fixed in `14e91a9`. The title is now "Who gets your SOS text?". The read-only UX-FLOW-SPEC still has the old title. |
| 13 | minor | OfficerView.tsx:73 | Fixed in `b43b4d4`. The Open route link is now `h-11 rounded-xl px-2 -ml-2 hover:bg-subtle`. |
| 14 | minor | TrustedContactsForm.tsx (lint) | Fixed in `9fef799`. The helpers moved to `TrustedContactsForm.rules.ts`. `npm run lint`: no issues. |
| 15 | major | useFollowCamera.ts:61 | Fixed in `cb2fb20`. `still = isLite() or prefers-reduced-motion`, which gives duration 0. |
| 16 | major | ReportsPanel.tsx:175 | Fixed in `9fef799`. The count shows `text-white` on the active chip, about 6.7:1 light and 5.2:1 dark. I chose white over white/80 because white/80 is about 3.9:1 on the dark accent. On the inactive chip it shows `text-ink-2`. |
| 17 | major | index.css:9 ink-3 | Fixed in `9fef799`. Light ink-3 changed from #71717a to #6b6b73 in both index.css and tokens.ts. tokens.test passes. |
| 18 | major | roadQuality.test.ts:350 (228 ms) | Same fix as 8. |
| 19 | minor | TrustedContactsForm.tsx:139, ProfileSheet.tsx:167 | Fixed in `9fef799`. New `--danger-ink` token: light #b91c1c (#dc2626 was about 4.1:1 on canvas), dark #f87171. It is in tokens.ts, tokens.test, tailwind (`text-danger-ink`) and both error texts. `--danger` stays for fills. |
| 20 | minor | DriveModeView.tsx:68 | Fixed in `cb2fb20`. `[@media(max-height:700px)]:min-h-[120px]` on the map card, and the class is in the built CSS. |
| 21 | minor | useMapTheme.ts:64 | Fixed in `cb2fb20`. `initTheme()` runs in main.tsx before render and sets `html[data-theme]` and every `meta[name=theme-color]`, and the hook's effect does the same. Not fixed: the WebGL-off fallback still does not re-check the clock after start, and the meta still follows the map theme, not Drive Mode's forced dark. |
| 22 | minor | useRoadRatings.ts:38 | Fixed in `7f8891e`. `isLowEndDevice()` is removed. The throttle reads `usePerfStore.getState().lite`. |
| 23 | minor | lite.ts:14 | Skipped. UI-DIET-SPEC 6 (line 30 and the note at line 456) sets `hardwareConcurrency <= 4` on purpose, and the user can switch Lite off in Profile. The finding itself asks for a check on the judging device, not a code change. |
| 24 | minor | NazarMap.tsx:606/613 | Fixed in `7f8891e`. The card and legend use `bottom-[calc(152px+max(1rem,env(safe-area-inset-bottom)))]`, which is the same 168 px when the safe area is under 1rem. |
| 25 | minor | constants.ts:129 night palette (text cut off in the task) | Fixed in `cb2fb20`. Night is now #4a6b7c, #5a8296, #9d8c66, #d68650, #f0a674 (L* 43, 52, 59, 63, 74). The legend opacity for the top two bands changed from 0.7 to 0.55, the same as `rr-line`. |

## Checks run

- One final run from `web-app/`: `npm run type-check && npx vitest run && npm run build`. All passed. The build ran, which needs both earlier steps to exit 0. The vitest run just before it had 22 files and 149 tests passing. The build has 17 PWA precache entries.
- `npm run lint`: no issues. Every review requires a clean lint, and lint failed before this round.
- `PERF=1 npx vitest run src/lib/roads/roadQuality.test.ts`: 26 pass, perf about 24 ms.

## Not checked

- No browser run. Not checked: the dev-server StrictMode demo ride (finding 1), band variety at Godowlia (check 10.5), the road card closing on pan, the reduced-motion camera, the first-paint theme at night, and contrast in Lighthouse light mode.
- Contrast ratios are calculated, not measured in a browser.

## Left for the owner or the main session

- Reset the demo data, then run check 10.5 at Godowlia before recording (finding 9).
- If the judging laptop has 4 threads, Lite turns on by itself (finding 23). Switch it off in Profile for the recording if the map looks soft.
