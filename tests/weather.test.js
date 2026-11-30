import { describe, it, expect } from 'vitest';
import { pickAt, feelsLike } from '../lib/weather.js';
import { outfitFor, weatherLabel } from '../lib/outfit.js';

const H = 3600e3, T0 = Date.parse('2026-12-01T00:00:00Z');
const rows = [
  ...Array.from({ length: 48 }, (_, i) => ({ t: T0 + i * H, temp: 8 + (i % 24) / 4, wind: 5, sym: i % 2 ? 'lightrain' : 'cloudy', rain: i % 2 ? 0.6 : 0, span: 1 })),
  ...Array.from({ length: 20 }, (_, i) => ({ t: T0 + (48 + i * 6) * H, temp: 3, wind: 2, sym: i < 19 ? 'snow' : null, rain: 1, span: i < 19 ? 6 : 12 }))
];

describe('מזג האוויר בנחיתה', () => {
  it('לונדון ב-23:30: הנקודה הקרובה בתחזית השעתית', () => {
    const w = pickAt(rows, T0 + 23.5 * H);
    expect(w.hourly).toBe(true);
    expect(Math.abs(w.at - (T0 + 23.5 * H))).toBeLessThanOrEqual(0.5 * H);
  });
  it('אחרי סוף התחזית: מחזיר tooFar', () => {
    expect(pickAt(rows, T0 + 30 * 24 * H).tooFar).toBe(true);
  });
  it('בסוף התחזית בלי סמל: לוקח מהנקודה הקודמת', () => {
    const w = pickAt(rows, rows[rows.length - 1].t);
    expect(w.sym).toBe('snow');
  });
  it('רוח מקררת', () => {
    expect(feelsLike(5, 8)).toBeLessThan(5);
    expect(feelsLike(20, 8)).toBe(20);
  });
  it('מה ללבוש: קור וגשם', () => {
    const o = outfitFor({ temp: 7, feels: 4, sym: 'rain', rain: 1, span: 1 });
    expect(o.tier).toBe(4);
    expect(o.umbrella).toBe(true);
  });
  it('מה ללבוש: חם ושמש ביום', () => {
    const o = outfitFor({ temp: 30, feels: 30, sym: 'clearsky_day', rain: 0, span: 1 });
    expect(o.tier).toBe(0);
    expect(o.sun).toBe(true);
    expect(weatherLabel({ sym: 'clearsky_night' }).icon).toBe('🌙');
  });
});
