// Traffic officer screen (demo): jam alerts raised by crowd detection.

import { ArrowLeft, Car, CircleCheck, MapPin, ShieldCheck } from 'lucide-react';
import { useDemoStore } from '../../store/demoStore';
import { formatTimestamp } from '../../utils/helpers';
import { Button } from '../ui/Button';

export function OfficerView() {
  const alerts = useDemoStore((s) => s.alerts);
  const acknowledge = useDemoStore((s) => s.acknowledge);
  const setOfficerOpen = useDemoStore((s) => s.setOfficerOpen);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="officer-title"
      className="fixed inset-0 z-sheet flex animate-fade-in flex-col overflow-y-auto bg-slate-900 px-4 pb-8 pt-[max(1rem,env(safe-area-inset-top))] text-white"
    >
      <div className="mx-auto w-full max-w-md">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setOfficerOpen(false)}
            className="grid h-11 w-11 place-items-center rounded-full bg-white/10 hover:bg-white/15"
            aria-label="Back to citizen app"
          >
            <ArrowLeft size={20} aria-hidden />
          </button>
          <div className="min-w-0">
            <h2 id="officer-title" className="flex items-center gap-2 text-xl font-bold">
              <ShieldCheck size={20} className="text-sky-400" aria-hidden />
              Traffic officer
            </h2>
            <p className="text-sm text-slate-400">Demo screen · simulated alerts</p>
          </div>
        </div>

        {alerts.length === 0 ? (
          <p className="mt-10 rounded-2xl bg-white/5 p-5 text-center text-slate-300">
            No alerts yet. Run "Simulate traffic jam" from the demo tools.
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
    </div>
  );
}
