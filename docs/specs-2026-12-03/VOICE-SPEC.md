# Nazar voice alerts: spec (3 Dec 2026)

Goal: Drive Mode talks like a calm co-rider. Short, plain, never AI-sounding, never alarming.
Owner, 3 Dec: "make sure the voice doesn't looks like ai slop and just gives alert with some
sentimental analysis added to the voice that doesn't mean you will give a panic attack to the
drivers while driving".

- Build target: `nazar-app-wt/submit/web-app` (branch `claude/submission-2026-12-03`).
- Budget: about 3 to 4 hours for one builder.
- **No new npm packages.** Everything uses the browser's built-in `speechSynthesis` and the Web Audio API.
  It works offline and needs no keys, no paid services and no accounts.
- The map (MapLibre) is a separate spec. This one covers only what the app says out loud.

---

## 0. Build order (do these in sequence)

| # | Step | Files | Time |
|---|------|-------|------|
| 1 | Line bank, EN + HI | NEW `src/voice/lines.ts` | 40 min |
| 2 | Tone model ("sentiment") | NEW `src/voice/tone.ts` | 20 min |
| 3 | Planner (spacing, merge, no-repeat), pure functions | NEW `src/voice/planner.ts` | 60 min |
| 4 | Voice picker + soft chime | NEW `src/voice/voicePicker.ts`, NEW `src/services/chime.service.ts` | 30 min |
| 5 | Rewrite `speech.service.ts` around `say()` | EDIT `src/services/speech.service.ts` | 30 min |
| 6 | Wire Drive Mode | EDIT `src/hooks/useDriveAlerts.ts`, `src/components/DriveMode/DriveModeView.tsx`, `DriveModeToggle.tsx` | 30 min |
| 7 | Config + types | EDIT `src/utils/constants.ts`, `src/types/index.ts`, `src/utils/geo.ts` (no change, see 6.3) | 10 min |
| 8 | Tests (section 8) | NEW `src/voice/*.test.ts`, EDIT `src/services/speech.service.test.ts` | 40 min |
| 9 | Optional P2: rain from Open-Meteo (keyless) | NEW `src/services/weather.service.ts` | 20 min |

Run `npm test` and `npm run build` in `web-app` after each step. Do not touch SOS siren behaviour.

---

## 1. What the app says today (word for word)

Read from `nazar-app-wt/submit` at commit `b585754`.

### 1.1 Spoken lines

| Where | Language | Line, exactly |
|---|---|---|
| `src/utils/constants.ts:58` | en | `Pothole {side} in {distance} meters. Slow down.` |
| `src/utils/constants.ts:59` | en | `Garbage pile {side} in {distance} meters.` |
| `src/utils/constants.ts:60` | en | `Traffic jam ahead in {distance} meters. Consider an alternate route.` |
| `src/utils/constants.ts:61` | en | `Is this still there?` (defined, never used) |
| `src/utils/constants.ts:64` | hi | `{distance} meter aage, {side} pothole hai. Dhire chalayen.` |
| `src/utils/constants.ts:65` | hi | `{distance} meter aage, {side} kachra hai.` |
| `src/utils/constants.ts:66` | hi | `Aage traffic jam hai. Dusra raasta istemal karein.` |
| `src/utils/constants.ts:67` | hi | `Kya yeh abhi bhi hai?` (defined, never used) |
| `src/utils/constants.ts:72` | en sides | `on the left` / `on the right` / `straight ahead` |
| `src/utils/constants.ts:73` | hi sides | `left side` / `right side` / `saamne` |
| `src/components/DriveMode/DriveModeView.tsx:55` | en only | `Bump detected. Pothole logged.` (spoken even in Hindi mode) |

Rendered today (from `speech.service.test.ts`): `Pothole on the left in 80 meters. Slow down.` and
`50 meter aage, right side pothole hai. Dhire chalayen.`

### 1.2 Who calls speech

| Caller | Call | Behaviour today |
|---|---|---|
| `src/hooks/useDriveAlerts.ts:73-78` | `speechService.generateAlert({distance, side, type})` then `speak()` | First verified hazard within 100 m, ahead within 75 degrees. One per GPS fix. |
| `src/hooks/useDriveAlerts.ts:119` | `speechService.stop()` | On leaving Drive Mode. |
| `src/components/DriveMode/DriveModeView.tsx:55` | `speechService.speakText('Bump detected. Pothole logged.')` | "Simulate bump" demo button. |
| `src/components/DriveMode/DriveModeView.tsx:78` | `speechService.setLanguage(lang)` | EN / हि toggle. |
| `src/utils/helpers.ts:175` | `'speechSynthesis' in window` | Feature check only ("Voice alerts" missing). |
| SOS (`SOSOverlay.tsx:83`, `siren.service.ts`) | `sirenService.play()` | Web Audio siren, 800/1000 Hz. **No speech in SOS.** |

### 1.3 What is wrong with it

1. `Slow down.` on every pothole, at every speed. Said at 10 km/h it nags; said every time it becomes noise.
2. `Consider an alternate route.` / `Dusra raasta istemal karein.` promises routing the app does not have.
3. Hindi is Latin script (`Dhire chalayen`). A `hi-IN` voice reads Latin letters badly or as English. The
   Hindi jam line also drops the distance.
4. `rate 1.0, pitch 1.0, volume 1.0` for everything. There is no tone at all.
5. `synthesis.cancel()` before every line cuts the previous line off mid-word.
6. No time cooldown, no merging. Three potholes 30 m apart give three back-to-back lines.
7. Heading unknown is spoken as `straight ahead`, which may be false.
8. Voice pick = first voice with the language tag. On Mac Chrome that can be a novelty or robotic voice.
9. Repeats: a hazard re-arms as soon as it leaves the 300 m list, so GPS jitter near the edge can say it again.
10. A line can start when the hazard is 5 m away. A late shout makes riders swerve.

---

## 2. Voice rules (the words)

1. **Shape:** what + how far + which side, then at most one gentle action. Example: `Pothole in 80 metres, on your left. Ease off a little.`
2. **Length:** at most 14 English words. Brief mode is 2 to 3 words.
3. **Never say:** `!`, `warning`, `danger`, `alert`, `attention`, `caution`, `immediately`, `urgent`,
   `hazard detected`, `please be advised`, `be careful`, `stay safe`, `I've detected`. No robotic prefixes, no filler, no sign-offs.
   A unit test enforces this (section 8.3).
4. **No false claims:** if the heading is unknown, leave the side out. Never promise a route.
5. **Numbers:** under 100 m round to the nearest 10 m. From 100 m up, round to the nearest 50 m. Use digits; both voices read `80 metres` / `80 मीटर` naturally.
6. **Too close = silent:** never start a hazard line when it is under 20 m away. A late line causes a swerve; the screen card still shows it.
7. **Silence is calm:** no "all clear", no "well done", no speed nagging. The visual "Slow down" pill above 60 km/h stays visual only.
8. **Hindi:** Devanagari, plain spoken, polite but not formal (`थोड़ा धीरे`, `आराम से चलिए`, never `कृपया गति कम करें`).
   Loanwords riders actually use stay in: मीटर, जाम, ट्रैफ़िक, स्पीड, जीपीएस, ड्राइव मोड. Gender-neutral (no `बता दूँगा/दूँगी`).
9. **Variety:** 2 to 3 phrasings per line type, rotated so the same phrasing never plays twice in a row.

---

## 3. Tone ("sentiment"): how the situation changes the voice

Higher risk = **slower, lower and clearer. Never louder, never faster, never a different alarm sound.**

### 3.1 Inputs

| Input | Source | Rule |
|---|---|---|
| Severity | `Report.confirmations` | `major` when `confirmations >= 5` (many riders hit it); else `minor`. |
| Speed | `fix.speedKmh` | `crawl` < 15, `cruise` 15 to 40, `fast` > 40 km/h. |
| Confirmation count | same | 5+ makes it major (above). |
| Repeat spot | `localStorage` `nazar.voice.seen.v1` (`{[reportId]: {count, lastAt}}`) | `repeat` when this report was spoken on 2 or more earlier rides. |
| Night | device clock | 19:00 to 05:59 local (`VOICE_CONFIG.nightStartHour/nightEndHour`). |
| Rain | optional P2, Open-Meteo `current=precipitation` | `rain` when precipitation > 0.1 mm. Unknown = not raining. |
| Recent load | planner history | `busy` when 3 or more hazard lines in the last 60 s. |

### 3.2 Levels

| Level | When | rate | pitch | volume | gap after chime |
|---|---|---|---|---|---|
| `calm` | default | 0.95 | 1.00 | 1.0 | 150 ms |
| `careful` | any of: major, fast, night, rain | 0.88 | 0.97 | 1.0 | 250 ms |
| `brief` | busy (wording only) | 0.95 (0.88 if also careful) | 1.00 (0.97) | 1.0 | 100 ms |

Hindi voices run fast: multiply `rate` by `0.95` for `hi`. Volume is the same at every level.

### 3.3 Which action phrase (first match wins)

1. `crawl` speed or `brief` mode: **no action**. Merged groups keep their action.
2. `repeat` spot and level `calm`: no action (the rider knows this spot).
3. Jam: `jamCalm` at `calm`, `jamCareful` at `careful`.
4. Rain: `rain`. 5. Night: `night`. 6. `careful`: `careful`. 7. Else `calm`.

---

## 4. Spacing (the planner)

Config in `src/utils/constants.ts` (replaces `VOICE_TEMPLATES` and `VOICE_SIDE_PHRASES`):

```ts
export const VOICE_CONFIG = {
  leadSeconds: 8,            // speak ~8 s before reaching the hazard
  minAlertM: 90,             // window floor (today's fixed value is 100 m)
  maxAlertM: 150,            // window ceiling (potholes, garbage)
  jamAlertM: 300,            // jams need more time
  tooCloseM: 20,             // never start a line closer than this
  cooldownMs: 6000,          // gap between hazard lines
  mergeGapM: 60,             // hazards within 60 m of each other become one line
  staleMs: 4000,             // a queued line older than this is re-planned
  rearmAfterM: 300,          // a spoken hazard can speak again only after you are this far away...
  rearmAfterMs: 10 * 60_000, // ...and this much time has passed
  busyCount: 3, busyWindowMs: 60_000,
  majorConfirmations: 5,
  repeatRides: 2,
  nightStartHour: 19, nightEndHour: 6,
  gpsLostMs: 15_000,
  chime: true,
} as const;
```

Rules:

1. **Alert window** = `clamp(speedKmh / 3.6 * leadSeconds, minAlertM, maxAlertM)`; jams use `jamAlertM`.
   Up to 40 km/h = 90 m, 50 km/h = 111 m, 60 km/h = 133 m.
   A merged group may include members past the window if each is within `mergeGapM` of the previous one (cap `maxAlertM`).
2. **One line at a time.** Never call `speechSynthesis.cancel()` to make room. One pending slot only; a newer plan replaces it.
3. **Cooldown:** 6 s after a hazard line ends. When it ends, re-check the pending hazard with the newest GPS fix:
   still 20 m or more ahead, speak it with the new distance; otherwise drop it.
4. **Merge:** sort candidates by distance. Any candidate within `mergeGapM` of the previous one joins the group.
   A group speaks once, with the nearest distance, and marks every member as spoken.
5. **No repeats:** a spoken report id stays muted until you are 300 m away **and** 10 minutes have passed. GPS jitter cannot re-trigger it.
6. **Quiet after passing:** nothing, not even "clear". The next hazard waits for the cooldown.
7. **Busy roads:** the first time `busy` turns on in a ride, prepend the `roughStretch` line once. After that, use brief lines until 60 s pass with fewer than 3 lines.
8. **SOS wins:** while the siren is on, hazard speech is suppressed and any line in progress stops. The siren is untouched.
9. **GPS:** no fix for 15 s says `gpsLost` once; the next fix says `gpsBack` once. No hazard lines in between.

### 4.1 State machine

```
            fix / data change
 IDLE ───────────────────────────► PLAN ──(nothing)──► IDLE
   ▲                                 │ group found, >= 20 m
   │                                 ▼
   │                       CHIME (soft, ~260 ms) ── chime off ─┐
   │                                 │ + gap (tone.gapMs)      │
   │                                 ▼                         │
   │                             SPEAKING ◄────────────────────┘
   │                                 │ onend / watchdog
   │                                 ▼
   └──────── 6 s timer ────────  COOLDOWN ── new plan arrives ──► stored in pending (1 slot)
                                     │ timer ends + pending
                                     ▼
                                  REPLAN (fresh distance; < 20 m → drop)

 Any state ── siren on ──► SUPPRESSED (stop speech, clear pending) ── siren off ──► IDLE
 Any state ── no fix 15 s ──► GPS_LOST (say gpsLost once) ── fix ──► say gpsBack ─► IDLE
```

---

## 5. Line bank (every line, EN + HI)

Placeholders: `{d}` distance (`80 metres` / `80 मीटर`), `{s}` side, `{n}` count word, `{span}` farthest distance of a group.
Lines marked *no side* are used when the heading is unknown.

### 5.1 Sides

| Side | EN | HI (Devanagari) | HI brief |
|---|---|---|---|
| left | on your left | बाईं तरफ़ | बाएँ |
| right | on your right | दाईं तरफ़ | दाएँ |
| center | in the middle | बीच में | बीच में |
| unknown | (left out) | (left out) | (left out) |

Group sides: all same side and 2 items: EN `both on your left`, HI `दोनों बाईं तरफ़`. 3+ same side: EN `all on your left`, HI `सब बाईं तरफ़`.
Mixed sides: EN `on both sides`, HI `दोनों तरफ़`.

Count words: 2 = `Two` / `दो`, 3 = `Three` / `तीन`, 4+ = `A few` / `कुछ`.

### 5.2 Hazard lines (single hazard)

| Type | # | EN with side | EN *no side* | HI with side | HI *no side* |
|---|---|---|---|---|---|
| pothole | 1 | Pothole in {d}, {s}. | Pothole in {d}. | {d} आगे {s} गड्ढा है। | {d} आगे गड्ढा है। |
| pothole | 2 | Pothole coming up {s}, about {d}. | Pothole coming up, about {d}. | आगे {s} गड्ढा है, करीब {d} पर। | आगे गड्ढा है, करीब {d} पर। |
| pothole | 3 | There's a pothole {s}, {d} ahead. | There's a pothole {d} ahead. | ध्यान से, {s} गड्ढा है, {d} आगे। | ध्यान से, {d} आगे गड्ढा है। |
| garbage | 1 | Garbage pile in {d}, {s}. | Garbage pile in {d}. | {d} आगे {s} कचरा पड़ा है। | {d} आगे कचरा पड़ा है। |
| garbage | 2 | Some garbage on the road {s}, about {d}. | Some garbage on the road, about {d}. | आगे {s} कचरे का ढेर है, करीब {d} पर। | आगे कचरे का ढेर है, करीब {d} पर। |
| garbage | 3 | There's garbage {s}, {d} ahead. | There's garbage {d} ahead. | ध्यान से, {s} कचरा है, {d} आगे। | ध्यान से, {d} आगे कचरा है। |
| jam | 1 | Traffic's slow ahead, about {d}. | (same) | आगे करीब {d} पर जाम है। | (same) |
| jam | 2 | Jam coming up in {d}. | (same) | {d} आगे ट्रैफ़िक धीमा है। | (same) |
| jam | 3 | Traffic's backed up {d} ahead. | (same) | आगे ट्रैफ़िक रुका हुआ है, {d} पर। | (same) |

### 5.3 Repeat spot (rider has heard this one on 2+ earlier rides)

| Type | # | EN | HI |
|---|---|---|---|
| pothole | 1 | That pothole again, {d}, {s}. | वही गड्ढा फिर से, {s}, {d} आगे। |
| pothole | 2 | The usual pothole, {s}, about {d}. | वही पुराना गड्ढा, {s}, करीब {d} पर। |
| garbage | 1 | That garbage is still there, {s}, about {d}. | वो कचरा अब भी पड़ा है, {s}, {d} आगे। |
| garbage | 2 | Same garbage pile, {s}, {d} ahead. | वही कचरे का ढेर, {s}, {d} आगे। |
| jam | 1 | The usual jam, about {d} ahead. | रोज़ वाला जाम, करीब {d} आगे। |
| jam | 2 | Slow traffic here again, about {d}. | यहाँ फिर से जाम है, करीब {d} पर। |

No side: drop `, {s}` (EN) and `{s}, ` (HI).

### 5.4 Merged group (2+ hazards within 60 m of each other)

| Case | # | EN | HI |
|---|---|---|---|
| same type | 1 | {n} potholes ahead, {group}. | आगे {n} गड्ढे हैं, {group}। |
| same type | 2 | {n} potholes in the next {span}, {group}. | अगले {span} में {n} गड्ढे हैं, {group}। |
| same type, n = 2 | 3 | A couple of potholes coming up, {group}. | आगे दो गड्ढे आ रहे हैं, {group}। |
| mixed types | 1 | {list} ahead, in the next {span}. | अगले {span} में {list} है। |
| mixed types | 2 | {list} coming up, within {span}. | आगे {span} के अंदर {list} है। |

Plurals: potholes `गड्ढे`, garbage piles `garbage piles` / `कचरे के ढेर`, jams never merge (jam always speaks alone).
`{list}` joins noun phrases with `and` / `और`: EN `a pothole`, `two potholes`, `some garbage`; HI `एक गड्ढा`, `दो गड्ढे`, `कचरा`.
Example: `A pothole and some garbage ahead, in the next 90 metres.` / `अगले 90 मीटर में एक गड्ढा और कचरा है।`

### 5.5 Brief (busy road)

| Type | EN | HI |
|---|---|---|
| pothole | Pothole, {sBrief}. → `Pothole, left.` | गड्ढा, {sBrief}। → `गड्ढा, बाएँ।` |
| garbage | Garbage, {sBrief}. | कचरा, {sBrief}। |
| jam | Jam ahead. | आगे जाम। |
| group | {n} potholes, {sBrief}. | {n} गड्ढे, {sBrief}। |

EN brief sides: `left`, `right`, `middle`. No side: `Pothole ahead.` / `आगे गड्ढा।`

### 5.6 Actions (appended after the hazard line)

| Action | # | EN | HI |
|---|---|---|---|
| calm | 1 | Ease off a little. | थोड़ा धीरे। |
| calm | 2 | Go a bit slower. | आराम से चलिए। |
| calm | 3 | Easy on the speed. | स्पीड थोड़ी कम कर लीजिए। |
| careful | 1 | Slow down gently. | धीरे-धीरे स्पीड कम कीजिए। |
| careful | 2 | Bring the speed down slowly. | यहाँ आराम से चलिए। |
| careful | 3 | Take it slow here. | स्पीड कम कर लीजिए, आराम से। |
| night | 1 | Take it slow, it's dark. | अंधेरा है, आराम से। |
| night | 2 | Go easy, it's hard to see. | दिख कम रहा है, धीरे चलिए। |
| rain | 1 | Go easy, the road's wet. | सड़क गीली है, आराम से। |
| rain | 2 | Wet road, take it slow. | बारिश है, धीरे चलिए। |
| jamCalm | 1 | (none) | (none) |
| jamCareful | 1 | Be ready to stop. | रुकने के लिए तैयार रहिए। |
| jamCareful | 2 | Start slowing down. | धीरे होना शुरू कीजिए। |

### 5.7 System lines (no chime, `calm` tone)

| Key | EN | HI |
|---|---|---|
| driveStart | Drive mode is on. I'll speak up if there's something on the road. | ड्राइव मोड चालू है। सड़क पर कुछ दिखा तो यहीं सुनाई देगा। |
| langSwitched | English alerts from now on. | अब अलर्ट हिंदी में मिलेंगे। |
| bumpLogged | Got it. Marked a pothole here. | ठीक है, यहाँ गड्ढा दर्ज कर लिया। |
| bumpMatched | Already on the map. Counted yours too. | ये पहले से दर्ज है। आपकी पुष्टि भी जुड़ गई। |
| bumpNoGps | Waiting for GPS. Try again in a moment. | जीपीएस अभी नहीं मिल रहा। थोड़ी देर में फिर दबाइए। |
| gpsLost | Lost GPS for now. Alerts pick up when it's back. | जीपीएस अभी नहीं मिल रहा। वापस आते ही अलर्ट फिर शुरू। |
| gpsBack | GPS is back. | जीपीएस वापस आ गया। |
| roughStretch | Rough road for a while. I'll keep it short. | आगे काफ़ी देर सड़क खराब है। अलर्ट अब छोटे रहेंगे। |
| voiceTest | This is how alerts will sound. Pothole in 80 metres, on your left. | अलर्ट ऐसे सुनाई देंगे। 80 मीटर आगे बाईं तरफ़ गड्ढा है। |

Delete `stillThere` (unused). Romanised Hindi for reviewers who do not read Devanagari is not shipped; it lives only in this doc's tests if needed.

---

## 6. Code sketches

### 6.1 `src/voice/lines.ts` (shape; fill every row from section 5)

```ts
import type { ReportType } from '../types';
export type Lang = 'en' | 'hi';
export type Side = 'left' | 'right' | 'center' | 'unknown';
type Fn = (d: string, s: string) => string;

const unit = { en: 'metres', hi: 'मीटर' } as const;
export function spokenDistance(m: number, lang: Lang): string {
  const r = m < 100 ? Math.round(m / 10) * 10 : Math.round(m / 50) * 50;
  return `${Math.max(20, r)} ${unit[lang]}`;
}
export const SIDE = {
  en: { left: 'on your left', right: 'on your right', center: 'in the middle', unknown: '' },
  hi: { left: 'बाईं तरफ़', right: 'दाईं तरफ़', center: 'बीच में', unknown: '' },
} as const;
export const SIDE_BRIEF = {
  en: { left: 'left', right: 'right', center: 'middle', unknown: '' },
  hi: { left: 'बाएँ', right: 'दाएँ', center: 'बीच में', unknown: '' },
} as const;

export const HAZARD: Record<Lang, Record<ReportType, Fn[]>> = {
  en: {
    pothole: [
      (d, s) => (s ? `Pothole in ${d}, ${s}.` : `Pothole in ${d}.`),
      (d, s) => (s ? `Pothole coming up ${s}, about ${d}.` : `Pothole coming up, about ${d}.`),
      (d, s) => (s ? `There's a pothole ${s}, ${d} ahead.` : `There's a pothole ${d} ahead.`),
    ],
    garbage: [/* 5.2 */], jam: [/* 5.2 */],
  },
  hi: {
    pothole: [
      (d, s) => (s ? `${d} आगे ${s} गड्ढा है।` : `${d} आगे गड्ढा है।`),
      (d, s) => (s ? `आगे ${s} गड्ढा है, करीब ${d} पर।` : `आगे गड्ढा है, करीब ${d} पर।`),
      (d, s) => (s ? `ध्यान से, ${s} गड्ढा है, ${d} आगे।` : `ध्यान से, ${d} आगे गड्ढा है।`),
    ],
    garbage: [/* 5.2 */], jam: [/* 5.2 */],
  },
};
export const REPEAT = { /* 5.3, same shape */ };
export const BRIEF = { /* 5.5 */ };
export const ACTION: Record<Lang, Record<ActionKey, string[]>> = { /* 5.6 */ };
export const SYSTEM: Record<Lang, Record<SystemKey, string>> = { /* 5.7 */ };

/** Round-robin per key with a random start, so the same phrasing never plays twice in a row. */
const cursor = new Map<string, number>();
export function pick<T>(key: string, list: T[], rng: () => number = Math.random): T {
  const next = cursor.has(key) ? (cursor.get(key)! + 1) % list.length : Math.floor(rng() * list.length);
  cursor.set(key, next);
  return list[next];
}
export function resetPicks() { cursor.clear(); } // tests
```

### 6.2 `src/voice/tone.ts`

```ts
export type Level = 'calm' | 'careful' | 'brief';
export interface ToneInput {
  speedKmh: number; confirmations: number; repeat: boolean; type: ReportType;
  hour: number; raining: boolean; recentLines: number;
}
export interface Tone { level: Level; careful: boolean; rate: number; pitch: number; volume: 1; gapMs: number; action: ActionKey | null; }

export function computeTone(t: ToneInput, lang: Lang): Tone {
  const night = t.hour >= VOICE_CONFIG.nightStartHour || t.hour < VOICE_CONFIG.nightEndHour;
  const careful = t.confirmations >= VOICE_CONFIG.majorConfirmations || t.speedKmh > 40 || night || t.raining;
  const brief = t.recentLines >= VOICE_CONFIG.busyCount;
  const base = careful ? { rate: 0.88, pitch: 0.97 } : { rate: 0.95, pitch: 1.0 };
  const rate = +(base.rate * (lang === 'hi' ? 0.95 : 1)).toFixed(3);
  let action: ActionKey | null;
  if (t.speedKmh < 15 || brief) action = null;
  else if (t.repeat && !careful) action = null;
  else if (t.type === 'jam') action = careful ? 'jamCareful' : null;
  else action = t.raining ? 'rain' : night ? 'night' : careful ? 'careful' : 'calm';
  return { level: brief ? 'brief' : careful ? 'careful' : 'calm', careful, rate, pitch: base.pitch, volume: 1, gapMs: brief ? 100 : careful ? 250 : 150, action };
}
```

For a group, pass the highest `confirmations` and `type` of the nearest member. Groups keep one action (acceptance 6 and 7).

### 6.3 `src/voice/planner.ts` (pure, no DOM; all timing passed in)

```ts
export interface Candidate { id: string; type: ReportType; distance: number; side: Side; confirmations: number; }
export interface PlannerState {
  spokenAt: Map<string, { at: number; pos: Coordinates }>; // no-repeat memory
  history: number[];        // timestamps of hazard lines (busy detection)
  busyAnnounced: boolean;
  cooldownUntil: number;
}
export interface Plan { ids: string[]; text: string; tone: Tone; chime: boolean; }

export function plan(state: PlannerState, input: {
  now: number; pos: Coordinates; speedKmh: number; lang: Lang; raining: boolean;
  candidates: Candidate[]; seenRides: (id: string) => number; hour: number;
}): Plan | null {
  // 1. re-arm: drop ids >= rearmAfterM away AND >= rearmAfterMs old
  // 2. window = clamp(speed/3.6*leadSeconds, minAlertM, maxAlertM); jam uses jamAlertM
  // 3. keep candidates: not spoken, >= tooCloseM, <= window; sort by distance
  // 4. if now < cooldownUntil → return null (caller keeps it pending and re-plans later)
  // 5. group: walk sorted list, join while (next.distance - prev.distance) <= mergeGapM; jam never joins
  // 6. tone = computeTone(...); busy → brief lines; first busy → prepend SYSTEM.roughStretch
  // 7. compose text: hazard (or repeat / group / brief) + ' ' + action (if any)
  // 8. return { ids: group ids, text, tone, chime: VOICE_CONFIG.chime }
}
export function markSpoken(state: PlannerState, p: Plan, now: number, pos: Coordinates): void {
  // record ids, push history, set cooldownUntil after speech end (caller calls onEnd(now))
}
```

`calculateSide` in `src/utils/geo.ts` stays as is. In `useDriveAlerts`, `heading === null` maps to `'unknown'` (was `'center'`).
Add `'unknown'` to `VoiceAlert['side']` in `src/types/index.ts`, and add `unknown: ''` to `SIDE_LABEL` in `DriveModeView.tsx`.

### 6.4 `src/voice/voicePicker.ts`

```ts
const BAD = /\b(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Good News|Jester|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox|Fred|Junior|Ralph|Kathy|eSpeak)\b/i;
export function scoreVoice(v: SpeechSynthesisVoice, tag: 'en-IN' | 'hi-IN'): number {
  const lang = v.lang.replace('_', '-');
  let s = 0;
  if (lang === tag) s += 50; else if (lang.startsWith(tag.slice(0, 2))) s += 20; else return -1;
  if (/Natural|Neural|Online/i.test(v.name)) s += 40;           // Edge: "Microsoft Neerja Online (Natural)", "Swara"
  if (/Google/i.test(v.name)) s += 30;                           // Chrome: "Google हिन्दी", Android Google TTS
  if (/Enhanced|Premium/i.test(v.name)) s += 25;                 // Apple downloaded voices
  if (/Rishi|Veena|Lekha|Neerja|Prabhat|Swara|Madhur/i.test(v.name)) s += 15; // known Indian voices
  if (v.localService) s += 5;                                    // no network lag
  if (BAD.test(v.name)) s -= 100;
  return s;
}
export function pickVoice(voices: SpeechSynthesisVoice[], lang: Lang) {
  const tag = lang === 'hi' ? 'hi-IN' : 'en-IN';
  const ranked = voices.map((v) => [scoreVoice(v, tag), v] as const).filter(([s]) => s > 0).sort((a, b) => b[0] - a[0]);
  if (ranked[0]) return ranked[0][1];
  if (lang === 'en') return voices.find((v) => v.lang.startsWith('en') && !BAD.test(v.name)) ?? null;
  return null; // no Hindi voice → caller falls back to English (6.6)
}
```

### 6.5 `src/services/chime.service.ts` (soft earcon, not a siren)

```ts
// Two soft sine notes (D5 587 Hz, A5 880 Hz), 110 ms each, 40 ms apart, peak gain 0.18,
// 10 ms attack, exponential decay. ~260 ms in all. Same chime at every level.
class ChimeService {
  private ctx: AudioContext | null = null;
  prime() { /* create/resume AudioContext inside a user tap, like sirenService.prime() */ }
  async play(): Promise<void> {
    if (!this.ctx || this.ctx.state !== 'running') return; // silent skip, never blocks speech
    const t = this.ctx.currentTime;
    for (const [i, f] of [587, 880].entries()) {
      const o = this.ctx.createOscillator(); const g = this.ctx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      const s = t + i * 0.15;
      g.gain.setValueAtTime(0.0001, s);
      g.gain.exponentialRampToValueAtTime(0.18, s + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, s + 0.11);
      o.connect(g).connect(this.ctx.destination); o.start(s); o.stop(s + 0.12);
    }
    await new Promise((r) => setTimeout(r, 270));
  }
}
export const chimeService = new ChimeService();
```

### 6.6 `src/services/speech.service.ts` (rewrite around `say`)

```ts
import { sirenService } from './siren.service';
import { chimeService } from './chime.service';
import { pickVoice } from '../voice/voicePicker';
import { SYSTEM } from '../voice/lines';

export interface Utterance { text: string; lang: Lang; rate: number; pitch: number; volume: number; gapMs: number; chime: boolean; }

class SpeechService {
  private current: SpeechSynthesisUtterance | null = null; // keep a ref: Chrome drops onend if GC'd
  private suppressed = false;
  private hindiMissingWarned = false;
  constructor() {
    // existing voice loading stays
    sirenService.subscribe((on) => { this.suppressed = on; if (on) this.stop(); });
  }
  /** Call inside the Drive Mode tap: unlocks iOS/Android audio and speaks driveStart. */
  prime(): void { chimeService.prime(); this.sayNow(SYSTEM[this.language].driveStart, 'calm'); }
  isBusy(): boolean { return !!this.current || (this.synthesis?.speaking ?? false); }

  async say(u: Utterance): Promise<void> {
    if (!this.synthesis || this.suppressed || this.isBusy()) return; // planner keeps it pending
    let { text, lang } = u;
    let voice = pickVoice(this.voices, lang);
    if (!voice && lang === 'hi') {            // no Hindi voice on this phone
      lang = 'en'; voice = pickVoice(this.voices, 'en');
      text = u.textEn ?? text;               // planner supplies the English twin of every Hindi line
      if (!this.hindiMissingWarned) { this.hindiMissingWarned = true; toast.info('Hindi voice not installed', 'Using English voice alerts.'); }
    }
    if (u.chime) { await chimeService.play(); await wait(u.gapMs); }
    if (this.suppressed) return;
    await new Promise<void>((resolve) => {
      const ut = new SpeechSynthesisUtterance(text);
      if (voice) ut.voice = voice;
      ut.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
      ut.rate = u.rate; ut.pitch = u.pitch; ut.volume = u.volume;
      const done = () => { clearTimeout(dog); this.current = null; resolve(); };
      const dog = setTimeout(done, text.length * 120 + 3000); // Chrome sometimes never fires onend
      ut.onend = done; ut.onerror = done;
      this.current = ut;
      this.synthesis!.speak(ut);
    });
  }
  stop(): void { this.synthesis?.cancel(); this.current = null; }
}
```

`Utterance` gets an optional `textEn?: string`. Remove `generateAlert`/`speakText`, or keep `speakText` as a thin wrapper
that calls `say` with `calm` values so nothing else breaks.

### 6.7 Wiring

- `useDriveAlerts.ts`: build `Candidate[]` from `getNearbyReports(location, 300, verified)` (ahead-cone filter stays),
  call `plan()`. If it returns a plan and `!speechService.isBusy()`, `await speechService.say(...)`, then `markSpoken` and set
  `cooldownUntil = Date.now() + cooldownMs`. Keep a `setTimeout` for `cooldownUntil` that re-runs `evaluate()` with the last fix
  (this is the REPLAN step). Add the GPS-lost timer (15 s) and `gpsBack`. On a ride's first spoken line per report, bump the
  `localStorage` seen count (wrap every read/write in try/catch).
- `DriveModeToggle.tsx`: in the `onClick` that turns Drive Mode on, call `speechService.prime()` (user gesture, so mobile allows audio).
- `DriveModeView.tsx:55`: replace the hard-coded English line with `SYSTEM[lang].bumpLogged` / `bumpMatched` / `bumpNoGps`.
  `changeLanguage` speaks `SYSTEM[lang].langSwitched`.
- Optional small play button next to the EN/हि toggle that speaks `voiceTest` (lets a judge hear the voice). Same row, no new screen.

### 6.8 Optional P2: rain (keyless)

`src/services/weather.service.ts`: on Drive Mode start and every 15 min,
`GET https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lng}&current=precipitation` (free, no key).
`raining = current.precipitation > 0.1`. Any error or offline means `raining = false`. Skip this step if time is short;
nothing else depends on it.

---

## 7. What stays out (on purpose)

- No speed nagging by voice, no "all clear", no praise lines.
- No routing promises.
- No cloud TTS (ElevenLabs, Polly, Google Cloud). They cost money, need keys and fail offline.
- SOS siren: unchanged. Hazard voice only goes quiet while the siren plays.

---

## 8. Acceptance checks

Tests pass `rng = () => 0` and call `resetPicks()`, so phrasing #1 is chosen first. Hour is 14 unless stated. Language `en` unless stated.

### 8.1 Exact lines

| # | Scenario | Expected line | Tone |
|---|---|---|---|
| 1 | Pothole 83 m, left, 25 km/h, 2 confirmations | `Pothole in 80 metres, on your left. Ease off a little.` | calm 0.95 / 1.0 |
| 2 | Pothole 92 m, right, 50 km/h | `Pothole in 90 metres, on your right. Slow down gently.` | careful 0.88 / 0.97 |
| 3 | Pothole 60 m, heading unknown, 25 km/h | `Pothole in 60 metres. Ease off a little.` | calm |
| 4 | Pothole 40 m, left, 10 km/h | `Pothole in 40 metres, on your left.` | calm |
| 5 | Pothole 70 m, left, 30 km/h, hour 20 | `Pothole in 70 metres, on your left. Take it slow, it's dark.` | careful |
| 6 | Potholes at 70 m and 105 m, both left, 30 km/h | `Two potholes ahead, both on your left. Ease off a little.` | calm |
| 7 | Pothole 60 m left + garbage 90 m right, 30 km/h | `A pothole and some garbage ahead, in the next 90 metres. Ease off a little.` | calm |
| 8 | Pothole 80 m left, seen on 2 earlier rides, 25 km/h | `That pothole again, 80 metres, on your left.` | calm |
| 9 | 4th hazard in 60 s: pothole 50 m right, 25 km/h | `Rough road for a while. I'll keep it short. Pothole, right.` (5th onward: `Pothole, right.`) | brief |
| 10 | Pothole 15 m ahead | silence | n/a |
| 11 | Line ends at t=0; next pothole is 70 m right at t=3 s, 30 km/h | nothing at t=3 s; at t=6 s it is ~45 m away: `Pothole in 50 metres, on your right. Ease off a little.` | calm |
| 12 | Same pothole, GPS jitters 280 m to 320 m and back within 2 min | spoken once only | n/a |
| 13 | `hi`, pothole 83 m left, 25 km/h | `80 मीटर आगे बाईं तरफ़ गड्ढा है। थोड़ा धीरे।` | calm, rate about 0.90 |
| 14 | `hi`, case 6 | `आगे दो गड्ढे हैं, दोनों बाईं तरफ़। थोड़ा धीरे।` | calm |
| 15 | `hi`, no Hindi voice installed, case 13 | English line of case 1 spoken with an en-IN voice; one toast `Hindi voice not installed` | calm |
| 16 | Siren on during case 1 | no speech; speech already playing stops; siren unchanged | n/a |
| 17 | Jam 200 m, 45 km/h | `Traffic's slow ahead, about 200 metres. Be ready to stop.` | careful |
| 18 | Pothole 80 m left, 25 km/h, 6 confirmations | `Pothole in 80 metres, on your left. Slow down gently.` | careful |
| 19 | Simulate bump, no known pothole within 25 m | `Got it. Marked a pothole here.` (in `hi`: `ठीक है, यहाँ गड्ढा दर्ज कर लिया।`) | calm, no chime |
| 20 | Simulate bump on a known pothole | `Already on the map. Counted yours too.` | calm, no chime |
| 21 | No GPS fix for 15 s, then a fix | `Lost GPS for now. Alerts pick up when it's back.` then `GPS is back.` | calm |
| 22 | Same type twice in a row, `rng` default | second line uses a different phrasing from the first | n/a |

### 8.2 Behaviour checks

- Line never cut off: during case 1 speech, a new hazard arrives. The first line finishes; the new one waits for cooldown (`speechSynthesis.cancel` is called only from `stop()`).
- Voice picker: given `[Albert (en-US), Rishi (en-IN), Microsoft Neerja Online (Natural) (en-IN)]` it picks Neerja; given only `[Albert]` for `en` it returns `null` → browser default voice.
- `chime.play()` with no primed context returns at once and does not throw.
- `npm test` and `npm run build` green; existing `speech.service.test.ts` expectations are updated to the new lines (cases 1 and 13).

### 8.3 Lint test over the whole bank (`src/voice/lines.test.ts`)

```ts
const BANNED = /!|\b(warning|danger|alert:|attention|caution|immediately|urgent|hazard detected|please be advised|be careful|stay safe)\b|कृपया|सावधान|खतरा/i;
// Render every template with d='80 metres'/'80 मीटर', each side, n='Two'/'दो'.
// expect(no line matches BANNED)
// expect(every EN line <= 14 words, system lines included)
// expect(no HI line to match /[A-Za-z]/)   // Hindi is all Devanagari, so hi-IN voices read it cleanly
```

`Alerts` / `अलर्ट` as a plain noun in system lines is allowed; the announcer form `alert:` is banned.

---

## 9. AI-sound check

`python3 bin/lp-ai-check.py --max 3 nazar-app/docs/specs-2026-12-03/voice-lines-en.txt`
(the English bank, one line per row, saved next to this spec). Result recorded below.

Run on 3 Dec 2026 (engine: zerogpt, 37 lines): **100.0% AI, 52 sentences flagged, exit 1 (fails `--max 3`).**

What this score does and does not mean:
- ZeroGPT is built for prose. It flags text where sentences are uniform in shape and length. A bank of
  37 templated alert lines is uniform on purpose: same slots (what, distance, side, action) in the same order.
  A rider needs that sameness so they can understand a line without looking.
- The score is about the written list, not the sound. The rider hears one line at a time, through a picked
  natural voice, with rotated phrasings.
- Do **not** pad or vary the lines to fool the detector. That would break rules 1, 2 and 3 in section 2.
- The real "not AI slop" check is the banned-word lint (8.3) plus a listening test on a real Android phone:
  play acceptance cases 1, 2, 6, 8, 13 and 17 and ask one rider whether it sounds like a person or a robot.
  This was not done here.
