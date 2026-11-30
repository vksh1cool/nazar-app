import type { ReportType } from '../../types';
import { cx } from '../../utils/cx';
import { REPORT_TYPE_META } from './reportTypes';

const sizes = {
  sm: { box: 'h-8 w-8 rounded-lg', icon: 16 },
  md: { box: 'h-10 w-10 rounded-xl', icon: 20 },
  lg: { box: 'h-14 w-14 rounded-2xl', icon: 28 },
} as const;

export function CategoryIcon({
  type,
  size = 'md',
  className,
}: {
  type: ReportType;
  size?: keyof typeof sizes;
  className?: string;
}) {
  const meta = REPORT_TYPE_META[type];
  const Icon = meta.icon;
  return (
    <span
      className={cx('grid shrink-0 place-items-center', sizes[size].box, meta.tile, className)}
      aria-hidden
    >
      <Icon size={sizes[size].icon} strokeWidth={2.25} />
    </span>
  );
}
