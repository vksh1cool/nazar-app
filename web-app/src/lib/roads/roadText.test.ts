// ROAD-QUALITY-SPEC section 9.2.
import { describe, expect, it } from 'vitest';
import type { Band } from './roadQuality';
import {
  BAND_NAMES,
  NOT_RATED_TEXT,
  aheadDistance,
  reasonText,
  reasonsLine,
  roadAheadLine,
  roadTitle,
  updatedText,
  type Lang,
} from './roadText';

// Same list as src/voice/lines.test.ts (VOICE-SPEC banned words), plus the words this spec names.
const BANNED =
  /!|\b(warning|danger|alert|attention|caution|immediately|urgent|hazard detected|please be advised|be careful|stay safe)\b|I've detected|कृपया|सावधान|खतरा/i;

describe('roadText', () => {
  it('1. five band names per language, in order, and Not rated', () => {
    expect(BAND_NAMES.en).toEqual(['Excellent', 'Good', 'Average', 'Poor', 'Very poor']);
    expect(BAND_NAMES.hi).toEqual(['बहुत अच्छी', 'अच्छी', 'ठीक-ठाक', 'खराब', 'बहुत खराब']);
    expect(NOT_RATED_TEXT).toEqual({ en: 'Not rated', hi: 'रेटिंग नहीं' });
  });

  it('2. pothole reason, rounded to 50 m, singular and plural', () => {
    expect(reasonText({ code: 'potholes', n: 2, lengthM: 412 }, 'en')).toBe('2 potholes in 400 m');
    expect(reasonText({ code: 'potholes', n: 1, lengthM: 412 }, 'en')).toBe('1 pothole in 400 m');
    expect(reasonText({ code: 'potholes', n: 2, lengthM: 412 }, 'hi')).toBe('400 मीटर में 2 गड्ढे');
    expect(reasonText({ code: 'potholes', n: 1, lengthM: 412 }, 'hi')).toBe('400 मीटर में 1 गड्ढा');
  });

  it('3. reasonsLine joins with a middle dot and keeps order', () => {
    expect(
      reasonsLine(
        [
          { code: 'potholes', n: 2, lengthM: 400 },
          { code: 'unpaved' },
          { code: 'unverified', n: 1 },
        ],
        'en'
      )
    ).toBe('2 potholes in 400 m · Unpaved road · 1 not confirmed yet');
    expect(reasonsLine([{ code: 'strict', tier: 'main' }], 'en')).toBe('Main road, rated strictly');
  });

  it('4. roadTitle', () => {
    expect(roadTitle(null, null, 'street', 'en')).toBe('Unnamed street');
    expect(roadTitle(null, null, 'street', 'hi')).toBe('बिना नाम की गली');
    expect(roadTitle('Durgakund Road', null, 'main', 'hi')).toBe('Durgakund Road');
    expect(roadTitle('Durgakund Road', 'दुर्गाकुंड रोड', 'main', 'hi')).toBe('दुर्गाकुंड रोड');
  });

  it('updatedText', () => {
    const now = Date.UTC(2026, 11, 3);
    expect(updatedText(now, now, 'en')).toBe('Last report today');
    expect(updatedText(now - 2 * 86_400_000, now, 'en')).toBe('Last report 2 days ago');
    expect(updatedText(now - 2 * 86_400_000, now, 'hi')).toBe('आख़िरी रिपोर्ट 2 दिन पहले');
  });

  it('5. roadAheadLine, Poor, 4 potholes, 1,500 m', () => {
    expect(roadAheadLine({ band: 3, potholes: 4, distM: 1500 }, 'en', 0)).toBe(
      'Poor road ahead. 4 potholes in the next 1.5 kilometres.'
    );
    const hi = roadAheadLine({ band: 3, potholes: 4, distM: 1500 }, 'hi', 0);
    expect(hi).toContain('डेढ़ किलोमीटर');
    expect(hi).toContain('4 गड्ढे');
    expect(aheadDistance(500, 'en')).toBe('500 metres');
    expect(aheadDistance(1000, 'en')).toBe('1 kilometre');
    expect(aheadDistance(2000, 'hi')).toBe('2 किलोमीटर');
    expect(roadAheadLine({ band: 2, potholes: 4, distM: 1500 }, 'en', 0)).toBe('');
  });

  it('6. every voice line: at most 14 English words, no banned word', () => {
    const langs: Lang[] = ['en', 'hi'];
    for (const lang of langs)
      for (const band of [3, 4] as Band[])
        for (const v of [0, 1] as const)
          for (const distM of [500, 1000, 1500, 2000]) {
            const line = roadAheadLine({ band, potholes: 12, distM }, lang, v);
            expect(line.length).toBeGreaterThan(0);
            expect(line, line).not.toMatch(BANNED);
            if (lang === 'en') expect(line.split(/\s+/).length, line).toBeLessThanOrEqual(14);
          }
  });
});
