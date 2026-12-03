// Demo stand-in for accelerometer pothole detection (Profile, Demo).

import { getNearbyReports, useMapStore } from '../store/mapStore';
import { useUserStore } from '../store/userStore';
import { toast } from '../store/toastStore';
import { speechService } from '../services/speech.service';
import { locationService } from '../services/location.service';

/** A bump this close to a known pothole confirms it instead of adding a duplicate. */
const BUMP_MATCH_RADIUS_M = 25;

/**
 * Demo stand-in for accelerometer pothole detection: treats a button press as
 * a hard jolt at the current GPS fix and logs (or confirms) a pothole there.
 */
export function useSimulateBump() {
  const addReport = useMapStore((s) => s.addReport);
  const verifyReport = useMapStore((s) => s.verifyReport);
  const user = useUserStore((s) => s.user);

  return () => {
    const fix = locationService.getLastFix();
    if (!fix) {
      toast.warning('No GPS fix yet', 'Wait for GPS, then try again.');
      void speechService.saySystem('bumpNoGps');
      return;
    }
    const userId = user?.id ?? 'anonymous';
    const known = getNearbyReports(fix, BUMP_MATCH_RADIUS_M, (r) => r.type === 'pothole')[0];
    if (known) {
      if (!known.item.confirmedBy.includes(userId)) verifyReport(known.item.id, userId);
      toast.success('Bump matched a known pothole', 'Counted as a confirmation.');
      void speechService.saySystem('bumpMatched');
    } else {
      addReport({
        type: 'pothole',
        location: { lat: fix.lat, lng: fix.lng, accuracy: fix.accuracy },
        imageUrl: '',
        imageHash: '',
        description: 'Logged by Drive Mode from a bump (simulated for the demo).',
        status: 'unverified',
        reportedBy: userId,
      });
      toast.success('Bump detected', 'Logged a pothole here. Others confirm it before it alerts riders.');
      void speechService.saySystem('bumpLogged');
    }
  };
}
