# Spec and honesty review: claude/submission-2026-12-03 (3 Dec 2026)

Read-only review of `git diff 0f88ff9..HEAD` (HEAD caecf7a) against UX-FLOW-SPEC 4.3-4.6,
ROAD-QUALITY-SPEC steps 1-7 and UI-DIET-SPEC changes 1-8, plus user-facing strings and docs.
Nothing edited, committed or pushed besides this file.

## Checks run (once each, in the worktree as it is)

- `tsc --noEmit`: pass.
- `npx vitest run`: **1 failed**, 147 passed (22 files). Failure: `roadQuality.test.ts:350`, perf smoke took 399 ms, limit 200 ms.
- `vite build` (to scratch outDir): pass.
- The worktree holds 12 uncommitted files from another session (`NazarMap.tsx`, `useRoadRatings.ts`, `demoSeeds.ts`, `roadQuality*`, `roadText*`, `speech.service*`, voice tests). The `roadQuality.ts` change is formatting only. The checks above include those changes.

## Findings

| # | Sev | File:line | Problem | Fix |
|---|---|---|---|---|
| 1 | major | `web-app/src/components/Demo/OfficerView.tsx:84` | The button says "Acknowledge and send a unit". It only sets `status: 'acknowledged'`; no unit is sent. The screen is filmed in the demo, so the label claims something the app does not do. | Change the label to `Acknowledge`. |
| 2 | major | `docs/HOW-WE-USED-KIRO.md:29` + `.kiro/specs/personal-safety-spec.md` (96-146, 259, 319, 465-490) + `.kiro/specs/civic-map-spec.md` (4, 111, 222-241, 366-395) | The Kiro page says "Each spec now has short 'As built' notes where the code differs from the plan". That is not true. The safety spec has one note (SMS). Nothing marks the following as unbuilt: the "Live tracking" SMS link, live location updates every 30 s, audio recording, snatch-cam, shake/widget triggers and OTP-verified contacts. The civic spec has no note on "authority notification", the ward-office email or the S3/Lambda/SES/AppSync flow. A judge who opens `.kiro/` reads these as features. | Add one status block at the top of each spec. Safety: "Built: button, 5 s countdown, 112 dialer, siren, `sms:` link the user sends. Not built: live tracking, auto SMS, recording, snatch-cam, shake/widget, contact OTP, any backend." Civic: "Not built: authority or ward notification, any AWS service, real-time sync." Or soften line 29 to "...notes on the main differences; the top-of-file status lists what is not built." |
| 3 | major | `web-app/src/lib/roads/roadQuality.test.ts:350` | The perf smoke test asserts under 200 ms wall clock. It failed in this run (399 ms) with the same input that took 22 ms in the build log. It is load-sensitive, so `npx vitest run` (in the README) can show red to a judge. | Raise the limit to 1000 ms, or skip the timing assert unless `process.env.PERF` is set (keep the log line). |
| 4 | major | `web-app/src/lib/roads/demoSeeds.ts:1` (and the clustering rule in `useRoadRatings.ts`) | ROAD-QUALITY step 6 is marked built, but its acceptance (spec 10.5: at least 3 bands within 2 km) failed. The build log saw only Good. The demo script (0:12-0:40) tells the recorder to tap a coloured road showing reasons like "3 potholes in 400 m". With the current seeding that shot may not exist. | In mock mode, cluster every snapped pothole seed (drop the `% 3 === 0` gate) or add more seeds per tile. Then re-run check 10.5 at Godowlia before recording. |
| 5 | minor | `.kiro/specs/civic-map-spec.md:308` | The as-built note is stale. It says Drive Mode has a Simulate bump button that speaks "Bump detected". The button moved to Profile -> Demo ("Simulate a bump here"), and since 41b050e a bump on your own pothole adds no vote. | Rewrite the note: Profile -> Demo -> "Simulate a bump here" logs an unverified pothole at the last fix, or confirms another rider's pothole within 25 m (not your own). |
| 6 | minor | `ROAD-QUALITY-SPEC` section 8 "Live demo moment" / check 13 vs `web-app/src/hooks/useSimulateBump.ts` | Repeated bumps on one street cannot walk a road from Good to Average to Poor. The second bump on your own pothole is refused (correct). New unverified potholes count half and are capped at 84. Bump is also not reachable inside Drive Mode (no avatar there). The demo script does not use this, which is good. | Keep it out of the video. Mark check 13 as "not achievable by design" in `docs/build-2026-12-03/road-quality.md`. |
| 7 | minor | `web-app/src/components/Onboarding/FirstRunSheet.tsx:76` | The step 2 title "Who should we text in an emergency?" says the app texts. Its own description says the user presses send. | Use "Who gets your SOS text?" |
| 8 | minor | `web-app/src/components/Demo/OfficerView.tsx:73` | "Open route" is an inline `text-sm` link about 20 px tall. That fails UI-DIET change 7 (44 px targets). The touch-target script was run on Home only, not on the officer screen. `WorstRoads` already uses `h-11`. | Add `h-11 rounded-xl px-2` the same way as in `WorstRoads.tsx`. |
| 9 | minor | `web-app/src/components/Profile/TrustedContactsForm.tsx:1` | `npm run lint` fails with 2 `react-refresh/only-export-components` warnings (the script uses `--max-warnings 0`). Both ROAD-QUALITY check 1 and UI-DIET behaviour check 1 require a clean lint. | Move the exported phone helpers to `TrustedContactsForm.rules.ts` and import them in the form and its test. |

## Checked and fine

- UX 4.3: `setSimulation`/`injectFix`, real GPS ignored during the ride, the 150 km/h clamp, `prime()` inside the tap, Stop calls `stopDemoRide`, "Demo ride" chip, Ahead list limited to a 75 degree cone.
- UX 4.4: header has 3 items plus SyncStatus, labelled Drive button, avatar labelled "Profile and settings", officer code 1120 with an inline wrong-code error, officer Home keeps SOS, `officerOpen` grep is empty, Citizen mode button, Open route link.
- UX 4.5: persisted `onboarded`/`prefs`, language applied at start, every contact used, countdown copy, no live-tracking claim, no start-up toast, the no-speech note in Drive.
- UX 4.6: footer, points copy and jam toast are honest. Accuracy comes from hook state.
- Road steps 1-2: the tests use the exact numbers from spec 3.5, and the bands and names match. Copy never claims width or lanes.
- UI-DIET: tokens, no web font, Lite store/toggle, `uuid`/`hash.js` gone, size script present (as stated in the build log, not re-measured here).
- DEMO_SCRIPT and README: no police, auto-SMS, AWS, width/lanes or live-tracking claims. Verified threshold 3, alerts verified-only, 90-150 m window, and EXIF stripped by canvas re-encode all match the code.

## Not checked

- Browser runs (no dev server started), Lighthouse, spoken audio, `sms:` on a phone.
- UX 4.6 F22 orphan constants and the ReportModal points line (text was not read line by line).
