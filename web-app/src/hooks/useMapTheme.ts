// Map day/night theme. 'auto' follows the device clock (MAP_CONFIG night hours);
// the choice is remembered per device (MAP-SPEC 6.1).

import { useCallback, useEffect, useState } from 'react';
import { MAP_CONFIG } from '../utils/constants';
import { DARK, LIGHT } from '../theme/tokens';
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

const darkQuery = (): MediaQueryList | null =>
  typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

/** Auto is night when the clock says night or the OS is in dark mode, so chrome and map agree. */
const autoNight = () => isNightHour(new Date().getHours()) || darkQuery()?.matches === true;

/** Chrome follows the map theme: html[data-theme] and the browser bar colour. */
function applyChromeTheme(theme: MapTheme): void {
  if (typeof document === 'undefined') return;
  const dark = theme === 'night';
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  for (const m of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    m.content = dark ? DARK.surface : LIGHT.surface;
  }
}

/** main.tsx calls this before the first render, so a night start paints dark at once. */
export function initTheme(): void {
  const pref = readPref();
  applyChromeTheme(pref === 'auto' ? (autoNight() ? 'night' : 'day') : pref);
}

export function useMapTheme(): { theme: MapTheme; pref: ThemePref; cycle: () => void } {
  const [pref, setPref] = useState<ThemePref>(readPref);
  const [night, setNight] = useState(autoNight);

  useEffect(() => {
    if (pref !== 'auto') return;
    const tick = () => setNight(autoNight());
    tick();
    const id = window.setInterval(tick, 60_000);
    const mq = darkQuery();
    mq?.addEventListener?.('change', tick);
    return () => {
      window.clearInterval(id);
      mq?.removeEventListener?.('change', tick);
    };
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

  // UI-DIET-SPEC 5: the app chrome follows the map theme (CSS variables flip on data-theme).
  useEffect(() => {
    applyChromeTheme(theme);
  }, [theme]);
  return { theme, pref, cycle };
}
