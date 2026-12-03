import { lazy, useEffect } from 'react';
import { MapView } from './components/Map/MapView';
import { ReportsPanel } from './components/Map/ReportsPanel';
import { ReportButton } from './components/Report/ReportButton';
import { ReportDetailsSheet } from './components/Report/ReportDetailsSheet';
import { SOSButton } from './components/SOS/SOSButton';
import { SOSOverlay } from './components/SOS/SOSOverlay';
import { AppHeader } from './components/Layout/AppHeader';
import { Toaster } from './components/ui/Toaster';
import { useMapStore, initReportsSync } from './store/mapStore';
import { useUserStore } from './store/userStore';
import { useSOSStore } from './store/sosStore';
import { speechService } from './services/speech.service';
import { generateId } from './utils/helpers';
import { FirstRunSheet } from './components/Onboarding/FirstRunSheet';
import { LazyBoundary } from './components/ui/LazyBoundary';

// Screens most riders never open load on demand (UI-DIET-SPEC 7 item 6). SOS stays eager.
const DriveModeView = lazy(() =>
  import('./components/DriveMode/DriveModeView').then((m) => ({ default: m.DriveModeView }))
);
const OfficerView = lazy(() => import('./components/Demo/OfficerView').then((m) => ({ default: m.OfficerView })));

function useBootstrap() {
  const user = useUserStore((s) => s.user);
  const setUser = useUserStore((s) => s.setUser);
  const voiceLanguage = useUserStore((s) => s.prefs.voiceLanguage);
  const center = useMapStore((s) => s.center);
  const loadReportsAround = useMapStore((s) => s.loadReportsAround);

  // Demo identity until authentication is wired up.
  useEffect(() => {
    if (!user) {
      setUser({ id: generateId(), role: 'citizen', name: 'Demo User', trustedContacts: [], points: 0 });
    }
  }, [user, setUser]);

  // The saved voice language applies from the first alert.
  useEffect(() => speechService.setLanguage(voiceLanguage), [voiceLanguage]);

  // Repository -> store sync and offline outbox auto-flush.
  useEffect(() => initReportsSync(), []);

  // Load (cached) reports whenever the map centre moves.
  useEffect(() => {
    void loadReportsAround(center);
  }, [center, loadReportsAround]);
}

function App() {
  useBootstrap();
  const driveMode = useMapStore((s) => s.driveMode);
  const sosActive = useSOSStore((s) => s.isActive);
  const role = useUserStore((s) => s.user?.role);
  const onboarded = useUserStore((s) => s.onboarded);

  // Officer mode: the inbox is Home. SOS stays on every screen.
  if (role === 'officer') {
    return (
      <div className="relative h-full w-full overflow-hidden">
        <LazyBoundary>
          <OfficerView />
        </LazyBoundary>
        <div className="safe-bottom pointer-events-none absolute inset-x-0 bottom-0 z-dock flex justify-end px-3 pt-3">
          <SOSButton />
        </div>
        {sosActive && <SOSOverlay />}
        <Toaster />
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden">
      {driveMode ? (
        <LazyBoundary onDismiss={() => useMapStore.getState().setDriveMode(false)}>
          <DriveModeView />
        </LazyBoundary>
      ) : (
        <MapView />
      )}

      <AppHeader />

      {!driveMode && <ReportsPanel variant="sidebar" className="hidden md:flex" />}

      {/* Bottom dock: primary actions sit above the mobile panel so SOS is always reachable. */}
      <div className="safe-bottom pointer-events-none absolute inset-x-0 bottom-0 z-dock flex flex-col gap-3 px-3 pt-3">
        <div className="flex items-end justify-end gap-3">
          {!driveMode && <ReportButton />}
          <SOSButton />
        </div>
        {!driveMode && <ReportsPanel variant="dock" className="md:hidden" />}
      </div>

      {!driveMode && <ReportDetailsSheet />}
      {!onboarded && !sosActive && <FirstRunSheet />}
      {sosActive && <SOSOverlay />}
      <Toaster />
    </div>
  );
}

export default App;
