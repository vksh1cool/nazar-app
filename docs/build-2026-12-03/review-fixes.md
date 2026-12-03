# Review fixes build log (3 Dec 2026)

Source: `docs/REVIEW-2026-12-03.md`. Branch `claude/submission-2026-12-03`, worktree `nazar-app-wt/submit`.
Not pushed, not deployed.

## Commits

| SHA | Finding | What changed |
|---|---|---|
| 41b050e | 3 | `lib/demo/bump.ts` `bumpOutcome()` checks `reportedBy` and `confirmedBy`. `hooks/useSimulateBump.ts` confirms only on `confirm`. Own or already-confirmed bumps show an info toast and add no vote. The "Counted yours too" voice line plays only on a real confirmation. 3 tests in `bump.test.ts`. |
| dccd278 | 4 | `SOSOverlay.tsx` headline: "Call 112 and text your location. Move somewhere safe if you can." (number from `REGION_CONFIG`). |
| dc2ddbf | 8 | `lib/jam/demoJam.ts` (`DEMO_JAM_NOTE`, `DEMO_JAM_REUSE_M = 300`, `isDemoJam`). `demoStore.startJamSimulation` reuses a demo jam report within 300 m instead of adding a new verified one. A new officer alert is still added each run. 2 tests in `demoJam.test.ts`. |
| 5665f67 | 6 | Spec note fixed (smallest honest fix, no code). `.kiro/specs/civic-map-spec.md` jam note: Drive Mode speaks a jam only when it is ahead and 90-150 m away, so the jam demo itself does not trigger speech. Also corrected the entry points (Profile > Demo, officer mode with code 1120, Open route link). |
| 04ee457 | 7 | `.kiro/hooks/auto-test-sos.json` adds `**/sos*.ts`, so `sosMessage.ts` matches. |
| b5c8ab1 | 1, 2 + README | `docs/DEMO_SCRIPT.md` rewritten (2:45, voice-over about 254 words, about 1:42 at 150 wpm). `docs/HOW-WE-USED-KIRO.md` line 16 rewritten from `git show -s` of 64a3588, 5a040cf, ccef5ce. Also fixed stale lines there: the voice choice is in Profile, the alert distance is 90-150 m, and the full 3 Dec Claude Code work list. `README.md` intro and feature list match the app. |

Finding 2, checked with `git show -s` and `git show --stat`:
- 64a3588 says "Built with Kiro AI for Kiroween 2026" and adds the 4 `.kiro/` files.
- ccef5ce says the same line and adds no `.kiro/` files.
- 5a040cf says "ready for Kiroween 2026" and "Kiro + AWS integration ready". It adds no `.kiro/` files.
- All 46 branch commits (3 Dec) carry `Co-Authored-By: Claude`.

## Checks run

- In the worktree, which also holds another session's uncommitted changes:
  - `npm run type-check`: pass.
  - `npx vitest run`: 22 files, 148 tests pass.
  - `npm run build`: pass (PWA, 17 precache entries).
  - `npm run test:sos`: 4 pass.
- At committed HEAD b5c8ab1 alone, in a temporary detached worktree that used the same `node_modules` and was then removed:
  - `tsc --noEmit`: pass.
  - vitest: 148 pass.
  - `vite build`: pass.
- ESLint on every code file I changed: clean.

## Not checked

- No browser run of the changed bump toast, the SOS headline or the jam reuse. Unit tests and type-check only.
- The demo script was not rehearsed on camera. Timings are estimates.
- Whether the Kiro IDE loads the hook file (unchanged from the review).
- iPhone `sms:` with several contacts (finding 5). It is not in this task. The script tells the recorder to test it.

## Left / notes

- Finding 9 (unused `JamAlert.reportId`, interval not cancellable): minor, not in the task list, not changed.
- The officer button reads "Acknowledge and send a unit", but it only marks the alert acknowledged. The demo script says "Acknowledge" and states that the screen reaches no officer. Changing the label is an owner call. It is a one-line change in `components/Demo/OfficerView.tsx:84`.
- Road band names: the code uses Excellent / Good / Average / Poor / Very poor. The owner allowed renaming his good / better / average / bad / poor, and the docs use the names in the code.
- Uncommitted changes from another session were in the worktree during this run and were left alone, not committed:
  - `NazarMap.tsx`, `useRoadRatings.ts`, `demoSeeds.ts`, `roadQuality*`, `roadText*`.
  - `speech.service*`.
  - voice tests.
- README project structure and architecture sections were not refreshed. The task asked to keep it short.
