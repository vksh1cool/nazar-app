// Small, always-loaded helpers for the lazy street map: the WebGL check and the
// lazy import (the MapLibre chunk only downloads when the map first renders).

import { lazy } from 'react';

export const loadNazarMap = () => lazy(() => import('./NazarMap'));

export const LazyNazarMap = loadNazarMap();

export function hasWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}
