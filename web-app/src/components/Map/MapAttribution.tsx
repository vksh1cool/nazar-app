// Required map credit (OpenStreetMap, OpenMapTiles, OpenFreeMap). MapLibre's own
// corner control would sit under our dock and side panel, so we draw a pill.

import { cx } from '../../utils/cx';

const LINKS = [
  { href: 'https://www.openstreetmap.org/copyright', label: '© OpenStreetMap contributors' },
  { href: 'https://openmaptiles.org/', label: '© OpenMapTiles' },
  { href: 'https://openfreemap.org/', label: 'OpenFreeMap' },
];

export function MapAttribution({ dark, className }: { dark?: boolean; className?: string }) {
  return (
    <p
      className={cx(
        'absolute z-controls whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] leading-4 shadow-sm backdrop-blur',
        dark ? 'bg-zinc-900/80 text-zinc-300' : 'bg-white/85 text-zinc-600',
        className
      )}
    >
      {LINKS.map((l, i) => (
        <span key={l.href}>
          {i > 0 && ' · '}
          <a href={l.href} target="_blank" rel="noopener noreferrer" className="hover:underline">
            {l.label}
          </a>
        </span>
      ))}
    </p>
  );
}
