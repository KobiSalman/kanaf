import { describe, it, expect, vi, afterEach } from 'vitest';
// תשובת fetch מדומה: גם json וגם text
const resp = (body) => ({ ok: true, status: 200, json: async () => body, text: async () => JSON.stringify(body), headers: { get: () => null } });
import { fr24Live, fr24ToLive, fr24Available, MONTHLY_CREDITS, DAILY_CREDITS } from '../lib/fr24.js';
import { lookupLive } from '../lib/adsb.js';

// תשובה אמיתית בפורמט של Flightradar24: W62327 מבודפשט, שמשדרת WZZ894M
const W6 = { fr24_id: '3a1b2c', flight: 'W62327', callsign: 'WZZ894M', lat: 40.38, lon: 24.75, track: 157, alt: 35000, gspeed: 437, vspeed: 0, squawk: '1234', timestamp: '2026-11-28T14:58:46Z', source: 'ADSB', hex: '471FAE', type: 'A21N', reg: 'HA-LZY', painted_as: 'WZZ', operating_as: 'WZZ', orig_iata: 'BUD', orig_icao: 'LHBP', dest_iata: 'TLV', dest_icao: 'LLBG', eta: '2026-11-28T16:27:00Z' };

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe('Flightradar24', () => {
  it('מחפש קודם לפי מספר הטיסה לבד, עם הכותרות הנכונות', async () => {
    vi.stubEnv('FR24_API_TOKEN', 'test-token');
    const fetch = vi.fn(async () => resp({ data: [W6] }));
    vi.stubGlobal('fetch', fetch);
    const r = await fr24Live({ flights: ['W62327'], callsigns: ['WZZ2327'], from: 'BUD', to: 'TLV' });
    expect(r.reg).toBe('HA-LZY');
    const [url, opts] = fetch.mock.calls[0];
    expect(url).toContain('/live/flight-positions/full?flights=W62327');
    expect(url).not.toContain('callsigns');
    expect(fetch.mock.calls.length).toBe(1);
    expect(opts.headers).toMatchObject({ 'Accept-Version': 'v1', Authorization: 'Bearer test-token' });
  });
  it('ממיר לאותו מבנה של adsb.lol: מטרים, קמ״ש, אות הקריאה ששודר', () => {
    const b = fr24ToLive(W6);
    expect(b).toMatchObject({ found: true, source: 'fr24', registration: 'HA-LZY', broadcastCallsign: 'WZZ894M', hex: '471fae' });
    expect(Math.round(b.live.altitudeM)).toBe(10668);
    expect(Math.round(b.live.speedKmh)).toBe(809);
    expect(b.live.isGround).toBe(false);
  });
  it('כמה תוצאות: בוחר את זו שבמסלול שלנו', async () => {
    vi.stubEnv('FR24_API_TOKEN', 'x');
    vi.stubGlobal('fetch', vi.fn(async () => resp({ data: [{ ...W6, orig_iata: 'TLV', dest_iata: 'BUD', reg: 'OTHER' }, W6] })));
    expect((await fr24Live({ flights: ['W62327'], from: 'BUD', to: 'TLV' })).reg).toBe('HA-LZY');
  });
  it('lookupLive משתמש ב-Flightradar24 כשיש מפתח, בלי לפנות ל-adsb.lol', async () => {
    vi.stubEnv('FR24_API_TOKEN', 'x');
    const fetch = vi.fn(async () => resp({ data: [W6] }));
    vi.stubGlobal('fetch', fetch);
    const b = await lookupLive({ callsign: 'WZZ2327', flights: ['W62327'], from: 'BUD', to: 'TLV' });
    expect(b.source).toBe('fr24');
    expect(b.view?.over).toBeTruthy();
    expect(fetch.mock.calls.every(([u]) => u.includes('flightradar24'))).toBe(true);
  });
  it('בלי מפתח: לא פונים ל-Flightradar24 בכלל', async () => {
    const fetch = vi.fn(async () => resp({ ac: [] }));
    vi.stubGlobal('fetch', fetch);
    await lookupLive({ callsign: 'WZZ2327', flights: ['W62327'] });
    expect(fetch.mock.calls.some(([u]) => u.includes('flightradar24'))).toBe(false);
  });
  it('Flightradar24 לא מצא: ממשיכים ל-adsb.lol', async () => {
    vi.stubEnv('FR24_API_TOKEN', 'x');
    const fetch = vi.fn(async (u) => resp(u.includes('flightradar24') ? { data: [] } : { ac: [] }));
    vi.stubGlobal('fetch', fetch);
    const b = await lookupLive({ callsign: 'ELY315', flights: ['LY315'] });
    expect(b.found).toBe(false);
    expect(fetch.mock.calls.some(([u]) => u.includes('adsb.lol'))).toBe(true);
  });
  it('מספר הטיסה לא נמצא: מנסים לפי אות הקריאה, בבקשה נפרדת', async () => {
    vi.stubEnv('FR24_API_TOKEN', 'test-token');
    const fetch = vi.fn(async (u) => resp(u.includes('flights=') ? { data: [] } : { data: [W6] }));
    vi.stubGlobal('fetch', fetch);
    const r = await fr24Live({ flights: ['W62327'], callsigns: ['WZZ894M'], from: 'BUD', to: 'TLV' });
    expect(r.reg).toBe('HA-LZY');
    expect(fetch.mock.calls.length).toBe(2);
    expect(fetch.mock.calls[1][0]).toContain('callsigns=WZZ894M');
  });
  it('תקציב הקרדיטים: 60,000 עד סוף 2026, ומינואר 30,000', () => {
    expect(MONTHLY_CREDITS(Date.parse('2026-12-15T12:00:00Z'))).toBe(60000);
    expect(MONTHLY_CREDITS(Date.parse('2027-01-05T12:00:00Z'))).toBe(30000);
    expect(DAILY_CREDITS(Date.parse('2026-12-15T12:00:00Z'))).toBe(1838);
    expect(DAILY_CREDITS(Date.parse('2027-01-05T12:00:00Z'))).toBe(919);
  });
  it('עברנו את התקציב היומי בקרדיטים: לא פונים ל-Flightradar24', async () => {
    vi.stubEnv('FR24_API_TOKEN', 'test-token');
    vi.stubGlobal('fetch', vi.fn(async () => resp({ data: [{ endpoint: 'live/flight-positions/full', request_count: 300, credits: 99999 }] })));
    expect(await fr24Available()).toBe(false);
  });
  it('בתוך התקציב: פונים', async () => {
    vi.stubEnv('FR24_API_TOKEN', 'test-token');
    vi.stubGlobal('fetch', vi.fn(async () => resp({ data: [{ endpoint: 'live/flight-positions/full', request_count: 2, credits: 9 }] })));
    expect(await fr24Available()).toBe(true);
  });
  it('לפני ההמראה: לא מחפשים שוב לפי אות קריאה', async () => {
    vi.stubEnv('FR24_API_TOKEN', 'test-token');
    const fetch = vi.fn(async () => resp({ data: [] }));
    vi.stubGlobal('fetch', fetch);
    const r = await fr24Live({ flights: ['LY999'], callsigns: ['ELY999'], beforeDep: true });
    expect(r).toBeNull();
    expect(fetch.mock.calls.filter(([u]) => u.includes('flight-positions')).length).toBe(1);
  });
});
