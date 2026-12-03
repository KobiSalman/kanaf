import { describe, it, expect } from 'vitest';
import TOURS from '../data/tours.json';
import { upcomingTours, cityTours } from '../lib/tours';

// מבנה הקובץ שהסוכן השבועי ממלא: כל סיור חייב קישור למקור, סוג, שפה ולוח זמנים תקין
describe('data/tours.json', () => {
  it('every tour is complete and links to its source', () => {
    for (const c of TOURS.cities) {
      expect(Array.isArray(c.airports) && c.airports.length > 0).toBe(true);
      expect(() => new Intl.DateTimeFormat('en', { timeZone: c.tz })).not.toThrow();
      for (const t of c.tours) {
        expect(t.id && t.name).toBeTruthy();
        expect(t.url).toMatch(/^https:\/\//);
        expect(['free', 'paid']).toContain(t.kind);
        expect(['he', 'en', 'he+en']).toContain(t.lang);
        if (t.kind === 'paid') expect(t.price === null || typeof t.price?.amount === 'number').toBe(true);
        expect(t.schedule.length).toBeGreaterThan(0);
        for (const s of t.schedule) {
          expect(s.time).toMatch(/^\d{2}:\d{2}$/);
          expect(s.days === 'daily' || (Array.isArray(s.days) && s.days.every((d) => d >= 0 && d <= 6))).toBe(true);
        }
      }
    }
  });
});

describe('upcomingTours', () => {
  const city = { airports: ['BUD'], tz: 'Europe/Budapest', tours: [
    { id: 'a', name: 'Free Tour in Hebrew', lang: 'he', kind: 'free', url: 'https://x', schedule: [{ days: 'daily', time: '10:00' }] },
    { id: 'b', name: 'Jewish Quarter', lang: 'en', kind: 'paid', price: { amount: 25, currency: 'EUR' }, url: 'https://y', schedule: [{ days: [0, 3], time: '14:00' }] }
  ] };
  it('lists the next 3 days in local time', () => {
    const from = Date.parse('2026-12-05T08:00:00Z'); // שבת 09:00 בבודפשט
    const l = upcomingTours(city, from, 3).map((t) => `${t.day} ${t.time} ${t.id}`);
    expect(l).toEqual(['2026-12-05 10:00 a', '2026-12-06 10:00 a', '2026-12-06 14:00 b', '2026-12-07 10:00 a']);
  });
  it('skips tours that already started', () => {
    const from = Date.parse('2026-12-05T10:00:00Z'); // 11:00 בבודפשט
    expect(upcomingTours(city, from, 1)).toEqual([]);
  });
  it('finds a city by airport', () => expect(cityTours({ cities: [city] }, 'BUD')).toBe(city));
});
