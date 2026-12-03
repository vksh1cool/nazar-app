// One palette for the whole app (UI-DIET-SPEC 2.1). Change a colour here and in index.css;
// tokens.test.ts checks both. MapLibre cannot read CSS variables, so the map imports hex from here.
import { ROAD_CONFIG } from '../utils/constants';

export const LIGHT = {
  canvas: '#f5f5f5',
  surface: '#ffffff',
  subtle: '#f0f0f1',
  line: '#e4e4e7',
  ink: '#18181b',
  ink2: '#52525b',
  ink3: '#6b6b73', // 4.9:1 on canvas, 4.6:1 on subtle (AA)
  accent: '#1d4ed8',
  danger: '#dc2626',
  dangerSoft: '#fef2f2',
  dangerInk: '#b91c1c', // red text; danger stays for fills
} as const;

export const DARK = {
  canvas: '#09090b',
  surface: '#18181b',
  subtle: '#27272a',
  line: '#3f3f46',
  ink: '#f4f4f5',
  ink2: '#a1a1aa',
  ink3: '#8c8c96',
  accent: '#2563eb',
  danger: '#dc2626',
  dangerSoft: '#450a0a',
  dangerInk: '#f87171',
} as const;

/** Map-only colours (same in day and night styles). */
export const MAP = {
  hazardConfirmed: LIGHT.danger, // MAP-SPEC 4.3: red = confirmed
  hazardUnverified: LIGHT.ink3, // grey = unverified
  pending: LIGHT.ink2, // was amber
  rider: '#a1a1aa', // demo riders, was violet
  you: LIGHT.accent, // user dot, was sky
  stroke: '#ffffff',
} as const;

/**
 * Road quality, best to worst: the only extra colour scale (UI-DIET-SPEC 0). The five muted
 * steps and their names belong to the road-quality feature (ROAD_CONFIG.bandColors, roadText
 * BAND_NAMES); this re-export keeps every colour reachable from one module.
 * Only for road lines, the legend and a small dot next to the band word.
 */
export const ROAD = ROAD_CONFIG.bandColors;
