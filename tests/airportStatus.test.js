import { describe, it, expect } from 'vitest';
import { boardSummary, airlineChanges, tickerItems } from '../lib/airportStatus';
import { toLocal } from '../lib/time';

const NOW = Date.parse('2026-12-01T20:00:00Z'); // 22:00 בישראל
const at = (h) => toLocal(NOW + h * 3600e3, 'Asia/Jerusalem');
const row = (o) => ({ dir: 'D', op: 'LY', no: '1', loc: 'LHR', city: 'לונדון', st: 'ON TIME', ...o, ptol: o.ptol || o.stol });

describe('boardSummary', () => {
  const rows = [
    row({ op: 'LY', no: '328', dir: 'A', loc: 'CDG', stol: at(3), st: 'CANCELED' }),
    row({ op: 'AF', no: '7074', dir: 'A', loc: 'CDG', stol: at(3), st: 'CANCELED' }), // שיתוף קוד
    row({ op: '6H', no: '41', loc: 'ETM', stol: at(9), st: 'CANCELED' }),
    row({ op: 'W6', no: '1', loc: 'LTN', stol: at(2), st: 'DELAYED', ptol: at(3) }),
    ...Array.from({ length: 12 }, (_, i) => row({ no: String(100 + i), stol: at(i + 1) })),
    row({ no: '999', stol: at(60), st: 'CANCELED' }), // מעבר למחר
    // המריאו כבר: 8 בזמן (עד 15 דק׳), 2 באיחור
    ...Array.from({ length: 8 }, (_, i) => row({ no: String(200 + i), loc: 'ATH', stol: at(-i - 1), ptol: toLocal(NOW + (-i - 1) * 3600e3 + 10 * 60e3, 'Asia/Jerusalem'), st: 'DEPARTED' })),
    row({ no: '300', loc: 'FCO', stol: at(-3), ptol: toLocal(NOW - 3 * 3600e3 + 47 * 60e3, 'Asia/Jerusalem'), st: 'DEPARTED' }),
    row({ no: '301', loc: 'FCO', stol: at(-5), ptol: toLocal(NOW - 5 * 3600e3 + 20 * 60e3, 'Asia/Jerusalem'), st: 'DEPARTED' })
  ];
  const s = boardSummary(rows, NOW);
  it('counts cancelled flights once, with the operator first', () => {
    expect(s.cancelled.map((c) => c.flight)).toEqual(['LY328', '6H41']);
    expect(s.cancelled[0].also).toEqual(['AF7074']);
  });
  it('counts delays and on-time departures', () => {
    expect(s.delayed).toBe(1);
    expect(s.departures).toBe(10);
    expect(s.medianLate).toBe(10);
  });
});

describe('airlineChanges', () => {
  const status = { airlines: [
    { iata: 'AC', name: 'אייר קנדה', status: 'returning', date: '2026-11-30' },
    { iata: 'FZ', name: 'פליי דובאי', status: 'returning', date: '2026-12-03' },
    { iata: 'AA', name: 'אמריקן', status: 'returning', date: null },
    { iata: 'FR', name: 'ריינאייר', status: 'suspended' },
    { iata: 'LH', name: 'לופטהנזה', status: 'flying' }
  ], changes: [{ date: '2026-11-29', iata: 'LH', kind: 'resumed' }] };
  const c = airlineChanges(status, NOW);
  it('lists recent returns first, then upcoming ones', () => {
    expect(c.list.map((x) => `${x.kind}:${x.iata}`)).toEqual(['resumed:AC', 'resumed:LH', 'returning:FZ']);
    expect(c.stillOff.map((x) => x.iata)).toEqual(['FR']);
  });
});

describe('tickerItems', () => {
  const NOW2 = Date.parse('2026-12-03T14:00:00Z'); // 16:00 בישראל
  const t2 = (m) => toLocal(NOW2 + m * 60e3, 'Asia/Jerusalem');
  const rows = [
    row({ op: 'LY', no: '315', stol: t2(-20), st: 'DEPARTED' }),
    row({ op: 'BA', no: '9000', stol: t2(-20), st: 'DEPARTED' }), // שיתוף קוד
    row({ op: 'W6', no: '2301', dir: 'A', loc: 'BUD', stol: t2(-5), st: 'LANDED' }),
    row({ op: 'LY', no: '1', stol: t2(-90), st: 'DEPARTED' }), // לפני יותר משעה
    row({ op: '6H', no: '41', stol: t2(120), st: 'CANCELED' }),
    row({ op: 'U2', no: '2084', loc: 'LGW', stol: t2(60), ptol: t2(105), st: 'DELAYED' }),
    row({ op: 'FR', no: '1', loc: 'STN', stol: t2(60), ptol: t2(70), st: 'DELAYED' }) // עיכוב קטן
  ];
  it('shows recent take-offs and landings first, then cancellations and big delays', () => {
    expect(tickerItems(rows, NOW2).map((i) => `${i.kind}:${i.flight}`)).toEqual(['landed:W62301', 'departed:LY315', 'delayed:U22084', 'cancelled:6H41']);
  });
});

import { exampleFlights } from '../lib/airportStatus';
describe('exampleFlights', () => {
  const now = Date.parse('2026-12-04T10:00:00Z'); // 12:00 בישראל
  const row = (o) => ({ dir: 'D', op: 'LY', no: '1', loc: 'LHR', city: 'לונדון', cityEn: 'LONDON', st: 'ON TIME', stol: '2026-12-04T13:00', ptol: '2026-12-04T13:00', ...o });
  it('picks one in the air, one delayed and one landing soon', () => {
    const rows = [
      row({ no: '315', st: 'DEPARTED', stol: '2026-12-04T11:30', ptol: '2026-12-04T11:30' }),
      row({ op: 'W6', no: '2328', loc: 'BUD', st: 'DELAYED', stol: '2026-12-04T13:00', ptol: '2026-12-04T13:45' }),
      row({ dir: 'A', op: 'A3', no: '928', loc: 'ATH', stol: '2026-12-04T12:50', ptol: '2026-12-04T12:50' })
    ];
    const ex = exampleFlights(rows, now);
    expect(ex.map((e) => e.kind)).toEqual(['air', 'late', 'soon']);
    expect(ex[1]).toMatchObject({ flight: 'W62328', late: 45 });
  });
  it('fills with the next departure and skips cancelled', () => {
    const ex = exampleFlights([row({ st: 'CANCELED' }), row({ no: '7', stol: '2026-12-04T14:00', ptol: '2026-12-04T14:00' })], now);
    expect(ex).toHaveLength(1);
    expect(ex[0]).toMatchObject({ kind: 'next', flight: 'LY7' });
  });
});
