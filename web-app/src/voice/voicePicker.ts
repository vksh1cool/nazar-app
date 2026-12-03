// Pick the most natural installed voice: Indian English / Hindi, neural or Google first,
// never a novelty voice. Source: VOICE-SPEC.md, section 6.4.

import type { Lang } from './lines';

const BAD =
  /\b(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Good News|Jester|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox|Fred|Junior|Ralph|Kathy|eSpeak)\b/i;

export function scoreVoice(v: SpeechSynthesisVoice, tag: 'en-IN' | 'hi-IN'): number {
  const lang = v.lang.replace('_', '-');
  let s = 0;
  if (lang === tag) s += 50;
  else if (lang.startsWith(tag.slice(0, 2))) s += 20;
  else return -1;
  if (/Natural|Neural|Online/i.test(v.name)) s += 40; // Edge: "Microsoft Neerja Online (Natural)"
  if (/Google/i.test(v.name)) s += 30; // Chrome / Android Google TTS
  if (/Enhanced|Premium/i.test(v.name)) s += 25; // Apple downloaded voices
  if (/Rishi|Veena|Lekha|Neerja|Prabhat|Swara|Madhur/i.test(v.name)) s += 15; // known Indian voices
  if (v.localService) s += 5; // no network lag
  // Offline, a network voice (Google, Online) fails silently: prefer any local one.
  if (!v.localService && typeof navigator !== 'undefined' && navigator.onLine === false) s -= 80;
  if (BAD.test(v.name)) s -= 100;
  return s;
}

/** Best voice for the language, or null (English: browser default; Hindi: caller falls back to English). */
export function pickVoice(voices: SpeechSynthesisVoice[], lang: Lang): SpeechSynthesisVoice | null {
  const tag = lang === 'hi' ? 'hi-IN' : 'en-IN';
  const ranked = voices
    .map((v) => [scoreVoice(v, tag), v] as const)
    .filter(([s]) => s > 0)
    .sort((a, b) => b[0] - a[0]);
  if (ranked[0]) return ranked[0][1];
  if (lang === 'en') return voices.find((v) => v.lang.startsWith('en') && !BAD.test(v.name)) ?? null;
  return null;
}
