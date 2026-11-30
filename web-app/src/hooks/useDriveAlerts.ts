// Drive Mode engine: one GPS subscription, spatial-index proximity checks,
// heading-aware voice alerts.

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Coordinates, Report, VoiceAlert } from '../types';
import { locationService } from '../services/location.service';
import { speechService } from '../services/speech.service';
import { getNearbyReports, useMapStore } from '../store/mapStore';
import { calculateBearing, calculateSide } from '../utils/geo';
import { DRIVE_MODE_CONFIG } from '../utils/constants';
import type { SpatialHit } from '../lib/geo/spatialIndex';

/** Radius of the "nearby" list shown on screen. */
const NEARBY_RADIUS_M = 300;
/** Hazards more than this many degrees off the heading count as behind. */
const AHEAD_CONE_DEG = 75;

export interface DriveAlertsState {
  location: Coordinates | null;
  speedKmh: number;
  heading: number | null;
  nearby: SpatialHit<Report>[];
  lastAlert: (VoiceAlert & { reportId: string; at: number }) | null;
  alertsGiven: number;
  error: string | null;
}

function angleBetween(a: number, b: number): number {
  const diff = Math.abs(a - b) % 360;
  return diff > 180 ? 360 - diff : diff;
}

export function useDriveAlerts(): DriveAlertsState {
  const setUserLocation = useMapStore((s) => s.setUserLocation);
  // Re-run proximity checks when report data changes, without re-subscribing to GPS.
  const reportsVersion = useMapStore((s) => s.reports);

  const [state, setState] = useState<DriveAlertsState>({
    location: null,
    speedKmh: 0,
    heading: null,
    nearby: [],
    lastAlert: null,
    alertsGiven: 0,
    error: null,
  });

  // Reports already announced; cleared once the driver has moved well past them.
  const alerted = useRef(new Set<string>());
  const lastFixRef = useRef<{
    location: Coordinates;
    heading: number | null;
  } | null>(null);

  const evaluate = useCallback((location: Coordinates, heading: number | null) => {
    const nearby = getNearbyReports(location, NEARBY_RADIUS_M, (r) => r.status === 'verified');
    const nearbyIds = new Set(nearby.map((h) => h.item.id));

    // Re-arm hazards we've left behind so they alert again next time.
    for (const id of alerted.current) {
      if (!nearbyIds.has(id)) alerted.current.delete(id);
    }

    let alert: DriveAlertsState['lastAlert'] = null;
    for (const { item, distance } of nearby) {
      if (distance > DRIVE_MODE_CONFIG.alertDistance || alerted.current.has(item.id)) continue;

      const bearing = calculateBearing(location, item.location);
      if (heading !== null && angleBetween(heading, bearing) > AHEAD_CONE_DEG) continue;

      alerted.current.add(item.id);
      const side = heading === null ? 'center' : calculateSide(heading, bearing);
      const voice = speechService.generateAlert({
        distance,
        side,
        type: item.type,
      });
      speechService.speak(voice).catch(() => undefined);
      alert = { ...voice, reportId: item.id, at: Date.now() };
      break; // one announcement per fix keeps speech intelligible
    }

    setState((prev) => ({
      ...prev,
      location,
      heading,
      nearby,
      lastAlert: alert ?? prev.lastAlert,
      alertsGiven: prev.alertsGiven + (alert ? 1 : 0),
    }));
  }, []);

  // Single GPS subscription for the lifetime of Drive Mode.
  useEffect(() => {
    const unsubscribe = locationService.subscribe(
      (fix) => {
        const location = { lat: fix.lat, lng: fix.lng };
        lastFixRef.current = { location, heading: fix.heading };
        setUserLocation(location);
        setState((prev) => ({
          ...prev,
          speedKmh: fix.speedKmh ?? 0,
          error: null,
        }));
        evaluate(location, fix.heading);
      },
      (error) => setState((prev) => ({ ...prev, error: error.message }))
    );

    return unsubscribe;
  }, [setUserLocation, evaluate]);

  // Report data changed (e.g. background refresh): re-check against the last fix.
  useEffect(() => {
    if (lastFixRef.current) evaluate(lastFixRef.current.location, lastFixRef.current.heading);
  }, [reportsVersion, evaluate]);

  // Stop any in-progress announcement when leaving Drive Mode.
  useEffect(() => () => speechService.stop(), []);

  return state;
}
