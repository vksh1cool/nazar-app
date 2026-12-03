// Drive Mode engine: one GPS subscription, spatial-index proximity checks,
// and calm voice alerts planned by src/voice/planner.ts (spacing, merging, no repeats).

import { useEffect, useRef, useState } from 'react';
import type { Coordinates, Report, VoiceAlert } from '../types';
import { locationService } from '../services/location.service';
import { speechService } from '../services/speech.service';
import { getNearbyReports, useMapStore } from '../store/mapStore';
import { calculateBearing, calculateSide } from '../utils/geo';
import { VOICE_CONFIG } from '../utils/constants';
import type { SpatialHit } from '../lib/geo/spatialIndex';
import { createPlannerState, markSpoken, onSpeechEnd, plan, type Candidate } from '../voice/planner';
import { bumpSeen, loadSeen } from '../voice/seen';

/** Radius of the "nearby" list shown on screen. */
const NEARBY_RADIUS_M = 300;
/** Hazards more than this many degrees off the heading count as behind. */
const AHEAD_CONE_DEG = 75;
/** Retry after a system line (drive start, GPS back) is still playing. */
const BUSY_RETRY_MS = 1000;

export interface DriveAlertsState {
  location: Coordinates | null;
  speedKmh: number;
  heading: number | null;
  /** GPS accuracy of the latest fix in metres, null before the first fix. */
  accuracy: number | null;
  nearby: SpatialHit<Report>[];
  lastAlert: (VoiceAlert & { reportId: string; at: number }) | null;
  alertsGiven: number;
  error: string | null;
  /** Latest fix too coarse or a jump: hazard alerts are paused. */
  gpsWeak: boolean;
  /** No fix and a probe failed: hazard alerts are paused. */
  gpsLost: boolean;
}

interface Fix {
  location: Coordinates;
  heading: number | null;
  speedKmh: number;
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
    accuracy: null,
    nearby: [],
    lastAlert: null,
    alertsGiven: 0,
    error: null,
    gpsWeak: false,
    gpsLost: false,
  });

  const planner = useRef(createPlannerState());
  /** Seen counts from earlier rides, frozen at ride start. */
  const earlierRides = useRef(loadSeen());
  const bumpedThisRide = useRef(new Set<string>());
  const lastFixRef = useRef<Fix | null>(null);
  const replanTimer = useRef<ReturnType<typeof setTimeout>>();
  const evaluateRef = useRef<(fix: Fix) => void>(() => undefined);
  const alive = useRef(true);
  /** No fix for gpsLostMs: no hazard lines until the next fix. */
  const gpsLost = useRef(false);

  evaluateRef.current = (fix: Fix) => {
    if (!alive.current) return;
    const { location, heading, speedKmh } = fix;
    const within = getNearbyReports(location, NEARBY_RADIUS_M, (r) => r.status === 'verified');
    // Only what is ahead: a hazard already passed is never listed or spoken.
    const nearby =
      heading === null
        ? within
        : within.filter(
            ({ item }) => angleBetween(heading, calculateBearing(location, item.location)) <= AHEAD_CONE_DEG
          );
    setState((prev) => ({ ...prev, location, heading, nearby }));

    const replanIn = (ms: number) => {
      clearTimeout(replanTimer.current);
      replanTimer.current = setTimeout(() => {
        if (alive.current && lastFixRef.current) evaluateRef.current(lastFixRef.current);
      }, ms);
    };

    if (gpsLost.current || speechService.isSuppressed()) return; // GPS gone, or SOS siren: hazard speech is quiet
    if (speechService.isBusy()) {
      replanIn(BUSY_RETRY_MS);
      return;
    }

    const candidates: Candidate[] = [];
    for (const { item, distance } of nearby) {
      const bearing = calculateBearing(location, item.location);
      candidates.push({
        id: item.id,
        type: item.type,
        distance,
        side: heading === null ? 'unknown' : calculateSide(heading, bearing),
        confirmations: item.confirmations,
      });
    }

    const now = Date.now();
    const p = plan(planner.current, {
      now,
      pos: location,
      speedKmh,
      lang: speechService.getLanguage(),
      raining: false, // rain (Open-Meteo) is optional P2 and not built
      candidates,
      seenRides: (id) => earlierRides.current[id]?.count ?? 0,
      hour: new Date(now).getHours(),
    });

    if (!p) {
      const until = planner.current.cooldownUntil;
      // REPLAN when the cooldown ends, with the newest fix.
      if (candidates.length && until > now && Number.isFinite(until)) replanIn(until - now);
      return;
    }

    markSpoken(planner.current, p, now, location);
    for (const id of p.ids) {
      if (bumpedThisRide.current.has(id)) continue;
      bumpedThisRide.current.add(id);
      bumpSeen(id, now);
    }

    const n = p.nearest;
    setState((prev) => ({
      ...prev,
      lastAlert: { distance: n.distance, side: n.side, type: n.type, text: p.text, reportId: n.id, at: now },
      alertsGiven: prev.alertsGiven + 1,
    }));

    speechService
      .say({
        text: p.text,
        textEn: p.textEn,
        lang: p.lang,
        rate: p.tone.rate,
        pitch: p.tone.pitch,
        volume: p.tone.volume,
        gapMs: p.tone.gapMs,
        chime: p.chime,
      })
      .catch(() => false)
      .finally(() => {
        onSpeechEnd(planner.current, Date.now());
        replanIn(VOICE_CONFIG.cooldownMs);
      });
  };

  // Single GPS subscription for the lifetime of Drive Mode, plus the GPS-lost timer.
  useEffect(() => {
    let gpsTimer: ReturnType<typeof setTimeout> | undefined;
    let active = true;

    // A phone at rest (or desktop Chrome) may send no watch callbacks while the
    // position is unchanged, so silence alone is not "GPS lost": probe once first.
    const armGpsTimer = () => {
      clearTimeout(gpsTimer);
      gpsTimer = setTimeout(() => {
        locationService
          .getCurrentLocation({ highAccuracy: true })
          .then(() => {
            if (active) armGpsTimer();
          })
          .catch(() => {
            if (!active || gpsLost.current) return;
            gpsLost.current = true;
            setState((prev) => ({ ...prev, gpsLost: true }));
            void speechService.saySystem('gpsLost');
          });
      }, VOICE_CONFIG.gpsLostMs);
    };

    const unsubscribe = locationService.subscribe(
      (fix) => {
        const usable = !fix.jump && locationService.isAccuracyAcceptable(fix.accuracy);
        setState((prev) => ({
          ...prev,
          speedKmh: fix.jump ? prev.speedKmh : fix.speedKmh ?? 0,
          accuracy: fix.accuracy,
          error: null,
          gpsWeak: !usable,
          gpsLost: false,
        }));
        armGpsTimer();

        if (gpsLost.current) {
          gpsLost.current = false;
          void speechService.saySystem('gpsBack');
        }
        if (fix.jump) return; // position unchanged until a second fix agrees

        const location = { lat: fix.lat, lng: fix.lng };
        const current: Fix = { location, heading: fix.heading, speedKmh: fix.speedKmh ?? 0 };
        setUserLocation(location);
        if (!usable) {
          // Coarse fix: show where we think we are, but no confident hazard lines.
          setState((prev) => ({ ...prev, location, heading: current.heading, nearby: [] }));
          return;
        }
        lastFixRef.current = current;
        evaluateRef.current(current);
      },
      (error) => setState((prev) => ({ ...prev, error: error.message }))
    );

    return () => {
      active = false;
      unsubscribe();
      clearTimeout(gpsTimer);
    };
  }, [setUserLocation]);

  // Report data changed (e.g. background refresh): re-check against the last fix.
  useEffect(() => {
    if (lastFixRef.current) evaluateRef.current(lastFixRef.current);
  }, [reportsVersion]);

  // Leaving Drive Mode: stop speech and any pending re-plan.
  useEffect(() => {
    // Set on mount too: StrictMode runs the cleanup once in dev and then mounts again.
    alive.current = true;
    return () => {
      alive.current = false;
      clearTimeout(replanTimer.current);
      speechService.stop();
    };
  }, []);

  return state;
}
