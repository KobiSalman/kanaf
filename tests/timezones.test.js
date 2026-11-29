import { describe, it, expect } from 'vitest';
import { TIMEZONES } from '../lib/timezones.js';

describe('אזורי זמן של שדות', () => {
  it('כל אזור זמן ברשימה תקין', () => {
    for (const tz of new Set(Object.values(TIMEZONES))) expect(() => new Intl.DateTimeFormat('en', { timeZone: tz })).not.toThrow();
  });
  it('בואנוס איירס: שעון ארגנטינה, לא ישראל', () => {
    expect(TIMEZONES.EZE).toBe('America/Argentina/Buenos_Aires');
  });
});
