# Nazar submission work, 3 Dec 2026

Branch `claude/submission-2026-12-03`, cut from `origin/main` (`7f2638d`). Worktree:
`/Users/viveksharma/Documents/GitHub/nazar-app-wt/submit`. Not pushed. All work by Claude Code.

## Checks (after the fixes)

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | pass |
| `npm run build` | pass (Vite + PWA) |
| `npx vitest run` | 6 files, 39 tests pass (was 4 files, 31 tests) |
| `npm run test:sos` (the Kiro hook's command) | 4 tests pass (was broken: config missing) |
| Horizontal scroll at 375 px | none |
| Console errors during the QA run | none |

## Feature status at 375 px

Screenshots: `docs/qa-2026-12-03/` (Playwright, 375x812, location set to Varanasi 25.3176, 82.9739).
Log: `docs/qa-2026-12-03/qa-log.txt`.

| Plan item | Before | Now | Screenshot |
| --- | --- | --- | --- |
| Map (MUST) | Worked. A distance-ring map, not a street map | Same | `01-map.png` |
| Report pothole (MUST) | Worked | Same | `02a`-`02d` |
| Report garbage (MUST) | Worked | Same | `03b`-`03d` |
| Drive Mode spoken alert (MUST) | Worked. Spoke "Pothole straight ahead in 90 meters. Slow down." | Same | `04a`, `04b` |
| SOS 112 call (MUST) | Worked (`tel:112`) | Same | `06a`, `06b` |
| SOS siren (MUST) | Worked | Same | `06b` |
| SOS SMS with location (MUST) | **Broken.** Only `console.info`; no text left the phone | Fixed: "Text my location" opens the SMS app with a prefilled map link | `06b` |
| Simulate bump (FAKE IT) | **Missing** | Added in Drive Mode | `04c` |
| Jam detection with fake users (FAKE IT) | **Missing** | Added: Demo tools, 8 fake riders, `detectJam()` | `05a`-`05c` |
| Officer screen (FAKE IT) | **Missing** | Added, with Acknowledge | `05d`, `05e` |

## Commits on the branch

1. `cf92998` fix(sos): real SMS with location via `sms:` link; add the `test:sos` config the Kiro hook calls
2. `739ca60` feat(drive-mode): Simulate bump button
3. `7b3d7d5` fix(drive-mode): bump button height
4. `e886a65` feat(demo): jam detection with simulated riders and an officer screen
5. `46c3a4e` chore: MIT LICENSE file (rules need one; package.json and README already said MIT)
6. `b585754` docs(kiro): "As built" notes in the specs, plus `docs/HOW-WE-USED-KIRO.md`
7. last commit: jam demo zooms the map in, QA screenshots, this file

## Stash and untracked files in `nazar-app/` (left out)

`stash@{0}` "Google Maps and AWS integration" and the untracked `GoogleMapView.tsx`,
`aws.service.ts`, `maps.service.ts`, `SETUP_GUIDE.md` were **not** brought in:

- They need a Google Maps key and AWS keys to do anything.
- `aws.service.ts` reads `VITE_AWS_ACCESS_KEY_ID` and `VITE_AWS_SECRET_ACCESS_KEY`. Vite puts every
  `VITE_` variable into the browser bundle, so this would publish the AWS secret key. Do not ship it.
- `GoogleMapView.tsx` imports `./ReportMarker`, which does not exist on main, so it does not build.
- The stash adds `@aws-sdk/*` and `@googlemaps/js-api-loader` (724 lockfile lines) and edits
  `App.tsx` and `ReportModal.tsx`, which raul909 has since redesigned. It would conflict.

They are still in the stash and in `nazar-app/` untouched.

## What is left (not done here)

- [ ] **Kiro usage is the big risk.** Git shows 10 of the 30 Nov commits with a Claude co-author
      trailer, and today's 4 feature commits were written by Claude Code. The rules score "How
      thoroughly and skillfully does the project use Kiro?". The team should do real work in Kiro
      before the deadline and show it in the video. `docs/HOW-WE-USED-KIRO.md` states this plainly.
- [ ] Check in the Kiro IDE that `.kiro/hooks/auto-test-sos.json` and the flat spec files show up
      (Kiro may expect its own hook and spec folder format). Not verified.
- [ ] Push the branch and merge to main (main session).
- [ ] Deploy a live URL and test on a real phone: the `sms:` and `tel:` links, speech and the siren
      only prove out on a device. Playwright confirmed the links and the speech call, not real audio.
- [ ] Record the under-3-minute YouTube demo. Suggested order: report a pothole, Drive Mode alert,
      Simulate bump, Demo tools -> Simulate traffic jam -> officer screen, SOS.
- [ ] Devpost form: text description, Frankenstein category, repo URL, LICENSE visible in About.
- [ ] Optional: a screen to add trusted contacts. Today there is none, so SOS texts go to whoever
      the user picks in the SMS app.
- [ ] Known UI gap (not changed): when a report details sheet is open it covers the SOS button.

## Not checked

- Real phone behaviour (audio, SMS app, dialler).
- Desktop layout after the header change (the profile button became the Demo tools button).
- The jam voice alert in Drive Mode (the jam report is verified, so it should alert; not driven in QA).
