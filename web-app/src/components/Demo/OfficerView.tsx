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
      className="absolute inset-0 z-map flex animate-fade-in flex-col overflow-y-auto bg-slate-900 px-4 pb-28 pt-[max(1rem,env(safe-area-inset-top))] text-white"
    >
      <div className="mx-auto w-full max-w-md">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <h2 id="officer-title" className="flex items-center gap-2 text-xl font-bold">
              <ShieldCheck size={20} className="text-sky-400" aria-hidden />
              Traffic officer
            </h2>
            <p className="text-sm text-slate-400">Demo screen · simulated alerts</p>
          </div>
          <button
            type="button"
            onClick={() => setRole('citizen')}
            className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-white/10 px-4 text-sm font-semibold hover:bg-white/15"
          >
            <User size={16} aria-hidden />
            Citizen mode
          </button>
        </div>

        <WorstRoads />

        {alerts.length === 0 ? (
          <p className="mt-10 rounded-2xl bg-white/5 p-5 text-center text-slate-300">
            No alerts yet. In citizen mode, run "Simulate traffic jam" from Profile, Demo.
          </p>
        ) : (
          <ul className="mt-6 space-y-3" aria-live="polite">
            {alerts.map((a) => (
              <li key={a.id} className="rounded-2xl bg-white/[0.06] p-4 ring-1 ring-white/10">
                <div className="flex items-center gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-violet-500/20 text-violet-300">
                    <Car size={22} aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">Traffic jam detected</p>
                    <p className="text-sm text-slate-400">{formatTimestamp(a.detectedAt)}</p>
                  </div>
                  {a.status === 'new' ? (
                    <span className="rounded-full bg-red-500 px-2.5 py-1 text-xs font-bold">NEW</span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
                      <CircleCheck size={14} aria-hidden /> Acknowledged
                    </span>
                  )}
                </div>
                <p className="mt-3 text-sm text-slate-300">
                  {a.riders} riders averaging {Math.round(a.avgSpeedKmh)} km/h
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-400 tabular">
                  <MapPin size={14} aria-hidden />
                  {a.location.lat.toFixed(5)}, {a.location.lng.toFixed(5)}
                </p>
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${a.location.lat},${a.location.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-sky-300 hover:text-sky-200"
                >
                  <ExternalLink size={14} aria-hidden />
                  Open route
                </a>
                {a.status === 'new' && (
                  <Button className="mt-4" fullWidth onClick={() => acknowledge(a.id)}>
                    Acknowledge and send a unit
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
