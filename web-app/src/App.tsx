import { useEffect, useState } from 'react';
import { MapView } from './components/Map/MapView';
import { ReportButton } from './components/Report/ReportButton';
import { SOSButton } from './components/SOS/SOSButton';
import { SOSOverlay } from './components/SOS/SOSOverlay';
import { DriveModeToggle } from './components/DriveMode/DriveModeToggle';
import { DriveModeView } from './components/DriveMode/DriveModeView';
import { useMapStore, initReportsSync } from './store/mapStore';
import { useUserStore } from './store/userStore';
import { useSOSStore } from './store/sosStore';
import { checkBrowserSupport } from './utils/helpers';
import { generateId } from './utils/helpers';
import type { User } from './types';

function App() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const { loadReportsAround, driveMode, center } = useMapStore();
  const { user, setUser } = useUserStore();
  const { isActive: sosActive } = useSOSStore();

  useEffect(() => {
    // Check browser support
    const { supported, missing } = checkBrowserSupport();
    
    if (!supported) {
      setError(`Your browser is missing: ${missing.join(', ')}`);
      setLoading(false);
      return;
    }

    // Initialize user (mock for now)
    if (!user) {
      const mockUser: User = {
        id: generateId(),
        role: 'citizen',
        name: 'Demo User',
        trustedContacts: [],
        points: 0,
      };
      setUser(mockUser);
    }

    setLoading(false);
  }, [user, setUser]);

  // Repository -> store sync and offline outbox auto-flush.
  useEffect(() => initReportsSync(), []);

  // Load (cached) reports whenever the map centre moves.
  useEffect(() => {
    void loadReportsAround(center);
  }, [center, loadReportsAround]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <div className="text-center">
          <div className="spinner mx-auto mb-4"></div>
          <p className="text-gray-600">Loading Nazar...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <div className="text-center max-w-md p-6">
          <div className="text-6xl mb-4">⚠️</div>
          <h1 className="text-2xl font-bold text-gray-800 mb-2">Browser Not Supported</h1>
          <p className="text-gray-600 mb-4">{error}</p>
          <p className="text-sm text-gray-500">
            Please use a modern browser like Chrome, Firefox, or Safari.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden">
      {/* Main Map View */}
      {!driveMode && <MapView />}

      {/* Drive Mode View */}
      {driveMode && <DriveModeView />}

      {/* Header */}
      <header className="absolute top-0 left-0 right-0 z-20 bg-white/95 backdrop-blur-sm shadow-sm">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center space-x-2">
            <span className="text-2xl">👁️</span>
            <h1 className="text-xl font-bold text-gray-800">Nazar</h1>
            <span className="text-xs text-gray-500 hidden sm:inline">
              The City's Third Eye
            </span>
          </div>

          <div className="flex items-center space-x-3">
            <DriveModeToggle />
            
            <div className="flex items-center space-x-1 text-sm">
              <span className="text-yellow-500">⭐</span>
              <span className="font-semibold text-gray-700">
                {user?.points || 0}
              </span>
            </div>

            <div className="w-8 h-8 bg-primary-600 rounded-full flex items-center justify-center text-white text-sm font-semibold">
              {user?.name?.charAt(0) || 'U'}
            </div>
          </div>
        </div>
      </header>

      {/* Report Button */}
      {!driveMode && <ReportButton />}

      {/* SOS Button */}
      <SOSButton />

      {/* SOS Overlay */}
      {sosActive && <SOSOverlay />}

      {/* Footer - Credits */}
      <div className="absolute bottom-2 left-1/2 transform -translate-x-1/2 z-10 text-xs text-gray-500 bg-white/80 px-3 py-1 rounded-full backdrop-blur-sm">
        Built with Kiro AI · Powered by AWS
      </div>
    </div>
  );
}

export default App;
