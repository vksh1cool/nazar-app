// "Nearby" panel: summary, category filters and the report list.
// Rendered as a sidebar on desktop and a collapsible dock on phones.

import { useState } from 'react';
import { ChevronUp, CircleAlert, MapPinned, RefreshCw } from 'lucide-react';
import type { ReportType } from '../../types';
import { useMapStore } from '../../store/mapStore';
import { useReportsInView } from '../../hooks/useReportsInView';
import { formatDistance } from '../../utils/geo';
import { MAP_CONFIG } from '../../utils/constants';
import { cx } from '../../utils/cx';
import { Button } from '../ui/Button';
import { REPORT_TYPE_META, REPORT_TYPES } from '../Report/reportTypes';
import { ReportListItem } from './ReportListItem';

interface ReportsPanelProps {
  variant: 'sidebar' | 'dock';
  className?: string;
}

export function ReportsPanel({ variant, className }: ReportsPanelProps) {
  const isDock = variant === 'dock';
  const [expanded, setExpanded] = useState(false);
  const { listed, counts } = useReportsInView();

  const status = useMapStore((s) => s.reportsStatus);
  const error = useMapStore((s) => s.reportsError);
  const viewRadius = useMapStore((s) => s.viewRadius);
  const setViewRadius = useMapStore((s) => s.setViewRadius);
  const center = useMapStore((s) => s.center);
  const loadReportsAround = useMapStore((s) => s.loadReportsAround);
  const setSelectedReport = useMapStore((s) => s.setSelectedReport);

  const showBody = !isDock || expanded;
  const summary = `${counts.all} ${counts.all === 1 ? 'report' : 'reports'} within ${formatDistance(viewRadius)}`;
  const largerRadius = MAP_CONFIG.viewRadii.find((r) => r > viewRadius);

  return (
    <section
      aria-label="Nearby reports"
      className={cx(
        'pointer-events-auto flex flex-col overflow-hidden rounded-xl bg-surface shadow-overlay ring-1 ring-line ',
        !isDock && 'absolute bottom-3 left-3 top-[5.5rem] z-controls w-[22rem]',
        isDock && expanded && 'max-h-[52dvh]',
        className
      )}
    >
      {isDock ? (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="flex w-full items-center gap-3 px-4 py-3 text-left"
        >
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-ink">Nearby</p>
            <p className="truncate text-xs text-ink-2">{summary}</p>
          </div>
          <div className="flex items-center gap-2" aria-hidden>
            {REPORT_TYPES.map((type) => {
              const Icon = REPORT_TYPE_META[type].icon;
              return (
                <span
                  key={type}
                  className={cx(
                    'flex items-center gap-0.5 text-xs font-semibold tabular',
                    REPORT_TYPE_META[type].text
                  )}
                >
                  <Icon size={14} />
                  {counts[type]}
                </span>
              );
            })}
          </div>
          <ChevronUp
            size={18}
            className={cx('shrink-0 text-ink-3 transition-transform', !expanded && 'rotate-180')}
            aria-hidden
          />
        </button>
      ) : (
        <header className="px-4 pb-3 pt-4">
          <h2 className="text-base font-semibold tracking-tight text-ink">Nearby</h2>
          <p className="text-sm text-ink-2">{summary}</p>
        </header>
      )}

      {showBody && (
        <>
          <FilterChips counts={counts} />
          <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto border-t border-line">
            {status === 'loading' && listed.length === 0 ? (
              <ListSkeleton />
            ) : status === 'error' && listed.length === 0 ? (
              <EmptyState
                icon={<CircleAlert size={22} className="text-danger" aria-hidden />}
                title="Couldn't load reports"
                body={error ?? 'Check your connection and try again.'}
                action={
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={RefreshCw}
                    onClick={() => void loadReportsAround(center, { force: true })}
                  >
                    Retry
                  </Button>
                }
              />
            ) : listed.length === 0 ? (
              <EmptyState
                icon={<MapPinned size={22} className="text-ink-3" aria-hidden />}
                title={`Nothing reported within ${formatDistance(viewRadius)}`}
                body="Spotted a pothole or garbage pile? Report it so others are warned."
                action={
                  largerRadius && (
                    <Button variant="secondary" size="sm" onClick={() => setViewRadius(largerRadius)}>
                      Search within {formatDistance(largerRadius)}
                    </Button>
                  )
                }
              />
            ) : (
              <ul className="divide-y divide-line">
                {listed.map(({ item, distance }) => (
                  <ReportListItem
                    key={item.id}
                    report={item}
                    distance={distance}
                    onSelect={setSelectedReport}
                  />
                ))}
              </ul>
            )}
          </div>
          {!isDock && (
            <p className="border-t border-line px-4 py-2.5 text-[11px] text-ink-3">Built with Kiro</p>
          )}
        </>
      )}
    </section>
  );
}

function FilterChips({ counts }: { counts: Record<ReportType | 'all', number> }) {
  const filter = useMapStore((s) => s.filter);
  const setFilter = useMapStore((s) => s.setFilter);
  const options: Array<{ value: ReportType | 'all'; label: string; dot?: string }> = [
    { value: 'all', label: 'All' },
    ...REPORT_TYPES.map((type) => ({
      value: type,
      label: REPORT_TYPE_META[type].plural,
      dot: REPORT_TYPE_META[type].hex,
    })),
  ];

  return (
    <div role="group" aria-label="Filter by category" className="flex flex-wrap gap-2 px-4 pb-3">
      {options.map(({ value, label, dot }) => {
        const active = filter === value;
        return (
          <button
            key={value}
            type="button"
            aria-pressed={active}
            onClick={() => setFilter(value)}
            className={cx(
              'inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors',
              active ? 'bg-accent text-white' : 'bg-subtle text-ink hover:bg-line'
            )}
          >
            {dot && <span className="h-2 w-2 rounded-full" style={{ background: dot }} aria-hidden />}
            {label}
            <span className={cx('tabular', active ? 'text-ink-3' : 'text-ink-3')}>{counts[value]}</span>
          </button>
        );
      })}
    </div>
  );
}

function ListSkeleton() {
  return (
    <ul className="divide-y divide-line" aria-label="Loading reports">
      {Array.from({ length: 4 }, (_, i) => (
        <li key={i} className="flex items-center gap-3 px-4 py-3">
          <span className="h-10 w-10 rounded-xl bg-subtle" />
          <span className="flex-1 space-y-2">
            <span className="block h-3 w-1/3 rounded-xl bg-subtle" />
            <span className="block h-3 w-2/3 rounded-xl bg-subtle" />
          </span>
        </li>
      ))}
    </ul>
  );
}

function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-8 text-center">
      <span className="mb-3 grid h-12 w-12 place-items-center rounded-xl bg-subtle">{icon}</span>
      <p className="text-sm font-semibold text-ink">{title}</p>
      <p className="mt-1 text-sm text-ink-2">{body}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
