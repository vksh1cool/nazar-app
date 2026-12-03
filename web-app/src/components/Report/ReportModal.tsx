// Report flow: category -> photo -> review & submit.

import { useCallback, useEffect, useId, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Camera,
  ChevronRight,
  CircleAlert,
  ImagePlus,
  LoaderCircle,
  MapPin,
  RefreshCw,
  RotateCcw,
  ThumbsUp,
} from 'lucide-react';
import type { Location, Report, ReportType } from '../../types';
import { useMapStore, getNearbyReports } from '../../store/mapStore';
import { useUserStore } from '../../store/userStore';
import { toast } from '../../store/toastStore';
import { locationService } from '../../services/location.service';
import { blobToDataUrl, calculateHash, compressImage } from '../../utils/helpers';
import { formatDistance } from '../../utils/geo';
import { POINTS, REPORT_CONFIG } from '../../utils/constants';
import { cx } from '../../utils/cx';
import { isLite } from '../../store/perfStore';
import { Sheet } from '../ui/Sheet';
import { Button } from '../ui/Button';
import { CategoryIcon } from './CategoryIcon';
import { REPORT_TYPE_META, REPORT_TYPES } from './reportTypes';

type Step = 'type' | 'photo' | 'review';
const STEPS: Step[] = ['type', 'photo', 'review'];
const DUPLICATE_RADIUS_M = 25;

interface Photo {
  dataUrl: string;
  hash: string;
}

type LocationState =
  | { status: 'loading' }
  | { status: 'ready'; location: Location; approx?: boolean }
  | { status: 'error'; message: string };

interface ReportModalProps {
  onClose: () => void;
}

export function ReportModal({ onClose }: ReportModalProps) {
  const [step, setStep] = useState<Step>('type');
  const [type, setType] = useState<ReportType | null>(null);
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [processingPhoto, setProcessingPhoto] = useState(false);
  const [description, setDescription] = useState('');
  const [locationState, setLocationState] = useState<LocationState>({ status: 'loading' });
  const fileInputId = useId();

  const addReport = useMapStore((s) => s.addReport);
  const verifyReport = useMapStore((s) => s.verifyReport);
  const user = useUserStore((s) => s.user);
  const addPoints = useUserStore((s) => s.addPoints);

  // Start locating immediately so it is usually ready by the review step.
  const fetchLocation = useCallback(() => {
    setLocationState({ status: 'loading' });
    locationService
      .getCurrentLocation({ highAccuracy: true, withAddress: true })
      .then((location) => setLocationState({ status: 'ready', location }))
      .catch((error: Error) => setLocationState({ status: 'error', message: error.message }));
  }, []);

  useEffect(fetchLocation, [fetchLocation]);

  // Location blocked (common on a desktop): the rider can still file at the map centre.
  const useMapCentre = () => {
    const { lat, lng } = useMapStore.getState().center;
    setLocationState({ status: 'ready', location: { lat, lng, accuracy: 1000 }, approx: true });
  };

  const location = locationState.status === 'ready' ? locationState.location : null;
  const duplicate: { report: Report; distance: number } | null =
    location && type
      ? (getNearbyReports(location, DUPLICATE_RADIUS_M, (r) => r.type === type).map((h) => ({
          report: h.item,
          distance: h.distance,
        }))[0] ?? null)
      : null;

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setProcessingPhoto(true);
    try {
      // Lite: smaller photos for slow phones and data plans (UI-DIET-SPEC 6.2).
      const blob = await compressImage(
        file,
        isLite()
          ? { maxDimension: 960, maxBytes: 120 * 1024 }
          : { maxDimension: REPORT_CONFIG.maxImageDimension, maxBytes: REPORT_CONFIG.maxImageSize }
      );
      const dataUrl = await blobToDataUrl(blob);
      setPhoto({ dataUrl, hash: await calculateHash(dataUrl) });
    } catch (error) {
      toast.error('Could not use that photo', error instanceof Error ? error.message : undefined);
    } finally {
      setProcessingPhoto(false);
    }
  };

  const submit = () => {
    if (!type || !location) return;
    // Close first: whatever a side effect throws, the sheet cannot stay open and file twice.
    onClose();
    addReport({
      type,
      location,
      imageUrl: photo?.dataUrl ?? '',
      imageHash: photo?.hash ?? '',
      description: description.trim() || undefined,
      status: 'unverified',
      reportedBy: user?.id ?? 'anonymous',
    });
    addPoints(POINTS.reportSubmitted);
    if (navigator.onLine) {
      toast.success(
        `${REPORT_TYPE_META[type].label} reported`,
        `+${POINTS.reportSubmitted} points. Thanks for keeping your ward safe.`
      );
    } else {
      toast.info('Saved offline', 'Your report will upload automatically when you are back online.');
    }
  };

  const confirmExisting = (report: Report) => {
    if (!user) return;
    verifyReport(report.id, user.id);
    addPoints(POINTS.verifiedOthers);
    toast.success(
      'Confirmed existing report',
      `+${POINTS.verifiedOthers} points. One report per hazard keeps alerts accurate.`
    );
    onClose();
  };

  const stepIndex = STEPS.indexOf(step);
  const titles: Record<Step, string> = {
    type: 'What did you spot?',
    photo: 'Add a photo',
    review: 'Review and submit',
  };
  const descriptions: Record<Step, string> = {
    type: 'Choose the category that fits best.',
    photo: 'A clear photo helps the ward office act faster.',
    review: 'Check the details before sending.',
  };

  const footer =
    step === 'type' ? undefined : (
      <div className="flex gap-3">
        <Button variant="secondary" size="lg" icon={ArrowLeft} onClick={() => setStep(STEPS[stepIndex - 1])}>
          Back
        </Button>
        {step === 'photo' ? (
          <Button size="lg" className="flex-1" onClick={() => setStep('review')} disabled={processingPhoto}>
            {photo ? 'Continue' : 'Continue without photo'}
          </Button>
        ) : (
          <Button size="lg" className="flex-1" onClick={submit} disabled={!location}>
            Submit report
          </Button>
        )}
      </div>
    );

  return (
    <Sheet
      title={titles[step]}
      description={descriptions[step]}
      onClose={onClose}
      footer={footer}
      eyebrow={
        <div className="mb-2 flex items-center gap-2" aria-label={`Step ${stepIndex + 1} of ${STEPS.length}`}>
          {STEPS.map((s, i) => (
            <span
              key={s}
              className={cx(
                'h-1.5 rounded-full transition-colors',
                i <= stepIndex ? 'w-6 bg-accent' : 'w-3 bg-line'
              )}
              aria-hidden
            />
          ))}
          <span className="ml-1 text-xs font-medium text-ink-2">
            Step {stepIndex + 1} of {STEPS.length}
          </span>
        </div>
      }
    >
      {step === 'type' && (
        <ul className="space-y-2.5">
          {REPORT_TYPES.map((t) => {
            const meta = REPORT_TYPE_META[t];
            return (
              <li key={t}>
                <button
                  type="button"
                  onClick={() => {
                    setType(t);
                    setStep('photo');
                  }}
                  className={cx(
                    'flex w-full items-center gap-4 rounded-xl p-3 text-left ring-1 ring-inset transition-colors hover:bg-subtle',
                    type === t ? cx('ring-2', meta.ring) : 'ring-line'
                  )}
                >
                  <CategoryIcon type={t} size="lg" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-ink">{meta.label}</span>
                    <span className="block text-sm text-ink-2">{meta.description}</span>
                  </span>
                  <ChevronRight size={18} className="shrink-0 text-ink-3" aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {step === 'photo' && (
        <div>
          <input
            id={fileInputId}
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            onChange={(e) => {
              void handleFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          {photo ? (
            <div className="relative overflow-hidden rounded-xl bg-subtle">
              <img
                src={photo.dataUrl}
                alt="Your photo of the issue"
                className="aspect-[4/3] w-full object-cover"
              />
              <label
                htmlFor={fileInputId}
                className="absolute bottom-3 right-3 inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-xl bg-surface px-3 text-sm font-semibold text-ink shadow-overlay hover:bg-surface"
              >
                <RotateCcw size={16} aria-hidden />
                Retake
              </label>
            </div>
          ) : (
            <label
              htmlFor={fileInputId}
              className="flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-line bg-subtle text-center transition-colors hover:border-line hover:bg-subtle"
            >
              {processingPhoto ? (
                <>
                  <LoaderCircle size={28} className="animate-spin text-ink-3" aria-hidden />
                  <span className="text-sm font-medium text-ink-2">Optimising photo...</span>
                </>
              ) : (
                <>
                  <span className="grid h-14 w-14 place-items-center rounded-xl bg-surface text-ink ">
                    <Camera size={26} aria-hidden />
                  </span>
                  <span>
                    <span className="block font-semibold text-ink">Take a photo</span>
                    <span className="block text-sm text-ink-2">or choose one from your gallery</span>
                  </span>
                </>
              )}
            </label>
          )}
          <p className="mt-3 flex items-start gap-2 text-xs text-ink-2">
            <ImagePlus size={14} className="mt-0.5 shrink-0" aria-hidden />
            Photos are resized and stripped of hidden metadata (including GPS) before upload. Never photograph
            while riding.
          </p>
        </div>
      )}

      {step === 'review' && type && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 rounded-xl bg-subtle p-3">
            {photo ? (
              <img src={photo.dataUrl} alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover" />
            ) : (
              <CategoryIcon type={type} size="lg" />
            )}
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-ink">{REPORT_TYPE_META[type].label}</p>
              <p className="text-sm text-ink-2">{photo ? 'Photo attached' : 'No photo'}</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setStep('type')}>
              Change
            </Button>
          </div>

          <LocationRow state={locationState} onRetry={fetchLocation} onUseMapCentre={useMapCentre} />

          {duplicate && (
            <div className="rounded-xl bg-subtle p-4 ring-1 ring-inset ring-line">
              <p className="flex items-center gap-2 text-sm font-semibold text-ink-2">
                <CircleAlert size={16} aria-hidden />
                Already reported {formatDistance(duplicate.distance)} away
              </p>
              <p className="mt-1 text-sm text-ink-2">
                Confirming the existing report helps it get verified faster than a duplicate.
              </p>
              {duplicate.report.reportedBy === user?.id ? (
                <p className="mt-2 text-sm font-medium text-ink">You already reported this.</p>
              ) : (
                !duplicate.report.confirmedBy.includes(user?.id ?? '') && (
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={ThumbsUp}
                    className="mt-3"
                    onClick={() => confirmExisting(duplicate.report)}
                  >
                    Confirm existing instead
                  </Button>
                )
              )}
            </div>
          )}

          <div>
            <div className="mb-1.5 flex items-baseline justify-between">
              <label htmlFor="report-description" className="text-sm font-medium text-ink">
                Details <span className="font-normal text-ink-3">(optional)</span>
              </label>
              <span className="text-xs text-ink-3 tabular">
                {description.length}/{REPORT_CONFIG.maxDescriptionLength}
              </span>
            </div>
            <textarea
              id="report-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={REPORT_CONFIG.maxDescriptionLength}
              rows={3}
              className="w-full resize-none rounded-xl border-0 bg-surface px-3.5 py-3 text-sm text-ink ring-1 ring-inset ring-line placeholder:text-ink-3 focus:outline-none focus:ring-2 focus:ring-accent"
              placeholder="e.g. Deep pothole near the bus stop, left lane"
            />
          </div>

          <p className="flex items-center gap-2 text-sm text-ink-2">
            <Award size={16} className="text-ink-2" aria-hidden />
            You'll earn {POINTS.reportSubmitted} points.
          </p>
        </div>
      )}
    </Sheet>
  );
}

function LocationRow({
  state,
  onRetry,
  onUseMapCentre,
}: {
  state: LocationState;
  onRetry: () => void;
  onUseMapCentre: () => void;
}) {
  return (
    <div className="flex items-start gap-3 rounded-xl p-3 ring-1 ring-inset ring-line">
      <span
        className={cx(
          'grid h-9 w-9 shrink-0 place-items-center rounded-xl',
          state.status === 'error' ? 'bg-danger-soft text-danger' : 'bg-subtle text-accent'
        )}
      >
        {state.status === 'loading' ? (
          <LoaderCircle size={18} className="animate-spin" aria-hidden />
        ) : (
          <MapPin size={18} aria-hidden />
        )}
      </span>
      <div className="min-w-0 flex-1" aria-live="polite">
        {state.status === 'loading' && (
          <>
            <p className="text-sm font-medium text-ink">Finding your location...</p>
            <p className="text-xs text-ink-2">Stand near the issue for the best accuracy.</p>
          </>
        )}
        {state.status === 'ready' && (
          <>
            <p className="truncate text-sm font-medium text-ink">
              {state.location.address ?? `${state.location.lat.toFixed(5)}, ${state.location.lng.toFixed(5)}`}
            </p>
            {state.approx ? (
              <p className="text-xs text-ink-2">
                Approximate, from the map centre. Pan the map first to move it.
              </p>
            ) : (
              <p className="text-xs text-ink-2">
                Accurate to about {Math.round(state.location.accuracy)} m
                {state.location.accuracy > 50 && ' · move to open sky for a better fix'}
              </p>
            )}
          </>
        )}
        {state.status === 'error' && (
          <>
            <p className="text-sm font-medium text-ink">Location needed to submit</p>
            <p className="text-xs text-ink-2">
              {state.message}. Allow location in the address bar, then Retry, or use the map centre.
            </p>
            <Button variant="secondary" size="sm" className="mt-2" onClick={onUseMapCentre}>
              Use map centre instead
            </Button>
          </>
        )}
      </div>
      {state.status === 'error' && (
        <Button variant="secondary" size="sm" icon={RefreshCw} onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}
