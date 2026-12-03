import { describe, it, expect } from 'vitest';
import { distKm, along, distanceFraction, phaseAt, estimate, fromGps, whereIs, timeline, packageActive } from '../lib/offlineFlight';
import WORLD from '../public/offline/world.json';

const MIN = 60e3;
const T0 = Date.parse('2026-12-04T05:00:00Z'); // 07:00 בישראל, יציאה מהשער
const PKG = {
  v: 1, flight: 'LY315',
  dep: { iata: 'TLV', name: 'תל אביב', tz: 'Asia/Jerusalem', lat: 32.0114, lon: 34.8867, at: T0, airborneAt: null },
  arr: { iata: 'LHR', name: 'לונדון', tz: 'Europe/London', lat: 51.47, lon: -0.4543, at: T0 + 330 * MIN, touchdownAt: null, landedAt: null }
};

describe('geometry', () => {
  it('TLV to LHR is about 3,590 km', () => expect(Math.round(distKm([32.0114, 34.8867], [51.47, -0.4543]) / 10) * 10).toBe(3590));
  it('the midpoint of the great circle lies over the Balkans/Italy area', () => {
    const [lat, lon] = along([32.0114, 34.8867], [51.47, -0.4543], 0.5);
    expect(lat).toBeGreaterThan(40); expect(lat).toBeLessThan(46);
    expect(lon).toBeGreaterThan(14); expect(lon).toBeLessThan(21);
  });
});

describe('flight profile', () => {
  it('climb and descent are slower than cruise', () => {
    expect(distanceFraction(0, 300)).toBe(0);
    expect(distanceFraction(300, 300)).toBeCloseTo(1);
    expect(distanceFraction(20, 300)).toBeLessThan(20 / 300);
    expect(distanceFraction(150, 300)).toBeCloseTo(0.5, 1);
  });
  it('phases', () => {
    expect(phaseAt(-5, 300)).toBe('ground');
    expect(phaseAt(10, 300)).toBe('climb');
    expect(phaseAt(150, 300)).toBe('cruise');
    expect(phaseAt(290, 300)).toBe('descent');
    expect(phaseAt(301, 300)).toBe('landed');
  });
});

describe('estimate', () => {
  it('adds taxi time when the take-off time is only from the gate', () => {
    const tl = timeline(PKG);
    expect((tl.takeoff - T0) / MIN).toBe(15);
    expect(tl.sure).toBe(false);
    expect(Math.round(tl.total)).toBe(330 - 15 - 7);
  });
  it('a confirmed take-off moves the landing too and shrinks the error', () => {
    const late = T0 + 40 * MIN;
    const e = estimate(PKG, late + 60 * MIN, late);
    expect(e.sure).toBe(true);
    expect(Math.round(e.leftMin)).toBe(308 - 60);
    expect(e.errMin).toBe(8);
  });
  it('halfway: over the Balkans or Italy, about half the distance left', () => {
    const e = estimate(PKG, T0 + (15 + 154) * MIN);
    expect(e.frac).toBeCloseTo(0.5, 1);
    const w = whereIs(e.pos, WORLD);
    expect(['יוון', 'אלבניה', 'מקדוניה הצפונית', 'איטליה', 'מונטנגרו', 'קוסובו', 'סרביה', 'בוסניה והרצגובינה', 'קרואטיה']).toContain(w.name);
  });
  it('GPS: time left from distance and speed', () => {
    const g = fromGps(PKG, T0 + 100 * MIN, { lat: 41.9, lon: 12.5, speed: 240, heading: 300, alt: 11300, accuracy: 30 });
    expect(g.mode).toBe('gps');
    expect(Math.round(g.leftKm / 10) * 10).toBe(1450);
    expect(g.leftMin).toBeGreaterThan(100); expect(g.leftMin).toBeLessThan(125);
    expect(whereIs(g.pos, WORLD).name).toBe('איטליה');
  });
});

describe('whereIs', () => {
  it('land and sea', () => {
    expect(whereIs([32.0, 34.9], WORLD).name).toBe('ישראל');
    expect(whereIs([34.0, 30.0], WORLD)).toEqual({ kind: 'sea', name: 'הים התיכון' });
    expect(whereIs([51.5, -0.1], WORLD, 'en').name).toBe('United Kingdom');
  });
  it('package is active from an hour before departure to an hour after arrival', () => {
    expect(packageActive(PKG, T0 - 30 * MIN)).toBe(true);
    expect(packageActive(PKG, T0 + 400 * MIN)).toBe(false);
  });
});
