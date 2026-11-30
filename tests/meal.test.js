import { describe, it, expect } from 'vitest';
import { mealInfo } from '../lib/mealLogic.js';
import MEALS from '../data/meals.json';

describe('יש אוכל בטיסה?', () => {
  it('אל על לאירופה: ארוחה קלה כלולה', () => {
    const m = mealInfo('LY', { distanceKm: 2900 });
    expect(m.kind).toBe('included');
    expect(m.text).toContain('פוקי בול');
  });
  it('אל על לניו יורק ולבנגקוק: ארוחה מלאה כלולה', () => {
    expect(mealInfo('LY', { distanceKm: 9100 }).text).toContain('ארוחה מלאה');
    expect(mealInfo('LY', { distanceKm: 7000 }).kind).toBe('included');
  });
  it('וויז: בתשלום, גם בקו ארוך', () => {
    expect(mealInfo('W6', { distanceKm: 2000 }).kind).toBe('paid');
    expect(mealInfo('W4', { distanceKm: 6000 }).kind).toBe('paid');
  });
  it('לופטהנזה: בתשלום בקצר, כלול בארוך', () => {
    expect(mealInfo('LH', { distanceKm: 2900 }).kind).toBe('paid');
    expect(mealInfo('LH', { distanceKm: 9000 }).kind).toBe('included');
  });
  it('ישראייר בקו ארוך: אין לנו מידע', () => expect(mealInfo('6H', { distanceKm: 9100 }).kind).toBe('unknown'));
  it('חברה שלא ברשימה: אין לנו מידע', () => {
    const m = mealInfo('XX', { distanceKm: 3000 });
    expect(m.kind).toBe('unknown');
    expect(m.text).toContain('אין בידינו מידע');
  });
  it('כל ערך תקין וכל רשומה מפנה למקור קיים', () => {
    for (const [code, a] of Object.entries(MEALS.airlines)) {
      for (const k of ['short', 'long']) if (a[k] !== undefined) expect(['included', 'paid', 'depends'], code).toContain(a[k]);
      expect((a.src || []).length, code).toBeGreaterThan(0);
      expect(a.src.every((i) => MEALS.sources[i]?.url?.startsWith('https://')), code).toBe(true);
    }
  });
});
