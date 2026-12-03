import { describe, it, expect } from 'vitest';
import { buildSmsHref, buildSosMessage } from './sosMessage';

describe('SOS text message', () => {
  const here = { lat: 25.317612, lng: 82.973914 };

  it('carries a map link with the location', () => {
    const body = buildSosMessage('Asha', here);
    expect(body).toContain('EMERGENCY: Asha needs help.');
    expect(body).toContain('https://maps.google.com/?q=25.31761,82.97391');
  });

  it('falls back to a generic name, also for the demo placeholder', () => {
    expect(buildSosMessage(undefined, here)).toContain('A Nazar user needs help.');
    expect(buildSosMessage('Demo User', here)).toContain('A Nazar user needs help.');
    expect(buildSosMessage('  ', here)).toContain('A Nazar user needs help.');
  });

  it('still builds a message with no location', () => {
    const body = buildSosMessage('Asha', null);
    expect(body).toContain('Location unavailable. Please call me.');
    expect(body).not.toContain('maps.google.com');
  });

  it('labels a saved fix as last known, with its age', () => {
    const at = Date.UTC(2026, 11, 3, 10, 0);
    const body = buildSosMessage('Asha', here, { lastKnownAt: at, now: at + 25 * 60_000 });
    expect(body).toContain('Last known location (');
    expect(body).toContain('25 min ago): https://maps.google.com/?q=25.31761,82.97391');
  });

  it('builds an sms: link with cleaned recipients and an encoded body', () => {
    const href = buildSmsHref(['+91 98765-43210', ' 9876500000 '], 'Help at A&B');
    expect(href).toBe('sms:+919876543210,9876500000?body=Help%20at%20A%26B');
  });

  it('works with no recipients, so the user can pick one in the SMS app', () => {
    expect(buildSmsHref([], 'x')).toBe('sms:?body=x');
  });
});
