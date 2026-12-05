import { describe, it, expect } from 'vitest';
import { findInbound, rotationOf } from '../lib/rotation.js';

const row = (dir, op, no, loc, stol, ptol = stol, st = '') => ({ dir, op, no, fn: Number(no), loc, stol: `2026-11-28T${stol}:00`, ptol: `2026-11-28T${ptol}:00`, st, city: 'לונדון', cityEn: 'LONDON' });

describe('המטוס שלך בדרך', () => {
  // הדוגמה האמיתית מהלוח: W95803 נוחת מגטוויק, W95804 ממריא לשם כשעה אחר כך
  const rows = [
    row('A', 'W9', '5301', 'LTN', '14:25', '14:42', 'LANDED'), row('D', 'W9', '5302', 'LTN', '15:20', '16:01', 'DEPARTED'),
    row('A', 'W9', '5803', 'LGW', '20:30', '19:59', 'FINAL'), row('D', 'W9', '5804', 'LGW', '21:25'),
    row('A', 'BA', '404', 'LHR', '03:25'), row('D', 'BA', '405', 'LHR', '06:10')
  ];
  it('מוצא את הנחיתה מאותו שדה ובאותה חברה', () => expect(findInbound(rows, { op: 'W9', no: '5804', loc: 'LGW', stol: '2026-11-28T21:25:00' }).rows[0].no).toBe('5803'));
  it('נחיתה מוקדמת: ההמראה צפויה בזמן', () => {
    const r = rotationOf(rows, { op: 'W9', no: '5804', loc: 'LGW', stol: '2026-11-28T21:25:00' }, () => 'WUK');
    expect(r).toMatchObject({ flight: 'W95803', callsign: 'WUK5803', earlyMin: 31, expectedDelayMin: 0, status: 'coming' });
  });
  it('נחיתה מאוחרת: ההמראה עלולה להתעכב', () => {
    const late = rows.map((r) => (r.no === '5803' ? { ...r, ptol: '2026-11-28T21:05:00' } : r));
    expect(rotationOf(late, { op: 'W9', no: '5804', loc: 'LGW', stol: '2026-11-28T21:25:00' }).expectedDelayMin).toBe(25);
  });
  it('הצהריים: 17 דקות איחור בנחיתה מספיקות לעיכוב קטן', () => expect(rotationOf(rows, { op: 'W9', no: '5302', loc: 'LTN', stol: '2026-11-28T15:20:00' }).expectedDelayMin).toBe(5));
  it('טיסות פנים לרמון: לא מנחשים איזה מטוס', () => expect(findInbound([row('A', 'IZ', '802', 'ETM', '09:00'), row('D', 'IZ', '807', 'ETM', '09:50')], { op: 'IZ', no: '807', loc: 'ETM', stol: '2026-11-28T09:50:00' })).toBeNull());
  it('פער של כמעט 3 שעות עדיין נחשב אותו מטוס', () => expect(findInbound(rows, { op: 'BA', no: '405', loc: 'LHR', stol: '2026-11-28T06:10:00' })).not.toBeNull());
  it('יותר מ-5 שעות: לא מניחים שזה אותו מטוס', () => expect(findInbound([row('A', 'BA', '1', 'LHR', '03:00'), row('D', 'BA', '2', 'LHR', '09:00')], { op: 'BA', no: '2', loc: 'LHR', stol: '2026-11-28T09:00:00' })).toBeNull());
  it('קו ארוך: דלתא נוחתת מניו יורק ב-17:30 וממריאה חזרה ב-23:30', () => {
    const jfk = [row('A', 'DL', '234', 'JFK', '17:30', '18:00', 'FINAL'), row('A', 'LY', '4000', 'JFK', '17:30', '18:00', 'FINAL'), row('D', 'DL', '235', 'JFK', '23:30'), row('D', 'LY', '4001', 'JFK', '23:30')];
    const dep = { op: 'LY', no: '4001', loc: 'JFK', stol: '2026-11-28T23:30:00' };
    expect(findInbound(jfk, dep)).toBeNull();
    expect(rotationOf(jfk, dep, () => null, { longHaul: true })).toMatchObject({ flight: 'LY4000', expectedDelayMin: 0 });
  });
  it('בלי נחיתה מתאימה: אין הערכה', () => expect(findInbound(rows, { op: 'LY', no: '315', loc: 'LHR', stol: '2026-11-28T10:00:00' })).toBeNull());
  it('כל נחיתה משויכת להמראה אחת', () => {
    const two = [row('A', 'W9', '1', 'ATH', '10:00'), row('D', 'W9', '2', 'ATH', '11:00'), row('D', 'W9', '4', 'ATH', '13:00')];
    expect(findInbound(two, { op: 'W9', no: '4', loc: 'ATH', stol: '2026-11-28T13:00:00' })).toBeNull();
  });
  it('טיסה בשיתוף קוד: מתאים גם לפי הקוד השני', () => {
    const cs = [row('A', 'AF', '974', 'CDG', '14:00'), row('A', 'LY', '9842', 'CDG', '14:00'), row('D', 'LY', '9843', 'CDG', '15:55'), row('D', 'AF', '975', 'CDG', '15:55')];
    expect(rotationOf(cs, { op: 'LY', no: '9843', loc: 'CDG', stol: '2026-11-28T15:55:00' }).flight).toBe('LY9842');
  });
});
