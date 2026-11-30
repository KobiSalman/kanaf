import { describe, it, expect } from 'vitest';
import { alternativesFor, compensationFor, sameCity, googleFlightsUrl } from '../lib/alternatives';
import { toLocal } from '../lib/time';

const NOW = Date.parse('2026-12-01T06:00:00Z'); // 08:00 בישראל
const at = (h) => toLocal(NOW + h * 3600e3, 'Asia/Jerusalem');
const row = (o) => ({ dir: 'D', op: 'LY', no: '315', opName: 'אל על', loc: 'LHR', city: 'לונדון', st: 'ON TIME', stHe: 'בזמן', ...o, ptol: o.ptol || o.stol });

describe('alternativesFor', () => {
  const target = { dir: 'D', op: 'LY', no: '315', loc: 'LHR', stol: at(1) };
  const rows = [
    row({ stol: at(1), st: 'CANCELED' }), // הטיסה עצמה
    row({ op: 'W6', no: '2301', opName: 'וויז', loc: 'LTN', stol: at(3) }),
    row({ op: 'BA', no: '164', opName: 'British Airways', stol: at(5) }),
    row({ op: 'LY', no: '9101', opName: 'אל על', stol: at(5) }), // שיתוף קוד של BA164
    row({ no: '317', stol: at(9) }),
    row({ op: 'U2', no: '2084', loc: 'LGW', stol: at(1), st: 'ON TIME' }), // פחות משעה וחצי: לא מספיקים
    row({ op: 'U2', no: '2086', loc: 'LGW', stol: at(4), st: 'CANCELED' }),
    row({ op: 'FR', no: '1', loc: 'CDG', stol: at(4) }), // עיר אחרת
    row({ op: 'BA', no: '166', stol: at(80) }), // מעבר ל-72 שעות
    row({ dir: 'A', op: 'BA', no: '165', stol: at(4) })
  ];
  const { next, list } = alternativesFor(rows, target, NOW);

  it('keeps future flights to the same city, sorted, without the cancelled flight itself', () => {
    expect(list.map((g) => g.flight)).toEqual(['W62301', 'BA164', 'LY317']);
  });
  it('merges codeshares and marks the same airline', () => {
    const ba = list.find((g) => g.flight === 'BA164');
    expect(ba.also.map((x) => x.flight)).toEqual(['LY9101']);
    expect(ba.flight).toBe('BA164');
    expect(ba.sameAirline).toBe(true);
    expect(next.flight).toBe('BA164');
  });
  it('flags another airport in the same city', () => {
    expect(list[0].otherAirport).toBe(true);
    expect(list[1].otherAirport).toBe(false);
  });
});

describe('compensation and helpers', () => {
  it('uses the distance band', () => {
    expect(compensationFor('ATH').full).toBe(1530);
    expect(compensationFor('LHR').full).toBe(2450);
    expect(compensationFor('JFK').full).toBe(3670);
    expect(compensationFor('JFK').half).toBe(1835);
  });
  it('groups city airports', () => {
    expect(sameCity('LTN')).toContain('LHR');
    expect(sameCity('ATH')).toEqual(['ATH']);
  });
  it('builds a Google Flights search', () => {
    expect(googleFlightsUrl('TLV', 'LHR', '2026-12-01')).toContain('TLV%20to%20LHR%20on%202026-12-01');
  });
});
