// SOS text message: built on the phone and handed to the SMS app through an
// `sms:` link, so it works without a backend or an SMS gateway.

import type { Coordinates } from '../../types';

export function buildSosMessage(name: string | undefined, location: Coordinates): string {
  return [
    `EMERGENCY: ${name ?? 'A Nazar user'} needs help.`,
    `Location: https://maps.google.com/?q=${location.lat.toFixed(5)},${location.lng.toFixed(5)}`,
    'Sent from the Nazar app.',
  ].join('\n');
}

/** `sms:` link with the recipients (may be empty) and a prefilled body. */
export function buildSmsHref(phones: string[], body: string): string {
  const to = phones
    .map((p) => p.replace(/[^\d+]/g, ''))
    .filter(Boolean)
    .join(',');
  return `sms:${to}?body=${encodeURIComponent(body)}`;
}
