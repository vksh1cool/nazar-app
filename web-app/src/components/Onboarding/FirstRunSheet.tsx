// First run in 2 steps: what Nazar does plus location, then SOS contacts (optional).

import { useState } from 'react';
import { Map as MapIcon, Phone, Volume2 } from 'lucide-react';
import { useUserStore } from '../../store/userStore';
import { useMapStore } from '../../store/mapStore';
import { locationService } from '../../services/location.service';
import { REGION_CONFIG } from '../../utils/constants';
import { Sheet } from '../ui/Sheet';
import { Button } from '../ui/Button';
import { TrustedContactsForm } from '../Profile/TrustedContactsForm';

const POINTS = [
  { icon: MapIcon, text: 'See potholes, garbage and jams on a live map' },
  { icon: Volume2, text: 'Hear a calm spoken alert before you reach one' },
  { icon: Phone, text: `SOS calls ${REGION_CONFIG.emergencyNumber} and gets a text to your people ready` },
];

export function FirstRunSheet() {
  const setOnboarded = useUserStore((s) => s.setOnboarded);
  const [step, setStep] = useState<1 | 2>(1);
  const [locating, setLocating] = useState(false);
  const [locationNote, setLocationNote] = useState<string | null>(null);

  const allowLocation = () => {
    setLocating(true);
    // Called inside the tap, so the browser prompt has context.
    locationService
      .getCurrentLocation()
      .then(({ lat, lng }) => {
        const map = useMapStore.getState();
        map.setUserLocation({ lat, lng });
        map.setCenter({ lat, lng });
        setStep(2);
      })
      .catch(() => setLocationNote('You can turn location on later in browser settings.'))
      .finally(() => setLocating(false));
  };

  if (step === 1) {
    return (
      <Sheet title="Nazar watches the road with you" onClose={() => setStep(2)}>
        <div className="space-y-5 px-5 pb-6 sm:px-6">
          <ul className="space-y-3">
            {POINTS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-zinc-700">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-zinc-100 text-zinc-900">
                  <Icon size={18} aria-hidden />
                </span>
                {text}
              </li>
            ))}
          </ul>
          {locationNote && <p className="text-sm text-zinc-500">{locationNote}</p>}
          <div className="flex flex-col gap-2">
            {locationNote ? (
              <Button size="lg" fullWidth onClick={() => setStep(2)}>
                Continue
              </Button>
            ) : (
              <Button size="lg" fullWidth loading={locating} onClick={allowLocation}>
                Allow location
              </Button>
            )}
            {!locationNote && (
              <Button size="lg" variant="ghost" fullWidth onClick={() => setStep(2)}>
                Not now
              </Button>
            )}
          </div>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet
      title="Who should we text in an emergency?"
      description="Optional. SOS gets a text with your location ready for them in your SMS app. You press send."
      onClose={setOnboarded}
    >
      <div className="px-5 pb-6 sm:px-6">
        <TrustedContactsForm
          onSaved={setOnboarded}
          secondary={
            <Button variant="ghost" fullWidth onClick={setOnboarded}>
              Skip
            </Button>
          }
        />
      </div>
    </Sheet>
  );
}
