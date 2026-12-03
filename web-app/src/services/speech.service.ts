// Speech for Drive Mode: one calm line at a time, a natural voice, a soft chime first.
// Never cuts a line off to make room (cancel() only from stop()); goes quiet while the SOS siren plays.
// Source: docs/specs-2026-12-03/VOICE-SPEC.md, section 6.6.

import { sirenService } from './siren.service';
import { chimeService } from './chime.service';
import { toast } from '../store/toastStore';
import { pickVoice } from '../voice/voicePicker';
import { SYSTEM, type Lang, type SystemKey } from '../voice/lines';

export type VoiceLanguage = Lang;

export interface Utterance {
  text: string;
  /** English twin, spoken when the phone has no Hindi voice. */
  textEn?: string;
  lang: Lang;
  rate: number;
  pitch: number;
  volume: number;
  /** Pause between the chime and the words. */
  gapMs: number;
  chime: boolean;
}

/** System lines: calm tone, no chime. */
const CALM = { rate: 0.95, pitch: 1, volume: 1, gapMs: 150, chime: false } as const;

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export interface SpeechDeps {
  synthesis?: SpeechSynthesis | null;
  subscribeSiren?: (listener: (playing: boolean) => void) => () => void;
  chime?: { prime(): void; play(): Promise<void> };
  notifyHindiMissing?: () => void;
}

function defaultSynthesis(): SpeechSynthesis | null {
  return typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
}

export class SpeechService {
  private readonly synthesis: SpeechSynthesis | null;
  private readonly chime: NonNullable<SpeechDeps['chime']>;
  private readonly notifyHindiMissing: () => void;
  private voices: SpeechSynthesisVoice[] = [];
  private language: Lang = 'en';
  /** Kept as a field: Chrome can drop onend if the utterance is garbage-collected. */
  private current: SpeechSynthesisUtterance | null = null;
  /** True from the chime until the words end. */
  private starting = false;
  /** Bumped by stop(), so a line waiting on its chime does not start afterwards. */
  private epoch = 0;
  private suppressed = false;
  private hindiMissingWarned = false;

  constructor(deps: SpeechDeps = {}) {
    this.synthesis = deps.synthesis !== undefined ? deps.synthesis : defaultSynthesis();
    this.chime = deps.chime ?? chimeService;
    this.notifyHindiMissing =
      deps.notifyHindiMissing ??
      (() => toast.info('Hindi voice not installed', 'Using English voice alerts.'));
    const subscribe = deps.subscribeSiren ?? ((l) => sirenService.subscribe(l));
    // SOS wins: while the siren plays, hazard speech is quiet and any line in progress stops.
    subscribe((on) => {
      this.suppressed = on;
      if (on) this.stop();
    });

    if (!this.synthesis) return;
    const load = () => {
      this.voices = this.synthesis?.getVoices() ?? [];
    };
    load();
    // Voices load asynchronously in Chrome.
    this.synthesis.addEventListener?.('voiceschanged', load);
  }

  setLanguage(lang: Lang): void {
    this.language = lang;
  }

  getLanguage(): Lang {
    return this.language;
  }

  isSupported(): boolean {
    return this.synthesis !== null;
  }

  isSuppressed(): boolean {
    return this.suppressed;
  }

  /** A line is chiming or speaking. New lines wait for it (the planner keeps them pending). */
  isBusy(): boolean {
    return this.starting || !!this.current || (this.synthesis?.speaking ?? false);
  }

  /** Call inside the tap that starts Drive Mode: unlocks mobile audio and says driveStart. */
  prime(): void {
    this.chime.prime();
    void this.saySystem('driveStart');
  }

  /** A system line in the current language: calm tone, no chime. */
  saySystem(key: SystemKey): Promise<boolean> {
    return this.say({
      text: SYSTEM[this.language][key],
      textEn: SYSTEM.en[key],
      lang: this.language,
      ...CALM,
    });
  }

  /** Speak one line. Resolves true when it was spoken, false when skipped (busy, SOS, unsupported). */
  async say(u: Utterance): Promise<boolean> {
    const synth = this.synthesis;
    if (!synth || this.suppressed || this.isBusy()) return false;
    this.starting = true;
    const epoch = this.epoch;
    try {
      if (this.voices.length === 0) this.voices = synth.getVoices() ?? [];
      let { text, lang } = u;
      let voice = pickVoice(this.voices, lang);
      if (!voice && lang === 'hi') {
        // No Hindi voice on this phone: an en-IN voice reading Devanagari sounds broken, so say the English twin.
        lang = 'en';
        voice = pickVoice(this.voices, 'en');
        text = u.textEn ?? text;
        if (!this.hindiMissingWarned) {
          this.hindiMissingWarned = true;
          this.notifyHindiMissing();
        }
      }

      if (u.chime) {
        await this.chime.play();
        await wait(u.gapMs);
      }
      if (this.suppressed || epoch !== this.epoch) return false;

      await new Promise<void>((resolve) => {
        const ut = new SpeechSynthesisUtterance(text);
        if (voice) ut.voice = voice;
        ut.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
        ut.rate = u.rate;
        ut.pitch = u.pitch;
        ut.volume = u.volume;
        const done = () => {
          clearTimeout(dog);
          if (this.current === ut) this.current = null;
          resolve();
        };
        // Chrome sometimes never fires onend.
        const dog = setTimeout(done, text.length * 120 + 3000);
        ut.onend = done;
        ut.onerror = done;
        this.current = ut;
        synth.speak(ut);
      });
      return true;
    } finally {
      if (epoch === this.epoch) this.starting = false;
    }
  }

  /** The only place speech is cancelled: leaving Drive Mode, or the SOS siren starting. */
  stop(): void {
    this.epoch += 1;
    this.starting = false;
    this.synthesis?.cancel();
    this.current = null;
  }
}

export const speechService = new SpeechService();
