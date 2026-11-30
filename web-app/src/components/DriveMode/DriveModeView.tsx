// Drive Mode: glanceable, high-contrast UI for riders with a mounted phone.

import { useEffect, useState } from 'react';
import { Bell, CircleCheck, Navigation, Satellite, TriangleAlert, Volume2 } from 'lucide-react';
import { useDriveAlerts } from '../../hooks/useDriveAlerts';
import { speechService, type VoiceLanguage } from '../../services/speech.service';
import { locationService } from '../../services/location.service';
import { formatDistance } from '../../utils/geo';
import { cx } from '../../utils/cx';
import { REPORT_TYPE_META } from '../Report/reportTypes';
import { CategoryIcon } from '../Report/CategoryIcon';

const SPEED_WARNING_KMH = 60;
const ALERT_VISIBLE_MS = 8000;
const CARDINALS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const SIDE_LABEL = { left: 'on the left', right: 'on the right', center: 'straight ahead' } as const;

export function DriveModeView() {
  const { speedKmh, heading, nearby, lastAlert, alertsGiven, error } = useDriveAlerts();
  const [language, setLanguage] = useState<VoiceLanguage>(speechService.getLanguage());
  const [showAlert, setShowAlert] = useState(false);
  const accuracy = locationService.getLastFix()?.accuracy;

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
    speechService.setLanguage(lang);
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

      {/* Speed + heading */}
      <div className="flex flex-1 flex-col items-center justify-center py-4">
        <div
          className={cx(
            'text-[6.5rem] font-bold leading-none tracking-tight tabular sm:text-[8rem]',
            speeding && 'text-amber-400'
          )}
          aria-live="off"
        >
          {Math.round(speedKmh)}
        </div>
        <div className="mt-1 text-lg font-medium text-zinc-400">km/h</div>
        <div className="mt-4 flex items-center gap-2 text-sm font-medium text-zinc-400">
          <Navigation
            size={18}
            className="text-sky-400 transition-transform duration-500"
            style={{ transform: `rotate(${heading ?? 0}deg)` }}
            aria-hidden
          />
          {heading === null ? 'Heading unknown' : `Heading ${CARDINALS[Math.round(heading / 45) % 8]}`}
        </div>
        {speeding && (
          <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-amber-400 px-4 py-2 font-bold text-zinc-950">
            <TriangleAlert size={18} aria-hidden />
            Slow down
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
              {formatDistance(lastAlert.distance)} · {SIDE_LABEL[lastAlert.side]}
            </p>
          </div>
        </div>
      )}

      {/* Hazards ahead */}
      <section
        aria-label="Verified hazards nearby"
        className="rounded-3xl bg-white/[0.06] p-4 ring-1 ring-white/10"
      >
        <h2 className="mb-2 text-sm font-semibold text-zinc-400">Verified hazards within 300 m</h2>
        {nearby.length === 0 ? (
          <p className="flex items-center gap-2 py-2 text-base font-medium text-zinc-200">
            <CircleCheck size={20} className="text-emerald-400" aria-hidden />
            Road looks clear. Ride safe.
          </p>
        ) : (
          <ul className="max-h-40 space-y-2 overflow-y-auto">
            {nearby.slice(0, 5).map(({ item, distance }) => (
              <li key={item.id} className="flex items-center gap-3">
                <CategoryIcon type={item.type} size="sm" />
                <span className="flex-1 font-semibold">{REPORT_TYPE_META[item.type].label}</span>
                <span className="text-zinc-300 tabular">{formatDistance(distance)}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 border-t border-white/10 pt-3 text-xs text-zinc-500">
          Mount your phone before riding. Alerts are spoken, so there is no need to look at the screen.
        </p>
      </section>
    </div>
  );
}
