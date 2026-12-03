// Voice planner: which hazard to speak, when, and in what words.
// Pure functions, no DOM; all timing is passed in. Source: VOICE-SPEC.md, sections 4 and 6.3.

import type { Coordinates, ReportType } from '../types';
import { VOICE_CONFIG } from '../utils/constants';
import { calculateDistance } from '../utils/geo';
import {
  ACTION,
  BRIEF,
  BRIEF_GROUP,
  BRIEF_MIXED,
  GROUP,
  HAZARD,
  MIXED,
  PLURAL,
  REPEAT,
  SIDE,
  SIDE_BRIEF,
  SYSTEM,
  countWord,
  groupSide,
  groupSideBrief,
  joinList,
  listItem,
  pickIndex,
  spokenDistance,
  type Lang,
  type Side,
} from './lines';
import { computeTone, type Tone } from './tone';

export interface Candidate {
  id: string;
  type: ReportType;
  /** Metres from the rider. */
  distance: number;
  side: Side;
  confirmations: number;
}

export interface PlannerState {
  /** No-repeat memory: report id → when and where it was spoken. */
  spokenAt: Map<string, { at: number; pos: Coordinates }>;
  /** Timestamps of hazard lines (busy detection). */
  history: number[];
  /** The rough-stretch line plays once per ride. */
  busyAnnounced: boolean;
  /** No hazard line before this time. Infinity while a line is playing. */
  cooldownUntil: number;
}

export interface Plan {
  ids: string[];
  /** Line in the requested language. */
  text: string;
  /** English twin, used when the phone has no Hindi voice. */
  textEn: string;
  lang: Lang;
  tone: Tone;
  chime: boolean;
  /** Nearest member: drives the on-screen card and the map halo. */
  nearest: Candidate;
  /** True when this line starts with the one-off rough-stretch line. */
  roughStretch: boolean;
}

export interface PlanInput {
  now: number;
  pos: Coordinates;
  speedKmh: number;
  lang: Lang;
  raining: boolean;
  candidates: Candidate[];
  /** How many earlier rides already spoke this report. */
  seenRides: (id: string) => number;
  hour: number;
  rng?: () => number;
}

export function createPlannerState(): PlannerState {
  return { spokenAt: new Map(), history: [], busyAnnounced: false, cooldownUntil: 0 };
}

/** Speak ~8 s ahead: clamp(speed × lead, 90 m, 150 m). Up to 40 km/h = 90 m, 60 km/h = 133 m. */
export function alertWindow(speedKmh: number): number {
  const c = VOICE_CONFIG;
  return Math.min(c.maxAlertM, Math.max(c.minAlertM, (speedKmh / 3.6) * c.leadSeconds));
}

/** Nearest eligible hazard plus anything within mergeGapM of the one before it. Jams speak alone. */
export function pickGroup(candidates: Candidate[], speedKmh: number): Candidate[] {
  const c = VOICE_CONFIG;
  const win = alertWindow(speedKmh);
  const sorted = candidates.filter((x) => x.distance >= c.tooCloseM).sort((a, b) => a.distance - b.distance);
  const head = sorted.find((x) => x.distance <= (x.type === 'jam' ? c.jamAlertM : win));
  if (!head) return [];
  if (head.type === 'jam') return [head];
  const group = [head];
  for (const next of sorted.slice(sorted.indexOf(head) + 1)) {
    if (next.type === 'jam') continue;
    const last = group[group.length - 1];
    if (next.distance - last.distance > c.mergeGapM || next.distance > c.maxAlertM) break;
    group.push(next);
  }
  return group;
}

interface Picks {
  line: number;
  action: number;
}

function hazardText(
  lang: Lang,
  group: Candidate[],
  tone: Tone,
  repeat: boolean,
  roughStretch: boolean,
  picks: Picks
): string {
  const head = group[0];
  const d = spokenDistance(head.distance, lang);
  const brief = tone.level === 'brief';
  const types = [...new Set(group.map((g) => g.type))];
  let line: string;

  if (group.length === 1) {
    if (brief) line = BRIEF[lang][head.type](SIDE_BRIEF[lang][head.side]);
    else {
      const bank = repeat ? REPEAT : HAZARD;
      line = bank[lang][head.type][picks.line](d, SIDE[lang][head.side]);
    }
  } else if (types.length === 1) {
    const n = countWord(group.length, lang);
    const noun = PLURAL[lang][head.type];
    if (brief)
      line = BRIEF_GROUP[lang](
        n,
        noun,
        groupSideBrief(
          group.map((g) => g.side),
          lang
        )
      );
    else {
      const span = spokenDistance(group[group.length - 1].distance, lang);
      line = GROUP[lang][picks.line]({
        n,
        noun,
        group: groupSide(
          group.map((g) => g.side),
          lang
        ),
        span,
      });
    }
  } else {
    const items = types.map((t) => listItem(t, group.filter((g) => g.type === t).length, lang));
    const list = joinList(items, lang);
    if (brief) line = BRIEF_MIXED[lang](list);
    else
      line = MIXED[lang][picks.line]({ list, span: spokenDistance(group[group.length - 1].distance, lang) });
  }

  const parts = [line];
  if (roughStretch) parts.unshift(SYSTEM[lang].roughStretch);
  if (tone.action && ACTION[lang][tone.action].length) parts.push(ACTION[lang][tone.action][picks.action]);
  return parts.join(' ');
}

/**
 * Plan the next hazard line, or null for silence. Mutates only the re-arm memory
 * (spoken ids that are now far enough away and old enough are forgotten).
 */
export function plan(state: PlannerState, input: PlanInput): Plan | null {
  const c = VOICE_CONFIG;
  const { now, pos, rng } = input;

  // 1. Re-arm: a spoken id may speak again only once we are 300 m away AND 10 min have passed.
  for (const [id, e] of state.spokenAt) {
    if (now - e.at >= c.rearmAfterMs && calculateDistance(pos, e.pos) >= c.rearmAfterM) {
      state.spokenAt.delete(id);
    }
  }

  // 2. Cooldown (or a line still playing): the caller re-plans when it ends.
  if (now < state.cooldownUntil) return null;

  // 3. Group the nearest unspoken hazards.
  const fresh = input.candidates.filter((x) => !state.spokenAt.has(x.id));
  const group = pickGroup(fresh, input.speedKmh);
  if (group.length === 0) return null;
  const head = group[0];

  // 4. Tone.
  const recentLines = state.history.filter((t) => now - t < c.busyWindowMs).length;
  const repeat = group.length === 1 && input.seenRides(head.id) >= c.repeatRides;
  const toneFor = (lang: Lang) =>
    computeTone(
      {
        speedKmh: input.speedKmh,
        confirmations: Math.max(...group.map((g) => g.confirmations)),
        repeat,
        type: head.type,
        hour: input.hour,
        raining: input.raining,
        recentLines,
      },
      lang
    );
  const tone = toneFor(input.lang);
  const roughStretch = tone.level === 'brief' && !state.busyAnnounced;

  // 5. Phrasing: pick once, so the English twin matches the Hindi line.
  const types = new Set(group.map((g) => g.type));
  const lineKey =
    group.length === 1
      ? `${repeat ? 'repeat' : 'hazard'}:${head.type}`
      : types.size === 1
        ? `group:${head.type}`
        : 'mixed';
  const lineCount =
    group.length === 1
      ? (repeat ? REPEAT : HAZARD).en[head.type].length
      : types.size === 1
        ? group.length === 2
          ? GROUP.en.length
          : GROUP.en.length - 1
        : MIXED.en.length;
  const picks: Picks = {
    line: tone.level === 'brief' ? 0 : pickIndex(lineKey, lineCount, rng),
    action: tone.action ? pickIndex(`action:${tone.action}`, ACTION.en[tone.action].length, rng) : 0,
  };

  return {
    ids: group.map((g) => g.id),
    text: hazardText(input.lang, group, tone, repeat, roughStretch, picks),
    textEn: hazardText('en', group, tone, repeat, roughStretch, picks),
    lang: input.lang,
    tone,
    chime: c.chime,
    nearest: head,
    roughStretch,
  };
}

/** Record a plan as spoken. Cooldown waits for onSpeechEnd. */
export function markSpoken(state: PlannerState, p: Plan, now: number, pos: Coordinates): void {
  for (const id of p.ids) state.spokenAt.set(id, { at: now, pos });
  state.history = [...state.history.filter((t) => now - t < VOICE_CONFIG.busyWindowMs), now];
  if (p.roughStretch) state.busyAnnounced = true;
  state.cooldownUntil = Number.POSITIVE_INFINITY;
}

/** The line finished (or was dropped): start the 6 s cooldown. */
export function onSpeechEnd(state: PlannerState, now: number): void {
  state.cooldownUntil = now + VOICE_CONFIG.cooldownMs;
}
