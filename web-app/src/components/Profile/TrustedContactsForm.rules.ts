// Phone rules for trusted contacts. Kept out of the component file so Fast Refresh works.

export const MAX_TRUSTED_CONTACTS = 5;

/** Keeps a leading + and the digits. */
export function normalisePhone(raw: string): string {
  const trimmed = raw.trim();
  const digits = trimmed.replace(/\D/g, '');
  return trimmed.startsWith('+') ? `+${digits}` : digits;
}

export function isPlausiblePhone(raw: string): boolean {
  const digits = raw.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}
