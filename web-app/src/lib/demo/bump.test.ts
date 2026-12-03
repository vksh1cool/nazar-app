import { describe, expect, it } from 'vitest';
import { bumpOutcome } from './bump';

describe('bumpOutcome', () => {
  it('does not let the reporter confirm their own pothole', () => {
    expect(bumpOutcome({ reportedBy: 'u1', confirmedBy: [] }, 'u1')).toBe('own');
  });

  it('does not count the same rider twice', () => {
    expect(bumpOutcome({ reportedBy: 'u2', confirmedBy: ['u1'] }, 'u1')).toBe('already');
  });

  it('counts a new rider as a confirmation', () => {
    expect(bumpOutcome({ reportedBy: 'u2', confirmedBy: ['u3'] }, 'u1')).toBe('confirm');
  });
});
