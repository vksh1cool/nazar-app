// Profile and settings: mode, voice language, points and the labelled demo tools.
// Replaces the old "Demo tools" menu behind the avatar.

import { useState, type FormEvent, type ReactNode } from 'react';
import { Activity, Car, Navigation, RotateCcw } from 'lucide-react';
import { useDemoStore } from '../../store/demoStore';
import { useMapStore } from '../../store/mapStore';
import { useUserStore } from '../../store/userStore';
import { speechService, type VoiceLanguage } from '../../services/speech.service';
import { MAP_CONFIG, ROLE_CONFIG } from '../../utils/constants';
import { cx } from '../../utils/cx';
import { Sheet } from '../ui/Sheet';
import { Button } from '../ui/Button';
import { TrustedContactsForm } from './TrustedContactsForm';
import { useSimulateBump } from '../../hooks/useSimulateBump';
import { usePerfStore } from '../../store/perfStore';
import type { LitePref } from '../../lib/perf/lite';

/** localStorage namespaces holding demo data (see lib/cache/persistentCache.ts). */
const DEMO_DATA_PREFIXES = ['nazar:mock-server:', 'nazar:outbox:', 'nazar:reports:'];

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-xl bg-subtle p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            'h-11 flex-1 rounded-xl px-3 text-sm font-semibold transition-colors',
            value === o.value ? 'bg-surface text-ink ' : 'text-ink-2 hover:text-ink'
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Row({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      {children}
    </section>
  );
}

function resetDemoData() {
  try {
    const keys = Object.keys(window.localStorage);
    for (const k of keys) {
      if (DEMO_DATA_PREFIXES.some((p) => k.startsWith(p))) window.localStorage.removeItem(k);
    }
  } catch {
    // Storage blocked: a reload still clears the in-memory demo state.
  }
  window.location.reload();
}

export function ProfileSheet({ onClose }: { onClose: () => void }) {
  const user = useUserStore((s) => s.user);
  const setRole = useUserStore((s) => s.setRole);
  const litePref = usePerfStore((s) => s.pref);
  const lowEnd = usePerfStore((s) => s.lowEnd);
  const setLitePref = usePerfStore((s) => s.setPref);
  const voiceLanguage = useUserStore((s) => s.prefs.voiceLanguage);
  const setVoiceLanguage = useUserStore((s) => s.setVoiceLanguage);
  const riding = useDemoStore((s) => s.riding);
  const jamRunning = useDemoStore((s) => s.simulating);
  const startDemoRide = useDemoStore((s) => s.startDemoRide);
  const startJamSimulation = useDemoStore((s) => s.startJamSimulation);

  const [askCode, setAskCode] = useState(false);
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState(false);
  const userId = user?.id ?? 'anonymous';
  const simulateBump = useSimulateBump();

  const chooseMode = (mode: 'citizen' | 'officer') => {
    if (mode === 'citizen') {
      setAskCode(false);
      setRole('citizen');
    } else {
      setAskCode(true);
    }
  };

  const submitCode = (e: FormEvent) => {
    e.preventDefault();
    if (code.trim() !== ROLE_CONFIG.demoOfficerCode) {
      setCodeError(true);
      return;
    }
    setRole('officer');
    onClose();
  };

  const chooseLanguage = (lang: VoiceLanguage) => {
    if (lang === voiceLanguage) return;
    setVoiceLanguage(lang);
    // Inside the tap: a short sample in the new language.
    void speechService.saySystem('langSwitched');
  };

  const demoRide = () => {
    // Inside the tap, so mobile browsers allow the chime and the voice.
    speechService.prime();
    void startDemoRide(userId);
    onClose();
  };

  const simulateJam = () => {
    const { userLocation, center, setViewRadius } = useMapStore.getState();
    // Zoom to the closest level so the simulated riders are visible.
    setViewRadius(MAP_CONFIG.viewRadii[0]);
    startJamSimulation(userLocation ?? center, userId);
    onClose();
  };

  return (
    <Sheet title="Profile" onClose={onClose}>
      <div className="space-y-6 px-5 pb-6 sm:px-6">
        <Row title="Mode">
          <Segmented
            label="Mode"
            value={askCode || user?.role === 'officer' ? 'officer' : 'citizen'}
            options={[
              { value: 'citizen', label: 'Citizen' },
              { value: 'officer', label: 'Traffic officer' },
            ]}
            onChange={chooseMode}
          />
          {askCode && user?.role !== 'officer' && (
            <form onSubmit={submitCode} className="flex items-start gap-2">
              <div className="flex-1">
                <input
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value);
                    setCodeError(false);
                  }}
                  inputMode="numeric"
                  autoComplete="off"
                  aria-label="Officer code"
                  aria-invalid={codeError}
                  aria-describedby="officer-code-hint"
                  placeholder="Officer code"
                  className="h-11 w-full rounded-xl px-3 text-base ring-1 ring-inset ring-line focus:outline-none focus:ring-2 focus:ring-accent"
                />
                <p
                  id="officer-code-hint"
                  className={cx('mt-1 text-xs', codeError ? 'text-danger-ink' : 'text-ink-2')}
                >
                  {codeError ? 'Wrong code. Mode not changed.' : `Demo code: ${ROLE_CONFIG.demoOfficerCode}`}
                </p>
              </div>
              <Button type="submit">Switch</Button>
            </form>
          )}
        </Row>

        <Row title="Voice alerts">
          <Segmented
            label="Voice alert language"
            value={voiceLanguage}
            options={[
              { value: 'en', label: 'English' },
              { value: 'hi', label: 'हिन्दी' },
            ]}
            onChange={chooseLanguage}
          />
        </Row>

        <Row title="SOS contacts">
          <p className="text-xs text-ink-2">
            SOS prepares a text with your location for them. You press send in your SMS app.
          </p>
          <TrustedContactsForm />
        </Row>

        <Row title="Lite mode">
          <Segmented<LitePref>
            label="Lite mode"
            value={litePref}
            options={[
              { value: 'auto', label: 'Auto' },
              { value: 'on', label: 'On' },
              { value: 'off', label: 'Off' },
            ]}
            onChange={setLitePref}
          />
          <p className="text-xs text-ink-2">
            Flat map, no motion, fewer labels, smaller photos. Auto is {lowEnd ? 'on' : 'off'} for this device.
          </p>
        </Row>

        <Row title="Civic points">
          <p className="text-xl font-semibold tabular text-ink">{user?.points ?? 0}</p>
        </Row>

        <section className="space-y-3 border-t border-line pt-5">
          <h3 className="text-sm font-semibold text-ink">
            Demo <span className="font-normal text-ink-2">· simulated data, reaches nobody</span>
          </h3>
          <Button size="lg" fullWidth icon={Navigation} onClick={demoRide} disabled={riding}>
            {riding ? 'Demo ride running...' : 'Demo ride to the nearest pothole'}
          </Button>
          <Button
            size="lg"
            variant="secondary"
            fullWidth
            icon={Car}
            onClick={simulateJam}
            disabled={jamRunning}
          >
            {jamRunning ? 'Simulation running...' : 'Simulate traffic jam'}
          </Button>
          <Button
            size="lg"
            variant="secondary"
            fullWidth
            icon={Activity}
            onClick={() => {
              simulateBump();
              onClose();
            }}
          >
            Simulate a bump here
          </Button>
          <Button size="lg" variant="ghost" fullWidth icon={RotateCcw} onClick={resetDemoData}>
            Reset demo data
          </Button>
        </section>
      </div>
    </Sheet>
  );
}
