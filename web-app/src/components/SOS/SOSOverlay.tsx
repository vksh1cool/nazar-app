import { useEffect, useState } from 'react';
import { useSOSStore } from '../../store/sosStore';
import { useUserStore } from '../../store/userStore';
import { locationService } from '../../services/location.service';
import { sirenService } from '../../services/siren.service';
import { SOS_CONFIG, REGION_CONFIG } from '../../utils/constants';
import { getBatteryLevel } from '../../utils/helpers';

export function SOSOverlay() {
  const { countdown, updateCountdown, cancelSOS, activateSOS, deactivateSOS, liveSession } =
    useSOSStore();
  const { user } = useUserStore();
  
  const [executing, setExecuting] = useState(false);

  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => {
        updateCountdown(countdown - 1);
      }, 1000);

      return () => clearTimeout(timer);
    } else if (countdown === 0 && !executing) {
      executeSOS();
    }
  }, [countdown, executing, updateCountdown]);

  const executeSOS = async () => {
    setExecuting(true);

    try {
      // 1. Get location
      const location = await locationService.getCurrentLocation(true);
      
      // 2. Activate SOS
      activateSOS(location);

      // 3. Send SMS (simulated)
      const verifiedContacts = user?.trustedContacts.filter(c => c.verified) || [];
      
      if (verifiedContacts.length > 0) {
        const message = `🚨 EMERGENCY: ${user?.name || 'User'} needs help!\n\nLocation: ${location.lat.toFixed(4)}, ${location.lng.toFixed(4)}\nLive tracking: https://nazar.app/live/${liveSession?.id || 'demo'}\n\nThis is an automated SOS from Nazar app.`;
        
        console.log('SMS would be sent to:', verifiedContacts.map(c => c.phone));
        console.log('Message:', message);
        
        // Show notification
        alert(`SOS activated! ${verifiedContacts.length} contacts notified.`);
      } else {
        alert('SOS activated! No trusted contacts configured.');
      }

      // 4. Play siren
      sirenService.play();

      // 5. Call 112
      const emergencyNumber = REGION_CONFIG.emergencyNumber;
      window.location.href = `tel:${emergencyNumber}`;

      // Auto-deactivate after session duration
      setTimeout(() => {
        sirenService.stop();
        deactivateSOS();
      }, SOS_CONFIG.sessionDuration * 1000);

    } catch (error) {
      console.error('SOS execution failed:', error);
      alert('SOS failed. Please call 112 manually.');
      deactivateSOS();
    }
  };

  const handleCancel = () => {
    sirenService.stop();
    cancelSOS();
  };

  if (executing) {
    return (
      <div className="fixed inset-0 z-50 bg-red-600 flex flex-col items-center justify-center">
        <div className="text-center text-white px-6">
          <div className="text-6xl mb-4 animate-pulse">🚨</div>
          <h2 className="text-3xl font-bold mb-2">SOS ACTIVATED</h2>
          <p className="text-xl mb-6">Help is on the way</p>
          
          <div className="space-y-3 text-left bg-white/10 backdrop-blur-sm rounded-lg p-4 max-w-sm mx-auto">
            <div className="flex items-center space-x-2">
              <span className="text-green-300">✓</span>
              <span>Location captured</span>
            </div>
            <div className="flex items-center space-x-2">
              <span className="text-green-300">✓</span>
              <span>Contacts notified</span>
            </div>
            <div className="flex items-center space-x-2">
              <span className="text-green-300">✓</span>
              <span>Siren playing</span>
            </div>
            <div className="flex items-center space-x-2">
              <span className="text-green-300">✓</span>
              <span>Calling {REGION_CONFIG.emergencyNumber}</span>
            </div>
          </div>

          <button
            onClick={handleCancel}
            className="mt-8 bg-white text-red-600 px-8 py-3 rounded-lg font-bold text-lg hover:bg-gray-100 transition-colors"
          >
            End SOS
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 sos-overlay bg-red-600 flex flex-col items-center justify-center">
      <div className="text-center text-white px-6">
        <div className="text-9xl font-bold mb-8 animate-countdown">
          {countdown}
        </div>
        
        <h2 className="text-2xl font-bold mb-2">SOS Countdown</h2>
        <p className="text-lg mb-8">Tap cancel to stop</p>

        <button
          onClick={handleCancel}
          className="bg-white text-red-600 px-16 py-6 rounded-2xl font-bold text-2xl hover:bg-gray-100 transition-all transform hover:scale-105 active:scale-95"
          style={{ minWidth: '300px', minHeight: '100px' }}
        >
          CANCEL
        </button>

        <p className="mt-8 text-sm opacity-75">
          Emergency services will be called after countdown
        </p>
      </div>
    </div>
  );
}
