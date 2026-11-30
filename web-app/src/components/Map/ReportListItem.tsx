import type { Report } from '../../types';
import { formatTimestamp } from '../../utils/helpers';
import { formatDistance } from '../../utils/geo';
import { CategoryIcon } from '../Report/CategoryIcon';
import { REPORT_TYPE_META } from '../Report/reportTypes';
import { StatusBadge } from '../ui/StatusBadge';

interface ReportListItemProps {
  report: Report;
  distance: number;
  onSelect: (report: Report) => void;
}

export function ReportListItem({ report, distance, onSelect }: ReportListItemProps) {
  const meta = REPORT_TYPE_META[report.type];
  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(report)}
        className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-zinc-50 focus-visible:bg-zinc-50"
      >
        <CategoryIcon type={report.type} />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="truncate text-sm font-semibold text-zinc-900">{meta.label}</span>
            <span className="shrink-0 text-xs font-medium text-zinc-500 tabular">
              {formatDistance(distance)}
            </span>
          </div>
          <div className="mt-1 flex min-w-0 items-center gap-2">
            <StatusBadge report={report} className="shrink-0" />
            <span className="truncate text-xs text-zinc-500">
              {[report.ward, formatTimestamp(report.timestamp)].filter(Boolean).join(' · ')}
            </span>
          </div>
        </div>
      </button>
    </li>
  );
}
