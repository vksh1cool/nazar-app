// Lint over the whole line bank (VOICE-SPEC.md 8.3): no alarm words, short English,
// Hindi all in Devanagari so hi-IN voices read it cleanly.

import { describe, expect, it } from 'vitest';
import type { ReportType } from '../types';
import {
  ACTION,
  BRIEF,
  BRIEF_GROUP,
  BRIEF_MIXED,
  GROUP,
  HAZARD,
  MIXED,
  PLURAL,
  REPEAT,
  SIDE,
  SIDE_BRIEF,
  SYSTEM,
  countWord,
  groupSide,
  joinList,
  listItem,
  pickIndex,
  resetPicks,
  spokenDistance,
  type Lang,
  type Side,
} from './lines';

const BANNED =
  /!|\b(warning|danger|alert:|attention|caution|immediately|urgent|hazard detected|please be advised|be careful|stay safe)\b|I've detected|कृपया|सावधान|खतरा/i;
const LANGS: Lang[] = ['en', 'hi'];
const TYPES: ReportType[] = ['pothole', 'garbage', 'jam'];
const SIDES: Side[] = ['left', 'right', 'center', 'unknown'];

function renderAll(lang: Lang): string[] {
  const d = spokenDistance(80, lang);
  const out: string[] = [];
  for (const type of TYPES) {
    for (const side of SIDES) {
      for (const fn of [...HAZARD[lang][type], ...REPEAT[lang][type]]) out.push(fn(d, SIDE[lang][side]));
      out.push(BRIEF[lang][type](SIDE_BRIEF[lang][side]));
    }
  }
  for (const type of ['pothole', 'garbage'] as const) {
    for (const n of [2, 3, 5]) {
      for (const sides of [
        ['left', 'left'],
        ['left', 'left', 'left'],
        ['left', 'right'],
        ['unknown', 'left'],
      ] as Side[][]) {
        const g = { n: countWord(n, lang), noun: PLURAL[lang][type], group: groupSide(sides, lang), span: d };
        for (const fn of GROUP[lang]) out.push(fn(g));
        out.push(BRIEF_GROUP[lang](g.n, g.noun, SIDE_BRIEF[lang][sides[0]]));
      }
    }
  }
  const list = joinList([listItem('pothole', 1, lang), listItem('garbage', 2, lang)], lang);
  for (const fn of MIXED[lang]) out.push(fn({ list, span: d }));
  out.push(BRIEF_MIXED[lang](list));
  for (const phrases of Object.values(ACTION[lang])) out.push(...phrases);
  out.push(...Object.values(SYSTEM[lang]));
  return out;
}

describe('voice line bank', () => {
  it.each(LANGS)('%s: no banned word, no exclamation mark', (lang) => {
    for (const line of renderAll(lang)) expect(line, line).not.toMatch(BANNED);
  });

  it('English: every line is 14 words or fewer, system lines included', () => {
    for (const line of renderAll('en')) expect(line.split(/\s+/).length, line).toBeLessThanOrEqual(14);
  });

  it('Hindi: every line is Devanagari (no Latin letters)', () => {
    for (const line of renderAll('hi')) expect(line, line).not.toMatch(/[A-Za-z]/);
  });

  it('every phrasing list has the same length in both languages (so the English twin matches)', () => {
    for (const type of TYPES) {
      expect(HAZARD.hi[type].length).toBe(HAZARD.en[type].length);
      expect(REPEAT.hi[type].length).toBe(REPEAT.en[type].length);
    }
    for (const key of Object.keys(ACTION.en) as (keyof typeof ACTION.en)[]) {
      expect(ACTION.hi[key].length).toBe(ACTION.en[key].length);
    }
    expect(GROUP.hi.length).toBe(GROUP.en.length);
    expect(MIXED.hi.length).toBe(MIXED.en.length);
  });

  it('rounds distances: 10 m steps under 100 m, 50 m steps from 100 m, never under 20', () => {
    expect(spokenDistance(83, 'en')).toBe('80 metres');
    expect(spokenDistance(45, 'en')).toBe('50 metres');
    expect(spokenDistance(133, 'en')).toBe('150 metres');
    expect(spokenDistance(12, 'hi')).toBe('20 मीटर');
  });

  it('never plays the same phrasing twice in a row', () => {
    resetPicks();
    let prev = -1;
    for (let i = 0; i < 20; i++) {
      const next = pickIndex('hazard:pothole', 3);
      expect(next).not.toBe(prev);
      prev = next;
    }
  });
});
