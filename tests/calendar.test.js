import { describe, it, expect } from 'vitest';
import { buildIcs, fold } from '../lib/ics.js';
import { historyEntries, delaySummary } from '../lib/history.js';

describe('ics', () => {
  const now = Date.parse('2026-12-04T10:00:00Z');
  const dep = Date.parse('2026-12-18T06:30:00Z'), arr = Date.parse('2026-12-18T11:20:00Z');
  const ics = buildIcs({ flight: 'LY315', depAt: dep, arrAt: arr, fromName: 'תל אביב', toName: 'לונדון', url: 'https://www.kanafly.com/?f=LY315&d=2026-12-18', title: '✈️ טיסה LY315 ללונדון', now,
    alarms: [{ before: 48 * 3600e3, text: 'יומיים' }, { before: 24 * 3600e3, text: 'מחר' }, { before: 4.5 * 3600e3, text: 'היום' }] });
  it('has the event in UTC and three alarms', () => {
    expect(ics).toContain('DTSTART:20261218T063000Z');
    expect(ics).toContain('DTEND:20261218T112000Z');
    expect(ics.match(/BEGIN:VALARM/g)).toHaveLength(3);
    expect(ics).toContain('TRIGGER:-PT2880M');
    expect(ics.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
  });
  it('skips alarms that already passed', () => {
    const late = buildIcs({ flight: 'LY315', depAt: now + 10 * 3600e3, arrAt: 0, fromName: 'a', toName: 'b', url: 'u', title: 't', now, alarms: [{ before: 24 * 3600e3, text: 'x' }, { before: 3 * 3600e3, text: 'y' }] });
    expect(late.match(/BEGIN:VALARM/g)).toHaveLength(1);
  });
  it('folds long Hebrew lines without breaking characters', () => {
    const line = 'DESCRIPTION:' + 'שלום '.repeat(30);
    expect(fold(line).replace(/\r\n /g, '')).toBe(line);
  });
});

describe('history', () => {
  const now = Date.parse('2026-12-04T10:00:00Z'); // 12:00 בישראל
  it('records only finished or cancelled flights with their delay', () => {
    const rows = [
      { op: 'LY', no: '315', dir: 'D', st: 'DEPARTED', stol: '2026-12-04T08:00', ptol: '2026-12-04T08:40' },
      { op: 'W6', no: '2328', dir: 'D', st: 'CANCELED', stol: '2026-12-04T09:00', ptol: '2026-12-04T09:00' },
      { op: 'A3', no: '928', dir: 'A', st: 'LANDED', stol: '2026-12-04T11:00', ptol: '2026-12-04T10:50' },
      { op: 'LY', no: '1', dir: 'D', st: 'DELAYED', stol: '2026-12-04T11:30', ptol: '2026-12-04T13:00' },
      { op: 'LY', no: '2', dir: 'D', st: 'ON TIME', stol: '2026-12-04T15:00', ptol: '2026-12-04T15:00' }
    ];
    expect(historyEntries(rows, now)).toEqual([
      { code: 'LY315', date: '2026-12-04', v: '40' },
      { code: 'W62328', date: '2026-12-04', v: 'C' },
      { code: 'A3928', date: '2026-12-04', v: '-10' }
    ]);
  });
  it('summarises late flights and cancellations', () => {
    expect(delaySummary({ '2026-12-01': '40', '2026-12-02': '5', '2026-12-03': 'C', '2026-12-04': '20' })).toEqual({ count: 4, cancelled: 1, late: 2, avgLate: 30 });
  });
});
