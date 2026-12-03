import { describe, expect, it } from 'vitest';
import { isPlausiblePhone, normalisePhone } from './TrustedContactsForm.rules';

describe('SOS contact phone checks', () => {
  it('keeps a leading plus and the digits', () => {
    expect(normalisePhone(' +91 98765-43210 ')).toBe('+919876543210');
    expect(normalisePhone('098765 43210')).toBe('09876543210');
  });

  it('accepts 10 to 15 digits only', () => {
    expect(isPlausiblePhone('+91 98765 43210')).toBe(true);
    expect(isPlausiblePhone('98765 43210')).toBe(true);
    expect(isPlausiblePhone('12345')).toBe(false);
  });
});
