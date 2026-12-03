# Nazar road rating spec: one word per road, from rider reports

Date: 2026-12-03. Deadline: Kiroween, Fri 4 Dec 2026, 2:00 PM PT. Build time target: P0 about 3 h 20 min, P1 about 30 min.
Base code read: `nazar-app-wt/submit/web-app` (branch `claude/submission-2026-12-03`), read only. Nothing there was changed.
Sits on top of: `MAP-SPEC.md` (MapLibre + OpenFreeMap), `VOICE-SPEC.md` (calm voice planner), `UX-FLOW-SPEC.md` (layout, officer mode).

Owner ask (3 Dec, verbatim): "depending on the no. of potholes+the size of the roads and also it's quality it will classify the road in certain specific categories good better average bad poor I think this names are sufficient if you feel like modifying the name you can do it and continue also why there's so much colour in the ui I want it to be simple lightweight clean and fast no slop ui/ux and also optimized for both phonees and laptop be it modern or old low spec device"

## 0. Decisions in one screen

| Topic | Decision |
|---|---|
| Names (5 bands) | **Excellent / Good / Average / Poor / Very poor**. Hindi: **बहुत अच्छी / अच्छी / ठीक-ठाक / खराब / बहुत खराब**. Plus **Not rated / रेटिंग नहीं** |
| Score | 0 to 100 "Road Score": 100 minus pothole, surface and garbage penalties. Bands at 85 / 70 / 50 / 30 |
| Road size | OSM road `class` from the tiles (highway, main road, link road, street, service road, track). Width and lanes are **not** in the data |
| Bigger roads | Judged more strictly: the same potholes per km cost a highway 1.8x what they cost a street |
| Trust | An unconfirmed report counts half. Reports older than 90 days count zero |
| No data | "Not rated". A road is rated only when riders reported something on it in the last 90 days. Excellent needs evidence too (a pothole fixed recently) |
| Where it shows | Map line colour on rated roads only (muted, 5 steps, width also changes), a small card on tap, a "Worst roads" list for officers, optional voice line in Drive Mode (P1) |
| Compute | In the browser, pure functions, only around reports in view, cached per segment, at most once a second (2.5 s on low-end phones). No server, no key, no extra tile requests |
| Colour budget | The rating adds 5 muted swatches and nothing else: no gradients, no icons per band, no glow. Good and Excellent are drawn faint so only bad roads catch the eye |

## 1. The names

The owner's list "good better average bad poor" has two problems:
1. "Better" is a comparison ("better than what?"), and it is unclear whether it sits above or below "Good".
2. "Bad" and "Poor" mean the same thing to most riders; nobody can say which one is worse.

Chosen ladder, one adjective scale a rider reads in one glance:

| Band | Index | EN | HI (सड़क is feminine) | Score |
|---|---|---|---|---|
| best | 0 | Excellent | बहुत अच्छी | 85 to 100 |
| | 1 | Good | अच्छी | 70 to 84 |
| | 2 | Average | ठीक-ठाक | 50 to 69 |
| | 3 | Poor | खराब | 30 to 49 |
| worst | 4 | Very poor | बहुत खराब | 0 to 29 |
| no data | null | Not rated | रेटिंग नहीं | none |

- Kept from the owner: **Good, Average, Poor**.
- "Better" became **Excellent** (clearly the top). "Bad" became **Very poor** (clearly the bottom, and it pairs with Poor the way बहुत खराब pairs with खराब).
- ठीक-ठाक, not औसत: it is what riders say. खराब / बहुत खराब are everyday words.
- The card and legend use the voice language from `userStore` (`en` or `hi`); the band word always sits next to its colour, so colour is never the only signal.

## 2. Inputs: what data exists (checked 3 Dec 2026)

### 2.1 Road geometry and size, from the OpenFreeMap tiles

Checked by fetching `https://tiles.openfreemap.org/planet` (TileJSON) and four z14 tiles (Varanasi Cantt 14/11969/7000 and its east neighbour 14/11970/7000, Mumbai Bandra 14/11507/7309, Delhi CP 14/11706/6831), then decoding them with a small stdlib protobuf reader.

| Attribute | In `transportation` layer? | What we found in India tiles | Use |
|---|---|---|---|
| `class` | yes | motorway, trunk, primary, secondary, tertiary, minor, service, track (+ path, rail, ferry, transit, bridge, `*_construction`) | **Size proxy** (section 3.1) |
| `subclass` | yes | empty on every road piece (only set on paths) | none. `minor` lumps residential, unclassified and living streets together |
| `surface` | yes (`paved` / `unpaved`) | rarely tagged: Varanasi 15 of 85 road pieces tagged (all paved), Mumbai 34 of 305 (1 unpaved), Delhi 198 of 347 (0 unpaved), Varanasi east 8 of 28 (2 unpaved) | small penalty when `unpaved`; missing = unknown, no penalty |
| `brunnel` | yes | bridge and tunnel on a few pieces | not used in the score; P2 card label "Flyover" |
| `ramp`, `oneway`, `toll`, `expressway` | yes | ramps exist | not used (ramp keeps its parent class) |
| feature id | yes | every road piece has a numeric id that looks like an OSM way id (for example 266831240); 9 ids appear in both Varanasi neighbour tiles | **join key** for a road across tiles |
| name | **no**, it lives in `transportation_name` (fields `name`, `name:en`, `name:hi`, `name:latin`, `class`) | 23 to 169 named lines per tile | card title, officer list |
| width, lanes | **no** (`width` and `lanes` are not in the TileJSON field list) | | Do not claim width. Say "road class" |

Honest limits to state in the UI copy and the pitch:
- "Size" means **OSM road class**, which tracks importance more than width. A `primary` road in old Varanasi can be 6 m wide.
- Ids are only stable at z14 (the max tile zoom). Below z14 the tiles merge and simplify lines, so we only extract roads at map zoom 14 and above and keep the results while zoomed out.
- We only read tiles MapLibre already loaded (`querySourceFeatures`). No extra tile requests, so the OpenFreeMap terms on automated collection (MAP-SPEC section 2) are respected.

### 2.2 Reports (the app's own data)

From `src/types/index.ts` (`Report`): `type` (`pothole` | `garbage` | `jam`), `location.{lat,lng,accuracy}`, `status` (`unverified` | `verified` | `in-progress` | `resolved`), `confirmations`, `timestamp`, `ward`, `syncState`.

| Need | Field | Note |
|---|---|---|
| Pothole count | reports with `type === 'pothole'` matched to the segment | |
| Confirmations | `status`, `confirmations` | `REPORT_CONFIG.verificationThreshold` = 3 |
| Severity proxy | `confirmations` above 3 | There is **no severity field**. Many independent hits on the same spot is the best proxy we have (VOICE-SPEC uses the same rule: 5+ = major) |
| Age | `timestamp` (created) | There is **no last-confirmed time**. If the API later adds `lastConfirmedAt`, use it instead (one line in `toEvidence`) |
| Garbage | `type === 'garbage'` | small penalty |
| Waterlogging | **not a report type** | Not used. If a `waterlogging` type is added later: 10 points each, cap 20 |
| Jam | `type === 'jam'` | **Excluded**: traffic is not road quality |
| Sensor bumps | "Simulate bump" in `DriveModeView.tsx` | Already becomes a pothole report: it confirms a known pothole within 25 m (`BUMP_MATCH_RADIUS_M`) or logs a new unverified one. So bumps flow in through potholes. **No separate term** (that would count them twice) |
| GPS quality | `location.accuracy` | Reports worse than 50 m are not matched to a road (still shown as pins) |

### 2.3 The demo data problem (must fix, section 8)

Mock seeds (`services/api/reports.source.ts`) are random points: 14 per 5.5 km tile, placed with `(row + rand()) * SEED_TILE_DEG`. With an 18 m match radius almost none of them touch a road, so the map would show no ratings in the demo. This spec pulls UX-FLOW-SPEC P1-6 "Seeds on roads" forward into P0 and adds a few clustered seeds so every band appears.

## 3. The score

### 3.1 Road size tiers (from `class`)

| `class` | Tier | Label EN / HI | Strictness `k` |
|---|---|---|---|
| motorway, trunk | highway | Highway / हाईवे | 1.8 |
| primary, secondary | main | Main road / मुख्य सड़क | 1.5 |
| tertiary | link | Link road / संपर्क सड़क | 1.2 |
| minor | street | Street / गली | 1.0 |
| service | service | Service road / सर्विस रोड | 0.8 |
| track | track | Track / कच्चा रास्ता | 0.6 |

Everything else (path, rail, ferry, transit, bridge, busway, `*_construction`) is never rated. Ramps keep their class.

Why a multiplier and not separate tables: one number per tier is easy to explain ("main roads are judged 1.5x stricter") and easy to tune.

### 3.2 Segments

A **segment** is a piece of one OSM way, at most 400 m long, cut from the z14 road pieces:
- Road pieces with the same feature id are one way. Each piece is cut into chunks of 400 m; a last chunk under 60 m joins the previous one.
- Key: `${wayId}:${midLat.toFixed(4)},${midLng.toFixed(4)}`. The same piece returned twice (from two tiles) gives the same key and is dropped.
- Tile buffers make neighbouring pieces overlap by up to about 35 m. Accepted: each report is matched to exactly **one** segment (the nearest), so nothing is counted twice.

Why 400 m: short enough that "2 potholes in 400 m" is a real stretch a rider remembers, long enough that one pothole does not paint a whole street.

### 3.3 Matching a report to a segment

- Candidate segments: those whose bounding box, grown by 18 m, contains the report (simple grid, about 110 m cells).
- Distance: point to polyline, in metres, on a local flat projection (error under 0.5 % at city scale).
- Match if the nearest segment is within **18 m**. If two segments are within 3 m of each other's distance (a junction), the bigger road wins; on equal size the smaller key wins (deterministic).
- Skip: `jam`, accuracy over 50 m, older than 90 days. `resolved` potholes younger than 90 days are kept as "fixed" evidence.

### 3.4 Formula

For each open (not `resolved`) report on the segment:

```
trust  = 0.5                                   if status is 'unverified' (this includes offline 'pending' reports)
       = min(1.5, 1 + 0.1 * max(0, confirmations - 3))   otherwise (verified, in-progress)
fresh  = 1                                     if age <= 30 days
       = 1 - 0.6 * (age - 30) / 60             if 30 < age < 90 days   (falls to 0.4)
       = 0                                     if age >= 90 days       (matches REPORT_CONFIG.autoResolveAfterDays)
w      = trust * fresh
```

Then for the segment:

```
lengthKm = max(lengthM, 200) / 1000                       // floor stops a 40 m stub from looking terrible
D        = sum(w of potholes) / lengthKm                   // weighted potholes per km
P        = min(80, 8 * k * D)                              // pothole penalty, k from 3.1
S        = 20 if surface == 'unpaved'
           10 if class == 'track' and surface unknown      // tracks are usually unpaved
            0 otherwise
G        = min(10, 5 * sum(w of garbage))
score    = round(clamp(100 - P - S - G, 0, 100))
if any open report: score = min(score, 84)                 // Excellent means "no open problem"
```

Rated only when the segment has at least one open report or one recently fixed pothole. Otherwise **Not rated**. A road with only a fixed pothole scores 100 (Excellent, reason "A pothole was fixed recently").

Surface alone never rates a road: "unpaved" with no reports stays Not rated. Otherwise we would paint thousands of village tracks with no rider evidence.

### 3.5 Worked examples (these are the unit test numbers)

All on a 400 m segment, report age 0 days, unless noted.

| Case | Calculation | Score | Band |
|---|---|---|---|
| Street, 1 verified pothole (3 conf.) | D 2.5, P 20 | 80 | Good |
| Street, same pothole unverified | D 1.25, P 10, 90 capped | 84 | Good |
| Main road, 1 verified | P 8 x 1.5 x 2.5 = 30 | 70 | Good |
| Highway, 1 verified | P 8 x 1.8 x 2.5 = 36 | 64 | Average |
| Street, 2 verified | P 40 | 60 | Average |
| Street, 3 verified | P 60 | 40 | Poor |
| Street, 4 verified | P 80 (cap) | 20 | Very poor |
| Street, 1 verified with 8 confirmations | trust 1.5, P 30 | 70 | Good |
| Street, 1 verified, 60 days old | fresh 0.7, P 14, 86 capped | 84 | Good |
| Street, 1 verified, 120 days old | dropped | null | Not rated |
| Service road 50 m long, 1 verified | length floor 200 m, D 5, P 8 x 0.8 x 5 = 32 | 68 | Average |
| Street, unpaved, 1 verified | 100 - 20 - 20 | 60 | Average |
| Track, surface unknown, 1 verified | P 8 x 0.6 x 2.5 = 12, S 10 | 78 | Good |
| Street, 1 verified garbage only | G 5, 95 capped | 84 | Good |
| Street, 1 resolved pothole 10 days ago only | nothing open | 100 | Excellent |
| Street, no reports | | null | Not rated |

### 3.6 Reasons (2 or 3 shown, biggest penalty first)

| Code | When | EN | HI |
|---|---|---|---|
| `potholes` | potholes > 0 | `{n} pothole(s) in {len} m` (len rounded to 50 m) | `{len} मीटर में {n} गड्ढा/गड्ढे` |
| `unpaved` | surface unpaved | Unpaved road | कच्ची सड़क |
| `likelyUnpaved` | track, surface unknown | Track, likely unpaved | कच्चा रास्ता |
| `garbage` | garbage > 0 | Garbage on the road | सड़क पर कचरा |
| `strict` | potholes > 0 and k >= 1.5 | Main road, rated strictly (Highway, rated strictly) | मुख्य सड़क, सख़्ती से आँकी गई |
| `unverified` | any unverified pothole | `{n} not confirmed yet` | `{n} की पुष्टि बाकी` |
| `fixed` | resolved pothole in last 90 days | A pothole was fixed recently | हाल में गड्ढा ठीक हुआ |

Sort key: `potholes` = P, `unpaved`/`likelyUnpaved` = S, `garbage` = G, `strict` = P / 2, `unverified` = 1, `fixed` = 0.5. Join with ` · `.
Example: `2 potholes in 400 m · Unpaved road · 1 not confirmed yet`.
"Per km" is not shown to riders: "2 in 400 m" is easier to picture than "5 per km".

## 4. Files

All under `web-app/src/`.

```
lib/roads/roadQuality.ts        NEW  pure maths: tiers, segments, matching, score, band, ranking, stretch ahead
lib/roads/roadQuality.test.ts   NEW  section 9.1
lib/roads/roadText.ts           NEW  pure strings EN/HI: band names, reasons, legend, voice line
lib/roads/roadText.test.ts      NEW  section 9.2
utils/constants.ts              EDIT add ROAD_CONFIG
components/Map/roadLayers.ts    NEW  'road-ratings' source + 3 layers + day/night palettes
components/Map/mapStyle.ts      EDIT insert road layers under the road labels
hooks/useRoadRatings.ts         NEW  extract, match, score, cache, throttle, push to the map and store
store/roadRatingStore.ts        NEW  last rated segments in view (for the officer list and Drive Mode)
components/Map/NazarMap.tsx     EDIT call the hook, tap handling, toggle button, card, legend
components/Map/RoadRatingCard.tsx  NEW small card on tap
components/Map/RoadLegend.tsx      NEW one-line legend
components/Officer/WorstRoads.tsx  NEW ranked list, mounted in the officer home
services/api/reports.source.ts  EDIT mock only: put seeds on roads (section 8)
store/mapStore.ts               EDIT mock only: applyDemoSeedMoves()
hooks/useDriveAlerts.ts (or VOICE-SPEC planner)  EDIT P1: road-ahead line
```

**Coordination:** another workflow is editing `NazarMap.tsx`, `mapStyle.ts`, `hazardLayers.ts`, `DriveModeView.tsx` and `demoStore.ts` right now (uncommitted in the worktree on 3 Dec). Build the pure modules and tests first (they touch nothing shared), and only touch those files after that work is committed. Follow its conventions: selection is a GeoJSON property (like `hazardLayers.ts` does with `sel`), not feature-state, so it survives a day/night style swap.

### 4.1 Config (`utils/constants.ts`)

```ts
export const ROAD_CONFIG = {
  matchRadiusM: 18,
  tieBreakM: 3,
  maxReportAccuracyM: 50,
  chunkM: 400,
  minChunkM: 60,
  minLengthForDensityM: 200,
  maxAgeDays: 90,          // same as REPORT_CONFIG.autoResolveAfterDays
  fullWeightDays: 30,
  oldWeight: 0.4,
  unverifiedWeight: 0.5,
  extraPerConfirmation: 0.1,
  maxTrust: 1.5,
  potholePenalty: 8,       // per weighted pothole per km, times k
  potholeCap: 80,
  unpavedPenalty: 20,
  trackPenalty: 10,
  garbagePenalty: 5,
  garbageCap: 10,
  openIssueCap: 84,
  bandFloors: [85, 70, 50, 30] as const,   // Excellent, Good, Average, Poor; below = Very poor
  minExtractZoom: 14,      // tiles carry stable way ids only at z14
  minShowZoom: 12,         // hide the lines on the city overview: calmer map
  computeEveryMs: 1000,
  computeEveryMsLowEnd: 2500,
  driveComputeEveryMs: 5000,
  maxCachedSegments: 4000,
  demoSnapM: 300,
  ahead: { lookM: 2000, coneDeg: 40, minSpeedKmh: 15, minPotholes: 2, rearmM: 1000, rearmMs: 10 * 60_000 },
} as const;
```

Low-end device: `(navigator.hardwareConcurrency ?? 8) <= 4 || ((navigator as any).deviceMemory ?? 8) <= 2`.

## 5. Pure module (`lib/roads/roadQuality.ts`)

No DOM, no MapLibre import, no store import. Every function is testable in Node.

```ts
import type { Report, ReportStatus } from '../../types';
import { REPORT_CONFIG, ROAD_CONFIG as C } from '../../utils/constants';

export type LngLat = [number, number];                 // GeoJSON order
export type Band = 0 | 1 | 2 | 3 | 4;                   // 0 Excellent ... 4 Very poor
export type RoadClass = 'motorway' | 'trunk' | 'primary' | 'secondary' | 'tertiary' | 'minor' | 'service' | 'track';
export type Tier = 'highway' | 'main' | 'link' | 'street' | 'service' | 'track';
export type Surface = 'paved' | 'unpaved' | null;

export const RATED_CLASSES: readonly RoadClass[] =
  ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service', 'track'];

export const TIERS: Record<RoadClass, { tier: Tier; k: number }> = {
  motorway: { tier: 'highway', k: 1.8 }, trunk: { tier: 'highway', k: 1.8 },
  primary: { tier: 'main', k: 1.5 },     secondary: { tier: 'main', k: 1.5 },
  tertiary: { tier: 'link', k: 1.2 },    minor: { tier: 'street', k: 1.0 },
  service: { tier: 'service', k: 0.8 },  track: { tier: 'track', k: 0.6 },
};

export interface RoadPiece { wayId: number; cls: RoadClass; surface: Surface; coords: LngLat[] }
export interface Segment extends Omit<RoadPiece, 'coords'> {
  key: string; coords: LngLat[]; lengthM: number; mid: LngLat; bbox: [number, number, number, number];
}
export interface Evidence {
  id: string; kind: 'pothole' | 'garbage'; status: ReportStatus;
  confirmations: number; at: number; resolved: boolean; ward?: string;
}
export type ReasonCode = 'potholes' | 'unpaved' | 'likelyUnpaved' | 'garbage' | 'strict' | 'unverified' | 'fixed';
export interface Reason { code: ReasonCode; n?: number; lengthM?: number; tier?: Tier }
export interface Rating {
  score: number | null; band: Band | null; reasons: Reason[];
  potholes: number; confirmed: number; evidence: number; lastAt: number | null; ward: string | null;
}
export const NOT_RATED: Rating =
  { score: null, band: null, reasons: [], potholes: 0, confirmed: 0, evidence: 0, lastAt: null, ward: null };

const DAY = 86_400_000;
const M_LAT = 110_540, M_LNG = 111_320;

/** Metres east/north of origin o (flat local projection, < 0.5 % error at city scale). */
function xy(o: LngLat, q: LngLat): [number, number] {
  return [(q[0] - o[0]) * M_LNG * Math.cos((o[1] * Math.PI) / 180), (q[1] - o[1]) * M_LAT];
}
export const distM = (a: LngLat, b: LngLat) => Math.hypot(...xy(a, b));

export function lineLengthM(c: LngLat[]): number {
  let s = 0; for (let i = 1; i < c.length; i++) s += distM(c[i - 1], c[i]); return s;
}

/** Nearest point on a polyline and its distance in metres. */
export function nearestOnLine(p: LngLat, line: LngLat[]): { d: number; at: LngLat } {
  let d = Infinity, at = line[0];
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = xy(p, line[i - 1]), [bx, by] = xy(p, line[i]);
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
    const t = L2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L2)) : 0;
    const dd = Math.hypot(ax + t * dx, ay + t * dy);
    if (dd < d) {
      d = dd;
      at = [line[i - 1][0] + (line[i][0] - line[i - 1][0]) * t, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t];
    }
  }
  return { d, at };
}

/** Cut a line into chunks of at most maxM; a last chunk shorter than minM joins the previous one. */
export function chunkLine(coords: LngLat[], maxM = C.chunkM, minM = C.minChunkM): LngLat[][] {
  if (coords.length < 2) return [];
  const out: LngLat[][] = [];
  let cur: LngLat[] = [coords[0]], acc = 0;
  for (let i = 1; i < coords.length; i++) {
    let a = coords[i - 1]; const b = coords[i];
    let seg = distM(a, b);
    while (acc + seg > maxM) {
      const t = (maxM - acc) / seg;
      const cut: LngLat = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      cur.push(cut); out.push(cur);
      cur = [cut]; seg -= maxM - acc; a = cut; acc = 0;
    }
    cur.push(b); acc += seg;
  }
  if (cur.length > 1) {
    if (acc < minM && out.length) out[out.length - 1].push(...cur.slice(1));
    else out.push(cur);
  }
  return out;
}

export function piecesToSegments(pieces: RoadPiece[]): Segment[] {
  const seen = new Map<string, Segment>();
  for (const p of pieces) {
    for (const coords of chunkLine(p.coords)) {
      const lengthM = lineLengthM(coords);
      const mid = pointAlong(coords, lengthM / 2);
      const key = `${p.wayId}:${mid[1].toFixed(4)},${mid[0].toFixed(4)}`;
      if (!seen.has(key)) seen.set(key, { ...p, key, coords, lengthM, mid, bbox: bboxOf(coords) });
    }
  }
  return [...seen.values()];
}
// pointAlong(coords, m) and bboxOf(coords) are 10-line helpers; write them here.

/** Reports -> evidence per segment key. Each report goes to at most one segment. */
export function matchReports(reports: Report[], segs: Segment[], now: number): Map<string, Evidence[]> {
  const grid = buildGrid(segs);                       // Map<cellKey, Segment[]>, cell = 0.001 deg
  const out = new Map<string, Evidence[]>();
  for (const r of reports) {
    if (r.type === 'jam' || r.location.accuracy > C.maxReportAccuracyM) continue;
    if (now - r.timestamp > C.maxAgeDays * DAY) continue;
    const p: LngLat = [r.location.lng, r.location.lat];
    let best: Segment | null = null, bestD = Infinity;
    for (const s of nearCells(grid, p, C.matchRadiusM)) {
      const { d } = nearestOnLine(p, s.coords);
      if (d > C.matchRadiusM) continue;
      const tie = best !== null && Math.abs(d - bestD) <= C.tieBreakM;
      const better = !best || (!tie && d < bestD) ||
        (tie && (TIERS[s.cls].k > TIERS[best.cls].k || (TIERS[s.cls].k === TIERS[best.cls].k && s.key < best.key)));
      if (better) { best = s; bestD = d; }
    }
    if (!best) continue;
    const list = out.get(best.key) ?? [];
    list.push({ id: r.id, kind: r.type, status: r.status, confirmations: r.confirmations,
                at: r.timestamp, resolved: r.status === 'resolved', ward: r.ward });
    out.set(best.key, list);
  }
  return out;
}

export function weight(e: Evidence, now: number): number {
  const trust = e.status === 'unverified' ? C.unverifiedWeight
    : Math.min(C.maxTrust, 1 + C.extraPerConfirmation * Math.max(0, e.confirmations - REPORT_CONFIG.verificationThreshold));
  const age = (now - e.at) / DAY;
  const fresh = age <= C.fullWeightDays ? 1 : age >= C.maxAgeDays ? 0
    : 1 - (1 - C.oldWeight) * ((age - C.fullWeightDays) / (C.maxAgeDays - C.fullWeightDays));
  return trust * fresh;
}

export function bandFor(score: number): Band {
  const i = C.bandFloors.findIndex((f) => score >= f);
  return (i === -1 ? 4 : i) as Band;
}

export function rateSegment(seg: Pick<Segment, 'cls' | 'surface' | 'lengthM'>, ev: Evidence[], now: number): Rating {
  const live = ev.filter((e) => weight(e, now) > 0 || (e.resolved && now - e.at < C.maxAgeDays * DAY));
  const open = live.filter((e) => !e.resolved);
  const pot = open.filter((e) => e.kind === 'pothole');
  const gar = open.filter((e) => e.kind === 'garbage');
  const fixed = live.filter((e) => e.resolved && e.kind === 'pothole');
  if (!open.length && !fixed.length) return NOT_RATED;

  const { k, tier } = TIERS[seg.cls];
  const lenKm = Math.max(seg.lengthM, C.minLengthForDensityM) / 1000;
  const W = pot.reduce((s, e) => s + weight(e, now), 0);
  const P = Math.min(C.potholeCap, C.potholePenalty * k * (W / lenKm));
  const S = seg.surface === 'unpaved' ? C.unpavedPenalty : seg.cls === 'track' && !seg.surface ? C.trackPenalty : 0;
  const G = Math.min(C.garbageCap, C.garbagePenalty * gar.reduce((s, e) => s + weight(e, now), 0));
  let score = Math.round(Math.max(0, Math.min(100, 100 - P - S - G)));
  if (open.length) score = Math.min(score, C.openIssueCap);

  const unv = pot.filter((e) => e.status === 'unverified').length;
  const ranked: Array<[number, Reason]> = [];
  if (pot.length) ranked.push([P, { code: 'potholes', n: pot.length, lengthM: seg.lengthM }]);
  if (S) ranked.push([S, { code: seg.surface === 'unpaved' ? 'unpaved' : 'likelyUnpaved' }]);
  if (gar.length) ranked.push([G, { code: 'garbage', n: gar.length }]);
  if (pot.length && k >= 1.5) ranked.push([P / 2, { code: 'strict', tier }]);
  if (unv) ranked.push([1, { code: 'unverified', n: unv }]);
  if (fixed.length) ranked.push([0.5, { code: 'fixed' }]);
  ranked.sort((a, b) => b[0] - a[0]);

  return {
    score, band: bandFor(score), reasons: ranked.slice(0, 3).map(([, r]) => r),
    potholes: pot.length, confirmed: pot.length - unv, evidence: live.length,
    lastAt: Math.max(...live.map((e) => e.at)), ward: mostCommon(live.map((e) => e.ward)),
  };
}

/** Cache signature: changes when evidence changes, or once a day (freshness). */
export const ratingSig = (ev: Evidence[], now: number) =>
  `${Math.floor(now / DAY)}|` + ev.map((e) => `${e.id}:${e.status}:${e.confirmations}`).sort().join(',');

export interface RatedSegment {
  key: string; wayId: number; cls: RoadClass; name: string | null; nameHi: string | null;
  mid: LngLat; coords: LngLat[]; lengthM: number; rating: Rating & { score: number; band: Band };
}

/** Worst first, one row per way (its worst segment), Not rated excluded. */
export function rankWorst(rated: RatedSegment[], limit = 10): RatedSegment[] {
  const byWay = new Map<number, RatedSegment>();
  for (const s of rated) {
    const cur = byWay.get(s.wayId);
    if (!cur || s.rating.score < cur.rating.score) byWay.set(s.wayId, s);
  }
  return [...byWay.values()]
    .sort((a, b) => a.rating.score - b.rating.score || b.rating.potholes - a.rating.potholes || b.lengthM - a.lengthM)
    .slice(0, limit);
}

/** Nearest road name for a segment, from 'transportation_name' lines of the same class within 30 m. */
export function nearestName(
  mid: LngLat, cls: RoadClass,
  names: Array<{ cls: string; coords: LngLat[]; name: string | null; nameHi: string | null }>
): { name: string | null; nameHi: string | null } { /* loop + nearestOnLine, same class first, 30 m cap */ }

/** P1. Rated stretch ahead on the road the rider is on. */
export function stretchAhead(
  pos: LngLat, headingDeg: number, current: { wayId: number; name: string | null },
  rated: RatedSegment[], cfg = C.ahead
): { band: Band; potholes: number; distM: number } | null {
  const ahead = rated.filter((s) =>
    (s.wayId === current.wayId || (current.name !== null && s.name === current.name)) &&
    distM(pos, s.mid) <= cfg.lookM &&
    angleDiff(bearingDeg(pos, s.mid), headingDeg) <= cfg.coneDeg);
  const potholes = ahead.reduce((n, s) => n + s.rating.potholes, 0);
  if (!ahead.length || potholes < cfg.minPotholes) return null;
  const len = ahead.reduce((m, s) => m + s.lengthM, 0);
  const band = bandFor(Math.round(ahead.reduce((m, s) => m + s.rating.score * s.lengthM, 0) / len));
  if (band < 3) return null;                                  // only Poor and Very poor speak
  const far = Math.max(...ahead.map((s) => distM(pos, s.mid) + s.lengthM / 2));
  return { band, potholes, distM: Math.min(cfg.lookM, Math.ceil(far / 500) * 500) };
}
```

`toPieces` (converting MapLibre features) lives in the hook, not here, so this module never imports MapLibre:

```ts
// in useRoadRatings.ts
function toPieces(feats: MapGeoJSONFeature[], nearReports: (bbox: Bbox) => boolean): RoadPiece[] {
  const out: RoadPiece[] = [];
  for (const f of feats) {
    if (typeof f.id !== 'number') continue;
    const cls = f.properties.class as RoadClass;
    const surface = f.properties.surface === 'unpaved' ? 'unpaved' : f.properties.surface === 'paved' ? 'paved' : null;
    const lines = f.geometry.type === 'LineString' ? [f.geometry.coordinates]
      : f.geometry.type === 'MultiLineString' ? f.geometry.coordinates : [];
    for (const coords of lines) {
      if (!nearReports(bboxOf(coords as LngLat[]))) continue;   // the big saving: skip roads with no report near
      out.push({ wayId: f.id, cls, surface, coords: coords as LngLat[] });
    }
  }
  return out;
}
```

## 6. Strings (`lib/roads/roadText.ts`)

```ts
export type Lang = 'en' | 'hi';
export const BAND_NAMES: Record<Lang, [string, string, string, string, string]> = {
  en: ['Excellent', 'Good', 'Average', 'Poor', 'Very poor'],
  hi: ['बहुत अच्छी', 'अच्छी', 'ठीक-ठाक', 'खराब', 'बहुत खराब'],
};
export const NOT_RATED_TEXT = { en: 'Not rated', hi: 'रेटिंग नहीं' };
export const NO_REPORTS_TEXT = { en: 'No reports in the last 90 days', hi: 'पिछले 90 दिनों में कोई रिपोर्ट नहीं' };
export const TIER_LABEL: Record<Lang, Record<Tier, string>> = { /* section 3.1 */ };

export function reasonText(r: Reason, lang: Lang): string;    // section 3.6 table
export function reasonsLine(rs: Reason[], lang: Lang): string; // joined with ' · '
export function roadTitle(name: string | null, nameHi: string | null, tier: Tier, lang: Lang): string;
//   named: name (hi: nameHi ?? name). Unnamed: 'Unnamed street' / 'बिना नाम की गली'
export function updatedText(lastAt: number, now: number, lang: Lang): string;
//   'Last report today' / '2 days ago'; 'आख़िरी रिपोर्ट आज' / '2 दिन पहले'
export function roadAheadLine(s: { band: Band; potholes: number; distM: number }, lang: Lang, variant: 0 | 1): string;
```

Voice line (P1). Follows VOICE-SPEC rules: at most 14 English words, no banned words, Devanagari Hindi, digits, one gentle action at most.

| Band | # | EN | HI |
|---|---|---|---|
| Poor | 0 | Poor road ahead. {n} potholes in the next {dist}. | आगे सड़क खराब है। अगले {dist} में {n} गड्ढे हैं। |
| Poor | 1 | Road gets rough ahead. {n} potholes in the next {dist}. | आगे खराब सड़क है, {dist} में {n} गड्ढे। |
| Very poor | 0 | Very poor road ahead. {n} potholes in the next {dist}. Go easy. | आगे सड़क बहुत खराब है। अगले {dist} में {n} गड्ढे हैं। आराम से चलिए। |
| Very poor | 1 | Very rough road ahead, {n} potholes within {dist}. Go easy. | आगे सड़क बहुत खराब है, {dist} में {n} गड्ढे। आराम से चलिए। |

`{dist}`: 500 → `500 metres` / `500 मीटर`; 1000 → `1 kilometre` / `1 किलोमीटर`; 1500 → `1.5 kilometres` / `डेढ़ किलोमीटर` (Hindi TTS reads "1.5" as "एक दशमलव पाँच", so spell it); 2000 → `2 kilometres` / `2 किलोमीटर`.

The line says "potholes in the next 2 km", never "the next 2 km is rated poor": ratings exist only where reports exist, and the gaps between them are unrated. Saying the whole stretch is poor would be a false claim (VOICE-SPEC rule 4).

## 7. Map, card, legend, officer list, Drive Mode

### 7.1 Layers (`components/Map/roadLayers.ts`)

```ts
import type { GeoJSONSourceSpecification, LayerSpecification, ExpressionSpecification } from 'maplibre-gl';
import type { MapTheme } from './mapStyle';

// Blue (good) to rust (bad), muted. Blue vs orange stays apart for red-green colour blindness;
// width grows with badness so bands also differ in greyscale.
export const ROAD_PALETTE: Record<MapTheme, [string, string, string, string, string]> = {
  day:   ['#4e86a3', '#93b5c6', '#b59a5f', '#d4884a', '#9a4519'],
  night: ['#6d9cb3', '#4a6b7c', '#9d8c66', '#d68650', '#f0a674'],   // on dark, worse = brighter
};

export const roadSource = (): Record<string, GeoJSONSourceSpecification> => ({
  'road-ratings': { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
});

export function roadLayers(theme: MapTheme): LayerSpecification[] {
  const p = ROAD_PALETTE[theme];
  const color: ExpressionSpecification = ['match', ['get', 'b'], 0, p[0], 1, p[1], 2, p[2], 3, p[3], p[4]];
  // zoom must be the top-level interpolate input, so the outline gets its own ramp (+4 px)
  const width = (add: number): ExpressionSpecification => ['interpolate', ['linear'], ['zoom'],
    12, ['+', 1 + add, ['*', 0.5, ['get', 'b']]],    // 1 to 3 px
    16, ['+', 2.5 + add, ['*', 1.25, ['get', 'b']]]]; // 2.5 to 7.5 px
  return [
    { id: 'rr-sel', type: 'line', source: 'road-ratings', minzoom: 12, filter: ['==', ['get', 'sel'], 1],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': theme === 'night' ? '#fafafa' : '#18181b', 'line-width': width(4) } },
    { id: 'rr-line', type: 'line', source: 'road-ratings', minzoom: 12,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': color, 'line-width': width(0),
               'line-opacity': ['match', ['get', 'b'], 0, 0.55, 1, 0.55, 0.9] } },
    { id: 'rr-hit', type: 'line', source: 'road-ratings', minzoom: 12,
      paint: { 'line-width': 18, 'line-opacity': 0 } },              // 44 px-ish touch target along the line
  ];
}
```

`mapStyle.ts`: `withNazarLayers(style, theme)` adds `...roadSource()` to sources and inserts `roadLayers(theme)` **before the first layer whose `source-layer` is `transportation_name`** (road labels stay on top and readable), falling back to before the first `symbol` layer. Hazard layers stay appended at the very top, as today. `loadStyle(theme)` already knows the theme; pass it through.

Feature props pushed into `road-ratings`: `{ k: key, b: band, sel: 0 | 1 }`, LineString geometry from `segment.coords`. Only rated segments are pushed. Not rated roads keep the base map look: no colour at all.

### 7.2 Hook (`hooks/useRoadRatings.ts`)

```ts
export function useRoadRatings(mapRef: RefObject<MapRef>, opts: { enabled: boolean; drive: boolean; selectedKey: string | null }): void
```

What it does, in order, at most once per `computeEveryMs` (trailing throttle; 2500 ms on low-end; 5000 ms in Drive Mode):
1. `reportsInView` = store reports inside the map bounds grown by 10 %. If none, push an empty collection and stop.
2. If `map.getZoom() >= 14` and `map.isSourceLoaded('openmaptiles')`: `map.querySourceFeatures('openmaptiles', { sourceLayer: 'transportation', filter: ['in', ['get', 'class'], ['literal', RATED_CLASSES]] })`, then `toPieces` keeping only lines whose bbox (grown by 20 m) touches a report cell, then `piecesToSegments`, then add to `segCache` (a `Map`, oldest entries deleted past 4000).
3. Below zoom 14: skip step 2, reuse `segCache` (ratings stay on screen when zooming out).
4. `matchReports(reportsInView, segmentsInView, now)`.
5. For each segment with evidence: reuse `rateCache.get(key)` when `ratingSig` is unchanged, else `rateSegment`.
6. Names for newly rated segments only: one `querySourceFeatures(..., { sourceLayer: 'transportation_name' })`, `nearestName`, stored on the cache entry.
7. `setData` on `road-ratings` (same `pushed` WeakMap guard as hazards), and `useRoadRatingStore.getState().set(rated, Date.now())`.
8. In `DEBUG` mode: `console.debug('[roads] %d feats, %d segs, %d rated, %s ms', ...)`.

Triggers: map `idle` event, `sourcedata` for `openmaptiles` with `e.isSourceLoaded`, `reports` change, `enabled` change, `selectedKey` change (push only, no recompute), and style swap (`onStyleData` already calls `push`; include `road-ratings` in it). Run the work inside `requestIdleCallback` when it exists (`setTimeout(fn, 0)` otherwise). No Web Worker: `querySourceFeatures` is main thread anyway, and the filtered work is small.

Why this is cheap: step 2 drops every road with no report within about 20 m before any chunking, so a screen with 2,000 road pieces and 30 reports chunks maybe 30 to 60 pieces. The only fixed cost is `querySourceFeatures`, which runs at most once a second, never during a gesture (we wait for `idle`).

### 7.3 Toggle, legend, card (browse mode)

**Toggle:** one more 44 px button in the existing map control column (after the theme button), lucide `Route` icon, `aria-pressed`, label "Road ratings on/off". Default on. Persisted in `localStorage` key `nazar.roadRatings` inside try/catch. Off = `setLayoutProperty(id, 'visibility', 'none')` on the three `rr-*` layers and no compute.

**Legend (`RoadLegend.tsx`):** shown only when ratings are on **and** at least one rated segment is in view. One line, no box shadow, no title:

```
━ Excellent  ━ Good  ━ Average  ━ Poor  ━ Very poor
```
- Each swatch is a 14 x 4 px rounded bar in the band colour (same width ramp as the map, so it reads in greyscale). Text `text-[11px] text-zinc-600` (night `text-zinc-300`), background `bg-white/85` (night `bg-zinc-900/80`), `rounded-full px-2 py-1`.
- Phone under 380 px: only the two end labels (`Excellent ━ ━ ━ ━ ━ Very poor`).
- Position: just above the attribution pill area, never covering the dock, the SOS button or the controls. Desktop: bottom-left of the map area, right of the 380 px side panel.

**Tap:** add `'rr-hit'` to `interactiveLayerIds` **after** the hazard ids. In `onClick`, hazards win: if any feature in `e.features` is `hz-hit` or `hz-cluster`, handle it as today and close the road card. Else if it is `rr-hit`, set `selectedRoadKey` (local `useState` in `NazarMap`, not the store) and close the report sheet. Else (P0, cheap): `map.queryRenderedFeatures(e.point, { layers: baseRoadLayerIds })` (ids of style layers whose `source-layer` is `transportation` and type `line`, computed once per style load). If it hits a rated class, show the card in Not rated state. Tap on empty map: close the card. Pan: card stays; Esc closes.

**Card (`RoadRatingCard.tsx`):** plain, small, one surface colour.

```
Durgakund Road                          ✕
Main road
━━━ Poor · 42 / 100
2 potholes in 400 m · Main road, rated strictly · 1 not confirmed yet
Last report 2 days ago · Based on 3 reports
```

Not rated variant:
```
Unnamed street                          ✕
Street
Not rated
No reports in the last 90 days
```

- `role="dialog"`, `aria-label` = title + band word. Close button 44 px.
- Phone: fixed above the bottom dock, `left-4 right-4`, max height 160 px. Desktop: 360 px wide, bottom-left of the map area right of the side panel.
- Colours: `bg-white text-zinc-900 ring-1 ring-zinc-200` (night `bg-zinc-900 text-zinc-100 ring-white/10`). The only colour is the band bar. No icons, no badges, no shadows beyond `shadow-sm`, no animation beyond the existing sheet fade (`motion-reduce:` none).
- Opening the card sets `sel: 1` on that segment's feature (outline layer).

### 7.4 Officer / municipal: "Worst roads" (`components/Officer/WorstRoads.tsx`)

Mounted at the top of the officer home (today `OfficerView.tsx`; after UX-FLOW 4.4 it is the officer Home). Reads `useRoadRatingStore` (the last map view the device computed, so the label says so).

```
Worst roads in your last map view · updated 10:42
1  Durgakund Road · Main road · Ward 23        Very poor · 18
   4 potholes in 400 m · 3 confirmed            [Open route]
2  ...
```

- `rankWorst(rated, 10)`: one row per road, worst first; Not rated never appears.
- Row text uses the same `reasonsLine`. Ward = most common `ward` among the matched reports (seeds carry `Ward N`).
- "Open route": `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}` on the segment midpoint (same keyless pattern UX-FLOW 4.4 uses for jams), `target="_blank" rel="noopener"`.
- Empty state: "Open the map and pan to an area to rank its roads." No list skeletons, no charts.
- P1: "Copy list" button that copies a plain-text table (rank, road, ward, band, score, potholes, lat/lng) for a WhatsApp message to the ward engineer.

### 7.5 Drive Mode (P1, 30 min)

- The `rr-line` layer shows on the drive map as well (no legend, no card, no taps while riding).
- Road-ahead line: on each planner tick at speed >= 15 km/h with a known heading, `map.queryRenderedFeatures(map.project(userLngLat), { layers: baseRoadLayerIds })` gives the current way id (drive zoom is 15 to 17, so ids are the z14 ones). Then `stretchAhead(...)`. If it returns a stretch:
  - speak `roadAheadLine` through the VOICE-SPEC planner as a **low-priority** line: only when the planner is IDLE, no hazard candidate is inside the alert window, not `busy`/brief mode, not within 60 s of `roughStretch`, SOS not active. No chime, `calm` tone. It counts toward the 6 s cooldown.
  - once per way id per ride; re-armed only after 1 km and 10 minutes (same idea as VOICE-SPEC rule 5).
  - Good, Average and Excellent are never spoken (VOICE-SPEC rule 7: silence is calm).
- Optional text: one small line under the Drive status strip, same words as the voice line, shown for 8 s. No colour other than the band bar.

## 8. Demo data on roads (mock mode only, P0, 20 min)

Without this the demo shows no ratings (section 2.3).

- `MockReportsDataSource.placeSeedsOnRoads(moves: Array<{ id: string; lat: number; lng: number }>, extras: Report[])`: updates the `seed-*` locations, adds the extras, persists state like `seed()` does, emits the normal change event. Only exists on the mock source; `HttpReportsDataSource` has no such method, and the hook checks `DATA_SOURCE === 'mock'` before calling it.
- In `useRoadRatings` (mock only, once per seed): for each `seed-*` report farther than 18 m from every road piece, find the nearest point on a rated-class road piece within 300 m (`nearestOnLine`), and move it there. Seeds with no road within 300 m stay where they are (they never get rated; correct).
- Clusters, so every band shows up: for every third pothole seed that was snapped (deterministic: `hashString(seed.id) % 3 === 0`), add 1 to 4 sibling potholes (count from the same hash) at 60 m steps along the same piece, ids `${seed.id}-s1..s4`, same status rules as `seed()` (`confirmations` from the hash, `verified` when >= 3), `description: 'Demo data'`.
- Clearly demo: these ids start with `seed-`, and UX-FLOW 4.4's "Reset demo data" clears them with the rest of the mock state.
- Live demo moment: in Drive Mode, press "Simulate bump" 2 to 4 times on one street. The bump logs or confirms potholes at the rider's position, so the street goes from no colour to Good, then Average, then Poor within one compute cycle (5 s in drive).

## 9. Tests

Vitest, no DOM. Use a fixed `now = Date.UTC(2026, 11, 3)` (lp-rules-tests-ci: pinned clocks). Build lines with a helper `eastLine(lat, lng, metres)` that returns a straight east-going `LngLat[]`.

### 9.1 `lib/roads/roadQuality.test.ts`

Geometry
1. `distM` of 0.001 deg latitude is 110.5 m within 0.5 m.
2. `nearestOnLine`: a point 10 m north of the middle of a 400 m east line gives `d` within 0.5 m of 10 and `at` on the line.
3. `chunkLine` of a 1,000 m line gives lengths [400, 400, 200] (each within 1 m); 830 m gives [400, 430] (30 m stub merged); 50 m gives [50]; 1 point gives [].
4. `piecesToSegments` with the same piece twice returns one segment per chunk (dedupe by key); keys start with the way id.

Matching
5. Report 10 m from street A and 30 m from street B goes to A.
6. Report 25 m from every line is unmatched.
7. Report 6 m from a primary and 5 m from a minor (within 3 m tie) goes to the primary.
8. Report within 18 m of two overlapping duplicate chunks (tile overlap) appears in exactly one evidence list.
9. `jam` reports, reports with accuracy 60 m, and reports 120 days old are ignored.

Scoring (exact numbers from the table in 3.5)
10. `bandFor`: 100, 85 -> 0; 84, 70 -> 1; 69, 50 -> 2; 49, 30 -> 3; 29, 0 -> 4.
11. No evidence -> `NOT_RATED` (`score: null`, `band: null`).
12. Street 400 m, 1 verified (3 conf.) -> 80, band 1; first reason `potholes` with `n: 1`.
13. Same, unverified -> 84 (capped), band 1; reasons include `unverified`.
14. Main road 1 verified -> 70; highway 1 verified -> 64 (band 2) and reasons include `strict`. Same evidence, bigger road, lower score.
15. Street with 2 / 3 / 4 / 5 verified -> 60 / 40 / 20 / 20.
16. 8 confirmations -> 70 (trust capped at 1.5).
17. 60 days old verified -> 84; 120 days old -> Not rated.
18. Service road 50 m, 1 verified -> 68 (length floor).
19. Unpaved street, 1 verified -> 60, reasons include `unpaved`; track with unknown surface, 1 verified -> 78, reasons include `likelyUnpaved`.
20. Garbage only -> 84; resolved pothole 10 days ago only -> 100, band 0, reason `fixed`.
21. Unpaved surface with no reports -> Not rated (surface alone never rates).
22. `ratingSig` is the same for the same evidence in a different order, and changes when `confirmations` changes or the day changes.

Ranking and ahead
23. `rankWorst`: three ways with scores 70, 20, 45 -> order 20, 45, 70; two segments of one way keep only the worse; ties broken by more potholes; `limit` respected.
24. `stretchAhead`: rider at the west end of a street heading 90 deg, two rated segments ahead (scores 40 and 20, 2 potholes each) -> band 3 or 4, `potholes` 4, `distM` a multiple of 500 and at most 2,000. Heading 270 -> null. One pothole only -> null. Average stretch -> null. Different way id and different name -> null.

Performance smoke (guard, generous)
25. 3,000 synthetic pieces + 300 reports: `piecesToSegments` + `matchReports` + rating all segments with evidence runs under 200 ms in Node (log the time; real target in the browser is section 10 check 9).

### 9.2 `lib/roads/roadText.test.ts`

1. Five EN and five HI band names, in order; `NOT_RATED_TEXT` both languages.
2. `reasonText({ code: 'potholes', n: 2, lengthM: 412 }, 'en')` = `2 potholes in 400 m`; `n: 1` = `1 pothole in 400 m`; HI = `400 मीटर में 2 गड्ढे` / `400 मीटर में 1 गड्ढा`.
3. `reasonsLine` joins with ` · ` and keeps the given order.
4. `roadTitle(null, null, 'street', 'en')` = `Unnamed street`; with `nameHi` null in HI falls back to `name`.
5. `roadAheadLine`: Poor, 4 potholes, 1,500 m: EN `Poor road ahead. 4 potholes in the next 1.5 kilometres.`; HI contains `डेढ़ किलोमीटर` and `4 गड्ढे`.
6. Every EN voice variant has at most 14 words; no line contains `!`, `warning`, `danger`, `alert`, `attention`, `caution`, `immediately`, `urgent` (reuse the VOICE-SPEC banned list if `src/voice` exists, else a local copy).

## 10. Acceptance checks (builder runs all, in order)

In `web-app/`:
1. `npm run type-check` and `npm run lint` pass with zero warnings.
2. `npx vitest run` passes, including the two new files; the four pre-existing suites still pass.
3. `npm run build` passes; the entry chunk grows by less than 8 KB gzip versus the previous build (the road code that touches MapLibre is inside the lazy map chunk; the pure module is small).
4. `grep -rn "api_key\|apikey\|access_token\|key=" src/lib/roads src/components/Map/roadLayers.ts src/hooks/useRoadRatings.ts` finds nothing.

Browser (`npm run dev`, Chrome devtools, location override Godowlia 25.3109, 83.0107, demo data reset):
5. Browse at zoom 15: some roads near pins carry a coloured line; roads with no reports look exactly like the base map. At least 3 different bands are visible somewhere within 2 km (seeds on roads + clusters, section 8).
6. Tap a coloured road: the card shows name (or "Unnamed ..."), tier, band word + score, 2 or 3 reasons, "Last report ...", "Based on N reports"; the segment gets an outline. Tap a plain road: "Not rated · No reports in the last 90 days". Tap a pin on top of a coloured road: the report sheet opens, not the road card.
7. Zoom out to 13: lines stay. Zoom to 11: lines hide. Zoom back to 15: same colours, no flicker loop (watch the `[roads]` debug line: one compute per settle, not continuous).
8. Theme day -> night -> auto: lines, legend and card switch palettes, no reload, selection outline kept.
9. Speed: devtools Performance, CPU 4x slowdown, phone 375 x 812, pan around Varanasi for 20 s. No long task over 50 ms comes from `useRoadRatings` (look for `querySourceFeatures` / `matchReports` in the flame chart). With DEBUG on, the logged compute time median is under 15 ms on the laptop without throttling.
10. Colour check: devtools Rendering, "Emulate vision deficiencies": protanopia, deuteranopia, achromatopsia. In each, Very poor and Poor are still told apart from Good and Excellent (by colour or width), and the legend words match. Check on a white `minor` road and a yellow `primary` road in day style, and in night style.
11. Toggle "Road ratings" off: lines and legend vanish, the debug compute line stops; reload: still off. On again: back.
12. Officer mode (code from UX-FLOW 4.4) after viewing the map: "Worst roads" lists up to 10 roads worst first, each with ward, band, reasons and a working "Open route" link. Fresh device with no map view: the empty-state line shows.
13. Drive Mode, "Simulate bump" three times on one street (or the demo ride): within 5 s of each bump the street's line changes (Not rated -> Good -> Average -> Poor at 400 m). (P1) With a Poor stretch ahead and 2+ potholes, the calm line plays once, never over a hazard line, and not again on the same road within 10 min.
14. Offline (devtools): already computed lines stay; new areas show none until tiles load; no console error loop.
15. Phone 360 x 640 (old Android size): legend shows only end labels, card fits above the dock, no horizontal scroll, SOS reachable.

## 11. Build order and time

| # | Step | Min | Pri |
|---|---|---|---|
| 1 | `ROAD_CONFIG` + `roadQuality.ts` + tests 9.1 (1 to 25) | 60 | P0 |
| 2 | `roadText.ts` + tests 9.2 | 15 | P0 |
| 3 | `roadLayers.ts` + `mapStyle.ts` insert under labels | 20 | P0 |
| 4 | `useRoadRatings.ts` + `roadRatingStore.ts` | 40 | P0 |
| 5 | Toggle, legend, tap handling, card in `NazarMap.tsx` | 30 | P0 |
| 6 | Demo seeds on roads + clusters (section 8) | 20 | P0 |
| 7 | Officer "Worst roads" | 15 | P0 |
| 8 | Drive Mode line + text (section 7.5) | 30 | P1 |
| | **P0 total** | **3 h 20** (P0 + P1 = 3 h 50) | |

Steps 1 and 2 touch no shared file and can start now. Steps 3 to 5 and 8 wait for the map workflow's commit (section 4, coordination).

## 12. Risks and open items

| # | Item | Mitigation or who decides |
|---|---|---|
| 1 | "Size" is OSM class, not measured width; `minor` mixes lanes and residential streets | Say "road class" in copy and pitch. Never claim width or lanes |
| 2 | Surface is untagged on most Indian roads (about half in Delhi CP, under a fifth in Varanasi and Mumbai) | Missing = no penalty. The score leans on rider reports, which is the product's point anyway |
| 3 | Feature ids are stable only at z14 | Extract at zoom 14+ only; cache keeps ratings when zoomed out |
| 4 | No severity or last-confirmed field in `Report` | Confirmations above 3 stand in for severity; `timestamp` stands in for last confirmed. Add `lastConfirmedAt` later (one line) |
| 5 | Ratings are computed per device from shared reports | Same reports + same tiles give the same result on every device (pure, deterministic). A server-side ward report can reuse `roadQuality.ts` later (P2) |
| 6 | Excellent needs evidence (a fixed pothole), so it will be rare at first | Correct and honest. P2: count clean Drive Mode passes (no bump at 15+ km/h) as positive evidence |
| 7 | Thresholds (8 per pothole/km, k values, band floors) are a first guess | All in `ROAD_CONFIG`; tune after real data. The test table in 3.5 shows the effect of any change |
| 8 | Another workflow is editing the map files now | Pure modules first; map edits after their commit |
| 9 | Officer list depends on the officer's last map view | Label says "in your last map view". P2: compute per ward on a server |
| 10 | Owner said "too much colour" | This feature adds only the 5 muted band colours, faint for good roads, nothing for unrated roads, no icons. The wider palette cleanup is UX-FLOW-SPEC 4.4 and the taste pass, not this spec |

Not in this spec on purpose: server-side scoring, waterlogging reports, lane or width data, route planning around bad roads, historical trends per road. All post-hackathon.
