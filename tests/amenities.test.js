import { describe, it, expect } from 'vitest';
import { amenitiesFor } from '../lib/amenities.js';
import DATA from '../data/amenities.json';

describe('מה יש במטוס', () => {
  it('אל על 787: מסך, שקע ו-USB', () => {
    const a = amenitiesFor('LY', 'B788');
    expect(a.screen).toBe(true);
    expect(a.power).toBe('ac+usb');
  });
  it('וויז: אין שקעים ואין מסך, גם בלי לדעת את הדגם', () => {
    const a = amenitiesFor('W6', null);
    expect(a.power).toBe('none');
    expect(a.screen).toBe(false);
  });
  it('דגם שלא ברשימה של חברה בלי כלל כללי: אין מידע', () => expect(amenitiesFor('LY', 'A333')).toBeNull());
  it('אל על בקו ארוך בלי דגם ידוע: מסך אישי ושקע טעינה', () => {
    const a = amenitiesFor('LY', null, { distanceKm: 9100 });
    expect(a.screen).toBe(true);
    expect(a.power).toBe('usb');
    expect(a.longHaul).toBe(true);
  });
  it('אל על בקו קצר בלי דגם: אין מידע (תלוי בדגם)', () => expect(amenitiesFor('LY', null, { distanceKm: 2500 })).toBeNull());
  it('אל על בקו ארוך עם דגם ידוע: לפי הדגם', () => expect(amenitiesFor('LY', 'B788', { distanceKm: 9100 }).power).toBe('ac+usb'));
  it('אל על 737-800: אין שקעים (לפי צוות כנף, לשעבר דייל באל על)', () => expect(amenitiesFor('LY', 'B738').power).toBe('none'));
  it('חברה לא מוכרת: אין מידע', () => expect(amenitiesFor('XX', 'A320')).toBeNull());
  it('כל כלל מפנה למקור קיים, וכל הערכים תקינים', () => {
    const ok = { power: ['ac+usb', 'usb', 'none', 'some'], wifi: ['free', 'paid', 'yes', 'none', 'some'] };
    for (const [code, rules] of Object.entries(DATA.airlines)) for (const r of rules) {
      expect(r.types.length > 0 || r.longHaul, code).toBeTruthy();
      expect((r.src || []).every((i) => DATA.sources[i]?.url?.startsWith('https://')), code).toBe(true);
      if (r.power !== undefined) expect(ok.power, code).toContain(r.power);
      if (r.wifi !== undefined) expect(ok.wifi, code).toContain(r.wifi);
      for (const k of ['screen', 'stream']) if (r[k] !== undefined) expect(typeof r[k], code).toBe('boolean');
    }
  });
});
