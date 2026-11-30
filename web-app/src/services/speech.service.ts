// Speech synthesis service for Drive Mode voice alerts.

import { VOICE_SIDE_PHRASES, VOICE_TEMPLATES } from '../utils/constants';
import type { VoiceAlert } from '../types';

export type VoiceLanguage = 'en' | 'hi';

const LANG_TAGS: Record<VoiceLanguage, string> = { en: 'en-IN', hi: 'hi-IN' };

/** Round spoken distances so alerts sound natural ("80 meters", not "83"). */
function spokenDistance(meters: number): number {
  if (meters < 20) return Math.max(5, Math.round(meters / 5) * 5);
  return Math.round(meters / 10) * 10;
}

class SpeechService {
  private readonly synthesis: SpeechSynthesis | null =
    typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
  private voices: SpeechSynthesisVoice[] = [];
  private language: VoiceLanguage = 'en';

  constructor() {
    if (!this.synthesis) return;
    const load = () => {
      this.voices = this.synthesis?.getVoices() ?? [];
    };
    load();
    // Voices load asynchronously in Chrome.
    this.synthesis.addEventListener?.('voiceschanged', load);
  }

  setLanguage(lang: VoiceLanguage): void {
    this.language = lang;
  }

  getLanguage(): VoiceLanguage {
    return this.language;
  }

  speak(alert: VoiceAlert): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.synthesis) {
        reject(new Error('Speech synthesis not supported'));
        return;
      }

      // Newest hazard wins; never queue stale announcements.
      this.synthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(alert.text);
      const voice = this.pickVoice();
      if (voice) utterance.voice = voice;
      utterance.lang = LANG_TAGS[this.language];
      utterance.rate = 1.0;
      utterance.pitch = 1.0;
      utterance.volume = 1.0;
      utterance.onend = () => resolve();
      utterance.onerror = (event) => reject(new Error(event.error));

      this.synthesis.speak(utterance);
    });
  }

  generateAlert(alert: Omit<VoiceAlert, 'text'>): VoiceAlert {
    const template = VOICE_TEMPLATES[this.language][alert.type] ?? VOICE_TEMPLATES[this.language].pothole;
    const text = template
      .replace('{distance}', String(spokenDistance(alert.distance)))
      .replace('{side}', VOICE_SIDE_PHRASES[this.language][alert.side]);
    return { ...alert, text };
  }

  speakText(text: string): Promise<void> {
    return this.speak({ distance: 0, side: 'center', type: 'pothole', text });
  }

  stop(): void {
    this.synthesis?.cancel();
  }

  isSupported(): boolean {
    return this.synthesis !== null;
  }

  isSpeaking(): boolean {
    return this.synthesis?.speaking ?? false;
  }

  private pickVoice(): SpeechSynthesisVoice | null {
    const tag = LANG_TAGS[this.language];
    const base = tag.split('-')[0];
    return (
      this.voices.find((v) => v.lang === tag) ??
      this.voices.find((v) => v.lang.startsWith(base)) ??
      this.voices.find((v) => v.default) ??
      null
    );
  }
}

export const speechService = new SpeechService();
