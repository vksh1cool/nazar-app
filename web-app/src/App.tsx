import { useEffect } from 'react';
import { MapView } from './components/Map/MapView';
import { ReportsPanel } from './components/Map/ReportsPanel';
import { ReportButton } from './components/Report/ReportButton';
import { ReportDetailsSheet } from './components/Report/ReportDetailsSheet';
import { SOSButton } from './components/SOS/SOSButton';
import { SOSOverlay } from './components/SOS/SOSOverlay';
import { DriveModeView } from './components/DriveMode/DriveModeView';
import { AppHeader } from './components/Layout/AppHeader';
import { Toaster } from './components/ui/Toaster';
import { OfficerView } from './components/Demo/OfficerView';
import { useDemoStore } from './store/demoStore';
import { useMapStore, initReportsSync } from './store/mapStore';
import { useUserStore } from './store/userStore';
import { useSOSStore } from './store/sosStore';
import { toast } from './store/toastStore';
import { checkBrowserSupport, generateId } from './utils/helpers';

function useBootstrap() {
  const user = useUserStore((s) => s.user);
  const setUser = useUserStore((s) => s.setUser);
  const center = useMapStore((s) => s.center);
  const loadReportsAround = useMapStore((s) => s.loadReportsAround);

  // Demo identity until authentication is wired up.
  useEffect(() => {
    if (!user) {
      setUser({ id: generateId(), role: 'citizen', name: 'Demo User', trustedContacts: [], points: 0 });
    }
  }, [user, setUser]);

  // Missing capabilities degrade features; they never block the app (SOS must stay usable).
  useEffect(() => {
    const { missing } = checkBrowserSupport();
    if (missing.length > 0) {
      toast.warning('Some features are limited in this browser', `Unavailable: ${missing.join(', ')}.`);
    }
  }, []);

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
  const officerOpen = useDemoStore((s) => s.officerOpen);

  return (
    <div className="relative h-full w-full overflow-hidden">
      {driveMode ? <DriveModeView /> : <MapView />}

      <AppHeader tone={driveMode ? 'dark' : 'light'} />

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
      {officerOpen && <OfficerView />}
      {sosActive && <SOSOverlay />}
      <Toaster />
    </div>
  );
}

export default App;
