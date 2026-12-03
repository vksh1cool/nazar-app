import { describe, it, expect } from 'vitest';
import { buildSmsHref, buildSosMessage } from './sosMessage';

describe('SOS text message', () => {
  const here = { lat: 25.317612, lng: 82.973914 };

  it('carries a map link with the location', () => {
    const body = buildSosMessage('Asha', here);
    expect(body).toContain('EMERGENCY: Asha needs help.');
    expect(body).toContain('https://maps.google.com/?q=25.31761,82.97391');
  });

  it('falls back to a generic name', () => {
    expect(buildSosMessage(undefined, here)).toContain('A Nazar user needs help.');
  });

  it('builds an sms: link with cleaned recipients and an encoded body', () => {
    const href = buildSmsHref(['+91 98765-43210', ' 9876500000 '], 'Help at A&B');
    expect(href).toBe('sms:+919876543210,9876500000?body=Help%20at%20A%26B');
  });

  it('works with no recipients, so the user can pick one in the SMS app', () => {
    expect(buildSmsHref([], 'x')).toBe('sms:?body=x');
  });
});
