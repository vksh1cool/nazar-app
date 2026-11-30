import { Clock, MapPin, Navigation, ThumbsUp } from 'lucide-react';
import { useMapStore } from '../../store/mapStore';
import { useUserStore } from '../../store/userStore';
import { toast } from '../../store/toastStore';
import { calculateDistance, formatDistance } from '../../utils/geo';
import { formatTimestamp } from '../../utils/helpers';
import { POINTS, REPORT_CONFIG } from '../../utils/constants';
import { Sheet } from '../ui/Sheet';
import { Button } from '../ui/Button';
import { StatusBadge } from '../ui/StatusBadge';
import { CategoryIcon } from './CategoryIcon';
import { REPORT_TYPE_META } from './reportTypes';

export function ReportDetailsSheet() {
  const report = useMapStore((s) => s.selectedReport);
  const setSelectedReport = useMapStore((s) => s.setSelectedReport);
  const verifyReport = useMapStore((s) => s.verifyReport);
  const reference = useMapStore((s) => s.userLocation ?? s.center);
  const user = useUserStore((s) => s.user);
  const addPoints = useUserStore((s) => s.addPoints);

  if (!report) return null;

  const meta = REPORT_TYPE_META[report.type];
  const isMine = !!user && report.reportedBy === user.id;
  const hasConfirmed = !!user && report.confirmedBy.includes(user.id);
  const threshold = REPORT_CONFIG.verificationThreshold;
  const progress = Math.min(1, report.confirmations / threshold);
  const close = () => setSelectedReport(null);

  const confirm = () => {
    if (!user) return;
    verifyReport(report.id, user.id);
    addPoints(POINTS.verifiedOthers);
    toast.success(
      'Thanks for confirming',
      `+${POINTS.verifiedOthers} points. Verified hazards warn riders in Drive Mode.`
    );
  };

  const rows = [
    {
      icon: MapPin,
      label: 'Location',
      value: [
        report.ward,
        report.location.address ?? `${report.location.lat.toFixed(4)}, ${report.location.lng.toFixed(4)}`,
      ]
        .filter(Boolean)
        .join(' · '),
    },
    {
      icon: Navigation,
      label: 'Distance',
      value: `${formatDistance(calculateDistance(reference, report.location))} away`,
    },
    { icon: Clock, label: 'Reported', value: formatTimestamp(report.timestamp) },
  ];

  return (
    <Sheet
      title={meta.label}
      onClose={close}
      eyebrow={
        <div className="mb-2 flex items-center gap-2">
          <CategoryIcon type={report.type} size="sm" />
          <StatusBadge report={report} />
        </div>
      }
      footer={
        isMine ? (
          <p className="pb-1 text-center text-sm text-zinc-500">
            You reported this. Others nearby can confirm it.
          </p>
        ) : (
          <Button fullWidth size="lg" icon={ThumbsUp} onClick={confirm} disabled={hasConfirmed || !user}>
            {hasConfirmed ? 'You confirmed this' : 'Confirm it is still there'}
          </Button>
        )
      }
    >
      {report.imageUrl && (
        <img
          src={report.imageUrl}
          alt={`Photo of the reported ${meta.label.toLowerCase()}`}
          className="mb-4 aspect-video w-full rounded-2xl bg-zinc-100 object-cover"
        />
      )}
      {report.description && (
        <p className="mb-4 text-sm leading-relaxed text-zinc-700">{report.description}</p>
      )}

      <dl className="divide-y divide-zinc-100 rounded-2xl bg-zinc-50 px-4">
        {rows.map(({ icon: Icon, label, value }) => (
          <div key={label} className="flex items-start gap-3 py-3">
            <Icon size={16} className="mt-0.5 shrink-0 text-zinc-400" aria-hidden />
            <dt className="w-20 shrink-0 text-sm text-zinc-500">{label}</dt>
            <dd className="min-w-0 flex-1 text-sm font-medium text-zinc-900">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-4">
        <div className="mb-1.5 flex items-baseline justify-between text-sm">
          <span className="font-medium text-zinc-900">Community confirmations</span>
          <span className="text-zinc-500 tabular">
            {report.confirmations}
            {report.status === 'unverified' && ` / ${threshold}`}
          </span>
        </div>
        <div
          className="h-2 overflow-hidden rounded-full bg-zinc-100"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={threshold}
          aria-valuenow={Math.min(report.confirmations, threshold)}
          aria-label="Confirmations towards verification"
        >
          <div
            className={
              progress >= 1 ? 'h-full rounded-full bg-emerald-500' : 'h-full rounded-full bg-zinc-900'
            }
            style={{ width: `${progress * 100}%` }}
          />
        </div>
        <p className="mt-1.5 text-xs text-zinc-500">
          {report.status === 'unverified'
            ? `Verified after ${threshold} people confirm it. Verified hazards trigger Drive Mode alerts.`
            : 'Verified by the community and announced to riders in Drive Mode.'}
        </p>
      </div>
    </Sheet>
  );
}
