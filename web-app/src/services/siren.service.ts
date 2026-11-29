// Siren service for emergency alerts

import { SOS_CONFIG } from '../utils/constants';

class SirenService {
  private audioContext: AudioContext | null = null;
  private oscillator: OscillatorNode | null = null;
  private gainNode: GainNode | null = null;
  private isPlaying: boolean = false;
  private intervalId: ReturnType<typeof setInterval> | null = null;

  /**
   * Play siren sound
   */
  play(): void {
    if (this.isPlaying) return;

    try {
      this.audioContext = new AudioContext();
      this.oscillator = this.audioContext.createOscillator();
      this.gainNode = this.audioContext.createGain();

      this.oscillator.type = 'sine';
      this.oscillator.frequency.setValueAtTime(
        SOS_CONFIG.sirenFrequency,
        this.audioContext.currentTime
      );

      this.gainNode.gain.setValueAtTime(1.0, this.audioContext.currentTime);

      this.oscillator.connect(this.gainNode);
      this.gainNode.connect(this.audioContext.destination);

      this.oscillator.start();
      this.isPlaying = true;

      // Alternate frequency for siren effect (1000Hz ↔ 800Hz)
      this.intervalId = setInterval(() => {
        if (this.oscillator && this.audioContext) {
          const currentFreq = this.oscillator.frequency.value;
          const newFreq = currentFreq === SOS_CONFIG.sirenFrequency ? 800 : SOS_CONFIG.sirenFrequency;
          this.oscillator.frequency.setValueAtTime(newFreq, this.audioContext.currentTime);
        }
      }, 500);

      // Auto-stop after duration
      setTimeout(() => this.stop(), SOS_CONFIG.sirenDuration * 1000);
    } catch (error) {
      console.error('Failed to play siren:', error);
    }
  }

  /**
   * Stop siren sound
   */
  stop(): void {
    if (!this.isPlaying) return;

    try {
      if (this.intervalId) {
        clearInterval(this.intervalId);
        this.intervalId = null;
      }

      if (this.oscillator) {
        this.oscillator.stop();
        this.oscillator.disconnect();
        this.oscillator = null;
      }

      if (this.gainNode) {
        this.gainNode.disconnect();
        this.gainNode = null;
      }

      if (this.audioContext) {
        this.audioContext.close();
        this.audioContext = null;
      }

      this.isPlaying = false;
    } catch (error) {
      console.error('Failed to stop siren:', error);
    }
  }

  /**
   * Check if siren is currently playing
   */
  isActive(): boolean {
    return this.isPlaying;
  }

  /**
   * Check if Web Audio API is supported
   */
  isSupported(): boolean {
    return 'AudioContext' in window || 'webkitAudioContext' in window;
  }
}

export const sirenService = new SirenService();
