// SOS overlay: cancellable countdown, then an active-emergency screen that
// reports what actually happened (not a static list of checkmarks).
//
// Order of operations once the countdown ends is deliberate: siren and the
// emergency call start immediately; location is resolved in parallel (last
// fix if fresh, else a high-accuracy request) and only then shared with
// trusted contacts. Previously the 112 call waited on a GPS fix that can
// take up to 30 seconds.

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  CircleCheck,
  CircleX,
  LoaderCircle,
  MapPin,
  MessageSquareText,
  Phone,
  Siren,
  Users,
  Volume2,
  VolumeX,
  type LucideIcon,
} from 'lucide-react';
import type { Location } from '../../types';
import { useSOSStore } from '../../store/sosStore';
import { useUserStore } from '../../store/userStore';
import { toast } from '../../store/toastStore';
import { locationService } from '../../services/location.service';
import { sirenService } from '../../services/siren.service';
import { REGION_CONFIG, SOS_CONFIG } from '../../utils/constants';
import { cx } from '../../utils/cx';
import { buildSmsHref, buildSosMessage } from './sosMessage';

const FRESH_FIX_MS = 30_000;
const RING_RADIUS = 88;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

type StepState = 'pending' | 'done' | 'failed' | 'skipped';

interface ActiveState {
  location: Location | null;
  locationState: StepState;
  contactsNotified: number;
  contactsState: StepState;
  /** Prefilled `sms:` link; built with or without a location. */
  smsHref?: string;
  /** Set when the location is a saved fix, not a live one. */
  lastKnownAt?: number;
}

/** How long SOS waits for a live fix before it texts the last known one. */
const LIVE_FIX_WAIT_MS = 8_000;

async function resolveLocation(): Promise<Location> {
  const last = locationService.getLastFix();
  if (last && Date.now() - last.timestamp < FRESH_FIX_MS) {
    return { lat: last.lat, lng: last.lng, accuracy: last.accuracy };
  }
  return locationService.getCurrentLocation({ highAccuracy: true });
}

function dialEmergency() {
  window.location.href = `tel:${REGION_CONFIG.emergencyNumber}`;
}

export function SOSOverlay() {
  const countdown = useSOSStore((s) => s.countdown);
  const updateCountdown = useSOSStore((s) => s.updateCountdown);
  const cancelSOS = useSOSStore((s) => s.cancelSOS);
  const activateSOS = useSOSStore((s) => s.activateSOS);
  const deactivateSOS = useSOSStore((s) => s.deactivateSOS);
  const user = useUserStore((s) => s.user);
  const contactCount = user?.trustedContacts.length ?? 0;

  const [active, setActive] = useState<ActiveState | null>(null);
  const [sirenOn, setSirenOn] = useState(sirenService.isActive());
  const executed = useRef(false);
  const sessionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  useEffect(() => sirenService.subscribe(setSirenOn), []);

  const execute = useCallback(async () => {
    if (executed.current) return;
    executed.current = true;
    setActive({ location: null, locationState: 'pending', contactsNotified: 0, contactsState: 'pending' });

    sirenService.play();
    dialEmergency();
    sessionTimer.current = setTimeout(() => {
      sirenService.stop();
      deactivateSOS();
    }, SOS_CONFIG.sessionDuration * 1000);

    // Every saved contact: "verified" only means the user typed it in.
    const contacts = user?.trustedContacts ?? [];
    let activated = false;
    let gotLive = false;
    // A late fix from this run must not attach to a newer SOS.
    const eventAtStart = useSOSStore.getState().currentEvent?.id;

    // The browser cannot send an SMS by itself: the message is prefilled into
    // the phone's SMS app via an `sms:` link (see "Text my location" below).
    const publish = (location: Location | null, lastKnownAt?: number) => {
      if (useSOSStore.getState().currentEvent?.id !== eventAtStart) return;
      if (location && !activated) {
        activated = true;
        activateSOS(location, user?.id ?? 'anonymous');
        // Read after activation: the live session id only exists now.
        const sessionId = useSOSStore.getState().liveSession?.id;
        if (sessionId) console.info('[sos] session', sessionId);
      }
      setActive((prev) =>
        prev && {
          ...prev,
          location,
          lastKnownAt,
          locationState: !location ? 'failed' : lastKnownAt ? 'skipped' : 'done',
          contactsNotified: contacts.length,
          contactsState: contacts.length > 0 ? 'done' : 'skipped',
          smsHref: buildSmsHref(
            contacts.map((c) => c.phone),
            buildSosMessage(user?.name, location, { lastKnownAt })
          ),
        }
      );
    };

    // Live fix first, but never hold the text back more than 8 s: after that the
    // last known fix (or none) is used, and a late live fix replaces it.
    const live = resolveLocation().then((loc) => {
      gotLive = true;
      return loc;
    });
    const first = await Promise.race([
      live.catch(() => null),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), LIVE_FIX_WAIT_MS)),
    ]);
    if (first) {
      publish(first);
      return;
    }
    const cached = locationService.getCachedLocation();
    publish(
      cached ? { lat: cached.lat, lng: cached.lng, accuracy: 1000 } : null,
      cached ? cached.at ?? Date.now() - 60 * 60_000 : undefined
    );
    if (!gotLive) {
      live.then((loc) => publish(loc)).catch(() => undefined);
    }
  }, [activateSOS, deactivateSOS, user]);

  // Countdown tick.
  useEffect(() => {
    if (active) return;
    if (countdown <= 0) {
      void execute();
      return;
    }
    const timer = setTimeout(() => updateCountdown(countdown - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown, active, execute, updateCountdown]);

  useEffect(() => {
    cancelRef.current?.focus();
    return () => {
      if (sessionTimer.current) clearTimeout(sessionTimer.current);
    };
  }, []);

  const cancel = useCallback(() => {
    sirenService.stop();
    cancelSOS();
    toast.info('SOS cancelled', 'No one was contacted.');
  }, [cancelSOS]);

  const end = () => {
    sirenService.stop();
    deactivateSOS();
    toast.success('SOS ended', 'Glad you are safe.');
  };

  // Escape cancels during the countdown only (the safe direction).
  useEffect(() => {
    if (active) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && cancel();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, cancel]);

  if (!active) {
    const progress = countdown / SOS_CONFIG.countdownSeconds;
    return (
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="fixed inset-0 z-sos-overlay flex flex-col items-center justify-center bg-danger px-6 text-white"
      >
        <p id={titleId} className="text-sm font-semibold uppercase tracking-[0.2em] text-white/80">
          Emergency SOS
        </p>
        <div className="relative my-8 grid place-items-center" aria-live="assertive">
          <svg width="208" height="208" viewBox="0 0 208 208" className="-rotate-90" aria-hidden>
            <circle
              cx="104"
              cy="104"
              r={RING_RADIUS}
              stroke="rgba(255,255,255,0.2)"
              strokeWidth="10"
              fill="none"
            />
            <circle
              cx="104"
              cy="104"
              r={RING_RADIUS}
              stroke="white"
              strokeWidth="10"
              strokeLinecap="round"
              fill="none"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={RING_CIRCUMFERENCE * (1 - progress)}
              style={{ transition: 'stroke-dashoffset 1s linear' }}
            />
          </svg>
          <span className="absolute text-5xl font-semibold tabular">{countdown}</span>
        </div>
        <h2 className="text-center text-xl font-semibold">
          Calling {REGION_CONFIG.emergencyNumber} in {countdown}s
        </h2>
        <p className="mt-2 max-w-xs text-center text-white/80">
          {contactCount > 0
            ? `Your location will be ready to text to ${contactCount} ${contactCount === 1 ? 'contact' : 'contacts'}.`
            : 'A siren will sound.'}
        </p>

        <button
          ref={cancelRef}
          type="button"
          onClick={cancel}
          className="mt-10 h-20 w-full max-w-sm rounded-xl bg-white text-xl font-semibold text-danger"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => void execute()}
          className="mt-4 h-12 rounded-xl px-5 text-sm font-semibold text-white/90 underline-offset-4 hover:underline"
        >
          Send now
        </button>
      </div>
    );
  }

  const { location } = active;
  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-sos-overlay flex flex-col overflow-y-auto bg-danger px-6 py-[max(2rem,env(safe-area-inset-top))] text-white"
    >
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col">
        <div className="mt-6 flex flex-col items-center text-center">
          <span className="relative grid h-20 w-20 place-items-center rounded-full bg-white/15">
            <Siren size={36} aria-hidden />
          </span>
          <h2 id={titleId} className="mt-5 text-xl font-semibold">
            SOS active
          </h2>
          <p className="mt-1 text-white/80">
            Call {REGION_CONFIG.emergencyNumber} and text your location. Move somewhere safe if you can.
          </p>
        </div>

        <ul className="mt-8 divide-y divide-white/10 rounded-xl bg-white/10" aria-live="polite">
          <StatusRow
            icon={Phone}
            label={`Emergency call to ${REGION_CONFIG.emergencyNumber}`}
            detail="Dialer opened"
            state="done"
          />
          <StatusRow
            icon={MapPin}
            label="Location"
            state={active.locationState}
            detail={
              active.locationState === 'pending'
                ? 'Getting a GPS fix...'
                : location && active.lastKnownAt
                  ? `Last known, ${Math.max(0, Math.round((Date.now() - active.lastKnownAt) / 60_000))} min ago. Still looking...`
                  : location
                    ? `${location.lat.toFixed(5)}, ${location.lng.toFixed(5)} (±${Math.round(location.accuracy)} m)`
                    : 'Unavailable. Tell the operator where you are.'
            }
          />
          <StatusRow
            icon={Users}
            label="Trusted contacts"
            state={active.contactsState}
            detail={
              active.contactsState === 'pending'
                ? 'Waiting for location...'
                : active.contactsState === 'done'
                  ? location
                    ? `${active.contactsNotified} added to the text below`
                    : `${active.contactsNotified} added. The text says your location is unavailable.`
                  : 'None saved. Pick who to text below.'
            }
          />
          <li className="flex items-center gap-3 px-4 py-3.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/15">
              {sirenOn ? <Volume2 size={18} aria-hidden /> : <VolumeX size={18} aria-hidden />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">Siren</span>
              <span className="block text-sm text-white/80">{sirenOn ? 'Sounding' : 'Off'}</span>
            </span>
            <button
              type="button"
              onClick={() => (sirenOn ? sirenService.stop() : sirenService.play())}
              className="h-11 rounded-xl bg-white/15 px-3 text-sm font-semibold hover:bg-white/25"
            >
              {sirenOn ? 'Silence' : 'Sound'}
            </button>
          </li>
        </ul>

        <div className="mt-auto space-y-3 pt-8">
          {active.smsHref && (
            <a
              href={active.smsHref}
              className="flex h-16 w-full items-center justify-center gap-2.5 rounded-xl bg-white text-lg font-semibold text-danger"
            >
              <MessageSquareText size={22} aria-hidden />
              {location ? 'Text my location' : 'Text my contacts'}
            </a>
          )}
          <a
            href={`tel:${REGION_CONFIG.emergencyNumber}`}
            className="flex h-16 w-full items-center justify-center gap-2.5 rounded-xl bg-white text-lg font-semibold text-danger"
          >
            <Phone size={22} aria-hidden />
            Call {REGION_CONFIG.emergencyNumber} again
          </a>
          <button
            type="button"
            onClick={end}
            className="h-14 w-full rounded-xl text-base font-semibold text-white ring-2 ring-inset ring-white/40 hover:bg-white/10"
          >
            I'm safe, end SOS
          </button>
        </div>
      </div>
    </div>
  );
}

function StatusRow({
  icon: Icon,
  label,
  detail,
  state,
}: {
  icon: LucideIcon;
  label: string;
  detail: string;
  state: StepState;
}) {
  const Indicator =
    state === 'pending' ? LoaderCircle : state === 'done' ? CircleCheck : state === 'failed' ? CircleX : null;
  return (
    <li className="flex items-center gap-3 px-4 py-3.5">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/15">
        <Icon size={18} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{label}</span>
        <span className="block text-sm text-white/80">{detail}</span>
      </span>
      {Indicator && (
        <Indicator
          size={20}
          className={cx(
            'shrink-0',
            state === 'pending' && 'animate-spin',
            state === 'failed' && 'text-white'
          )}
          aria-label={state}
        />
      )}
    </li>
  );
}
