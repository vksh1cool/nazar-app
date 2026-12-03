// Tone ("sentiment"): how the situation changes the voice.
// Higher risk = slower, lower and clearer. Never louder, never faster, never a different sound.
// Source: docs/specs-2026-12-03/VOICE-SPEC.md, section 3.

import type { ReportType } from '../types';
import { VOICE_CONFIG } from '../utils/constants';
import type { ActionKey, Lang } from './lines';

export type Level = 'calm' | 'careful' | 'brief';

/** Below this the rider is crawling: no action phrase. */
export const CRAWL_KMH = 15;
/** Above this counts as fast: careful tone. */
export const FAST_KMH = 40;

export interface ToneInput {
  speedKmh: number;
  confirmations: number;
  repeat: boolean;
  type: ReportType;
  hour: number;
  raining: boolean;
  /** Hazard lines spoken in the last busyWindowMs. */
  recentLines: number;
}

export interface Tone {
  level: Level;
  careful: boolean;
  rate: number;
  pitch: number;
  /** Same at every level, on purpose. */
  volume: 1;
  gapMs: number;
  action: ActionKey | null;
}

export function isNight(hour: number): boolean {
  return hour >= VOICE_CONFIG.nightStartHour || hour < VOICE_CONFIG.nightEndHour;
}

export function computeTone(t: ToneInput, lang: Lang): Tone {
  const night = isNight(t.hour);
  const careful =
    t.confirmations >= VOICE_CONFIG.majorConfirmations || t.speedKmh > FAST_KMH || night || t.raining;
  const brief = t.recentLines >= VOICE_CONFIG.busyCount;
  const base = careful ? { rate: 0.88, pitch: 0.97 } : { rate: 0.95, pitch: 1.0 };
  // Hindi voices run fast.
  const rate = +(base.rate * (lang === 'hi' ? 0.95 : 1)).toFixed(3);

  let action: ActionKey | null;
  if (t.speedKmh < CRAWL_KMH || brief) action = null;
  else if (t.repeat && !careful)
    action = null; // the rider knows this spot
  else if (t.type === 'jam') action = careful ? 'jamCareful' : null;
  else action = t.raining ? 'rain' : night ? 'night' : careful ? 'careful' : 'calm';

  return {
    level: brief ? 'brief' : careful ? 'careful' : 'calm',
    careful,
    rate,
    pitch: base.pitch,
    volume: 1,
    gapMs: brief ? 100 : careful ? 250 : 150,
    action,
  };
}
