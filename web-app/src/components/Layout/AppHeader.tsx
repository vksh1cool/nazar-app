import { lazy, useState } from 'react';
import { Eye, Navigation, Square } from 'lucide-react';
import { useUserStore } from '../../store/userStore';
import { useMapStore } from '../../store/mapStore';
import { useDemoStore } from '../../store/demoStore';
import { speechService } from '../../services/speech.service';
import { SyncStatus } from './SyncStatus';
import { LazyBoundary } from '../ui/LazyBoundary';
const ProfileSheet = lazy(() => import('../Profile/ProfileSheet').then((m) => ({ default: m.ProfileSheet })));
import { Button } from '../ui/Button';

function initials(name: string | undefined): string {
  const parts = (name === 'Demo User' ? '' : name ?? '').trim().split(/\s+/).filter(Boolean);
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
        data-theme={dark ? 'dark' : undefined}
        className="pointer-events-auto flex items-center gap-2 rounded-xl border border-line bg-surface px-2.5 py-2 text-ink sm:gap-3 sm:px-3"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-ink text-surface"
            aria-hidden
          >
            <Eye size={20} strokeWidth={2.25} />
          </span>
          <div className="min-w-0 leading-tight">
            <h1 className="text-base font-semibold tracking-tight text-ink">
              Nazar
            </h1>
            <p className="hidden truncate text-xs text-ink-2 sm:block">
              The City's Third Eye
            </p>
          </div>
        </div>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          {driveMode ? (
            <>
              {riding && (
                <span className="inline-flex h-8 items-center rounded-xl bg-subtle px-3 text-xs font-medium text-ink-2">
                  Demo ride
                </span>
              )}
              <button
                type="button"
                onClick={stopDrive}
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-subtle px-5 text-base font-semibold text-ink hover:bg-line"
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
                className="grid h-11 w-11 place-items-center rounded-full border border-line bg-subtle text-xs font-semibold text-ink hover:bg-line"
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
      {profileOpen && (
        <LazyBoundary onDismiss={() => setProfileOpen(false)}>
          <ProfileSheet onClose={() => setProfileOpen(false)} />
        </LazyBoundary>
      )}
    </header>
  );
}
