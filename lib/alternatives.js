// טיסה שבוטלה: אילו טיסות אחרות מהלוח של נתב״ג יכולות להחליף אותה.
// אותו כיוון, אותו יעד או שדה אחר באותה עיר, שעוד לא המריאו, ב-72 השעות הקרובות.
import { localToInstant } from './time';
import { AIRPORTS } from './airports';
import { distanceKm } from './aviation';

// שדות שמשרתים את אותה עיר: מי שטס ללוטון יכול להסתדר גם עם טיסה להית׳רו
export const METRO = [
  ['LHR', 'LGW', 'STN', 'LTN', 'SEN', 'LCY'],
  ['CDG', 'ORY', 'BVA'],
  ['MXP', 'LIN', 'BGY'],
  ['FCO', 'CIA'],
  ['JFK', 'EWR', 'LGA'],
  ['SVO', 'DME', 'VKO'],
  ['IST', 'SAW'],
  ['NRT', 'HND'],
  ['BRU', 'CRL'],
  ['VCE', 'TSF'],
  ['WAW', 'WMI'],
  ['ARN', 'NYO'],
  ['BCN', 'GRO'],
  ['LCA', 'PFO'],
  ['DXB', 'DWC'],
  ['BKK', 'DMK']
];

export const sameCity = (iata) => METRO.find((g) => g.includes(iata)) || [iata];

const GONE = /DEPARTED|LANDED|LANDING|CANCEL/;
const WINDOW_H = 72;

// target: { dir: 'D'|'A', op, no, loc, stol }. rows: הלוח המלא (slimRow)
export function alternativesFor(rows, target, now = Date.now()) {
  const city = sameCity(target.loc);
  const until = now + WINDOW_H * 3600e3;
  const groups = new Map();
  for (const r of rows) {
    if (r.dir !== target.dir || !city.includes(r.loc) || GONE.test(r.st || '')) continue;
    if (r.op === target.op && String(r.no) === String(target.no) && r.stol === target.stol) continue;
    const t = localToInstant(r.ptol, 'Asia/Jerusalem');
    // המראה: צריך לפחות שעה וחצי כדי להגיע לשדה ולעשות צ׳ק-אין. נחיתה: כל מה שעוד לא נחת
    if (!t || t > until || t < now + (target.dir === 'D' ? 90 * 60e3 : 0)) continue;
    // שיתוף קוד: אותה שעה ואותו יעד הם אותה טיסה, עם כמה מספרים
    const key = `${r.ptol}|${r.loc}`;
    const flight = { flight: `${r.op}${r.no}`, op: r.op, opName: r.opName, opNameEn: r.opNameEn, term: r.term };
    const g = groups.get(key);
    if (g) { g.members.push(flight); continue; }
    groups.set(key, {
      members: [flight], t, stol: r.stol, ptol: r.ptol, loc: r.loc, city: r.city, cityEn: r.cityEn,
      st: r.st, stHe: r.stHe, otherAirport: r.loc !== target.loc
    });
  }
  // מי מפעיל בפועל: בשיתוף קוד המספר של המפעיל בדרך כלל קצר ונמוך (LY385, ולא AR7857)
  const num = (x) => parseInt(String(x.flight).slice(x.op.length), 10) || 9999;
  for (const g of groups.values()) {
    g.members.sort((a, b) => num(a) - num(b));
    const [main, ...also] = g.members;
    Object.assign(g, main, { also, sameAirline: g.members.some((x) => x.op === target.op) });
    delete g.members;
  }
  const list = [...groups.values()];
  list.sort((a, b) => a.t - b.t);
  const next = list.find((g) => g.sameAirline) || null;
  return { next, list: list.slice(0, 15) };
}

// מדרגות הפיצוי בחוק שירותי תעופה לפי המרחק מנתב״ג (סכומי 2026, מתעדכנים כל שנה)
export const COMP_YEAR = 2026;
export const COMP_BANDS = [
  { upToKm: 2000, full: 1530 },
  { upToKm: 4500, full: 2450 },
  { upToKm: Infinity, full: 3670 }
];

export function compensationFor(loc) {
  const a = AIRPORTS.TLV, b = AIRPORTS[loc];
  if (!b) return null;
  const km = Math.round(distanceKm(a[0], a[1], b[0], b[1]));
  const band = COMP_BANDS.find((x) => km <= x.upToKm);
  return { km, full: band.full, half: band.full / 2, year: COMP_YEAR };
}

// חיפוש מוכן בגוגל פלייטס: המסלול והתאריך כבר בפנים
export function googleFlightsUrl(from, to, date) {
  return `https://www.google.com/travel/flights?q=${encodeURIComponent(`Flights from ${from} to ${to} on ${date}`)}`;
}
