// Road rating words, English and Devanagari Hindi (ROAD-QUALITY-SPEC sections 1, 3.6, 6).
// Pure strings. Copy says "road class", never width or lanes: that data does not exist.
import type { Band, Reason, Tier } from './roadQuality';

export type Lang = 'en' | 'hi';
type Five = readonly [string, string, string, string, string];

export const BAND_NAMES: Record<Lang, Five> = {
  en: ['Excellent', 'Good', 'Average', 'Poor', 'Very poor'],
  hi: ['बहुत अच्छी', 'अच्छी', 'ठीक-ठाक', 'खराब', 'बहुत खराब'],
};
export const NOT_RATED_TEXT: Record<Lang, string> = { en: 'Not rated', hi: 'रेटिंग नहीं' };
export const NO_REPORTS_TEXT: Record<Lang, string> = {
  en: 'No reports in the last 90 days',
  hi: 'पिछले 90 दिनों में कोई रिपोर्ट नहीं',
};
export const TIER_LABEL: Record<Lang, Record<Tier, string>> = {
  en: {
    highway: 'Highway',
    main: 'Main road',
    link: 'Link road',
    street: 'Street',
    service: 'Service road',
    track: 'Track',
  },
  hi: {
    highway: 'हाईवे',
    main: 'मुख्य सड़क',
    link: 'संपर्क सड़क',
    street: 'गली',
    service: 'सर्विस रोड',
    track: 'कच्चा रास्ता',
  },
};

export const UI_TEXT = {
  en: {
    toggleOn: 'Road ratings on',
    toggleOff: 'Road ratings off',
    close: 'Close',
    worstTitle: 'Worst roads in your last map view',
    updated: 'updated',
    worstEmpty: 'No roads rated yet. Switch to the citizen view, zoom the map in on an area, then come back.',
    openRoute: 'Open route',
    confirmed: 'confirmed',
    legend: 'Road rating',
    zoomIn: 'Zoom in to see road ratings',
  },
  hi: {
    toggleOn: 'सड़क रेटिंग चालू',
    toggleOff: 'सड़क रेटिंग बंद',
    close: 'बंद करें',
    worstTitle: 'आपके पिछले नक्शे में सबसे खराब सड़कें',
    updated: 'अपडेट',
    worstEmpty: 'अभी कोई सड़क रेट नहीं हुई। नागरिक व्यू में जाएँ, किसी इलाके पर नक्शा ज़ूम इन करें, फिर लौटें।',
    openRoute: 'रास्ता खोलें',
    confirmed: 'पुष्ट',
    legend: 'सड़क रेटिंग',
    zoomIn: 'सड़क रेटिंग देखने के लिए ज़ूम इन करें',
  },
} as const;

export const bandName = (band: Band | null, lang: Lang): string =>
  band === null ? NOT_RATED_TEXT[lang] : BAND_NAMES[lang][band];

/** Length shown to riders: nearest 50 m, at least 50 m. */
const roundLen = (m: number) => Math.max(50, Math.round(m / 50) * 50);

export function reasonText(r: Reason, lang: Lang): string {
  const n = r.n ?? 0;
  switch (r.code) {
    case 'potholes': {
      const len = roundLen(r.lengthM ?? 0);
      return lang === 'hi'
        ? `${len} मीटर में ${n} ${n === 1 ? 'गड्ढा' : 'गड्ढे'}`
        : `${n} ${n === 1 ? 'pothole' : 'potholes'} in ${len} m`;
    }
    case 'unpaved':
      return lang === 'hi' ? 'कच्ची सड़क' : 'Unpaved road';
    case 'likelyUnpaved':
      return lang === 'hi' ? 'कच्चा रास्ता' : 'Track, likely unpaved';
    case 'garbage':
      return lang === 'hi' ? 'सड़क पर कचरा' : 'Garbage on the road';
    case 'strict': {
      const label = TIER_LABEL[lang][r.tier ?? 'main'];
      if (lang === 'hi') return r.tier === 'highway' ? `${label}, सख़्ती से आँका गया` : `${label}, सख़्ती से आँकी गई`;
      return `${label}, rated strictly`;
    }
    case 'unverified':
      return lang === 'hi' ? `${n} की पुष्टि बाकी` : `${n} not confirmed yet`;
    case 'fixed':
      return lang === 'hi' ? 'हाल में गड्ढा ठीक हुआ' : 'A pothole was fixed recently';
  }
}

export const reasonsLine = (rs: Reason[], lang: Lang): string =>
  rs.map((r) => reasonText(r, lang)).join(' · ');

export function roadTitle(name: string | null, nameHi: string | null, tier: Tier, lang: Lang): string {
  const named = lang === 'hi' ? (nameHi ?? name) : (name ?? nameHi);
  if (named) return named;
  return lang === 'hi'
    ? `बिना नाम की ${TIER_LABEL.hi[tier]}`
    : `Unnamed ${TIER_LABEL.en[tier].toLowerCase()}`;
}

const DAY = 86_400_000;

export function updatedText(lastAt: number, now: number, lang: Lang): string {
  const days = Math.max(0, Math.floor((now - lastAt) / DAY));
  if (lang === 'hi') {
    if (days === 0) return 'आख़िरी रिपोर्ट आज';
    if (days === 1) return 'आख़िरी रिपोर्ट कल';
    return `आख़िरी रिपोर्ट ${days} दिन पहले`;
  }
  if (days === 0) return 'Last report today';
  if (days === 1) return 'Last report yesterday';
  return `Last report ${days} days ago`;
}

export const basedOnText = (n: number, lang: Lang): string =>
  lang === 'hi'
    ? `${n} ${n === 1 ? 'रिपोर्ट' : 'रिपोर्टों'} पर आधारित`
    : `Based on ${n} ${n === 1 ? 'report' : 'reports'}`;

/** Spoken distance for the road-ahead line. Hindi spells 1.5 km: TTS reads "1.5" badly. */
export function aheadDistance(m: number, lang: Lang): string {
  if (m < 1000) return lang === 'hi' ? `${m} मीटर` : `${m} metres`;
  const km = m / 1000;
  if (lang === 'hi') {
    if (km === 1.5) return 'डेढ़ किलोमीटर';
    if (km === 2.5) return 'ढाई किलोमीटर';
    return `${km} किलोमीटर`;
  }
  return km === 1 ? '1 kilometre' : `${km} kilometres`;
}

type AheadFn = (n: number, d: string) => string;
const AHEAD: Record<Lang, Record<3 | 4, [AheadFn, AheadFn]>> = {
  en: {
    3: [
      (n, d) => `Poor road ahead. ${n} potholes in the next ${d}.`,
      (n, d) => `Road gets rough ahead. ${n} potholes in the next ${d}.`,
    ],
    4: [
      (n, d) => `Very poor road ahead. ${n} potholes in the next ${d}. Go easy.`,
      (n, d) => `Very rough road ahead, ${n} potholes within ${d}. Go easy.`,
    ],
  },
  hi: {
    3: [(n, d) => `आगे सड़क खराब है। अगले ${d} में ${n} गड्ढे हैं।`, (n, d) => `आगे खराब सड़क है, ${d} में ${n} गड्ढे।`],
    4: [
      (n, d) => `आगे सड़क बहुत खराब है। अगले ${d} में ${n} गड्ढे हैं। आराम से चलिए।`,
      (n, d) => `आगे सड़क बहुत खराब है, ${d} में ${n} गड्ढे। आराम से चलिए।`,
    ],
  },
};

/** P1 voice line. Only Poor (3) and Very poor (4) ever speak; better bands return ''. */
export function roadAheadLine(
  s: { band: Band; potholes: number; distM: number },
  lang: Lang,
  variant: 0 | 1
): string {
  if (s.band < 3) return '';
  return AHEAD[lang][s.band as 3 | 4][variant](s.potholes, aheadDistance(s.distM, lang));
}
