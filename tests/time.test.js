import { describe, it, expect } from 'vitest';

import { delayLabel } from '../lib/time.js';
describe('delayLabel', () => {
  it('writes hours and minutes', () => {
    expect(delayLabel(25)).toBe('25 דק׳');
    expect(delayLabel(60)).toBe('שעה');
    expect(delayLabel(70)).toBe('שעה ו-10 דק׳');
    expect(delayLabel(120)).toBe('שעתיים');
    expect(delayLabel(135)).toBe('שעתיים ו-15 דק׳');
    expect(delayLabel(250)).toBe('4 שעות ו-10 דק׳');
  });
});
