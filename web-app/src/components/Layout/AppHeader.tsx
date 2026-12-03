import { useState } from 'react';
import { Eye, Navigation, Square } from 'lucide-react';
import { useUserStore } from '../../store/userStore';
import { useMapStore } from '../../store/mapStore';
import { useDemoStore } from '../../store/demoStore';
import { speechService } from '../../services/speech.service';
import { SyncStatus } from './SyncStatus';
import { ProfileSheet } from '../Profile/ProfileSheet';
import { Button } from '../ui/Button';
import { cx } from '../../utils/cx';

function initials(name: string | undefined): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'G';
  return parts
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join('');
}

/** Header: logo, sync state, Drive (or Stop while driving) and the profile. */
export function AppHeader() {
  const user = useUserStore((s) => s.user);
  const driveMode = useMapStore((s) => s.driveMode);
  const setDriveMode = useMapStore((s) => s.setDriveMode);
  const riding = useDemoStore((s) => s.riding);
  const [profileOpen, setProfileOpen] = useState(false);
  const dark = driveMode;

  const startDrive = () => {
    // Inside the tap, so mobile browsers allow the chime and the voice.
    speechService.prime();
    setDriveMode(true);
  };

  const stopDrive = () => {
    useDemoStore.getState().stopDemoRide();
    setDriveMode(false);
  };

  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-controls p-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
      <div
        className={cx(
          'pointer-events-auto flex items-center gap-2 rounded-2xl px-2.5 py-2 ring-1 backdrop-blur-md sm:gap-3 sm:px-3',
          dark ? 'bg-zinc-900/80 ring-white/10' : 'bg-white/90 shadow-panel ring-zinc-900/5'
        )}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-red-600 text-white"
            aria-hidden
          >
            <Eye size={20} strokeWidth={2.25} />
          </span>
          <div className="min-w-0 leading-tight">
            <h1 className={cx('text-base font-bold tracking-tight', dark ? 'text-white' : 'text-zinc-900')}>
              Nazar
            </h1>
            <p className={cx('hidden truncate text-xs sm:block', dark ? 'text-zinc-400' : 'text-zinc-500')}>
              The City's Third Eye
            </p>
          </div>
        </div>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          {driveMode ? (
            <>
              {riding && (
                <span className="inline-flex h-8 items-center rounded-full bg-white/10 px-3 text-xs font-semibold text-zinc-200">
                  Demo ride
                </span>
              )}
              <button
                type="button"
                onClick={stopDrive}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-zinc-800 px-5 text-base font-semibold text-white ring-1 ring-white/15 hover:bg-zinc-700"
              >
                <Square size={16} fill="currentColor" aria-hidden />
                Stop
              </button>
            </>
          ) : (
            <>
              <SyncStatus className="hidden sm:inline-flex" />
              <Button size="sm" icon={Navigation} onClick={startDrive}>
                Drive
              </Button>
              <button
                type="button"
                onClick={() => setProfileOpen(true)}
                className="grid h-9 w-9 place-items-center rounded-full bg-zinc-100 text-xs font-semibold text-zinc-900 ring-1 ring-zinc-200 hover:bg-zinc-200"
                aria-label="Profile and settings"
                aria-haspopup="dialog"
              >
                {initials(user?.name)}
              </button>
            </>
          )}
        </div>
      </div>
      {!driveMode && <SyncStatus className="pointer-events-auto mt-2 sm:hidden" />}
      {profileOpen && <ProfileSheet onClose={() => setProfileOpen(false)} />}
    </header>
  );
}
