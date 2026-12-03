// Demo tools behind the profile button: simulated jam and the officer screen.

import { useState } from 'react';
import { Car, Navigation, ShieldCheck } from 'lucide-react';
import { speechService } from '../../services/speech.service';
import { useDemoStore } from '../../store/demoStore';
import { useMapStore } from '../../store/mapStore';
import { useUserStore } from '../../store/userStore';
import { Sheet } from '../ui/Sheet';
import { Button } from '../ui/Button';
import { cx } from '../../utils/cx';
import { MAP_CONFIG } from '../../utils/constants';

export function DemoMenu({ dark }: { dark: boolean }) {
  const [open, setOpen] = useState(false);
  const user = useUserStore((s) => s.user);
  const simulating = useDemoStore((s) => s.simulating);
  const newAlerts = useDemoStore((s) => s.alerts.filter((a) => a.status === 'new').length);
  const startJamSimulation = useDemoStore((s) => s.startJamSimulation);
  const setOfficerOpen = useDemoStore((s) => s.setOfficerOpen);
  const riding = useDemoStore((s) => s.riding);
  const startDemoRide = useDemoStore((s) => s.startDemoRide);

  const demoRide = () => {
    // Inside the tap, so mobile browsers allow the chime and the voice.
    speechService.prime();
    void startDemoRide(user?.id ?? 'anonymous');
    setOpen(false);
  };

  const simulateJam = () => {
    const { userLocation, center, setViewRadius } = useMapStore.getState();
    // Zoom to the closest level so the simulated riders are visible.
    setViewRadius(MAP_CONFIG.viewRadii[0]);
    startJamSimulation(userLocation ?? center, user?.id ?? 'anonymous');
    setOpen(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cx(
          'relative grid h-9 w-9 place-items-center rounded-full text-sm font-semibold',
          dark ? 'bg-white/15 text-white' : 'bg-zinc-900 text-white'
        )}
        title={user?.name ?? 'Guest'}
        aria-label={`Signed in as ${user?.name ?? 'Guest'}. Open demo tools`}
        aria-haspopup="dialog"
      >
        {user?.name?.charAt(0).toUpperCase() ?? 'G'}
        {newAlerts > 0 && (
          <span className="absolute -right-1 -top-1 h-3.5 w-3.5 rounded-full bg-red-500 ring-2 ring-white" />
        )}
      </button>

      {open && (
        <Sheet
          title="Demo tools"
          description="Simulated data for the demo. Nothing here reaches a real officer."
          onClose={() => setOpen(false)}
        >
          <div className="space-y-3 px-5 pb-6 sm:px-6">
            <Button size="lg" fullWidth icon={Navigation} onClick={demoRide} disabled={riding}>
              {riding ? 'Demo ride running...' : 'Demo ride to the nearest pothole'}
            </Button>
            <Button
              size="lg"
              variant="secondary"
              fullWidth
              icon={Car}
              onClick={simulateJam}
              disabled={simulating}
            >
              {simulating ? 'Simulation running...' : 'Simulate traffic jam'}
            </Button>
            <Button
              size="lg"
              variant="secondary"
              fullWidth
              icon={ShieldCheck}
              onClick={() => {
                setOfficerOpen(true);
                setOpen(false);
              }}
            >
              Open officer screen{newAlerts > 0 ? ` (${newAlerts} new)` : ''}
            </Button>
            <p className="text-xs text-zinc-500">
              The jam demo puts 8 fake riders on the road ahead. When 5 or more crawl under 10 km/h within 150
              m, Nazar marks a jam and alerts the officer screen.
            </p>
          </div>
        </Sheet>
      )}
    </>
  );
}
