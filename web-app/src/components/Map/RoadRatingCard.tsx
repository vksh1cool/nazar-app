// Small card shown when a road is tapped (ROAD-QUALITY-SPEC 7.3). One surface colour; the
// band bar is the only colour. The band word always sits next to it.

import { X } from 'lucide-react';
import { TIERS, type Rating, type RoadClass } from '../../lib/roads/roadQuality';
import {
  NO_REPORTS_TEXT,
  TIER_LABEL,
  UI_TEXT,
  basedOnText,
  bandName,
  reasonsLine,
  roadTitle,
  updatedText,
  type Lang,
} from '../../lib/roads/roadText';
import { cx } from '../../utils/cx';
import type { MapTheme } from './mapStyle';
import { ROAD_PALETTE, bandWidthPx } from './roadLayers';

export interface RoadCardData {
  cls: RoadClass;
  name: string | null;
  nameHi: string | null;
  /** null = Not rated. */
  rating: Rating | null;
}

export function RoadRatingCard({
  road,
  theme,
  lang,
  onClose,
  className,
}: {
  road: RoadCardData;
  theme: MapTheme;
  lang: Lang;
  onClose: () => void;
  className?: string;
}) {
  const night = theme === 'night';
  const { tier } = TIERS[road.cls];
  const title = roadTitle(road.name, road.nameHi, tier, lang);
  const r = road.rating;
  const band = r?.band ?? null;
  const word = bandName(band, lang);
  const muted = night ? 'text-ink-3' : 'text-ink-2';

  return (
    <div
      role="dialog"
      aria-label={`${title}, ${word}`}
      className={cx(
        'pointer-events-auto absolute z-controls max-h-40 overflow-hidden rounded-xl p-3 pr-1 ',
        'bg-surface text-ink border border-line',
        className
      )}
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{title}</p>
          <p className={cx('text-xs', muted)}>{TIER_LABEL[lang][tier]}</p>
          <p className="mt-1.5 flex items-center gap-2 text-sm font-medium">
            {band !== null && (
              <span
                className="inline-block w-6 rounded-full"
                style={{ height: Math.max(3, bandWidthPx(band)), background: ROAD_PALETTE[theme][band] }}
                aria-hidden
              />
            )}
            <span>
              {word}
              {r?.score != null && (
                <span className={cx('font-normal tabular', muted)}> · {r.score} / 100</span>
              )}
            </span>
          </p>
          {r && r.score !== null ? (
            <>
              <p className="mt-1 line-clamp-2 text-xs">{reasonsLine(r.reasons, lang)}</p>
              <p className={cx('mt-0.5 text-xs', muted)}>
                {r.lastAt !== null && `${updatedText(r.lastAt, Date.now(), lang)} · `}
                {basedOnText(r.evidence, lang)}
              </p>
            </>
          ) : (
            <p className={cx('mt-1 text-xs', muted)}>{NO_REPORTS_TEXT[lang]}</p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={UI_TEXT[lang].close}
          className={cx(
            '-mt-2 grid h-11 w-11 shrink-0 place-items-center rounded-full',
            night ? 'text-ink-3 hover:bg-subtle' : 'text-ink-2 hover:bg-subtle'
          )}
        >
          <X size={18} aria-hidden />
        </button>
      </div>
    </div>
  );
}
