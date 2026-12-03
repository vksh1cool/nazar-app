// Acceptance scenarios from VOICE-SPEC.md section 8.1 (cases 1-14, 17, 18, 22).
// rng = () => 0 and resetPicks() so phrasing #1 comes first. Hour 14 and English unless stated.

import { beforeEach, describe, expect, it } from 'vitest';
import type { Coordinates } from '../types';
import { resetPicks, type Lang } from './lines';
import {
  alertWindow,
  createPlannerState,
  markSpoken,
  onSpeechEnd,
  plan,
  type Candidate,
  type PlanInput,
  type PlannerState,
} from './planner';

const POS: Coordinates = { lat: 25.3176, lng: 82.9739 };
const zero = () => 0;

function c(
  id: string,
  distance: number,
  side: Candidate['side'] = 'left',
  extra: Partial<Candidate> = {}
): Candidate {
  return { id, type: 'pothole', distance, side, confirmations: 2, ...extra };
}

function input(candidates: Candidate[], o: Partial<PlanInput> = {}): PlanInput {
  return {
    now: 0,
    pos: POS,
    speedKmh: 25,
    lang: 'en' as Lang,
    raining: false,
    candidates,
    seenRides: () => 0,
    hour: 14,
    rng: zero,
    ...o,
  };
}

let state: PlannerState;
beforeEach(() => {
  resetPicks();
  state = createPlannerState();
});

describe('voice planner: exact lines (8.1)', () => {
  it('1. pothole 83 m left, 25 km/h, 2 confirmations', () => {
    const p = plan(state, input([c('a', 83)]))!;
    expect(p.text).toBe('Pothole in 80 metres, on your left. Ease off a little.');
    expect(p.tone).toMatchObject({ level: 'calm', rate: 0.95, pitch: 1, volume: 1 });
    expect(p.chime).toBe(true);
  });

  it('2. pothole 92 m right, 50 km/h is careful: slower and lower, same volume', () => {
    const p = plan(state, input([c('a', 92, 'right')], { speedKmh: 50 }))!;
    expect(p.text).toBe('Pothole in 90 metres, on your right. Slow down gently.');
    expect(p.tone).toMatchObject({ level: 'careful', rate: 0.88, pitch: 0.97, volume: 1 });
  });

  it('3. heading unknown leaves the side out', () => {
    expect(plan(state, input([c('a', 60, 'unknown')]))!.text).toBe(
      'Pothole in 60 metres. Ease off a little.'
    );
  });

  it('4. crawling at 10 km/h: no action phrase', () => {
    const p = plan(state, input([c('a', 40)], { speedKmh: 10 }))!;
    expect(p.text).toBe('Pothole in 40 metres, on your left.');
    expect(p.tone.level).toBe('calm');
  });

  it('5. night (hour 20) is careful with the night action', () => {
    const p = plan(state, input([c('a', 70)], { speedKmh: 30, hour: 20 }))!;
    expect(p.text).toBe("Pothole in 70 metres, on your left. Take it slow, it's dark.");
    expect(p.tone.level).toBe('careful');
  });

  it('6. potholes 70 m and 105 m, both left, merge into one line', () => {
    const p = plan(state, input([c('a', 70), c('b', 105)], { speedKmh: 30 }))!;
    expect(p.text).toBe('Two potholes ahead, both on your left. Ease off a little.');
    expect(p.ids).toEqual(['a', 'b']);
  });

  it('7. pothole 60 m left + garbage 90 m right: mixed group', () => {
    const p = plan(state, input([c('a', 60), c('g', 90, 'right', { type: 'garbage' })], { speedKmh: 30 }))!;
    expect(p.text).toBe('A pothole and some garbage ahead, in the next 90 metres. Ease off a little.');
  });

  it('8. repeat spot (2 earlier rides) at calm: repeat line, no action', () => {
    const p = plan(state, input([c('a', 80)], { seenRides: () => 2 }))!;
    expect(p.text).toBe('That pothole again, 80 metres, on your left.');
  });

  it('9. 4th hazard in 60 s goes brief, rough-stretch line once', () => {
    state.history = [-30_000, -20_000, -10_000];
    const p = plan(state, input([c('a', 50, 'right')]))!;
    expect(p.text).toBe("Rough road for a while. I'll keep it short. Pothole, right.");
    expect(p.tone.level).toBe('brief');
    markSpoken(state, p, 0, POS);
    onSpeechEnd(state, 2000);
    const p5 = plan(state, input([c('b', 50, 'right')], { now: 9000 }))!;
    expect(p5.text).toBe('Pothole, right.');
  });

  it('10. a hazard 15 m away is never started', () => {
    expect(plan(state, input([c('a', 15)]))).toBeNull();
  });

  it('11. cooldown: nothing at t=3 s, re-planned with the fresh distance at t=6 s', () => {
    onSpeechEnd(state, 0);
    expect(plan(state, input([c('a', 70, 'right')], { now: 3000, speedKmh: 30 }))).toBeNull();
    const p = plan(state, input([c('a', 45, 'right')], { now: 6000, speedKmh: 30 }))!;
    expect(p.text).toBe('Pothole in 50 metres, on your right. Ease off a little.');
  });

  it('12. GPS jitter 280 m ↔ 320 m within 2 min: spoken once only', () => {
    const p = plan(state, input([c('a', 80)]))!;
    markSpoken(state, p, 0, POS);
    onSpeechEnd(state, 3000);
    const away = { lat: POS.lat + 0.0029, lng: POS.lng }; // ~320 m
    const near = { lat: POS.lat + 0.0025, lng: POS.lng }; // ~280 m
    expect(plan(state, input([c('a', 80)], { now: 30_000, pos: away }))).toBeNull();
    expect(plan(state, input([c('a', 80)], { now: 60_000, pos: near }))).toBeNull();
    expect(plan(state, input([c('a', 80)], { now: 110_000, pos: POS }))).toBeNull();
    // Re-armed only after 300 m away AND 10 minutes.
    expect(plan(state, input([c('a', 80)], { now: 11 * 60_000, pos: away }))).not.toBeNull();
  });

  it('13. Hindi, pothole 83 m left: Devanagari line, slower rate', () => {
    const p = plan(state, input([c('a', 83)], { lang: 'hi' }))!;
    expect(p.text).toBe('80 मीटर आगे बाईं तरफ़ गड्ढा है। थोड़ा धीरे।');
    expect(p.textEn).toBe('Pothole in 80 metres, on your left. Ease off a little.');
    expect(p.tone.rate).toBeCloseTo(0.9, 2);
  });

  it('14. Hindi, case 6', () => {
    const p = plan(state, input([c('a', 70), c('b', 105)], { lang: 'hi', speedKmh: 30 }))!;
    expect(p.text).toBe('आगे दो गड्ढे हैं, दोनों बाईं तरफ़। थोड़ा धीरे।');
  });

  it('17. jam 200 m at 45 km/h', () => {
    const p = plan(state, input([c('j', 200, 'unknown', { type: 'jam' })], { speedKmh: 45 }))!;
    expect(p.text).toBe("Traffic's slow ahead, about 200 metres. Be ready to stop.");
    expect(p.tone.level).toBe('careful');
  });

  it('18. 6 confirmations makes it careful', () => {
    const p = plan(state, input([c('a', 80, 'left', { confirmations: 6 })]))!;
    expect(p.text).toBe('Pothole in 80 metres, on your left. Slow down gently.');
    expect(p.tone.level).toBe('careful');
  });

  it('22. same type twice in a row uses a different phrasing', () => {
    const first = plan(state, input([c('a', 80)], { rng: undefined }))!;
    markSpoken(state, first, 0, POS);
    onSpeechEnd(state, 1000);
    const second = plan(state, input([c('b', 80)], { now: 8000, rng: undefined }))!;
    expect(second.text).not.toBe(first.text);
  });
});

describe('voice planner: behaviour', () => {
  it('alert window is 90 m up to 40 km/h and 133 m at 60 km/h', () => {
    expect(alertWindow(40)).toBe(90);
    expect(Math.round(alertWindow(60))).toBe(133);
    expect(alertWindow(120)).toBe(150);
  });

  it('nothing is planned while a line is still playing', () => {
    const p = plan(state, input([c('a', 80)]))!;
    markSpoken(state, p, 0, POS);
    expect(plan(state, input([c('b', 60)], { now: 60_000 }))).toBeNull();
  });

  it('a jam never merges with potholes', () => {
    const p = plan(state, input([c('j', 50, 'unknown', { type: 'jam' }), c('a', 70)]))!;
    expect(p.ids).toEqual(['j']);
  });

  it('never says a banned word in any composed line', () => {
    const lines = [
      plan(createPlannerState(), input([c('a', 83)], { hour: 2, raining: true, speedKmh: 55 }))!.text,
      plan(createPlannerState(), input([c('a', 70), c('b', 90), c('d', 120)], { speedKmh: 30 }))!.text,
    ];
    for (const l of lines) expect(l).not.toMatch(/!|warning|danger|caution|urgent/i);
  });
});
