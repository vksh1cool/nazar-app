// Siren for SOS: a two-tone oscillator via the Web Audio API.
//
// Mobile browsers only allow audio that starts from a user gesture, but the
// siren fires after a countdown. `prime()` is called from the SOS tap to
// create/resume the AudioContext while the gesture is still active, so the
// later `play()` is allowed to make sound.

import { SOS_CONFIG } from '../utils/constants';

type AudioContextCtor = typeof AudioContext;

function getAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as Window & { webkitAudioContext?: AudioContextCtor };
  return window.AudioContext ?? w.webkitAudioContext ?? null;
}

const LOW_FREQUENCY = 800;

class SirenService {
  private context: AudioContext | null = null;
  private oscillator: OscillatorNode | null = null;
  private gain: GainNode | null = null;
  private toneTimer: ReturnType<typeof setInterval> | null = null;
  private autoStopTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly listeners = new Set<(playing: boolean) => void>();

  isSupported(): boolean {
    return getAudioContextCtor() !== null;
  }

  isActive(): boolean {
    return this.oscillator !== null;
  }

  /** Create or resume the audio context. Call from a user gesture. */
  prime(): void {
    const Ctor = getAudioContextCtor();
    if (!Ctor) return;
    try {
      this.context ??= new Ctor();
      if (this.context.state === 'suspended') void this.context.resume();
    } catch (error) {
      console.error('[siren] could not initialise audio', error);
    }
  }

  play(): void {
    if (this.oscillator) return;
    this.prime();
    const ctx = this.context;
    if (!ctx) return;

    try {
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = 'square';
      oscillator.frequency.setValueAtTime(SOS_CONFIG.sirenFrequency, ctx.currentTime);
      gain.gain.setValueAtTime(0.6, ctx.currentTime);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start();
      this.oscillator = oscillator;
      this.gain = gain;

      let high = true;
      this.toneTimer = setInterval(() => {
        high = !high;
        oscillator.frequency.setValueAtTime(
          high ? SOS_CONFIG.sirenFrequency : LOW_FREQUENCY,
          ctx.currentTime
        );
      }, 500);

      this.autoStopTimer = setTimeout(() => this.stop(), SOS_CONFIG.sirenDuration * 1000);
      this.emit(true);
    } catch (error) {
      console.error('[siren] failed to play', error);
      this.stop();
    }
  }

  stop(): void {
    if (this.toneTimer) clearInterval(this.toneTimer);
    if (this.autoStopTimer) clearTimeout(this.autoStopTimer);
    this.toneTimer = null;
    this.autoStopTimer = null;

    const wasPlaying = this.oscillator !== null;
    try {
      this.oscillator?.stop();
    } catch {
      /* already stopped */
    }
    this.oscillator?.disconnect();
    this.gain?.disconnect();
    this.oscillator = null;
    this.gain = null;
    // The context is kept (not closed) so a later play() still has gesture permission.
    if (wasPlaying) this.emit(false);
  }

  subscribe(listener: (playing: boolean) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(playing: boolean): void {
    for (const listener of this.listeners) listener(playing);
  }
}

export const sirenService = new SirenService();
