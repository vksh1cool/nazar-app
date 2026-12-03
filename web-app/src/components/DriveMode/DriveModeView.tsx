// Drive Mode: glanceable, high-contrast UI for riders with a mounted phone.

import { Suspense, useEffect, useState } from 'react';
import { Activity, Bell, CircleCheck, Navigation, Satellite, TriangleAlert, Volume2 } from 'lucide-react';
import { useDriveAlerts } from '../../hooks/useDriveAlerts';
import { getNearbyReports, useMapStore } from '../../store/mapStore';
import { useUserStore } from '../../store/userStore';
import { toast } from '../../store/toastStore';
import { useDemoStore } from '../../store/demoStore';
import { speechService, type VoiceLanguage } from '../../services/speech.service';
import { locationService } from '../../services/location.service';
import { formatDistance } from '../../utils/geo';
import { cx } from '../../utils/cx';
import { REPORT_TYPE_META } from '../Report/reportTypes';
import { CategoryIcon } from '../Report/CategoryIcon';
import { hasWebGL, LazyNazarMap } from '../Map/mapSupport';
import { MapErrorBoundary } from '../Map/MapErrorBoundary';

const SPEED_WARNING_KMH = 60;
const ALERT_VISIBLE_MS = 8000;
const CARDINALS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const SIDE_LABEL = {
  left: 'on the left',
  right: 'on the right',
  center: 'in the middle',
  unknown: '',
} as const;
/** A bump this close to a known pothole confirms it instead of adding a duplicate. */
const BUMP_MATCH_RADIUS_M = 25;

/**
 * Demo stand-in for accelerometer pothole detection: treats a button press as
 * a hard jolt at the current GPS fix and logs (or confirms) a pothole there.
 */
function useSimulateBump() {
  const addReport = useMapStore((s) => s.addReport);
  const verifyReport = useMapStore((s) => s.verifyReport);
  const user = useUserStore((s) => s.user);

  return () => {
    const fix = locationService.getLastFix();
    if (!fix) {
      toast.warning('No GPS fix yet', 'Wait for GPS, then try again.');
      void speechService.saySystem('bumpNoGps');
      return;
    }
    const userId = user?.id ?? 'anonymous';
    const known = getNearbyReports(fix, BUMP_MATCH_RADIUS_M, (r) => r.type === 'pothole')[0];
    if (known) {
      if (!known.item.confirmedBy.includes(userId)) verifyReport(known.item.id, userId);
      toast.success('Bump matched a known pothole', 'Counted as a confirmation.');
      void speechService.saySystem('bumpMatched');
    } else {
      addReport({
        type: 'pothole',
        location: { lat: fix.lat, lng: fix.lng, accuracy: fix.accuracy },
        imageUrl: '',
        imageHash: '',
        description: 'Logged by Drive Mode from a bump (simulated for the demo).',
        status: 'unverified',
        reportedBy: userId,
      });
      toast.success('Bump detected', 'Logged a pothole here. Others confirm it before it alerts riders.');
      void speechService.saySystem('bumpLogged');
    }
  };
}

export function DriveModeView() {
  const { speedKmh, heading, nearby, lastAlert, alertsGiven, error } = useDriveAlerts();
  const [language, setLanguage] = useState<VoiceLanguage>(speechService.getLanguage());
  const [showAlert, setShowAlert] = useState(false);
  const accuracy = locationService.getLastFix()?.accuracy;
  const simulateBump = useSimulateBump();
  // Drive Mode keeps working without the street map (voice is the main channel).
  const [mapOk, setMapOk] = useState(hasWebGL);
  const riding = useDemoStore((s) => s.riding);

  // Leaving Drive Mode by any route ends a demo ride and hands GPS back.
  useEffect(() => () => useDemoStore.getState().stopDemoRide(), []);

  useEffect(() => {
    if (!lastAlert) return;
    setShowAlert(true);
    const timer = setTimeout(
      () => setShowAlert(false),
      Math.max(0, lastAlert.at + ALERT_VISIBLE_MS - Date.now())
    );
    return () => clearTimeout(timer);
  }, [lastAlert]);

  const changeLanguage = (lang: VoiceLanguage) => {
    setLanguage(lang);
    if (lang === speechService.getLanguage()) return;
    speechService.setLanguage(lang);
    void speechService.saySystem('langSwitched');
  };

  const speeding = speedKmh > SPEED_WARNING_KMH;
  const alertMeta = lastAlert ? REPORT_TYPE_META[lastAlert.type] : null;
  const AlertIcon = alertMeta?.icon;

  return (
    <div className="absolute inset-0 z-map flex flex-col overflow-hidden bg-zinc-950 px-4 pb-28 pt-24 text-white sm:px-6">
      {/* Status strip */}
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={cx(
            'inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium',
            error ? 'bg-red-500/15 text-red-300' : 'bg-white/10 text-zinc-200'
          )}
          role="status"
        >
          <Satellite size={16} aria-hidden />
          {error ? error : accuracy !== undefined ? `GPS ±${Math.round(accuracy)} m` : 'Searching for GPS...'}
        </span>
        {riding && (
          <span className="inline-flex h-9 items-center rounded-full bg-sky-500/20 px-3 text-sm font-semibold text-sky-200">
            Demo ride
          </span>
        )}
        <span className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white/10 px-3 text-sm font-medium text-zinc-200">
          <Bell size={16} aria-hidden />
          {alertsGiven} {alertsGiven === 1 ? 'alert' : 'alerts'}
        </span>
        <div
          role="radiogroup"
          aria-label="Voice alert language"
          className="ml-auto flex items-center rounded-full bg-white/10 p-1"
        >
          <Volume2 size={16} className="mx-2 text-zinc-400" aria-hidden />
          {(['en', 'hi'] as const).map((lang) => (
            <button
              key={lang}
              type="button"
              role="radio"
              aria-checked={language === lang}
              onClick={() => changeLanguage(lang)}
              className={cx(
                'h-7 rounded-full px-3 text-xs font-bold uppercase transition-colors',
                language === lang ? 'bg-white text-zinc-900' : 'text-zinc-300 hover:text-white'
              )}
            >
              {lang === 'en' ? 'EN' : 'हि'}
            </button>
          ))}
        </div>
      </div>

      {/* Road map with speed, heading and slow-down on top */}
      <div className="relative my-3 min-h-[200px] flex-1 overflow-hidden rounded-3xl bg-zinc-900 ring-1 ring-white/10">
        {mapOk && (
          <MapErrorBoundary onError={() => setMapOk(false)}>
            <Suspense fallback={<div className="absolute inset-0 bg-zinc-900" aria-busy />}>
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
          <div className="rounded-2xl bg-zinc-950/75 px-3 py-1.5 backdrop-blur" aria-live="off">
            <span className={cx('text-5xl font-bold leading-none tabular', speeding && 'text-amber-400')}>
              {Math.round(speedKmh)}
            </span>
            <span className="ml-1 text-sm font-medium text-zinc-400">km/h</span>
          </div>
          {speeding && (
            <p className="inline-flex items-center gap-2 rounded-full bg-amber-400 px-3 py-1.5 text-sm font-bold text-zinc-950">
              <TriangleAlert size={16} aria-hidden />
              Slow down
            </p>
          )}
        </div>
        <p className="pointer-events-none absolute right-3 top-3 z-controls inline-flex items-center gap-1.5 rounded-full bg-zinc-950/75 px-3 py-1.5 text-xs font-medium text-zinc-300 backdrop-blur">
          <Navigation
            size={14}
            className="text-sky-400 transition-transform duration-500"
            style={{ transform: `rotate(${heading ?? 0}deg)` }}
            aria-hidden
          />
          {heading === null ? 'Heading unknown' : `Heading ${CARDINALS[Math.round(heading / 45) % 8]}`}
        </p>
        {!mapOk && (
          <p className="absolute inset-x-0 bottom-3 text-center text-xs text-zinc-500">
            Map unavailable. Voice alerts still work.
          </p>
        )}
      </div>

      {/* Latest alert */}
      {showAlert && lastAlert && alertMeta && AlertIcon && (
        <div
          role="alert"
          className="mb-4 flex animate-sheet-up items-center gap-4 rounded-3xl p-5 text-white shadow-2xl"
          style={{ background: alertMeta.hex }}
        >
          <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-white/20">
            <AlertIcon size={34} strokeWidth={2.25} aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-2xl font-bold leading-tight">{alertMeta.label} ahead</p>
            <p className="mt-1 text-lg font-medium text-white/90">
              {formatDistance(lastAlert.distance)}
              {lastAlert.side !== 'unknown' && ` · ${SIDE_LABEL[lastAlert.side]}`}
            </p>
          </div>
        </div>
      )}

      {/* Hazards ahead */}
      <section
        aria-label="Verified hazards ahead"
        className="rounded-3xl bg-white/[0.06] p-4 ring-1 ring-white/10"
      >
        <h2 className="mb-2 text-sm font-semibold text-zinc-400">Ahead (verified, within 300 m)</h2>
        {nearby.length === 0 ? (
          <p className="flex items-center gap-2 py-2 text-base font-medium text-zinc-200">
            <CircleCheck size={20} className="text-emerald-400" aria-hidden />
            Road looks clear. Ride safe.
          </p>
        ) : (
          <ul className="max-h-24 space-y-2 overflow-y-auto sm:max-h-40">
            {nearby.slice(0, 5).map(({ item, distance }) => (
              <li key={item.id} className="flex items-center gap-3">
                <CategoryIcon type={item.type} size="sm" />
                <span className="flex-1 font-semibold">{REPORT_TYPE_META[item.type].label}</span>
                <span className="text-zinc-300 tabular">{formatDistance(distance)}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 hidden border-t border-white/10 pt-3 text-xs text-zinc-500 [@media(min-height:740px)]:block">
          Mount your phone before riding. Alerts are spoken, so there is no need to look at the screen.
        </p>
      </section>

      <button
        type="button"
        onClick={simulateBump}
        className="mt-3 inline-flex h-11 shrink-0 items-center gap-2 self-start rounded-full bg-white/10 px-4 text-sm font-semibold text-zinc-200 ring-1 ring-white/15 hover:bg-white/15"
      >
        <Activity size={16} aria-hidden />
        Simulate bump
        <span className="text-xs font-medium text-zinc-500">demo</span>
      </button>
    </div>
  );
}
