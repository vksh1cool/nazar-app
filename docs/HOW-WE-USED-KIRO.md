# How we used Kiro (and what else we used)

This page only states what the repository shows: the `.kiro/` folder and the git log.
Last checked: 3 Dec 2026 on branch `claude/submission-2026-12-03`.
The team should add their own first-hand account (screenshots of Kiro sessions, prompts) before submitting.

## What is in `.kiro/`

| File | What it is | Added in |
| --- | --- | --- |
| `.kiro/specs/civic-map-spec.md` | Spec for the civic map: report types, the report flow, verification, Drive Mode alerts, simulated bump, jam detection, officer alert, data flow | `64a3588`, 29 Nov 2026 |
| `.kiro/specs/personal-safety-spec.md` | Spec for SOS: countdown, SMS to trusted contacts, 112 call, siren, recording, snatch-cam, tests | `64a3588`, 29 Nov 2026 |
| `.kiro/steering/india-first-rules.md` | Steering doc: India-first rules (112, Hindi + English voice, two-wheeler riders, ward offices, low-end phones) | `64a3588`, 29 Nov 2026 |
| `.kiro/hooks/auto-test-sos.json` | Agent hook: after any SOS, siren or emergency file is saved, run `npm run test:sos` and explain failures | `64a3588`, 29 Nov 2026 |

Only `64a3588` added these files. Its message ends "Built with Kiro AI for Kiroween 2026".
`ccef5ce` (first app code, same day) has the same line. `5a040cf` (setup summary, same day) does not:
it says "ready for Kiroween 2026" and "Kiro + AWS integration ready", and it adds no `.kiro/` file.
No AWS service is wired in the app.

## How the code follows the specs and steering

- India-first steering -> `REGION_CONFIG.emergencyNumber = '112'`, Hindi and English voice templates
  (`web-app/src/utils/constants.ts`), the English / हिन्दी voice choice in Profile.
- Civic map spec -> pothole, garbage and jam report types, 3 confirmations to verify, spoken alerts
  for verified hazards ahead (90-150 m, by speed), "Simulate a bump here" (spec 7.1 MVP decision),
  jam demo (spec 8.2).
- Personal safety spec -> 5 second cancellable countdown, 112 call, siren, location, SMS to contacts.
  Each spec now opens with a status block that lists what is built and what is not (live
  tracking, automatic SMS, recording, authority notification and AWS are not built), plus short
  "As built" notes where the code differs from the plan.

## The SOS hook

The hook calls `npm run test:sos`. Until 3 Dec the config it needs (`web-app/vitest.sos.config.ts`)
did not exist, so the hook could not pass. It now runs 4 SOS message tests.
Not verified: whether the Kiro IDE loads this hook file as written. Open it in Kiro and check it
shows under Agent Hooks; if not, recreate it from the Kiro hook UI.

## Other tools, stated plainly

- **Claude Code** wrote or co-wrote these commits (they carry a `Co-Authored-By: Claude` trailer):
  `f220fb1`, `0229993`, `cf1fe23`, `ad7ea92`, `61e8051`, `a03cab8`, `a41c234`, `31170d4`,
  `a3b36c5`, `46a81f9` (30 Nov 2026: build fix, cache layer, spatial index, reports repository,
  Drive Mode GPS, UI redesign, README).
- **Claude Code** also did all the 3 Dec work on this branch (every commit carries the trailer):
  SOS "Text my location" (`sms:` link), the `test:sos` config, "Simulate a bump here", the jam demo
  and officer screen, the MapLibre street map, the calm voice alerts, the demo ride, the profile
  sheet and first-run sheet, the road rating, the plain UI and Lite mode, the "As built" notes in
  the specs, this page, and the QA screenshots in `docs/qa-2026-12-03/`.
- The rules require a project built using Kiro and score how well Kiro was used. Before submitting,
  the team should make sure the Kiro part of the build is real and shown in the video.

## Kiro features not used (as far as the repo shows)

No MCP config, no custom agents, no Kiro powers and no property-based tests are in the repo.
