// Single source of truth for how each report category looks and reads.

import { Car, Construction, Trash2, type LucideIcon } from 'lucide-react';
import type { ReportType } from '../../types';

export interface ReportTypeMeta {
  label: string;
  plural: string;
  description: string;
  icon: LucideIcon;
  /** Marker colour on the map. */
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
    hex: '#d97706',
    tile: 'bg-amber-100 text-amber-700',
    text: 'text-amber-700',
    ring: 'ring-amber-300',
  },
  garbage: {
    label: 'Garbage',
    plural: 'Garbage',
    description: 'Uncollected waste, illegal dumping',
    icon: Trash2,
    hex: '#059669',
    tile: 'bg-emerald-100 text-emerald-700',
    text: 'text-emerald-700',
    ring: 'ring-emerald-300',
  },
  jam: {
    label: 'Traffic jam',
    plural: 'Traffic jams',
    description: 'Standstill traffic, blocked roads',
    icon: Car,
    hex: '#7c3aed',
    tile: 'bg-violet-100 text-violet-700',
    text: 'text-violet-700',
    ring: 'ring-violet-300',
  },
};

export const REPORT_TYPES = Object.keys(REPORT_TYPE_META) as ReportType[];
