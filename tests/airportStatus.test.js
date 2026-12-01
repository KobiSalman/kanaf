import { describe, it, expect } from 'vitest';
import { boardSummary, airlineChanges } from '../lib/airportStatus';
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
    row({ no: '999', stol: at(60), st: 'CANCELED' }) // מעבר למחר
  ];
  const s = boardSummary(rows, NOW);
  it('counts cancelled flights once, with the operator first', () => {
    expect(s.cancelled.map((c) => c.flight)).toEqual(['LY328', '6H41']);
    expect(s.cancelled[0].also).toEqual(['AF7074']);
  });
  it('counts delays and on-time departures', () => {
    expect(s.delayed).toBe(1);
    expect(s.departures).toBe(13);
    expect(s.onTime).toBe(92);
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
