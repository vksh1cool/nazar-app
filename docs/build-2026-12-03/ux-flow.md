# UX-FLOW P0 packages 3-6: build log (3 Dec 2026)

Worktree `nazar-app-wt/submit`, branch `claude/submission-2026-12-03`. Spec: `nazar-app/docs/specs-2026-12-03/UX-FLOW-SPEC.md` sections 4.3 to 4.6. Not pushed, not deployed.

## Commits

| SHA | Package |
|---|---|
| 064551d | style: prettier format + review notes (pre-existing changes) |
| 01c2825 | 4.3 Demo ride (simulated GPS, speed clamp, Ahead list) |
| ba006ab | 4.4 Declutter: header, ProfileSheet, officer mode |
| 8b64279 | 4.5 First run in 2 steps, SOS contacts form |
| fc42433 | 4.6 Honesty and small fixes |
| 94eee15 | fix: the demo ride always passes through the hazard (found in the browser check) |

## What was built

**4.3 Demo ride**
- `services/location.service.ts`: `setSimulation`, `isSimulating`, `injectFix`. Real GPS fixes and errors are ignored during a ride. One-shot lookups answer from the injected fix. A speed above 150 km/h counts as a GPS jump.
- `lib/demo/demoRide.ts` (new): `roadPath` (public OSRM demo server, keyless, 4 s timeout, straight-line fallback), `ridePath` (follows the road towards the hazard, then rides straight through it and 80 m past it; if the route is more than twice the straight distance, it rides straight), `sample`, `rideEnds`, `destination`. Tests are in `demoRide.test.ts`.
- `store/demoStore.ts`: `startDemoRide` and `stopDemoRide`. The ride starts 500 m before the nearest verified pothole within 3 km, at 30 km/h with one fix per second. If none exists, it adds one demo pothole 450 m north, with a label saying so.
- `hooks/useDriveAlerts.ts`: the hazards list shows only hazards ahead (75° cone), so a hazard you have passed is never listed (F11).
- `DriveModeView` ends the ride when it unmounts, so every way out of Drive Mode stops the ride.

**4.4 Declutter**
- `Layout/AppHeader.tsx`: logo, SyncStatus, a labelled **Drive** button (which calls `speechService.prime()` inside the tap) and an initials avatar labelled "Profile and settings". In Drive Mode the header shows logo, a "Demo ride" chip and a large **Stop** button.
- `Profile/ProfileSheet.tsx` (new) has these sections:
  - Mode: Citizen or Traffic officer, with demo code `ROLE_CONFIG.demoOfficerCode = '1120'` shown as a hint. A wrong code shows an inline error.
  - Voice alerts: English or हिन्दी. The choice is persisted in `userStore.prefs` and a sample plays on change.
  - SOS contacts.
  - Civic points.
  - Demo ("simulated data, reaches nobody"): demo ride, traffic jam, simulate a bump, reset demo data.
- `userStore`: `setRole`, `prefs.voiceLanguage`, `setVoiceLanguage`. The saved language is applied to the voice at start.
- `App.tsx`: the officer role renders `OfficerView` as Home, and SOS stays visible. `demoStore.officerOpen` is gone (grep finds 0).
- `OfficerView`: a "Citizen mode" button and a keyless Google Maps "Open route" link for each alert.
- Deleted: `Demo/DemoMenu.tsx` and `DriveMode/DriveModeToggle.tsx`. The EN/हि radio left Drive Mode; the profile is now the only place to choose the language.

**4.5 First run and SOS contacts**
- `Onboarding/FirstRunSheet.tsx` (new):
  - Step 1 explains the app in 3 lines and offers **Allow location** (the location request happens inside the tap, then the map eases to the user) or **Not now**.
  - Step 2 offers optional contacts with **Save** or **Skip**.
  - `userStore.onboarded` is persisted.
- `Profile/TrustedContactsForm.tsx` (new, used in first run and in the profile): up to 5 name + phone rows, with remove. The phone needs 10 to 15 digits and is normalised to `+91...`. Tests check the phone rules.
- `SOSOverlay`: uses every saved contact (the old `verified` filter left none). The countdown says "Your location will be ready to text to N contact(s)" or "A siren will sound". It makes no claim of live tracking.
- The start-up "features are limited" toast is removed. Drive Mode states the limit in place when speech synthesis is missing.

**4.6 Honesty and small fixes**
- Report sheet: the "+20 when verified" promise is dropped.
- Footer now reads "Built with Kiro" instead of "Built with Kiro AI · Powered by AWS".
- Jam toast: "It shows on the officer demo screen" instead of "The traffic officer was alerted".
- Drive Mode: the amber speed colour and the "Slow down" pill are removed. GPS accuracy now comes from hook state, so it updates live (F17).
- "Simulate bump" moved from Drive Mode to Profile > Demo as "Simulate a bump here" (`hooks/useSimulateBump.ts`).
- Removed: the dead S3 and Amplify PWA runtime caches, and the unused `DRIVE_MODE_CONFIG`.

## Checks run

- `npm run type-check`: clean.
- `npx vitest run`: 14 files and 94 tests passed. New tests: demoRide (7), location simulation (1), contact phone rules (2).
- `npm run build`: built. `dist/sw.js` has 0 matches for amplifyapp or amazonaws.
- Browser (`vite preview` with Chrome DevTools at 390x844, mobile, touch, fresh isolated context):
  - The first-run sheet shows. Not now leads to the contacts step. Saving "Test, +91 90000 00000" stores `+919000000000` and the profile lists it.
  - Header in citizen mode: `Nazar | Drive | DU`. In Drive Mode: `Nazar | Demo ride | Stop`.
  - Demo ride: speed 30 km/h, the Ahead list counts down from 267 m, and **1 alert at about 83-100 m after about 55 s**. The passed pothole leaves the list, and the ride ends and clears its chip.
  - The first version of the ride (routed to a point past the hazard) gave no alert in 70 s. Commit 94eee15 fixed it.
  - Officer flow: wrong code 9999 shows "Wrong code. Mode not changed." Code 1120 opens the officer inbox with SOS visible. "Citizen mode" returns to the map.
  - The page HTML has no "Powered by AWS", "officer was alerted" or "Slow down".

## Not checked

- Spoken audio and the chime: the headless check read the alert card and counter only.
- Allow location in the first run: the isolated context's permission prompt stayed pending, so I tested Not now instead.
- SOS countdown copy and the `sms:` link with a saved contact (the code path was read, not clicked).
- Reload persistence of officer mode and onboarded. Both use the zustand `persist` store that was already there, but no reload was done.
- With routing to `router.project-osrm.org` blocked: a unit test covers the straight-line fallback, not a browser run.
- Low-spec device performance.

## Left / notes

- P1 (section 5) is out of scope and not started.
- Spec 4.4 asks for the `SYSTEM_LINES.voiceOn` line on the first Drive. The voice package already says `driveStart` on every `prime()`, so this was not added.
- Owner request (3 Dec) to classify roads as good / better / average / bad / poor from pothole count, road size and quality: not in packages 3-6 and not built.
- Prettier-only changes to 5 voice files (`speech.service.ts`, `speech.service.test.ts`, `voice/lines.test.ts`, `voice/planner.test.ts`, `voice/voicePicker.test.ts`) appeared in the worktree during this run. Another process or session made them. They were left uncommitted.
- `utils/helpers.checkBrowserSupport` is now unused. It was left in place.
