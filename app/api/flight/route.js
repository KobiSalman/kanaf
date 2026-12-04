import { NextResponse } from 'next/server';
import { cachedFetch, cdnHeaders, noStore, startCooldown } from '../../../lib/cache';
import { localToInstant, toLocal } from '../../../lib/time';
import { fr24Landing } from '../../../lib/fr24';
import { lookupLive, CALLSIGN_RE } from '../../../lib/adsb';
import { iaaFlight } from '../../../lib/iaa';
import { airlineOf } from '../../../lib/aviation';
import STATUS from '../../../data/airlines-status.json';
import { tOf } from '../../../lib/i18nServer';
import { localizeFlight } from '../../../lib/localize';

const ICAO_TO_IATA = Object.fromEntries(STATUS.airlines.filter((a) => a.icao).map((a) => [a.icao, a.iata]));

// מצב "חי בלבד": כשאין זמנים (אות קריאה עם אותיות, או שהמקור לא זמין), מחפשים את המטוס באוויר ב-adsb.lol
async function liveOnly(callsign, date, reason) {
  let live;
  try { live = await lookupLive({ callsign }); } catch { live = { found: false }; }
  if (!live.found) return null;
  return {
    liveOnly: true,
    liveOnlyReason: reason,
    flight: callsign,
    callsign,
    airlineIata: ICAO_TO_IATA[callsign.slice(0, 3)] || null,
    airline: airlineOf(callsign),
    date,
    status: live.live.isGround ? 'scheduled' : 'active',
    departure: { iata: null, timezone: null },
    arrival: { iata: null, timezone: null },
    aircraft: { type: live.type, registration: live.registration },
    live: live.live,
    view: live.view,
    fetchedAt: new Date().toISOString()
  };
}

// טיסה שיצאה מנתב״ג והגיעה בערך לזמן הנחיתה: הלוח של נתב״ג לא יודע אם היא נחתה ביעד.
// שואלים את Flightradar24, ואם אין תשובה ועברה חצי שעה מזמן הנחיתה המשוער, מסמנים "כנראה נחתה"
async function landedAway(f) {
  if (f.departure?.iata !== 'TLV' || !f.departure.actual || f.arrival?.actual || f.status === 'cancelled') return;
  const depAt = localToInstant(f.departure.actual, f.departure.timezone);
  const arrAt = localToInstant(f.arrival.estimated || f.arrival.scheduled, f.arrival.timezone);
  if (!depAt || !arrAt || Date.now() < arrAt - 45 * 60e3) return;
  const x = await fr24Landing(f.flight, depAt);
  if (x?.landed && f.arrival.timezone && (!x.dest || x.dest === f.arrival.iata)) {
    f.arrival.actual = toLocal(Date.parse(x.landed), f.arrival.timezone);
    f.arrival.estimatedByUs = false;
    f.arrival.by = 'fr24';
    f.status = 'landed';
  } else if (Date.now() > arrAt + 30 * 60e3) {
    f.arrival.probablyLanded = true;
  }
}

// השרת מחזיק את המפתח – הדפדפן אף פעם לא רואה אותו.
// כל מספר טיסה נשמר במטמון משותף, כך שכל המשתמשים חולקים אותה בקשה ל-Aviationstack.
const KEEP_SECONDS = 3 * 24 * 3600; // שומרים 3 ימים, כדי שיהיה מה להציג גם אם המקור לא זמין

// כמה זמן הנתונים נחשבים טריים: קרוב להמראה ובזמן טיסה מרעננים יותר
function freshSeconds(items) {
  // "לא נמצא" נשמר יממה: אותו חיפוש שגוי לא עולה שוב ושוב בקשה מהמכסה
  if (!items.length) return 24 * 3600;
  const now = Date.now();
  let best = 3 * 3600;
  for (const f of items) {
    const dep = f.departure || {};
    const depAt = localToInstant(dep.actual || dep.estimated || dep.scheduled, dep.timezone);
    if (f.flight_status === 'active') best = Math.min(best, 15 * 60);
    else if (depAt && !dep.actual && depAt - now < 3 * 3600e3 && depAt - now > -3 * 3600e3) best = Math.min(best, 10 * 60);
    else if (depAt && Math.abs(depAt - now) < 24 * 3600e3) best = Math.min(best, 30 * 60);
  }
  return best;
}

// רק השדות שאנחנו צריכים, כדי לשמור את המטמון קטן
const slim = (f) => ({
  flight_date: f.flight_date,
  flight_status: f.flight_status,
  flight: f.flight ? { iata: f.flight.iata, icao: f.flight.icao, codeshared: f.flight.codeshared ? true : null } : null,
  airline: f.airline ? { name: f.airline.name } : null,
  departure: f.departure,
  arrival: f.arrival,
  aircraft: f.aircraft,
  live: f.live
});

function pick(side) {
  if (!side) return null;
  return {
    iata: side.iata,
    airport: side.airport,
    timezone: side.timezone,
    terminal: side.terminal,
    gate: side.gate,
    baggage: side.baggage ?? null,
    delay: side.delay,
    scheduled: side.scheduled,
    estimated: side.estimated,
    actual: side.actual
  };
}

export async function GET(request) {
  const t = tOf(request);
  const { searchParams } = new URL(request.url);
  const raw = (searchParams.get('flight') || '').replace(/\s+/g, '').toUpperCase();
  // ELY084 -> ELY84, LY0084 -> LY84: Aviationstack שומר מספרי טיסה בלי אפסים מובילים
  const parts = raw.match(/^([A-Z]{3}|[A-Z0-9]{2})(\d{1,4})([A-Z]?)$/);
  const flight = parts ? parts[1] + String(Number(parts[2])) + parts[3] : raw;
  const date = searchParams.get('date') || '';

  const isFlightNumber = /^[A-Z0-9]{2,3}\d{1,4}[A-Z]?$/.test(flight);
  // אות קריאה עם אותיות (LOT2YE): אין לו זמנים ב-Aviationstack, אז מחפשים אותו באוויר
  if (!isFlightNumber && CALLSIGN_RE.test(raw)) {
    const lo = await liveOnly(raw, date, 'callsign');
    if (lo) return NextResponse.json(localizeFlight(lo, t), { headers: cdnHeaders(15, 30) });
    return NextResponse.json({ error: t('{code} נראה כמו אות קריאה של מטוס, אבל הוא לא משדר כרגע. אפשר לחפש לפי מספר הטיסה שבכרטיס, למשל LO152.', { code: raw }) }, { status: 404 });
  }
  if (!isFlightNumber) {
    return NextResponse.json({ error: t('מספר טיסה לא תקין. לדוגמה: LY315, ELY315 או אות קריאה כמו LOT2YE') }, { status: 400 });
  }
  // 1. לוח נתב״ג של רשות שדות התעופה: חינמי, רשמי, ומכסה כל טיסה מישראל ואליה
  let iaa = null;
  try { iaa = await iaaFlight(flight, date); } catch {}
  if (iaa?.flight) {
    try { await landedAway(iaa.flight); } catch {}
    return NextResponse.json(localizeFlight(iaa.flight, t), { headers: cdnHeaders(60, 300) });
  }

  // טיסה עתידית שעוד לא בלוח (הוא מתפרסם כ-3 ימים מראש): לפי הטיסות האחרונות של אותו מספר, שעה משוערת ושמירה ביומן
  const fut = futureFrom(iaa, flight, date);
  if (fut) return NextResponse.json({ future: fut }, { headers: cdnHeaders(300, 600) });

  // הטיסה בלוח של נתב״ג אבל בתאריך אחר: עונים מיד, בלי לבזבז בקשה מ-Aviationstack
  if (iaa?.dates?.length) {
    return NextResponse.json({ error: t('לא מצאנו את {flight} בתאריך הזה בלוח של נתב״ג. תאריכים זמינים: {dates}', { flight, dates: iaa.dates.join(', ') }) }, { status: 404, headers: cdnHeaders(60, 120) });
  }

  // 2. טיסה שלא עוברת בישראל (או שאינה בלוח): Aviationstack. המכסה החינמית קטנה (100 בחודש), ולכן:
  // רק חיפוש מתוך האפליקציה (לא בוטים או קישורים ישירים), ורק מספר טיסה שנראה אמיתי (קוד חברה עם אות, מספר שאינו 0)
  const fromApp = request.headers.get('x-kanaf-app') === '1';
  const plausible = parts && /[A-Z]/.test(parts[1]) && Number(parts[2]) > 0;
  if (!fromApp || !plausible) {
    if (/^[A-Z]{3}\d/.test(flight)) {
      const lo = await liveOnly(flight, date, 'unavailable');
      if (lo) return NextResponse.json(localizeFlight(lo, t), { headers: cdnHeaders(15, 30) });
    }
    const why = fromApp
      ? t('לא מצאנו את {flight}. כדאי לבדוק את מספר הטיסה בכרטיס, למשל LY315.', { flight })
      : t('לא מצאנו את {flight} בלוח של נתב״ג. אם זו טיסה שלא עוברת בישראל, חפשו אותה מתוך מסך הטיסות בכנף.', { flight });
    return NextResponse.json({ error: why }, { status: 404, headers: noStore });
  }
  const key = process.env.AVIATIONSTACK_KEY;
  if (!key) {
    return NextResponse.json({ error: t('חסר מפתח API בשרת (AVIATIONSTACK_KEY)') }, { status: 500 });
  }

  // דרך המטמון המשותף, עם מנעול: גם אם הרבה אנשים מחפשים את אותה טיסה, נשלחת ל-Aviationstack בקשה אחת
  let payload, stale = false, quota = false;
  try {
    const r = await cachedFetch(`flight:${flight}`, { freshMs: (data) => freshSeconds(data) * 1000, keepSeconds: KEEP_SECONDS, source: 'aviationstack' }, async () => {
      // 3 אותיות + מספר = קוד ICAO (למשל ISR730), 2 תווים + מספר = קוד IATA (למשל 6H730)
      const param = /^[A-Z]{3}\d/.test(flight) ? 'flight_icao' : 'flight_iata';
      const res = await fetch(`https://api.aviationstack.com/v1/flights?access_key=${encodeURIComponent(key)}&${param}=${flight}&limit=20`, { cache: 'no-store' });
      const body = await res.json().catch(() => null);
      // המכסה נגמרה: הפסקה של 6 שעות, כדי לא להמשיך לפנות סתם
      if (body?.error?.code === 'usage_limit_reached') { quota = true; await startCooldown('aviationstack', 6 * 3600); throw new Error('quota'); }
      if (!res.ok || !body || body.error) throw new Error('aviationstack');
      return (body.data || []).map(slim);
    });
    payload = { at: r.at, data: r.value };
    stale = r.stale;
  } catch {
    // אין זמנים: אם זה קוד ICAO (ELY315), אולי המטוס באוויר עכשיו
    if (/^[A-Z]{3}\d/.test(flight)) {
      const lo = await liveOnly(flight, date, quota ? 'quota' : 'unavailable');
      if (lo) return NextResponse.json(localizeFlight(lo, t), { headers: cdnHeaders(15, 30) });
    }
    if (iaa?.dates?.length) {
      return NextResponse.json({ error: t('לא מצאנו את {flight} בתאריך הזה בלוח של נתב״ג. תאריכים זמינים: {dates}', { flight, dates: iaa.dates.join(', ') }) }, { status: 404, headers: cdnHeaders(60, 120) });
    }
    const msg = quota
      ? t('נגמרו הבקשות החודשיות ל-Aviationstack, ואין לנו עדיין נתונים שמורים על הטיסה הזו. אם הטיסה באוויר עכשיו, נסה לחפש לפי קוד ICAO (למשל ELY315).')
      : t('שירות הטיסות לא זמין כרגע. נסה שוב בעוד כמה דקות.');
    return NextResponse.json({ error: msg, quota }, { status: 502, headers: noStore });
  }

  const all = payload.data;
  const onDate = all.filter((f) => !date || f.flight_date === date);
  const chosen = onDate.find((f) => !f.flight?.codeshared) || onDate[0];

  if (!chosen) {
    const dates = [...new Set(all.map((f) => f.flight_date))].sort();
    return NextResponse.json({
      error: dates.length
        ? t('לא מצאנו את {flight} בתאריך הזה. תאריכים זמינים: {dates}', { flight, dates: dates.join(', ') })
        : t('לא מצאנו את {flight}. במסלול החינמי רואים רק טיסות מהימים האחרונים והקרובים.', { flight })
    }, { status: 404 });
  }

  return NextResponse.json(localizeFlight({
    flight: chosen.flight?.iata || flight,
    callsign: chosen.flight?.icao || null,
    airline: chosen.airline?.name || null,
    date: chosen.flight_date,
    status: chosen.flight_status,
    departure: pick(chosen.departure),
    arrival: pick(chosen.arrival),
    aircraft: chosen.aircraft
      ? { type: chosen.aircraft.iata || chosen.aircraft.icao, registration: chosen.aircraft.registration }
      : null,
    live: chosen.live
      ? {
          updated: chosen.live.updated,
          latitude: chosen.live.latitude,
          longitude: chosen.live.longitude,
          altitudeM: chosen.live.altitude,
          speedKmh: chosen.live.speed_horizontal,
          verticalKmh: chosen.live.speed_vertical,
          direction: chosen.live.direction,
          isGround: chosen.live.is_ground
        }
      : null,
    fetchedAt: new Date(payload.at).toISOString(),
    stale
  }, t), { headers: cdnHeaders(60, 300) });
}

function futureFrom(iaa, flight, date) {
  const L = iaa?.latest;
  const last = iaa?.dates?.[iaa.dates.length - 1];
  if (!L || !last || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date <= last || L.direction !== 'departure') return null;
  const dep0 = localToInstant(L.departure.scheduled, L.departure.timezone);
  const arr0 = localToInstant(L.arrival.scheduled, L.arrival.timezone);
  const time = String(L.departure.scheduled).slice(11, 16);
  const depAt = localToInstant(`${date}T${time}`, L.departure.timezone);
  if (!depAt || depAt - Date.now() > 400 * 86400e3) return null;
  return {
    flight, date, time, depAt, arrAt: dep0 && arr0 && arr0 > dep0 ? depAt + (arr0 - dep0) : null, lastSeen: last,
    airline: L.airline, airlineEn: L.airlineEn,
    departure: { iata: L.departure.iata, cityHe: L.departure.cityHe, cityEn: L.departure.cityEn },
    arrival: { iata: L.arrival.iata, cityHe: L.arrival.cityHe, cityEn: L.arrival.cityEn }
  };
}
