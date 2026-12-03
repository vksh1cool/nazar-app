import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SpeechService, speechService } from './speech.service';
import { SYSTEM } from '../voice/lines';

class FakeUtterance {
  voice: SpeechSynthesisVoice | null = null;
  lang = '';
  rate = 1;
  pitch = 1;
  volume = 1;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(public text: string) {}
}

const voice = (name: string, lang: string) =>
  ({ name, lang, localService: true, default: false, voiceURI: name }) as SpeechSynthesisVoice;

function setup(voices: SpeechSynthesisVoice[]) {
  const spoken: FakeUtterance[] = [];
  const synth = {
    speaking: false,
    getVoices: () => voices,
    addEventListener: () => undefined,
    speak: vi.fn((u: FakeUtterance) => spoken.push(u)),
    cancel: vi.fn(() => spoken.forEach((u) => u.onend?.())),
  };
  let siren: (on: boolean) => void = () => undefined;
  const chime = { prime: vi.fn(), play: vi.fn(async () => undefined) };
  const notify = vi.fn();
  const service = new SpeechService({
    synthesis: synth as unknown as SpeechSynthesis,
    subscribeSiren: (l) => {
      siren = l;
      return () => undefined;
    },
    chime,
    notifyHindiMissing: notify,
  });
  return { service, synth, spoken, chime, notify, siren: (on: boolean) => siren(on) };
}

const CASE1 = {
  text: 'Pothole in 80 metres, on your left. Ease off a little.',
  lang: 'en' as const,
  rate: 0.95,
  pitch: 1,
  volume: 1,
  gapMs: 0,
  chime: true,
};
const flush = () => new Promise((r) => setTimeout(r, 10));

beforeEach(() => {
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('SpeechService.say', () => {
  it('chimes, then speaks with the tone it was given and an en-IN voice', async () => {
    const t = setup([voice('Rishi', 'en-IN')]);
    const done = t.service.say(CASE1);
    await flush();
    expect(t.chime.play).toHaveBeenCalledOnce();
    expect(t.spoken[0]).toMatchObject({ text: CASE1.text, lang: 'en-IN', rate: 0.95, pitch: 1, volume: 1 });
    t.spoken[0].onend?.();
    await expect(done).resolves.toBe(true);
  });

  it('never cuts a line off: a second line while speaking is skipped, cancel is not called', async () => {
    const t = setup([voice('Rishi', 'en-IN')]);
    const first = t.service.say(CASE1);
    await flush();
    await expect(t.service.say({ ...CASE1, text: 'Garbage pile in 90 metres.' })).resolves.toBe(false);
    expect(t.synth.cancel).not.toHaveBeenCalled();
    expect(t.spoken).toHaveLength(1);
    t.spoken[0].onend?.();
    await first;
    expect(t.service.isBusy()).toBe(false);
  });

  it('15. Hindi with no Hindi voice: English twin on an en-IN voice, one toast only', async () => {
    const t = setup([voice('Rishi', 'en-IN')]);
    const hi = {
      ...CASE1,
      chime: false,
      lang: 'hi' as const,
      text: '80 मीटर आगे बाईं तरफ़ गड्ढा है। थोड़ा धीरे।',
      textEn: CASE1.text,
    };
    const a = t.service.say(hi);
    await flush();
    expect(t.spoken[0]).toMatchObject({ text: CASE1.text, lang: 'en-IN' });
    expect(t.spoken[0].voice?.name).toBe('Rishi');
    t.spoken[0].onend?.();
    await a;
    const b = t.service.say(hi);
    await flush();
    t.spoken[1].onend?.();
    await b;
    expect(t.notify).toHaveBeenCalledOnce();
  });

  it('16. SOS siren on: speech in progress stops and new lines stay silent', async () => {
    const t = setup([voice('Rishi', 'en-IN')]);
    const line = t.service.say(CASE1);
    await flush();
    t.siren(true);
    expect(t.synth.cancel).toHaveBeenCalledOnce();
    await line;
    await expect(t.service.say(CASE1)).resolves.toBe(false);
    expect(t.spoken).toHaveLength(1);
    t.siren(false);
    expect(t.service.isSuppressed()).toBe(false);
  });

  it('19-21. system lines are calm, with no chime, in the chosen language', async () => {
    const t = setup([voice('Rishi', 'en-IN'), voice('Google हिन्दी', 'hi-IN')]);
    for (const key of ['bumpLogged', 'bumpMatched', 'gpsLost', 'gpsBack'] as const) {
      const p = t.service.saySystem(key);
      await flush();
      t.spoken[t.spoken.length - 1].onend?.();
      await p;
    }
    expect(t.spoken.map((u) => u.text)).toEqual([
      'Got it. Marked a pothole here.',
      'Already on the map. Counted yours too.',
      "Lost GPS for now. Alerts pick up when it's back.",
      'GPS is back.',
    ]);
    t.service.setLanguage('hi');
    const p = t.service.saySystem('bumpLogged');
    await flush();
    expect(t.spoken[4]).toMatchObject({ text: SYSTEM.hi.bumpLogged, lang: 'hi-IN', rate: 0.95 });
    t.spoken[4].onend?.();
    await p;
    expect(t.chime.play).not.toHaveBeenCalled();
  });
});

describe('speechService singleton', () => {
  it('is a safe no-op where speech synthesis is unavailable', async () => {
    expect(speechService.isSupported()).toBe(false);
    await expect(speechService.say(CASE1)).resolves.toBe(false);
    expect(() => speechService.stop()).not.toThrow();
  });
});
