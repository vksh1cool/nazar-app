# Edge hunt: state and input (3 Dec 2026)

Lens: double taps, leaving mid-countdown, timers and watchers, empty states, long, emoji and Hindi text, phone formats, IST, duplicate check at tile edges, the 3-confirmation rule, score bounds, NaN in speed and distance.
Worktree: `nazar-app-wt/submit`, branch `claude/submission-2026-12-03`, HEAD a9642d5. I only read code. I did not run a build, the tests or a browser (the turn budget was spent on reading).

## Findings (worst first)

### 1. MAJOR: the SOS text always says "Demo User needs help"
- `web-app/src/App.tsx:33` creates the user with `name: 'Demo User'`. No screen lets the rider change the name (ProfileSheet and FirstRunSheet have no name field).
- `web-app/src/components/SOS/sosMessage.ts:8` puts that name into the emergency SMS: `EMERGENCY: Demo User needs help.`
- Repro: fresh load, add a contact, SOS, wait out the countdown, tap "Text my location". The SMS body says "Demo User".
- Fix: in `buildSosMessage`, treat a missing name or `'Demo User'` as unknown and write `A Nazar user needs help.` Or create the user with no name (`name: ''`) and keep the existing `?? 'A Nazar user'` fallback, changing it to `||` so an empty string also falls back.

### 2. MAJOR: a reporter can confirm their own report through the duplicate box
- `web-app/src/components/Report/ReportModal.tsx:307` shows "Confirm existing instead" when the user has not already confirmed. It never checks `reportedBy === user.id`.
- `ReportDetailsSheet.tsx:72-74` blocks this ("You reported this. Others nearby can confirm it."), so the two screens disagree, and the 3-confirmation rule counts the reporter.
- Repro: report a pothole. Open Report again at the same spot and pick Pothole. On the review step you see "Already reported 0 m away" and "Confirm existing instead". Tap it: confirmations go to 1/3 and +points.
- Fix: hide the button when `duplicate.report.reportedBy === user?.id` and say "You already reported this" instead. Also guard in `ReportsRepository.confirm` (`reports.repository.ts:167`): return null when `report.reportedBy === userId`.

### 3. MAJOR: demo hazards show "Verified" with 0 confirmations
- `web-app/src/store/demoStore.ts:81-89` (demo ride hazard) and `:159-168` (demo jam) create reports with `status: 'verified'` and `confirmations: 0`. `ReportsRepository.create` forces confirmations to 0.
- In ReportDetailsSheet the judge sees the "Verified" badge next to "Community confirmations 0", while the app says hazards are verified after 3 people confirm. These reports are saved to the mock server (localStorage), so they stay after a reload.
- Repro: Profile, Demo, "Demo ride" where no verified pothole is within range. Stop. Tap the new pothole: it says Verified, confirmations 0, reported by you ("You reported this...").
- Fix: let the demo pass seeded confirmations. For example, add an optional `confirmedBy` to `NewReport`, use it in `create`, and set `confirmations = confirmedBy.length`. Pass `['demo-user-1','demo-user-2','demo-user-3']` and `reportedBy: 'demo-user-0'`; for the jam, pass one id for each rider.

### 4. MAJOR (plausible, not reproduced): a full localStorage can wipe every report
- Photo reports are stored as base64 data URLs (up to 200 KB, so about 273 K characters each) in the mock-server state (one key) and in every cached area that contains them (`patchCachedAreas`, `reports.repository.ts:262`, with overlapping 3x3 neighbourhoods).
- When a write fails, `PersistentCache.evictForSpace` (`lib/cache/persistentCache.ts:162-175`) deletes the oldest half of its own namespace. The `mock-server` namespace has one key (`state`), so `ceil(1/2) = 1` deletes it. The `outbox` namespace has one key (`queue`), so the same happens to it. If the retry also fails, the state stays deleted, and on reload all seeds and all user reports are gone. Offline, the queued reports are lost too.
- Repro (estimate): about 8 to 10 photo reports in one area, or fewer after panning so more area keys hold copies, fills about 5 M characters. Not run.
- Fix: never evict the only live entry. Change it to `if (live.length <= 1) return;` before the slice, or exclude the `mock-server` and `outbox` namespaces from eviction. Better still, keep photos out of the area cache: store `imageUrl` once and cache reports without the data URL.

### 5. MINOR: an old SOS run can attach to a newer SOS
- `SOSOverlay.tsx:91-103`: `execute` waits for `resolveLocation()`, which can take up to 30 s. If the rider taps "I'm safe" and starts a new SOS before that wait ends, the old `execute` calls `activateSOS(location)` on the new `currentEvent`.
- Repro: SOS, Send now, no GPS fix yet, "I'm safe, end SOS", SOS again within 30 s.
- Fix: capture `const eventId = useSOSStore.getState().currentEvent?.id` at the start of `execute`, and after the await return early when `currentEvent?.id !== eventId`.

### 6. MINOR: the SMS link breaks with more than one contact on iPhone
- `sosMessage.ts:20` builds `sms:+91a,+91b?body=...`. iOS Messages does not accept a comma-separated recipient list in `sms:`, and it wants `&body=`. With two or more contacts, the draft opens with no recipients or no body. Android is fine.
- Fix: on iOS (`/iPad|iPhone|iPod/.test(navigator.userAgent)`), use `sms:/open?addresses=a,b&body=...`. Or open the draft with only the first contact and list the others on screen.

### 7. MINOR: phone numbers that pass the check but cannot be dialled
- `TrustedContactsForm.rules.ts:12-15` accepts any 10 to 15 digits. `+91 0 98765 43210` is stored as `+91098765...`, with the trunk 0 after the country code, so the SMS fails. Devanagari digits (`९८७६...`) are stripped by `\D`, so the user gets the English "Enter a full phone number" error with no hint. There is no check for duplicates, so the same number can be saved twice.
- Fix: in `normalisePhone`, map Devanagari digits U+0966 to U+096F to 0-9, drop a 0 right after `+91`, and turn a bare 10-digit number into `+91XXXXXXXXXX`. Skip a number that is already saved.

### 8. MINOR: a long unbroken description overflows the detail sheet
- `ReportDetailsSheet.tsx:90` renders `report.description` with no `break-words`. A 500-character string with no spaces (a pasted URL, "!!!!!...") pushes the sheet wider than the screen.
- Fix: add `break-words` (or `[overflow-wrap:anywhere]`) to that `<p>`.

## Checked and fine (no action)
- SOS double taps: `SOSButton` is disabled while active. `executed` ref stops "Send now" and countdown 0 from both firing. The countdown timer is cleared each tick. The session timer is cleared on unmount, and Escape cancels only during the countdown.
- Report submit double tap: `onClose` unmounts the sheet synchronously (React 18 flushes discrete events), so the second tap never lands. Confirm in the detail sheet disables right away because the optimistic event updates `selectedReport`.
- Drive start/stop spam: one shared `watchPosition`, stopped when the last subscriber leaves. `alive` ref, replan timer and speech are stopped on unmount. Demo ride `rideToken` cancels a ride that is still routing. `ridePath` falls back when OSRM fails.
- NaN and Infinity: speed comes only from finite values or `dt > 0`, with a jump limit. Heading only from a finite value or 5 m or more of movement. `cosLat` is clamped. The replan checks `Number.isFinite(until)`.
- Road score: clamped to 0 to 100 before banding, with a minimum length for density, so no divide by zero. A future timestamp counts as full freshness (no negative weight).
- Duplicate check at tile edges: it uses the in-memory spatial index of every loaded report, not tiles, and `loadArea` fetches the 3x3 neighbourhood, so an edge is covered.
- Empty states: reports panel (loading, error, empty), officer alerts, Worst roads (`worstEmpty`), Drive "Road looks clear", SOS with no contacts ("None saved. Pick who to text below.").
- Times use the device time zone (`toLocaleTimeString`), so IST on an Indian phone.

## Not checked
- Nothing was run (build, vitest, Playwright). Finding 4 is worked out from the code and estimated, not reproduced.
- Hindi rendering of road and alert text, and font fallback for Devanagari on the Cloudflare build.
