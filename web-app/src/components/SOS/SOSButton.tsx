import { useSOSStore } from '../../store/sosStore';
import { sirenService } from '../../services/siren.service';
import { REGION_CONFIG, SOS_CONFIG } from '../../utils/constants';

export function SOSButton() {
  const triggerSOS = useSOSStore((s) => s.triggerSOS);
  const isActive = useSOSStore((s) => s.isActive);

  return (
    <button
      type="button"
      onClick={() => {
        if (isActive) return;
        // Unlock audio while we still have the user gesture; the siren starts after the countdown.
        sirenService.prime();
        triggerSOS('button');
      }}
      disabled={isActive}
      className="pointer-events-auto relative grid h-16 w-16 shrink-0 place-items-center rounded-full bg-red-600 text-lg font-extrabold tracking-wide text-white shadow-sos transition-transform hover:bg-red-700 active:scale-95 disabled:bg-zinc-400 disabled:shadow-none"
      aria-label={`Emergency SOS. Starts a ${SOS_CONFIG.countdownSeconds} second countdown, then calls ${REGION_CONFIG.emergencyNumber}.`}
    >
      {!isActive && (
        <span className="absolute inset-0 animate-sos-ring rounded-full bg-red-500" aria-hidden />
      )}
      <span className="relative">SOS</span>
    </button>
  );
}
