import { Map as MapIcon, Navigation } from 'lucide-react';
import { useMapStore } from '../../store/mapStore';
import { speechService } from '../../services/speech.service';
import { cx } from '../../utils/cx';

/** Segmented control switching between the map and Drive Mode. */
export function DriveModeToggle({ tone = 'light' }: { tone?: 'light' | 'dark' }) {
  const driveMode = useMapStore((s) => s.driveMode);
  const setDriveMode = useMapStore((s) => s.setDriveMode);

  const options = [
    { value: false, label: 'Map', icon: MapIcon },
    { value: true, label: 'Drive', icon: Navigation },
  ] as const;

  return (
    <div
      role="radiogroup"
      aria-label="View mode"
      className={cx('flex rounded-xl p-1', tone === 'dark' ? 'bg-white/10' : 'bg-zinc-100')}
    >
      {options.map(({ value, label, icon: Icon }) => {
        const active = driveMode === value;
        return (
          <button
            key={label}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => {
              // Inside the tap, so mobile browsers allow audio: unlock the chime and say driveStart.
              if (value && !driveMode) speechService.prime();
              setDriveMode(value);
            }}
            className={cx(
              'flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold transition-colors',
              active
                ? tone === 'dark'
                  ? 'bg-white text-zinc-900'
                  : 'bg-white text-zinc-900 shadow-sm'
                : tone === 'dark'
                  ? 'text-zinc-300 hover:text-white'
                  : 'text-zinc-500 hover:text-zinc-900'
            )}
          >
            <Icon size={16} aria-hidden />
            <span className="hidden sm:inline">{label}</span>
            <span className="sr-only sm:hidden">{label}</span>
          </button>
        );
      })}
    </div>
  );
}
