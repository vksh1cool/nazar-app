// Single source of truth for how each report category looks and reads.

import { Car, Construction, Trash2, type LucideIcon } from 'lucide-react';
import type { ReportType } from '../../types';
import { MAP } from '../../theme/tokens';

export interface ReportTypeMeta {
  label: string;
  plural: string;
  description: string;
  icon: LucideIcon;
  /** Marker colour (neutral: category is shown by icon and word, never colour). */
  hex: string;
  tile: string;
  text: string;
  ring: string;
}

export const REPORT_TYPE_META: Record<ReportType, ReportTypeMeta> = {
  pothole: {
    label: 'Pothole',
    plural: 'Potholes',
    description: 'Road damage, open manholes, broken surfaces',
    icon: Construction,
    hex: MAP.hazardUnverified,
    tile: 'bg-subtle text-ink',
    text: 'text-ink',
    ring: 'ring-accent',
  },
  garbage: {
    label: 'Garbage',
    plural: 'Garbage',
    description: 'Uncollected waste, illegal dumping',
    icon: Trash2,
    hex: MAP.hazardUnverified,
    tile: 'bg-subtle text-ink',
    text: 'text-ink',
    ring: 'ring-accent',
  },
  jam: {
    label: 'Traffic jam',
    plural: 'Traffic jams',
    description: 'Standstill traffic, blocked roads',
    icon: Car,
    hex: MAP.hazardUnverified,
    tile: 'bg-subtle text-ink',
    text: 'text-ink',
    ring: 'ring-accent',
  },
};

export const REPORT_TYPES = Object.keys(REPORT_TYPE_META) as ReportType[];
