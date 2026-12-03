// Drive Mode follow camera (MAP-SPEC 7): heading-up, tilted, zoom by speed,
// user dot in the lower third. Pauses when the rider drags the map and
// resumes after MAP_CONFIG.drive.resumeFollowMs or on "Re-centre".

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { MapRef } from 'react-map-gl/maplibre';
import type { Coordinates } from '../types';
import { MAP_CONFIG } from '../utils/constants';
import { driveZoom, lerpAngle } from '../lib/geo/viewport';
import { isLite } from '../store/perfStore';

/** Below this a GPS heading is noise and would spin the map. */
const MIN_HEADING_SPEED_KMH = 5;

interface FollowInput {
  enabled: boolean;
  location: Coordinates | null;
  heading: number | null;
  speedKmh: number;
  mapHeight: number;
}

export function useFollowCamera(mapRef: RefObject<MapRef>, input: FollowInput) {
  const { enabled, location, heading, speedKmh, mapHeight } = input;
  const [paused, setPaused] = useState(false);
  const bearing = useRef<number | null>(null);
  const resumeTimer = useRef<number>();

  const pause = useCallback(() => {
    window.clearTimeout(resumeTimer.current);
    setPaused(true);
  }, []);

  const scheduleResume = useCallback(() => {
    window.clearTimeout(resumeTimer.current);
    resumeTimer.current = window.setTimeout(() => setPaused(false), MAP_CONFIG.drive.resumeFollowMs);
  }, []);

  const recenter = useCallback(() => {
    window.clearTimeout(resumeTimer.current);
    setPaused(false);
  }, []);

  useEffect(() => () => window.clearTimeout(resumeTimer.current), []);

  useEffect(() => {
    if (!enabled || paused || !location) return;
    const map = mapRef.current?.getMap();
    if (!map) return;
    if (heading !== null && speedKmh >= MIN_HEADING_SPEED_KMH) {
      bearing.current = bearing.current === null ? heading : lerpAngle(bearing.current, heading, 0.35);
    }
    const lite = isLite(); // Lite: flat and jump, no easing (UI-DIET-SPEC 6.2)
    // Reduced motion: jump, no glide. essential:true would skip MapLibre's own check.
    const still =
      lite || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
    map.easeTo({
      center: [location.lng, location.lat],
      bearing: bearing.current ?? map.getBearing(),
      pitch: lite ? 0 : MAP_CONFIG.drive.pitch,
      zoom: driveZoom(speedKmh, MAP_CONFIG.drive),
      duration: still ? 0 : 900,
      easing: (t) => t,
      essential: true,
      offset: [0, mapHeight * 0.2],
    });
  }, [enabled, paused, location, heading, speedKmh, mapHeight, mapRef]);

  return { paused, pause, scheduleResume, recenter };
}
