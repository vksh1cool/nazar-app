// Soft two-note earcon before a hazard line. Not a siren: same quiet chime at every tone level.
// D5 (587 Hz) then A5 (880 Hz), 110 ms each, 40 ms apart, peak gain 0.18. About 260 ms in all.

type AudioContextCtor = typeof AudioContext;

function getCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { AudioContext?: AudioContextCtor; webkitAudioContext?: AudioContextCtor };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

class ChimeService {
  private ctx: AudioContext | null = null;

  /** Create or resume the audio context. Call inside a user tap (mobile audio unlock). */
  prime(): void {
    const Ctor = getCtor();
    if (!Ctor) return;
    try {
      this.ctx ??= new Ctor();
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    } catch {
      this.ctx = null;
    }
  }

  /** Plays the chime and resolves when it is done. Without a running context it returns at once. */
  async play(): Promise<void> {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    try {
      const t = ctx.currentTime;
      [587, 880].forEach((f, i) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.value = f;
        const s = t + i * 0.15;
        g.gain.setValueAtTime(0.0001, s);
        g.gain.exponentialRampToValueAtTime(0.18, s + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, s + 0.11);
        o.connect(g).connect(ctx.destination);
        o.start(s);
        o.stop(s + 0.12);
      });
    } catch {
      return;
    }
    await new Promise((r) => setTimeout(r, 270));
  }
}

export const chimeService = new ChimeService();
