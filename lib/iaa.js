// לוח הטיסות של נתב״ג מרשות שדות התעופה (data.gov.il, מידע פתוח, מתעדכן כל 15 דקות).
// מכיל כל טיסה מישראל ואליה: זמנים בשעון ישראל, סטטוס בעברית, טרמינל ודלפקי צ׳ק-אין.
import { recordHistory } from './history';
import { cachedFetch } from './cache';
import { toLocal, localToInstant } from './time';
import { AIRPORTS } from './airports';
import { TIMEZONES } from './timezones';
import { distanceKm } from './aviation';
import STATUS from '../data/airlines-status.json';

// הלוח של רשות שדות התעופה חותך שמות ארוכים
const COUNTRY_FIX = { 'איחוד האמירויות הערב': 'איחוד האמירויות הערביות' };
export const fixCountry = (s) => COUNTRY_FIX[s] || s;
import { rotationOf } from './rotation';

const RESOURCE = 'e83f763b-b7d7-479e-b172-ae981ddc6de5';
const FRESH_MS = 5 * 60 * 1000;
const KEEP_SECONDS = 2 * 24 * 3600;

const ICAO_TO_IATA = Object.fromEntries(STATUS.airlines.filter((a) => a.icao).map((a) => [a.icao, a.iata]));
const IATA_TO_ICAO = Object.fromEntries(STATUS.airlines.filter((a) => a.icao).map((a) => [a.iata, a.icao]));
const HE_NAME = Object.fromEntries(STATUS.airlines.map((a) => [a.iata, a.name]));

// LY315 / ELY315 / 6H055 -> { airline: 'LY', number: 315, suffix: '' }
export function parseFlight(code) {
  const icao = code.match(/^([A-Z]{3})(\d{1,4})([A-Z]?)$/);
  if (icao && ICAO_TO_IATA[icao[1]]) return { airline: ICAO_TO_IATA[icao[1]], number: Number(icao[2]), suffix: icao[3] };
  const iata = code.match(/^([A-Z0-9]{2})(\d{1,4})([A-Z]?)$/);
  if (iata) return { airline: iata[1], number: Number(iata[2]), suffix: iata[3] };
  return null;
}

async function iaaRecords(filters) {
  const f = filters ? `&filters=${encodeURIComponent(JSON.stringify(filters))}` : '';
  const res = await fetch(`https://data.gov.il/api/3/action/datastore_search?resource_id=${RESOURCE}&limit=5000${f}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`iaa ${res.status}`);
  const body = await res.json();
  if (!body.success) throw new Error('iaa not success');
  return body.result.records.map(({ _id, ...r }) => r);
}

async function airlineRows(airline) {
  const r = await cachedFetch(`iaa:${airline}`, { freshMs: FRESH_MS, keepSeconds: KEEP_SECONDS, source: 'iaa' },
    () => iaaRecords({ CHOPER: airline }));
  return { rows: r.value, at: r.at, stale: r.stale };
}


// משך טיסה משוער לפי המרחק: מהירות ממוצעת של כ-780 קמ״ש ועוד חצי שעה להמראה ולנחיתה
function blockMs(other) {
  const a = AIRPORTS.TLV, b = AIRPORTS[other];
  if (!b) return null;
  return ((distanceKm(a[0], a[1], b[0], b[1]) / 780) + 0.5) * 3600e3;
}

// "NEW YORK" -> "New York", "BOSNIA AND HERZEGOVINA" -> "Bosnia and Herzegovina"
export const titleCase = (x) => String(x || '').toLowerCase().replace(/\s+/g, ' ').trim()
  .replace(/(^|[\s\-(/])([a-z])/g, (m, a, b) => a + b.toUpperCase())
  .replace(/ (And|Of|The|De|Da|Del|Am) /g, (m) => m.toLowerCase());

// מספר טיסה מהלוח: "083" -> 83, ולפעמים עם אות בסוף: "0691A" -> 691A
const fnNum = (x) => parseInt(String(x), 10);
const fnStr = (x) => String(x).replace(/^0+(?=\d)/, '');

function normalize(r) {
  const isDep = r.CHAORD === 'D';
  const st = r.CHRMINE;
  const other = r.CHLOC1;
  const tz = TIMEZONES[other] || null;
  const dur = blockMs(other);
  const sched = localToInstant(r.CHSTOL, 'Asia/Jerusalem');
  const est = localToInstant(r.CHPTOL || r.CHSTOL, 'Asia/Jerusalem');
  const delay = sched && est ? Math.round((est - sched) / 60000) : null;

  const tlv = {
    iata: 'TLV', airport: 'נתב״ג', cityHe: 'תל אביב', cityEn: 'Tel Aviv', timezone: 'Asia/Jerusalem',
    terminal: r.CHTERM != null ? String(r.CHTERM) : null, gate: null,
    checkin: r.CHCINT || null, checkinZone: r.CHCKZN || null,
    scheduled: r.CHSTOL, estimated: r.CHPTOL || r.CHSTOL, delay: delay > 0 ? delay : null,
    actual: (isDep && st === 'DEPARTED') || (!isDep && st === 'LANDED') ? r.CHPTOL : null
  };
  const away = {
    iata: other, airport: r.CHLOC1D, cityHe: r.CHLOC1TH || null, cityEn: r.CHLOC1T ? titleCase(r.CHLOC1T) : null, countryHe: fixCountry(r.CHLOC1CH) || null, countryEn: r.CHLOCCT || null,
    timezone: tz, terminal: null, gate: null, estimatedByUs: true,
    scheduled: dur && tz ? toLocal(sched + (isDep ? dur : -dur), tz) : null,
    estimated: dur && tz ? toLocal(est + (isDep ? dur : -dur), tz) : null,
    actual: !isDep && (st === 'LANDED' || st === 'LANDING') && dur && tz ? toLocal(est - dur, tz) : null
  };

  let status = 'scheduled';
  if (st === 'CANCELED' || st === 'CANCELLED') status = 'cancelled';
  else if (!isDep && st === 'LANDED') status = 'landed';
  else if ((isDep && st === 'DEPARTED') || st === 'LANDING') status = 'active';

  const icao = IATA_TO_ICAO[r.CHOPER];
  return {
    source: 'iaa',
    flight: `${r.CHOPER}${fnStr(r.CHFLTN)}`,
    callsign: icao ? `${icao}${fnStr(r.CHFLTN)}` : null,
    airlineIata: r.CHOPER,
    airline: HE_NAME[r.CHOPER] || niceName(r.CHOPERD),
    airlineEn: niceName(r.CHOPERD) || null,
    date: (isDep ? r.CHSTOL : away.scheduled || r.CHSTOL).slice(0, 10),
    boardDate: r.CHSTOL.slice(0, 10),
    status,
    statusHe: r.CHRMINH || null,
    statusEn: st,
    direction: isDep ? 'departure' : 'arrival',
    departure: isDep ? tlv : away,
    arrival: isDep ? away : tlv,
    aircraft: null,
    live: null
  };
}

// טיסת לילה: מי שמחפש LY86 מבנגקוק לפי יום ההמראה (28.11) מוצא את הנחיתה בישראל למחרת בבוקר (29.11, 04:30).
// לא סומכים רק על תאריך ההמראה המשוער שלנו, כי משך הטיסה שלנו הוא הערכה לפי המרחק
function overnight(flights, date) {
  const next = new Date(Date.parse(`${date}T12:00:00Z`) + 864e5).toISOString().slice(0, 10);
  return flights.find((f) => f.direction === 'arrival' && f.boardDate === next && Number(String(f.arrival.scheduled).slice(11, 13)) < 12) || null;
}

// מחזיר { flight } אם נמצאה טיסה בתאריך, { dates } אם הטיסה קיימת בתאריכים אחרים, או null
export async function iaaFlight(code, date) {
  const p = parseFlight(code);
  if (!p) return null;
  const board = await airlineRows(p.airline);
  const rows = board.rows.filter((r) => fnNum(r.CHFLTN) === p.number && String(r.CHFLTN).replace(/^\d+/, '') === (p.suffix || ''));
  if (!rows.length) return null;
  const flights = rows.map(normalize);
  // תאריך הטיסה: תאריך ההמראה. אבל בטיסה נכנסת מי שמחפש היום מחכה כמעט תמיד לטיסה שנוחתת היום בישראל
  // (UA90 שהמריאה מניוארק אתמול בערב), ולא לזו שממריאה משם הלילה ונוחתת מחר. לכן בטיסה נכנסת:
  // קודם טיסה שנוחתת בישראל בתאריך הזה ושהמריאה יום קודם, ורק אחר כך לפי תאריך ההמראה
  const landsThatDay = flights.find((f) => f.direction === 'arrival' && f.boardDate === date && f.date < date);
  const match = landsThatDay && !flights.some((f) => f.date === date && f.direction === 'arrival' && f.boardDate === date)
    ? landsThatDay
    : flights.find((f) => f.date === date) || flights.find((f) => f.boardDate === date) || overnight(flights, date);
  if (match) {
    // אותה טיסה בשיתוף קוד (למשל LY9607 ו-EY598): אותה שעה, אותו יעד, אותו כיוון
    let codeshares = [], rotation = null;
    try {
      const raw = rows[flights.indexOf(match)];
      const all = (await fullBoard()).rows;
      // בהמראה: איזו נחיתה מביאה ככל הנראה את המטוס, והאם היא בזמן
      if (match.direction === 'departure' && raw.CHRMINE !== 'DEPARTED') rotation = rotationOf(all, { op: p.airline, no: fnStr(raw.CHFLTN), loc: raw.CHLOC1, stol: raw.CHSTOL }, (op) => IATA_TO_ICAO[op] || null, { longHaul: (blockMs(raw.CHLOC1) || 0) > 4.5 * 3600e3 });
      codeshares = all.filter((r) => r.dir === raw.CHAORD && r.ptol === (raw.CHPTOL || raw.CHSTOL) && r.loc === raw.CHLOC1 && !(r.op === p.airline && r.no === fnStr(raw.CHFLTN)))
        .map((r) => ({ flight: `${r.op}${r.no}`, iata: r.op, fn: r.fn, airline: r.opName, airlineEn: r.opNameEn || null, callsign: IATA_TO_ICAO[r.op] ? `${IATA_TO_ICAO[r.op]}${r.no}` : null }));
    } catch {}
    return { flight: { ...match, codeshares, rotation, fetchedAt: new Date(board.at).toISOString(), stale: !!board.stale } };
  }
  const latest = [...flights].sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  return { dates: [...new Set(flights.map((f) => f.date))].sort(), latest };
}

// ---------- הלוח המלא (ללשונית "לוח") ----------

const BOARD_FRESH_MS = 5 * 60 * 1000;

// רק השדות שהלוח צריך, כדי שהמטמון יישאר קטן
// שמות חברות זרות מגיעים מהלוח באותיות גדולות (IBERIA): מציגים אותם כ-Iberia
const niceName = (n) => String(n || '').replace(/\s+/g, ' ').trim().replace(/[A-Z][A-Z']+/g, (w) => (w.length <= 3 && w !== 'AIR' ? w : w[0] + w.slice(1).toLowerCase()));

const slimRow = (r) => ({
  op: r.CHOPER, fn: fnNum(r.CHFLTN), no: fnStr(r.CHFLTN), opName: HE_NAME[r.CHOPER] || niceName(r.CHOPERD), opNameEn: niceName(r.CHOPERD),
  dir: r.CHAORD, stol: r.CHSTOL, ptol: r.CHPTOL || r.CHSTOL,
  loc: r.CHLOC1, city: r.CHLOC1TH || r.CHLOC1T || r.CHLOC1, cityEn: r.CHLOC1T || '', country: fixCountry(r.CHLOC1CH) || '', countryEn: r.CHLOCCT || '',
  term: r.CHTERM != null ? String(r.CHTERM) : null, cin: r.CHCINT || null, zone: r.CHCKZN || null,
  st: r.CHRMINE || '', stHe: r.CHRMINH || ''
});

export async function fullBoard() {
  const r = await cachedFetch('iaa:board', { freshMs: BOARD_FRESH_MS, keepSeconds: 24 * 3600, source: 'iaa' },
    async () => {
      const rows = (await iaaRecords(null)).map(slimRow);
      try { await recordHistory(rows); } catch {}
      return rows;
    });
  return { rows: r.value, at: r.at, stale: r.stale };
}
