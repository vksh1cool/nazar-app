// Map day/night theme. 'auto' follows the device clock (MAP_CONFIG night hours);
// the choice is remembered per device (MAP-SPEC 6.1).

import { useCallback, useEffect, useState } from 'react';
import { MAP_CONFIG } from '../utils/constants';
import type { MapTheme } from '../components/Map/mapStyle';

export type ThemePref = 'auto' | 'day' | 'night';

const KEY = 'nazar.mapTheme';
const ORDER: ThemePref[] = ['auto', 'day', 'night'];

function readPref(): ThemePref {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'day' || v === 'night' || v === 'auto' ? v : 'auto';
  } catch {
    return 'auto';
  }
}

export function isNightHour(hour: number): boolean {
  return hour >= MAP_CONFIG.nightFromHour || hour < MAP_CONFIG.nightToHour;
}

export function useMapTheme(): { theme: MapTheme; pref: ThemePref; cycle: () => void } {
  const [pref, setPref] = useState<ThemePref>(readPref);
  const [night, setNight] = useState(() => isNightHour(new Date().getHours()));

  useEffect(() => {
    if (pref !== 'auto') return;
    const tick = () => setNight(isNightHour(new Date().getHours()));
    tick();
    const id = window.setInterval(tick, 60_000);
    return () => window.clearInterval(id);
  }, [pref]);

  const cycle = useCallback(() => {
    setPref((p) => {
      const next = ORDER[(ORDER.indexOf(p) + 1) % ORDER.length];
      try {
        localStorage.setItem(KEY, next);
      } catch {
        /* private mode: keep it for this session only */
      }
      return next;
    });
  }, []);

  const theme: MapTheme = pref === 'auto' ? (night ? 'night' : 'day') : pref;
  return { theme, pref, cycle };
}
