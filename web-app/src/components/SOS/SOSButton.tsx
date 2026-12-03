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
      className="pointer-events-auto relative grid h-14 w-14 shrink-0 place-items-center rounded-full bg-danger text-base font-semibold tracking-wide text-white shadow-overlay hover:bg-danger/90 disabled:bg-ink-3"
      aria-label={`Emergency SOS. Starts a ${SOS_CONFIG.countdownSeconds} second countdown, then calls ${REGION_CONFIG.emergencyNumber}.`}
    >
      <span className="relative">SOS</span>
    </button>
  );
}
