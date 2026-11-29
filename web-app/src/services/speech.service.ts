// Speech synthesis service for voice alerts

import { VOICE_TEMPLATES, REGION_CONFIG } from '../utils/constants';
import type { VoiceAlert } from '../types';

class SpeechService {
  private synthesis: SpeechSynthesis;
  private voice: SpeechSynthesisVoice | null = null;
  private language: 'en' | 'hi' = 'en';

  constructor() {
    this.synthesis = window.speechSynthesis;
    this.loadVoices();
  }

  /**
   * Load available voices
   */
  private loadVoices(): void {
    const setVoice = () => {
      const voices = this.synthesis.getVoices();
      
      // Try to find Indian English voice
      this.voice = voices.find(v => v.lang.startsWith('en-IN')) ||
                   voices.find(v => v.lang.startsWith('en')) ||
                   voices[0] ||
                   null;
    };

    setVoice();
    
    // Voices load asynchronously in some browsers
    if (this.synthesis.onvoiceschanged !== undefined) {
      this.synthesis.onvoiceschanged = setVoice;
    }
  }

  /**
   * Set language for voice alerts
   */
  setLanguage(lang: 'en' | 'hi'): void {
    this.language = lang;
  }

  /**
   * Speak voice alert
   */
  speak(alert: VoiceAlert): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!('speechSynthesis' in window)) {
        reject(new Error('Speech synthesis not supported'));
        return;
      }

      // Cancel any ongoing speech
      this.synthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(alert.text);
      
      if (this.voice) {
        utterance.voice = this.voice;
      }

      utterance.lang = this.language === 'hi' ? 'hi-IN' : 'en-IN';
      utterance.rate = 1.0;
      utterance.pitch = 1.0;
      utterance.volume = 1.0;

      utterance.onend = () => resolve();
      utterance.onerror = (event) => reject(new Error(event.error));

      this.synthesis.speak(utterance);
    });
  }

  /**
   * Generate voice alert text
   */
  generateAlert(alert: Omit<VoiceAlert, 'text'>): VoiceAlert {
    const templates = VOICE_TEMPLATES[this.language];
    let template = templates[alert.type];

    if (!template) {
      template = templates.pothole; // Fallback
    }

    const text = template
      .replace('{distance}', Math.round(alert.distance).toString())
      .replace('{side}', alert.side);

    return { ...alert, text };
  }

  /**
   * Speak custom text
   */
  speakText(text: string): Promise<void> {
    const alert: VoiceAlert = {
      distance: 0,
      side: 'center',
      type: 'pothole',
      text,
    };

    return this.speak(alert);
  }

  /**
   * Stop speaking
   */
  stop(): void {
    this.synthesis.cancel();
  }

  /**
   * Check if speech synthesis is supported
   */
  isSupported(): boolean {
    return 'speechSynthesis' in window;
  }

  /**
   * Check if currently speaking
   */
  isSpeaking(): boolean {
    return this.synthesis.speaking;
  }
}

export const speechService = new SpeechService();
