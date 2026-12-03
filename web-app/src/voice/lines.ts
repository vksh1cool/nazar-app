// Every line Drive Mode can say, in English and Devanagari Hindi.
// Source: docs/specs-2026-12-03/VOICE-SPEC.md, section 5. Short, plain, never alarming.

import type { ReportType } from '../types';

export type Lang = 'en' | 'hi';
export type Side = 'left' | 'right' | 'center' | 'unknown';
export type ActionKey = 'calm' | 'careful' | 'night' | 'rain' | 'jamCalm' | 'jamCareful';
export type SystemKey =
  | 'driveStart'
  | 'langSwitched'
  | 'bumpLogged'
  | 'bumpMatched'
  | 'bumpNoGps'
  | 'gpsLost'
  | 'gpsBack'
  | 'roughStretch'
  | 'voiceTest';

/** (distance, side) → line. `side` is '' when the heading is unknown. */
export type LineFn = (d: string, s: string) => string;
/** Merged group of one type. `group` is '' when any member's side is unknown. */
export type GroupFn = (g: { n: string; noun: string; group: string; span: string }) => string;
/** Merged group of mixed types. `list` is lower-case; EN capitalises it itself. */
export type MixedFn = (g: { list: string; span: string }) => string;

const UNIT = { en: 'metres', hi: 'मीटर' } as const;

/** Under 100 m round to 10 m, from 100 m round to 50 m. Digits read naturally in both voices. */
export function spokenDistance(m: number, lang: Lang): string {
  const r = m < 100 ? Math.round(m / 10) * 10 : Math.round(m / 50) * 50;
  return `${Math.max(20, r)} ${UNIT[lang]}`;
}

export const SIDE: Record<Lang, Record<Side, string>> = {
  en: { left: 'on your left', right: 'on your right', center: 'in the middle', unknown: '' },
  hi: { left: 'बाईं तरफ़', right: 'दाईं तरफ़', center: 'बीच में', unknown: '' },
};

export const SIDE_BRIEF: Record<Lang, Record<Side, string>> = {
  en: { left: 'left', right: 'right', center: 'middle', unknown: '' },
  hi: { left: 'बाएँ', right: 'दाएँ', center: 'बीच में', unknown: '' },
};

/** Side phrase for a merged group: "both on your left", "all on your left", "on both sides". */
export function groupSide(sides: Side[], lang: Lang): string {
  if (sides.some((s) => s === 'unknown')) return '';
  const first = sides[0];
  if (sides.every((s) => s === first)) {
    const lead = sides.length === 2 ? { en: 'both', hi: 'दोनों' } : { en: 'all', hi: 'सब' };
    return `${lead[lang]} ${SIDE[lang][first]}`;
  }
  return lang === 'en' ? 'on both sides' : 'दोनों तरफ़';
}

/** Brief side for a group: only when every member is on the same side. */
export function groupSideBrief(sides: Side[], lang: Lang): string {
  const first = sides[0];
  return sides.every((s) => s === first) ? SIDE_BRIEF[lang][first] : '';
}

/** 2 = Two / दो, 3 = Three / तीन, 4+ = A few / कुछ. */
export function countWord(n: number, lang: Lang): string {
  if (lang === 'en') return n === 2 ? 'Two' : n === 3 ? 'Three' : 'A few';
  return n === 2 ? 'दो' : n === 3 ? 'तीन' : 'कुछ';
}

export const PLURAL: Record<Lang, Record<ReportType, string>> = {
  en: { pothole: 'potholes', garbage: 'garbage piles', jam: 'jams' },
  hi: { pothole: 'गड्ढे', garbage: 'कचरे के ढेर', jam: 'जाम' },
};

/** Noun phrase for a mixed list: "a pothole", "two potholes", "some garbage" / "एक गड्ढा", "दो गड्ढे", "कचरा". */
export function listItem(type: ReportType, n: number, lang: Lang): string {
  if (type === 'garbage') return lang === 'en' ? 'some garbage' : 'कचरा';
  if (lang === 'en') return n === 1 ? 'a pothole' : `${countWord(n, 'en').toLowerCase()} potholes`;
  return n === 1 ? 'एक गड्ढा' : `${countWord(n, 'hi')} गड्ढे`;
}

export function joinList(items: string[], lang: Lang): string {
  const and = lang === 'en' ? ' and ' : ' और ';
  if (items.length <= 2) return items.join(and);
  return `${items.slice(0, -1).join(', ')}${and}${items[items.length - 1]}`;
}

// 5.2 Single hazard.
export const HAZARD: Record<Lang, Record<ReportType, LineFn[]>> = {
  en: {
    pothole: [
      (d, s) => (s ? `Pothole in ${d}, ${s}.` : `Pothole in ${d}.`),
      (d, s) => (s ? `Pothole coming up ${s}, about ${d}.` : `Pothole coming up, about ${d}.`),
      (d, s) => (s ? `There's a pothole ${s}, ${d} ahead.` : `There's a pothole ${d} ahead.`),
    ],
    garbage: [
      (d, s) => (s ? `Garbage pile in ${d}, ${s}.` : `Garbage pile in ${d}.`),
      (d, s) => (s ? `Some garbage on the road ${s}, about ${d}.` : `Some garbage on the road, about ${d}.`),
      (d, s) => (s ? `There's garbage ${s}, ${d} ahead.` : `There's garbage ${d} ahead.`),
    ],
    jam: [
      (d) => `Traffic's slow ahead, about ${d}.`,
      (d) => `Jam coming up in ${d}.`,
      (d) => `Traffic's backed up ${d} ahead.`,
    ],
  },
  hi: {
    pothole: [
      (d, s) => (s ? `${d} आगे ${s} गड्ढा है।` : `${d} आगे गड्ढा है।`),
      (d, s) => (s ? `आगे ${s} गड्ढा है, करीब ${d} पर।` : `आगे गड्ढा है, करीब ${d} पर।`),
      (d, s) => (s ? `ध्यान से, ${s} गड्ढा है, ${d} आगे।` : `ध्यान से, ${d} आगे गड्ढा है।`),
    ],
    garbage: [
      (d, s) => (s ? `${d} आगे ${s} कचरा पड़ा है।` : `${d} आगे कचरा पड़ा है।`),
      (d, s) => (s ? `आगे ${s} कचरे का ढेर है, करीब ${d} पर।` : `आगे कचरे का ढेर है, करीब ${d} पर।`),
      (d, s) => (s ? `ध्यान से, ${s} कचरा है, ${d} आगे।` : `ध्यान से, ${d} आगे कचरा है।`),
    ],
    jam: [
      (d) => `आगे करीब ${d} पर जाम है।`,
      (d) => `${d} आगे ट्रैफ़िक धीमा है।`,
      (d) => `आगे ट्रैफ़िक रुका हुआ है, ${d} पर।`,
    ],
  },
};

// 5.3 Repeat spot: the rider heard this one on 2+ earlier rides.
export const REPEAT: Record<Lang, Record<ReportType, LineFn[]>> = {
  en: {
    pothole: [
      (d, s) => (s ? `That pothole again, ${d}, ${s}.` : `That pothole again, ${d}.`),
      (d, s) => (s ? `The usual pothole, ${s}, about ${d}.` : `The usual pothole, about ${d}.`),
    ],
    garbage: [
      (d, s) =>
        s ? `That garbage is still there, ${s}, about ${d}.` : `That garbage is still there, about ${d}.`,
      (d, s) => (s ? `Same garbage pile, ${s}, ${d} ahead.` : `Same garbage pile, ${d} ahead.`),
    ],
    jam: [(d) => `The usual jam, about ${d} ahead.`, (d) => `Slow traffic here again, about ${d}.`],
  },
  hi: {
    pothole: [
      (d, s) => (s ? `वही गड्ढा फिर से, ${s}, ${d} आगे।` : `वही गड्ढा फिर से, ${d} आगे।`),
      (d, s) => (s ? `वही पुराना गड्ढा, ${s}, करीब ${d} पर।` : `वही पुराना गड्ढा, करीब ${d} पर।`),
    ],
    garbage: [
      (d, s) => (s ? `वो कचरा अब भी पड़ा है, ${s}, ${d} आगे।` : `वो कचरा अब भी पड़ा है, ${d} आगे।`),
      (d, s) => (s ? `वही कचरे का ढेर, ${s}, ${d} आगे।` : `वही कचरे का ढेर, ${d} आगे।`),
    ],
    jam: [(d) => `रोज़ वाला जाम, करीब ${d} आगे।`, (d) => `यहाँ फिर से जाम है, करीब ${d} पर।`],
  },
};

const tail = (group: string) => (group ? `, ${group}` : '');

// 5.4 Merged group, one type. The third phrasing is only used when n = 2.
export const GROUP: Record<Lang, GroupFn[]> = {
  en: [
    ({ n, noun, group }) => `${n} ${noun} ahead${tail(group)}.`,
    ({ n, noun, group, span }) => `${n} ${noun} in the next ${span}${tail(group)}.`,
    ({ noun, group }) => `A couple of ${noun} coming up${tail(group)}.`,
  ],
  hi: [
    ({ n, noun, group }) => `आगे ${n} ${noun} हैं${tail(group)}।`,
    ({ n, noun, group, span }) => `अगले ${span} में ${n} ${noun} हैं${tail(group)}।`,
    ({ noun, group }) => `आगे दो ${noun} आ रहे हैं${tail(group)}।`,
  ],
};

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// 5.4 Merged group, mixed types.
export const MIXED: Record<Lang, MixedFn[]> = {
  en: [
    ({ list, span }) => `${cap(list)} ahead, in the next ${span}.`,
    ({ list, span }) => `${cap(list)} coming up, within ${span}.`,
  ],
  hi: [({ list, span }) => `अगले ${span} में ${list} है।`, ({ list, span }) => `आगे ${span} के अंदर ${list} है।`],
};

// 5.5 Brief (busy road). `s` is the brief side, '' when unknown.
export const BRIEF: Record<Lang, Record<ReportType, (s: string) => string>> = {
  en: {
    pothole: (s) => (s ? `Pothole, ${s}.` : 'Pothole ahead.'),
    garbage: (s) => (s ? `Garbage, ${s}.` : 'Garbage ahead.'),
    jam: () => 'Jam ahead.',
  },
  hi: {
    pothole: (s) => (s ? `गड्ढा, ${s}।` : 'आगे गड्ढा।'),
    garbage: (s) => (s ? `कचरा, ${s}।` : 'आगे कचरा।'),
    jam: () => 'आगे जाम।',
  },
};

export const BRIEF_GROUP: Record<Lang, (n: string, noun: string, s: string) => string> = {
  en: (n, noun, s) => (s ? `${n} ${noun}, ${s}.` : `${n} ${noun} ahead.`),
  hi: (n, noun, s) => (s ? `${n} ${noun}, ${s}।` : `आगे ${n} ${noun}।`),
};

export const BRIEF_MIXED: Record<Lang, (list: string) => string> = {
  en: (list) => `${cap(list)} ahead.`,
  hi: (list) => `आगे ${list}।`,
};

// 5.6 One gentle action, appended after the hazard line.
export const ACTION: Record<Lang, Record<ActionKey, string[]>> = {
  en: {
    calm: ['Ease off a little.', 'Go a bit slower.', 'Easy on the speed.'],
    careful: ['Slow down gently.', 'Bring the speed down slowly.', 'Take it slow here.'],
    night: ["Take it slow, it's dark.", "Go easy, it's hard to see."],
    rain: ["Go easy, the road's wet.", 'Wet road, take it slow.'],
    jamCalm: [],
    jamCareful: ['Be ready to stop.', 'Start slowing down.'],
  },
  hi: {
    calm: ['थोड़ा धीरे।', 'आराम से चलिए।', 'स्पीड थोड़ी कम कर लीजिए।'],
    careful: ['धीरे-धीरे स्पीड कम कीजिए।', 'यहाँ आराम से चलिए।', 'स्पीड कम कर लीजिए, आराम से।'],
    night: ['अंधेरा है, आराम से।', 'दिख कम रहा है, धीरे चलिए।'],
    rain: ['सड़क गीली है, आराम से।', 'बारिश है, धीरे चलिए।'],
    jamCalm: [],
    jamCareful: ['रुकने के लिए तैयार रहिए।', 'धीरे होना शुरू कीजिए।'],
  },
};

// 5.7 System lines (no chime, calm tone).
export const SYSTEM: Record<Lang, Record<SystemKey, string>> = {
  en: {
    driveStart: "Drive mode is on. I'll speak up if there's something on the road.",
    langSwitched: 'English alerts from now on.',
    bumpLogged: 'Got it. Marked a pothole here.',
    bumpMatched: 'Already on the map. Counted yours too.',
    bumpNoGps: 'Waiting for GPS. Try again in a moment.',
    gpsLost: "Lost GPS for now. Alerts pick up when it's back.",
    gpsBack: 'GPS is back.',
    roughStretch: "Rough road for a while. I'll keep it short.",
    voiceTest: 'This is how alerts will sound. Pothole in 80 metres, on your left.',
  },
  hi: {
    driveStart: 'ड्राइव मोड चालू है। सड़क पर कुछ दिखा तो यहीं सुनाई देगा।',
    langSwitched: 'अब अलर्ट हिंदी में मिलेंगे।',
    bumpLogged: 'ठीक है, यहाँ गड्ढा दर्ज कर लिया।',
    bumpMatched: 'ये पहले से दर्ज है। आपकी पुष्टि भी जुड़ गई।',
    bumpNoGps: 'जीपीएस अभी नहीं मिल रहा। थोड़ी देर में फिर दबाइए।',
    gpsLost: 'जीपीएस अभी नहीं मिल रहा। वापस आते ही अलर्ट फिर शुरू।',
    gpsBack: 'जीपीएस वापस आ गया।',
    roughStretch: 'आगे काफ़ी देर सड़क खराब है। अलर्ट अब छोटे रहेंगे।',
    voiceTest: 'अलर्ट ऐसे सुनाई देंगे। 80 मीटर आगे बाईं तरफ़ गड्ढा है।',
  },
};

/**
 * Round-robin per key with a random start, so the same phrasing never plays twice in a row.
 * Returns an index, so the English twin of a Hindi line uses the same phrasing.
 */
const cursor = new Map<string, number>();
export function pickIndex(key: string, length: number, rng: () => number = Math.random): number {
  if (length <= 1) return 0;
  const prev = cursor.get(key);
  const next = prev !== undefined ? (prev + 1) % length : Math.floor(rng() * length) % length;
  cursor.set(key, next);
  return next;
}

/** Tests: start every rotation from scratch. */
export function resetPicks(): void {
  cursor.clear();
}
