import { describe, it, expect } from 'vitest';
import { statsDay, statsKeyOk, lastDays } from '../lib/stats.js';

describe('stats', () => {
  it('day is in Israel time', () => {
    expect(statsDay(Date.parse('2026-12-04T22:30:00Z'))).toBe('2026-12-05');
    expect(statsDay(Date.parse('2026-12-04T21:30:00Z'))).toBe('2026-12-04');
  });
  it('last days go backwards from today', () => {
    expect(lastDays(3, Date.parse('2026-12-04T10:00:00Z'))).toEqual(['2026-12-04', '2026-12-03', '2026-12-02']);
  });
  it('rejects wrong or missing keys', () => {
    expect(statsKeyOk('')).toBe(false);
    expect(statsKeyOk(undefined)).toBe(false);
    expect(statsKeyOk('not-the-key-123')).toBe(false);
  });
});
