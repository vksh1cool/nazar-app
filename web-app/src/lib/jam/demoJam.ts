// The jam report written by the demo jam simulation.

import type { Report } from '../../types';

/** Every demo jam report's description carries this text. */
export const DEMO_JAM_NOTE = '(simulated for the demo)';

/** A re-run within this distance reuses the earlier demo jam report. */
export const DEMO_JAM_REUSE_M = 300;

export function isDemoJam(report: Pick<Report, 'type' | 'description'>): boolean {
  return report.type === 'jam' && !!report.description?.includes(DEMO_JAM_NOTE);
}
