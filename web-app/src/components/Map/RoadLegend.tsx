// One-line road rating legend (ROAD-QUALITY-SPEC 7.3). No title, no shadow. Each swatch is the
// band colour at the band's map width, so it reads in greyscale too. Under 380 px only the two
// end words show.

import { BAND_NAMES, UI_TEXT, type Lang } from '../../lib/roads/roadText';
import { cx } from '../../utils/cx';
import type { MapTheme } from './mapStyle';
import { ROAD_PALETTE } from './roadLayers';

const BANDS = [0, 1, 2, 3, 4] as const;

export function RoadLegend({ theme, lang, className }: { theme: MapTheme; lang: Lang; className?: string }) {
  const night = theme === 'night';
  const names = BAND_NAMES[lang];
  const swatch = (b: number) => (
    <span
      className="inline-block w-3.5 shrink-0 rounded-full"
      style={{ height: 2 + b * 0.75, background: ROAD_PALETTE[theme][b], opacity: b < 2 ? 0.7 : 1 }}
      aria-hidden
    />
  );
  return (
    <div
      role="note"
      aria-label={`${UI_TEXT[lang].legend}: ${names.join(', ')}`}
      className={cx(
        'pointer-events-none absolute z-controls flex items-center gap-2 whitespace-nowrap rounded-full px-2 py-1 text-[11px]',
        night ? 'bg-zinc-900/80 text-zinc-300' : 'bg-white/85 text-zinc-600',
        className
      )}
    >
      {/* Wide: swatch + word per band */}
      <span className="hidden items-center gap-2 min-[380px]:flex">
        {BANDS.map((b) => (
          <span key={b} className="inline-flex items-center gap-1">
            {swatch(b)}
            {names[b]}
          </span>
        ))}
      </span>
      {/* Narrow: end words only */}
      <span className="flex items-center gap-1 min-[380px]:hidden">
        {names[0]}
        {BANDS.map((b) => (
          <span key={b}>{swatch(b)}</span>
        ))}
        {names[4]}
      </span>
    </div>
  );
}
