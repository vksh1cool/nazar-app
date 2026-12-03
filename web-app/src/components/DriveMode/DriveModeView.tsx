// Drive Mode: glanceable, high-contrast UI for riders with a mounted phone.

import { Suspense, useEffect, useState } from 'react';
import { Bell, CircleCheck, Navigation } from 'lucide-react';
import { useDriveAlerts } from '../../hooks/useDriveAlerts';
import { useDemoStore } from '../../store/demoStore';
import { useMapStore } from '../../store/mapStore';
import { speechService } from '../../services/speech.service';
import { formatDistance } from '../../utils/geo';
import { cx } from '../../utils/cx';
import { REPORT_TYPE_META } from '../Report/reportTypes';
import { CategoryIcon } from '../Report/CategoryIcon';
import { hasWebGL, LazyNazarMap } from '../Map/mapSupport';
import { MapErrorBoundary } from '../Map/MapErrorBoundary';

const ALERT_VISIBLE_MS = 8000;
const CARDINALS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const SIDE_LABEL = {
  left: 'on the left',
  right: 'on the right',
  center: 'in the middle',
  unknown: '',
} as const;
export function DriveModeView() {
  const { speedKmh, heading, accuracy, nearby, lastAlert, alertsGiven, error, gpsWeak, gpsLost } = useDriveAlerts();
  const [showAlert, setShowAlert] = useState(false);
  // Drive Mode keeps working without the street map (voice is the main channel).
  const [mapOk, setMapOk] = useState(hasWebGL);

  // Leaving Drive Mode by any route ends a demo ride and hands GPS back. StrictMode runs this
  // cleanup once right after mount in dev; Drive Mode is still on then, so the ride keeps going.
  useEffect(
    () => () => {
      if (!useMapStore.getState().driveMode) useDemoStore.getState().stopDemoRide();
    },
    []
  );

  useEffect(() => {
    if (!lastAlert) return;
    setShowAlert(true);
    const timer = setTimeout(
      () => setShowAlert(false),
      Math.max(0, lastAlert.at + ALERT_VISIBLE_MS - Date.now())
    );
    return () => clearTimeout(timer);
  }, [lastAlert]);

  const alertMeta = lastAlert ? REPORT_TYPE_META[lastAlert.type] : null;
  const AlertIcon = alertMeta?.icon;

  return (
    <div
      data-theme="dark"
      className="absolute inset-0 z-map flex flex-col overflow-hidden bg-canvas px-4 pb-28 pt-24 text-ink sm:px-6"
    >
      {/* Status strip */}
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={cx(
            'inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium',
            error || gpsLost || gpsWeak ? 'bg-danger-soft text-ink' : 'bg-surface text-ink-2'
          )}
          role="status"
        >
          {error
            ? error
            : gpsLost
              ? 'GPS lost: alerts paused'
              : accuracy === null
                ? 'Searching for GPS...'
                : gpsWeak
                  ? `GPS weak (±${Math.round(accuracy)} m): alerts paused`
                  : `GPS ±${Math.round(accuracy)} m`}
        </span>
        <span className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-surface px-3 text-sm font-medium text-ink-2">
          <Bell size={16} aria-hidden />
          {alertsGiven} {alertsGiven === 1 ? 'alert' : 'alerts'}
        </span>
      </div>

      {/* Road map with speed and heading on top */}
      <div className="relative my-3 min-h-[200px] flex-1 [@media(max-height:700px)]:min-h-[120px] overflow-hidden rounded-xl border border-line bg-surface">
        {mapOk && (
          <MapErrorBoundary onError={() => setMapOk(false)}>
            <Suspense fallback={<div className="absolute inset-0 bg-surface" aria-busy />}>
              <LazyNazarMap
                mode="drive"
                heading={heading}
                speedKmh={speedKmh}
                alertingId={showAlert ? (lastAlert?.reportId ?? null) : null}
                onUnavailable={() => setMapOk(false)}
              />
            </Suspense>
          </MapErrorBoundary>
        )}
        <div className="pointer-events-none absolute left-3 top-3 z-controls flex flex-col items-start gap-2">
          <div className="rounded-xl bg-surface px-3 py-1.5" aria-live="off">
            <span className="text-5xl font-semibold leading-none tabular">{Math.round(speedKmh)}</span>
            <span className="ml-1 text-sm font-medium text-ink-2">km/h</span>
          </div>
        </div>
        <p className="pointer-events-none absolute right-3 top-3 z-controls inline-flex items-center gap-1.5 rounded-xl bg-surface px-3 py-1.5 text-xs font-medium text-ink-2">
          <Navigation
            size={14}
            className="text-ink-2"
            style={{ transform: `rotate(${heading ?? 0}deg)` }}
            aria-hidden
          />
          {heading === null ? 'Heading unknown' : `Heading ${CARDINALS[Math.round(heading / 45) % 8]}`}
        </p>
        {!mapOk && (
          <p className="absolute inset-x-0 bottom-3 text-center text-xs text-ink-2">
            {'speechSynthesis' in window ? 'Map unavailable. Voice alerts still work.' : 'Map unavailable.'}
          </p>
        )}
      </div>

      {!speechService.isSupported() && (
        <p className="mb-3 rounded-xl bg-surface px-4 py-3 text-sm text-ink-2">
          Voice alerts are not available in this browser. The screen will still show hazards ahead.
        </p>
      )}

      {/* Latest alert */}
      {showAlert && lastAlert && alertMeta && AlertIcon && (
        <div
          role="alert"
          className="mb-4 flex items-center gap-4 rounded-xl border-l-4 border-danger bg-surface p-4"
        >
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-subtle text-danger">
            <AlertIcon size={32} strokeWidth={2.25} aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-xl font-semibold leading-tight text-ink">{alertMeta.label} ahead</p>
            <p className="mt-1 text-base font-medium text-ink-2">
              {formatDistance(lastAlert.distance)}
              {lastAlert.side !== 'unknown' && ` · ${SIDE_LABEL[lastAlert.side]}`}
            </p>
          </div>
        </div>
      )}

      {/* Hazards ahead */}
      <section
        aria-label="Verified hazards ahead"
        className="rounded-xl border border-line bg-surface p-4"
      >
        <h2 className="mb-2 text-sm font-semibold text-ink-2">Ahead (verified, within 300 m)</h2>
        {nearby.length === 0 ? (
          <p className="flex items-center gap-2 py-2 text-base font-medium text-ink">
            <CircleCheck size={20} className="text-ink-2" aria-hidden />
            Road looks clear. Ride safe.
          </p>
        ) : (
          <ul className="max-h-24 space-y-2 overflow-y-auto sm:max-h-40">
            {nearby.slice(0, 5).map(({ item, distance }) => (
              <li key={item.id} className="flex items-center gap-3">
                <CategoryIcon type={item.type} size="sm" />
                <span className="flex-1 font-semibold">{REPORT_TYPE_META[item.type].label}</span>
                <span className="text-ink-2 tabular">{formatDistance(distance)}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 hidden border-t border-line pt-3 text-xs text-ink-2 [@media(min-height:740px)]:block">
          Mount your phone before riding. Alerts are spoken, so there is no need to look at the screen.
        </p>
      </section>
    </div>
  );
}
