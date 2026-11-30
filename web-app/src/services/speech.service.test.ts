import { describe, it, expect } from 'vitest';
import { speechService } from './speech.service';

describe('speechService.generateAlert', () => {
  it('uses natural side phrasing and rounded distances', () => {
    speechService.setLanguage('en');
    expect(speechService.generateAlert({ distance: 83, side: 'left', type: 'pothole' }).text).toBe(
      'Pothole on the left in 80 meters. Slow down.'
    );
    expect(speechService.generateAlert({ distance: 12, side: 'center', type: 'garbage' }).text).toBe(
      'Garbage pile straight ahead in 10 meters.'
    );
  });

  it('supports Hindi templates', () => {
    speechService.setLanguage('hi');
    expect(speechService.generateAlert({ distance: 47, side: 'right', type: 'pothole' }).text).toBe(
      '50 meter aage, right side pothole hai. Dhire chalayen.'
    );
    speechService.setLanguage('en');
  });

  it('is a safe no-op where speech synthesis is unavailable', () => {
    expect(speechService.isSupported()).toBe(false);
    expect(() => speechService.stop()).not.toThrow();
  });
});
