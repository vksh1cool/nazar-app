// Browse map switch (MAP-SPEC 4.6, 6.5): the MapLibre street map, lazy loaded,
// or the legacy radar view when WebGL is missing or the style cannot load.
// While on the fallback it retries every 30 s and when the device comes online.

import { Suspense, useEffect, useState } from 'react';
import { MAP_CONFIG } from '../../utils/constants';
import { LegacyProximityMap } from './LegacyProximityMap';
import { hasWebGL, LazyNazarMap, loadNazarMap } from './mapSupport';
import { MapErrorBoundary } from './MapErrorBoundary';

const FALLBACK_NOTICE = 'Street map unavailable. Showing the simple radar view.';

type Broken = null | 'style' | 'webgl';

export function MapView() {
  const [broken, setBroken] = useState<Broken>(() => (hasWebGL() ? null : 'webgl'));
  // A failed chunk load is cached inside lazy(), so recovery needs a fresh one.
  const [StreetMap, setStreetMap] = useState(() => LazyNazarMap);

  useEffect(() => {
    if (broken !== 'style') return;
    let alive = true;
    const probe = async () => {
      try {
        const res = await fetch(MAP_CONFIG.styleUrls.day, { cache: 'no-store' });
        if (alive && res.ok) {
          setStreetMap(() => loadNazarMap());
          setBroken(null);
        }
      } catch {
        /* still down; try again later */
      }
    };
    const id = window.setInterval(probe, MAP_CONFIG.styleRetryMs);
    window.addEventListener('online', probe);
    return () => {
      alive = false;
      window.clearInterval(id);
      window.removeEventListener('online', probe);
    };
  }, [broken]);

  if (broken) return <LegacyProximityMap notice={FALLBACK_NOTICE} />;

  return (
    <MapErrorBoundary key="street-map" onError={() => setBroken('style')}>
      <Suspense fallback={<div className="map-grid absolute inset-0 z-map" aria-busy />}>
        <StreetMap mode="browse" onUnavailable={setBroken} />
      </Suspense>
    </MapErrorBoundary>
  );
}
