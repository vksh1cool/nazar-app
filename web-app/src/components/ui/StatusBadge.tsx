import { CloudUpload } from 'lucide-react';
import type { Report } from '../../types';
import { REPORT_CONFIG } from '../../utils/constants';
import { cx } from '../../utils/cx';

// UI-DIET-SPEC 5: status is a word, never a colour. One style for every state.
const base = 'inline-flex items-center gap-1 rounded-xl bg-subtle px-2 py-0.5 text-xs font-medium text-ink-2';

const WORD: Record<string, string> = { verified: 'Verified', 'in-progress': 'In progress', resolved: 'Resolved' };

export function StatusBadge({ report, className }: { report: Report; className?: string }) {
  if (report.syncState === 'pending') {
    return (
      <span className={cx(base, className)}>
        <CloudUpload size={12} aria-hidden />
        Pending sync
      </span>
    );
  }
  const word = WORD[report.status];
  return (
    <span className={cx(base, className)}>
      {word ??
        `${Math.min(report.confirmations, REPORT_CONFIG.verificationThreshold)}/${REPORT_CONFIG.verificationThreshold} confirmations`}
    </span>
  );
}
