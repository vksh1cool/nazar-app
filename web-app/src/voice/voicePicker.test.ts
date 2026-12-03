import { describe, expect, it } from 'vitest';
import { pickVoice } from './voicePicker';
import { chimeService } from '../services/chime.service';

const v = (name: string, lang: string, localService = true) =>
  ({ name, lang, localService, default: false, voiceURI: name }) as SpeechSynthesisVoice;

describe('pickVoice (VOICE-SPEC 8.2)', () => {
  it('prefers a natural Indian voice over a plain one and never a novelty voice', () => {
    const voices = [
      v('Albert', 'en-US'),
      v('Rishi', 'en-IN'),
      v('Microsoft Neerja Online (Natural)', 'en-IN', false),
    ];
    expect(pickVoice(voices, 'en')?.name).toBe('Microsoft Neerja Online (Natural)');
  });

  it('returns null (browser default) when only a novelty voice exists', () => {
    expect(pickVoice([v('Albert', 'en-US')], 'en')).toBeNull();
  });

  it('picks a Hindi voice for hi, and null when none is installed', () => {
    expect(pickVoice([v('Rishi', 'en-IN'), v('Google हिन्दी', 'hi-IN')], 'hi')?.name).toBe('Google हिन्दी');
    expect(pickVoice([v('Rishi', 'en-IN')], 'hi')).toBeNull();
  });
});

describe('chimeService', () => {
  it('play() without a primed context returns at once and does not throw', async () => {
    const started = Date.now();
    await expect(chimeService.play()).resolves.toBeUndefined();
    expect(Date.now() - started).toBeLessThan(50);
  });
});
