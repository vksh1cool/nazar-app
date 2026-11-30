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
  { status: 'loading' } | { status: 'ready'; location: Location } | { status: 'error'; message: string };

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
      const blob = await compressImage(file, {
        maxDimension: REPORT_CONFIG.maxImageDimension,
        maxBytes: REPORT_CONFIG.maxImageSize,
      });
      const dataUrl = await blobToDataUrl(blob);
      setPhoto({ dataUrl, hash: calculateHash(dataUrl) });
    } catch (error) {
      toast.error('Could not use that photo', error instanceof Error ? error.message : undefined);
    } finally {
      setProcessingPhoto(false);
    }
  };

  const submit = () => {
    if (!type || !location) return;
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
    onClose();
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
                'h-1.5 rounded-full transition-all',
                i <= stepIndex ? 'w-6 bg-zinc-900' : 'w-3 bg-zinc-200'
              )}
              aria-hidden
            />
          ))}
          <span className="ml-1 text-xs font-medium text-zinc-500">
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
                    'flex w-full items-center gap-4 rounded-2xl p-3 text-left ring-1 ring-inset transition-colors hover:bg-zinc-50',
                    type === t ? cx('ring-2', meta.ring) : 'ring-zinc-200'
                  )}
                >
                  <CategoryIcon type={t} size="lg" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-zinc-900">{meta.label}</span>
                    <span className="block text-sm text-zinc-500">{meta.description}</span>
                  </span>
                  <ChevronRight size={18} className="shrink-0 text-zinc-400" aria-hidden />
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
            <div className="relative overflow-hidden rounded-2xl bg-zinc-100">
              <img
                src={photo.dataUrl}
                alt="Your photo of the issue"
                className="aspect-[4/3] w-full object-cover"
              />
              <label
                htmlFor={fileInputId}
                className="absolute bottom-3 right-3 inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-white/95 px-3 text-sm font-semibold text-zinc-900 shadow-panel hover:bg-white"
              >
                <RotateCcw size={16} aria-hidden />
                Retake
              </label>
            </div>
          ) : (
            <label
              htmlFor={fileInputId}
              className="flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-zinc-200 bg-zinc-50 text-center transition-colors hover:border-zinc-300 hover:bg-zinc-100"
            >
              {processingPhoto ? (
                <>
                  <LoaderCircle size={28} className="animate-spin text-zinc-400" aria-hidden />
                  <span className="text-sm font-medium text-zinc-600">Optimising photo...</span>
                </>
              ) : (
                <>
                  <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white text-zinc-700 shadow-sm">
                    <Camera size={26} aria-hidden />
                  </span>
                  <span>
                    <span className="block font-semibold text-zinc-900">Take a photo</span>
                    <span className="block text-sm text-zinc-500">or choose one from your gallery</span>
                  </span>
                </>
              )}
            </label>
          )}
          <p className="mt-3 flex items-start gap-2 text-xs text-zinc-500">
            <ImagePlus size={14} className="mt-0.5 shrink-0" aria-hidden />
            Photos are resized and stripped of hidden metadata (including GPS) before upload. Never photograph
            while riding.
          </p>
        </div>
      )}

      {step === 'review' && type && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 rounded-2xl bg-zinc-50 p-3">
            {photo ? (
              <img src={photo.dataUrl} alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover" />
            ) : (
              <CategoryIcon type={type} size="lg" />
            )}
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-zinc-900">{REPORT_TYPE_META[type].label}</p>
              <p className="text-sm text-zinc-500">{photo ? 'Photo attached' : 'No photo'}</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setStep('type')}>
              Change
            </Button>
          </div>

          <LocationRow state={locationState} onRetry={fetchLocation} />

          {duplicate && (
            <div className="rounded-2xl bg-amber-50 p-4 ring-1 ring-inset ring-amber-200">
              <p className="flex items-center gap-2 text-sm font-semibold text-amber-900">
                <CircleAlert size={16} aria-hidden />
                Already reported {formatDistance(duplicate.distance)} away
              </p>
              <p className="mt-1 text-sm text-amber-800">
                Confirming the existing report helps it get verified faster than a duplicate.
              </p>
              {!duplicate.report.confirmedBy.includes(user?.id ?? '') && (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={ThumbsUp}
                  className="mt-3"
                  onClick={() => confirmExisting(duplicate.report)}
                >
                  Confirm existing instead
                </Button>
              )}
            </div>
          )}

          <div>
            <div className="mb-1.5 flex items-baseline justify-between">
              <label htmlFor="report-description" className="text-sm font-medium text-zinc-900">
                Details <span className="font-normal text-zinc-400">(optional)</span>
              </label>
              <span className="text-xs text-zinc-400 tabular">
                {description.length}/{REPORT_CONFIG.maxDescriptionLength}
              </span>
            </div>
            <textarea
              id="report-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={REPORT_CONFIG.maxDescriptionLength}
              rows={3}
              className="w-full resize-none rounded-xl border-0 bg-white px-3.5 py-3 text-sm text-zinc-900 ring-1 ring-inset ring-zinc-200 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-900"
              placeholder="e.g. Deep pothole near the bus stop, left lane"
            />
          </div>

          <p className="flex items-center gap-2 text-sm text-zinc-600">
            <Award size={16} className="text-amber-600" aria-hidden />
            You'll earn {POINTS.reportSubmitted} points, plus {POINTS.reportVerified} more when it's verified.
          </p>
        </div>
      )}
    </Sheet>
  );
}

function LocationRow({ state, onRetry }: { state: LocationState; onRetry: () => void }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl p-3 ring-1 ring-inset ring-zinc-200">
      <span
        className={cx(
          'grid h-9 w-9 shrink-0 place-items-center rounded-xl',
          state.status === 'error' ? 'bg-red-50 text-red-600' : 'bg-sky-50 text-sky-600'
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
            <p className="text-sm font-medium text-zinc-900">Finding your location...</p>
            <p className="text-xs text-zinc-500">Stand near the issue for the best accuracy.</p>
          </>
        )}
        {state.status === 'ready' && (
          <>
            <p className="truncate text-sm font-medium text-zinc-900">
              {state.location.address ?? `${state.location.lat.toFixed(5)}, ${state.location.lng.toFixed(5)}`}
            </p>
            <p className={cx('text-xs', state.location.accuracy > 50 ? 'text-amber-700' : 'text-zinc-500')}>
              Accurate to about {Math.round(state.location.accuracy)} m
              {state.location.accuracy > 50 && ' · move to open sky for a better fix'}
            </p>
          </>
        )}
        {state.status === 'error' && (
          <>
            <p className="text-sm font-medium text-zinc-900">Location needed to submit</p>
            <p className="text-xs text-zinc-500">{state.message}. Allow location access and try again.</p>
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
