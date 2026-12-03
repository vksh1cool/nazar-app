// Traffic officer screen (demo): jam alerts raised by crowd detection.

import { Car, CircleCheck, ExternalLink, MapPin, ShieldCheck, User } from 'lucide-react';
import { useDemoStore } from '../../store/demoStore';
import { useUserStore } from '../../store/userStore';
import { formatTimestamp } from '../../utils/helpers';
import { Button } from '../ui/Button';
import { WorstRoads } from '../Officer/WorstRoads';

export function OfficerView() {
  const alerts = useDemoStore((s) => s.alerts);
  const acknowledge = useDemoStore((s) => s.acknowledge);
  const setRole = useUserStore((s) => s.setRole);

  return (
    <main
      aria-labelledby="officer-title"
      className="absolute inset-0 z-map flex flex-col overflow-y-auto bg-canvas px-4 pb-28 pt-[max(1rem,env(safe-area-inset-top))] text-ink"
      data-theme="dark"
    >
      <div className="mx-auto w-full max-w-md">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <h2 id="officer-title" className="flex items-center gap-2 text-xl font-semibold">
              <ShieldCheck size={20} className="text-accent" aria-hidden />
              Traffic officer
            </h2>
            <p className="text-sm text-ink-3">Demo screen · simulated alerts</p>
          </div>
          <button
            type="button"
            onClick={() => setRole('citizen')}
            className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-subtle px-4 text-sm font-semibold hover:bg-line"
          >
            <User size={16} aria-hidden />
            Citizen mode
          </button>
        </div>

        <WorstRoads />

        {alerts.length === 0 ? (
          <p className="mt-10 rounded-xl bg-subtle p-5 text-center text-ink-3">
            No alerts yet. In citizen mode, run "Simulate traffic jam" from Profile, Demo.
          </p>
        ) : (
          <ul className="mt-6 space-y-3" aria-live="polite">
            {alerts.map((a) => (
              <li key={a.id} className="rounded-xl bg-surface p-4 border border-line">
                <div className="flex items-center gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-subtle text-ink-2">
                    <Car size={22} aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">Traffic jam detected</p>
                    <p className="text-sm text-ink-3">{formatTimestamp(a.detectedAt)}</p>
                  </div>
                  {a.status === 'new' ? (
                    <span className="rounded-xl bg-accent px-2.5 py-1 text-xs font-semibold text-white">NEW</span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink-3">
                      <CircleCheck size={14} aria-hidden /> Acknowledged
                    </span>
                  )}
                </div>
                <p className="mt-3 text-sm text-ink-3">
                  {a.riders} riders averaging {Math.round(a.avgSpeedKmh)} km/h
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-3 tabular">
                  <MapPin size={14} aria-hidden />
                  {a.location.lat.toFixed(5)}, {a.location.lng.toFixed(5)}
                </p>
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${a.location.lat},${a.location.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 -ml-2 inline-flex h-11 items-center gap-1.5 rounded-xl px-2 text-sm font-semibold text-accent hover:bg-subtle"
                >
                  <ExternalLink size={14} aria-hidden />
                  Open route
                </a>
                {a.status === 'new' && (
                  <Button className="mt-4" fullWidth onClick={() => acknowledge(a.id)}>
                    Acknowledge
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
