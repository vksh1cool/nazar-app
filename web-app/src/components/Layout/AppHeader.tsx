import { Award, Eye } from 'lucide-react';
import { useUserStore } from '../../store/userStore';
import { DriveModeToggle } from '../DriveMode/DriveModeToggle';
import { SyncStatus } from './SyncStatus';
import { cx } from '../../utils/cx';

export function AppHeader({ tone = 'light' }: { tone?: 'light' | 'dark' }) {
  const user = useUserStore((s) => s.user);
  const dark = tone === 'dark';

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
          <SyncStatus className="hidden sm:inline-flex" />
          <DriveModeToggle tone={tone} />
          <span
            className={cx(
              'hidden h-9 items-center gap-1.5 rounded-xl px-2.5 text-sm font-semibold tabular sm:inline-flex',
              dark ? 'bg-white/10 text-white' : 'bg-amber-50 text-amber-800'
            )}
            title="Civic points"
          >
            <Award size={16} aria-hidden />
            {user?.points ?? 0}
            <span className="sr-only">points</span>
          </span>
          <span
            className={cx(
              'grid h-9 w-9 place-items-center rounded-full text-sm font-semibold',
              dark ? 'bg-white/15 text-white' : 'bg-zinc-900 text-white'
            )}
            title={user?.name ?? 'Guest'}
            aria-label={`Signed in as ${user?.name ?? 'Guest'}`}
          >
            {user?.name?.charAt(0).toUpperCase() ?? 'G'}
          </span>
        </div>
      </div>
      <SyncStatus className="pointer-events-auto mt-2 sm:hidden" />
    </header>
  );
}
