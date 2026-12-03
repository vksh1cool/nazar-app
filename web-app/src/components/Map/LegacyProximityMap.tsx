// Legacy proximity "radar": plots reports at their true distance and bearing
// from the map centre on a schematic grid, with distance rings and zoom levels.
// Kept as the fallback when the street map cannot load (no WebGL, style fetch
// failed or timed out). See MapView.tsx and MAP-SPEC 6.5.

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { LocateFixed, Minus, Plus } from 'lucide-react';
import type { Coordinates } from '../../types';
import { useMapStore } from '../../store/mapStore';
import { locationService } from '../../services/location.service';
import { useReportsInView } from '../../hooks/useReportsInView';
import { useDemoStore } from '../../store/demoStore';
import { formatDistance } from '../../utils/geo';
import { MAP_CONFIG } from '../../utils/constants';
import { toast } from '../../store/toastStore';
import { cx } from '../../utils/cx';
import { REPORT_TYPE_META } from '../Report/reportTypes';

const METERS_PER_DEGREE = 111_320;
const RING_FRACTIONS = [0.25, 0.5, 1];

interface Viewport {
  width: number;
  height: number;
  desktop: boolean;
}

export function LegacyProximityMap({ notice }: { notice?: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState<Viewport>({ width: 0, height: 0, desktop: false });
  const [locating, setLocating] = useState(false);

  const center = useMapStore((s) => s.center);
  const userLocation = useMapStore((s) => s.userLocation);
  const viewRadius = useMapStore((s) => s.viewRadius);
  const selectedId = useMapStore((s) => s.selectedReport?.id);
  const setCenter = useMapStore((s) => s.setCenter);
  const setUserLocation = useMapStore((s) => s.setUserLocation);
  const setViewRadius = useMapStore((s) => s.setViewRadius);
  const setSelectedReport = useMapStore((s) => s.setSelectedReport);
  const { markers } = useReportsInView();
  const demoRiders = useDemoStore((s) => s.riders);

  const locate = useCallback(
    async (announceErrors: boolean) => {
      setLocating(true);
      try {
        const { lat, lng } = await locationService.getCurrentLocation();
        setCenter({ lat, lng });
        setUserLocation({ lat, lng });
      } catch (error) {
        if (announceErrors) {
          toast.error('Could not find your location', error instanceof Error ? error.message : undefined);
        }
      } finally {
        setLocating(false);
      }
    },
    [setCenter, setUserLocation]
  );

  useEffect(() => {
    void locate(false);
  }, [locate]);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () =>
      setViewport({
        width: el.clientWidth,
        height: el.clientHeight,
        desktop: window.matchMedia('(min-width: 768px)').matches,
      });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Area not covered by header, side panel or bottom dock.
  const insets = viewport.desktop
    ? { top: 88, right: 72, bottom: 24, left: 380 }
    : { top: 84, right: 56, bottom: 200, left: 16 };
  const usableW = Math.max(0, viewport.width - insets.left - insets.right);
  const usableH = Math.max(0, viewport.height - insets.top - insets.bottom);
  const originX = insets.left + usableW / 2;
  const originY = insets.top + usableH / 2;
  const ringPx = Math.max(64, Math.min(usableW, usableH) / 2 - 8);
  const pxPerMeter = ringPx / viewRadius;

  const project = (c: Coordinates) => {
    const dx = (c.lng - center.lng) * METERS_PER_DEGREE * Math.cos((center.lat * Math.PI) / 180);
    const dy = (c.lat - center.lat) * METERS_PER_DEGREE;
    return { x: originX + dx * pxPerMeter, y: originY - dy * pxPerMeter };
  };

  const radii = MAP_CONFIG.viewRadii;
  const radiusIndex = Math.max(0, radii.indexOf(viewRadius));
  const user = userLocation ? project(userLocation) : null;
  const ready = viewport.width > 0;

  return (
    <div
      ref={containerRef}
      className="map-grid absolute inset-0 z-map overflow-hidden"
      aria-label="Nearby reports map"
    >
      {ready && (
        <>
          {/* Distance rings */}
          <svg
            className="pointer-events-none absolute inset-0"
            width={viewport.width}
            height={viewport.height}
            aria-hidden
          >
            {RING_FRACTIONS.map((f) => (
              <circle
                key={f}
                cx={originX}
                cy={originY}
                r={ringPx * f}
                fill={f === 1 ? 'rgba(255,255,255,0.35)' : 'none'}
                stroke="rgba(24,24,27,0.14)"
                strokeDasharray={f === 1 ? undefined : '4 6'}
              />
            ))}
            <line
              x1={originX}
              y1={originY - ringPx}
              x2={originX}
              y2={originY + ringPx}
              stroke="rgba(24,24,27,0.06)"
            />
            <line
              x1={originX - ringPx}
              y1={originY}
              x2={originX + ringPx}
              y2={originY}
              stroke="rgba(24,24,27,0.06)"
            />
          </svg>
          {RING_FRACTIONS.map((f) => (
            <span
              key={f}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/80 px-1.5 text-[10px] font-medium text-zinc-500 tabular"
              style={{ left: originX, top: originY - ringPx * f }}
            >
              {formatDistance(viewRadius * f)}
            </span>
          ))}
          <span
            className="pointer-events-none absolute -translate-x-1/2 text-[10px] font-bold text-zinc-400"
            style={{ left: originX, top: originY - ringPx - 22 }}
            aria-hidden
          >
            N
          </span>

          {/* Report markers */}
          {markers.map(({ item, distance }) => {
            const { x, y } = project(item.location);
            if (x < -24 || y < -24 || x > viewport.width + 24 || y > viewport.height + 24) return null;
            const meta = REPORT_TYPE_META[item.type];
            const Icon = meta.icon;
            const selected = item.id === selectedId;
            const verified = item.status === 'verified';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedReport(item)}
                className="group absolute -translate-x-1/2 -translate-y-1/2 p-1.5"
                style={{ left: x, top: y, zIndex: selected ? 15 : 10 }}
                aria-label={`${meta.label}, ${formatDistance(distance)} away, ${verified ? 'verified' : 'unverified'}`}
              >
                <span
                  className={cx(
                    'relative grid place-items-center rounded-full shadow-md ring-2 ring-white transition-transform group-hover:scale-110',
                    selected ? 'h-10 w-10 scale-110' : 'h-8 w-8'
                  )}
                  style={
                    verified
                      ? { background: meta.hex, color: '#fff' }
                      : { background: '#fff', color: meta.hex, boxShadow: `inset 0 0 0 2px ${meta.hex}` }
                  }
                >
                  <Icon size={selected ? 20 : 16} strokeWidth={2.25} aria-hidden />
                  {item.syncState === 'pending' && (
                    <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full bg-amber-400 ring-2 ring-white" />
                  )}
                </span>
              </button>
            );
          })}

          {/* Simulated riders (jam demo) */}
          {demoRiders.map((r) => {
            const { x, y } = project(r);
            return (
              <span
                key={r.id}
                className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-violet-500 ring-2 ring-white transition-all duration-700"
                style={{ left: x, top: y, zIndex: 11 }}
                aria-hidden
              />
            );
          })}

          {/* User position */}
          {user && (
            <span
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
              style={{ left: user.x, top: user.y, zIndex: 12 }}
              aria-label="Your location"
              role="img"
            >
              <span className="absolute inset-0 -m-3 animate-ping rounded-full bg-sky-400/30" />
              <span className="relative block h-4 w-4 rounded-full bg-sky-500 shadow-md ring-[3px] ring-white" />
            </span>
          )}
        </>
      )}

      {/* Map controls */}
      <div
        className="absolute right-3 z-controls flex flex-col overflow-hidden rounded-2xl bg-white/95 shadow-panel ring-1 ring-zinc-900/5 backdrop-blur"
        style={{ top: viewport.desktop ? 96 : 128 }}
      >
        <MapControl
          label="Zoom in"
          onClick={() => setViewRadius(radii[Math.max(0, radiusIndex - 1)])}
          disabled={radiusIndex === 0}
        >
          <Plus size={18} aria-hidden />
        </MapControl>
        <MapControl
          label="Zoom out"
          onClick={() => setViewRadius(radii[Math.min(radii.length - 1, radiusIndex + 1)])}
          disabled={radiusIndex === radii.length - 1}
        >
          <Minus size={18} aria-hidden />
        </MapControl>
        <MapControl label="Centre on my location" onClick={() => void locate(true)} busy={locating}>
          <LocateFixed size={18} aria-hidden className={cx(userLocation && 'text-sky-600')} />
        </MapControl>
      </div>

      <div
        className="pointer-events-none absolute z-controls flex w-max -translate-x-1/2 flex-col items-center gap-1.5"
        style={{ top: viewport.desktop ? 96 : 86, left: viewport.desktop ? originX : '50%' }}
      >
        {notice && ready && (
          <p
            role="status"
            className="max-w-[calc(100vw-32px)] rounded-full bg-zinc-900/85 px-3 py-1.5 text-center text-xs font-medium text-white shadow-panel"
          >
            {notice}
          </p>
        )}
        {!userLocation && !locating && ready && (
          <p className="whitespace-nowrap rounded-full bg-white/95 px-3 py-1.5 text-xs font-medium text-zinc-600 shadow-panel ring-1 ring-zinc-900/5">
            Location off · last known area
          </p>
        )}
      </div>
    </div>
  );
}

function MapControl({
  label,
  onClick,
  disabled,
  busy,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  busy?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      aria-busy={busy || undefined}
      className={cx(
        'grid h-11 w-11 place-items-center border-b border-zinc-100 text-zinc-700 transition-colors last:border-b-0 hover:bg-zinc-50 disabled:text-zinc-300',
        busy && 'animate-pulse'
      )}
    >
      {children}
    </button>
  );
}
