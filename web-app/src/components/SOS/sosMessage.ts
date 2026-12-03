// SOS text message: built on the phone and handed to the SMS app through an
// `sms:` link, so it works without a backend or an SMS gateway.

import type { Coordinates } from '../../types';

/** The placeholder identity is never sent to a rider's real contacts. */
function displayName(name: string | undefined): string {
  const trimmed = name?.trim();
  return trimmed && trimmed !== 'Demo User' ? trimmed : 'A Nazar user';
}

export interface SosMessageOptions {
  /** When the fix was taken, if it is a saved (last known) fix rather than a live one. */
  lastKnownAt?: number;
  now?: number;
}

export function buildSosMessage(
  name: string | undefined,
  location: Coordinates | null,
  options: SosMessageOptions = {}
): string {
  const lines = [`EMERGENCY: ${displayName(name)} needs help.`];
  if (!location) {
    lines.push('Location unavailable. Please call me.');
  } else {
    const link = `https://maps.google.com/?q=${location.lat.toFixed(5)},${location.lng.toFixed(5)}`;
    if (options.lastKnownAt) {
      const mins = Math.max(0, Math.round(((options.now ?? Date.now()) - options.lastKnownAt) / 60_000));
      const time = new Date(options.lastKnownAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      lines.push(`Last known location (${time}, ${mins} min ago): ${link}`);
    } else {
      lines.push(`Location: ${link}`);
    }
  }
  lines.push('Sent from the Nazar app.');
  return lines.join('\n');
}

/** `sms:` link with the recipients (may be empty) and a prefilled body. */
export function buildSmsHref(phones: string[], body: string): string {
  const to = phones
    .map((p) => p.replace(/[^\d+]/g, ''))
    .filter(Boolean)
    .join(',');
  return `sms:${to}?body=${encodeURIComponent(body)}`;
}
