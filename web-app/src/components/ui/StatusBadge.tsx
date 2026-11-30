import { CircleCheck, CloudUpload, Hourglass, Users, Wrench } from 'lucide-react';
import type { Report } from '../../types';
import { REPORT_CONFIG } from '../../utils/constants';
import { cx } from '../../utils/cx';

const base = 'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium';

export function StatusBadge({ report, className }: { report: Report; className?: string }) {
  if (report.syncState === 'pending') {
    return (
      <span className={cx(base, 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200', className)}>
        <CloudUpload size={12} aria-hidden />
        Pending sync
      </span>
    );
  }

  switch (report.status) {
    case 'verified':
      return (
        <span className={cx(base, 'bg-emerald-50 text-emerald-700', className)}>
          <CircleCheck size={12} aria-hidden />
          Verified
        </span>
      );
    case 'in-progress':
      return (
        <span className={cx(base, 'bg-sky-50 text-sky-700', className)}>
          <Wrench size={12} aria-hidden />
          In progress
        </span>
      );
    case 'resolved':
      return (
        <span className={cx(base, 'bg-zinc-100 text-zinc-600', className)}>
          <CircleCheck size={12} aria-hidden />
          Resolved
        </span>
      );
    default:
      return (
        <span className={cx(base, 'bg-zinc-100 text-zinc-600', className)}>
          {report.confirmations > 0 ? <Users size={12} aria-hidden /> : <Hourglass size={12} aria-hidden />}
          {Math.min(report.confirmations, REPORT_CONFIG.verificationThreshold)}/
          {REPORT_CONFIG.verificationThreshold} confirmations
        </span>
      );
  }
}
