// What a simulated bump does to a pothole it lands on.

import type { Report } from '../../types';

/**
 * `confirm`: count the rider as a new witness.
 * `own`: the rider reported this pothole, so a bump cannot confirm it.
 * `already`: the rider confirmed it before.
 */
export type BumpOutcome = 'confirm' | 'own' | 'already';

export function bumpOutcome(report: Pick<Report, 'reportedBy' | 'confirmedBy'>, userId: string): BumpOutcome {
  if (report.reportedBy === userId) return 'own';
  if (report.confirmedBy.includes(userId)) return 'already';
  return 'confirm';
}
