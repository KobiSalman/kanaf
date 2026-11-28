// מיקום חי מ-Flightradar24 API (מסלול Explorer: מחיר קבוע, 30,000 קרדיטים בחודש).
// היתרון על adsb.lol: Flightradar24 מתאים בעצמו בין מספר הטיסה לאות הקריאה, כך שגם טיסה
// שמשדרת אות קריאה אחר (וויז: W62327 משדרת WZZ894M) נמצאת לפי מספר הטיסה, בלי ניחוש לפי המסלול.
// בלי FR24_API_TOKEN ב-Vercel, או אחרי התקרה היומית, כנף ממשיכה כרגיל עם adsb.lol.
import { countUsage, usageToday, inCooldown, startCooldown } from './cache';

const BASE = 'https://fr24api.flightradar24.com/api';
// תקרה יומית שמרנית עד שנמדוד כמה קרדיטים עולה בקשה. אפשר לשנות ב-Vercel עם FR24_DAILY_CAP
export const DAILY_CAP = () => Number(process.env.FR24_DAILY_CAP) || 250;

export const fr24Enabled = () => !!process.env.FR24_API_TOKEN;

// האם מותר לפנות עכשיו: יש מפתח, לא עברנו את התקרה, ולא בהפסקה אחרי שגיאה
export async function fr24Available() {
  if (!fr24Enabled()) return false;
  if (await inCooldown('fr24')) return false;
  const used = await usageToday('fr24');
  return used == null || used < DAILY_CAP();
}

async function fr24Fetch(path, params) {
  const qs = new URLSearchParams(params).toString();
  await countUsage('fr24');
  const res = await fetch(`${BASE}${path}?${qs}`, {
    cache: 'no-store',
    headers: { Accept: 'application/json', 'Accept-Version': 'v1', Authorization: `Bearer ${process.env.FR24_API_TOKEN}` }
  });
  // 429: יותר מדי בקשות. 402/403: נגמרו הקרדיטים או שהמפתח לא בתוקף. בכל המקרים: הפסקה, וחוזרים ל-adsb.lol
  if (res.status === 429) { await startCooldown('fr24', Number(res.headers.get('retry-after')) || 60); throw new Error('fr24 429'); }
  if (res.status === 401 || res.status === 402 || res.status === 403) { await startCooldown('fr24', 3600); throw new Error(`fr24 ${res.status}`); }
  if (!res.ok) throw new Error(`fr24 ${res.status}`);
  const body = await res.json();
  return Array.isArray(body?.data) ? body.data : [];
}

// מחפש את המטוס לפי מספרי הטיסה (כולל שיתוף קוד) ואותות הקריאה, בבקשה אחת.
// from/to: כשיש כמה תוצאות, מעדיפים את זו שבמסלול שלנו
export async function fr24Live({ flights = [], callsigns = [], from, to }) {
  const fl = [...new Set(flights.filter((x) => /^[A-Z0-9]{2}\d{1,4}[A-Z]?$/.test(x)))].slice(0, 15);
  const cs = [...new Set(callsigns.filter((x) => /^[A-Z]{3}[A-Z0-9]{1,5}$/.test(x)))].slice(0, 15);
  if (!fl.length && !cs.length) return null;
  const params = {};
  if (fl.length) params.flights = fl.join(',');
  if (cs.length) params.callsigns = cs.join(',');
  const rows = await fr24Fetch('/live/flight-positions/full', params);
  if (!rows.length) return null;
  const onRoute = (r) => (!from || r.orig_iata === from) && (!to || r.dest_iata === to);
  return rows.find(onRoute) || rows.find((r) => r.dest_iata === to || r.orig_iata === from) || rows[0];
}

// אותו מבנה ש-adsb.js מחזיר, כדי שהמסך לא ישתנה
export function fr24ToLive(r) {
  const alt = Number(r.alt) || 0;
  const onGround = alt <= 0 && (Number(r.gspeed) || 0) < 50;
  return {
    found: true,
    source: 'fr24',
    registration: r.reg || null,
    type: r.type || null,
    hex: r.hex ? String(r.hex).toLowerCase() : null,
    broadcastCallsign: r.callsign || null,
    matchedByRoute: false,
    fr24: { id: r.fr24_id || null, orig: r.orig_iata || null, dest: r.dest_iata || null, eta: r.eta || null, positionSource: r.source || null },
    live: {
      updated: r.timestamp || new Date().toISOString(),
      latitude: r.lat,
      longitude: r.lon,
      altitudeM: alt * 0.3048,
      speedKmh: (Number(r.gspeed) || 0) * 1.852,
      verticalKmh: (Number(r.vspeed) || 0) * 0.018288,
      direction: Number(r.track) || 0,
      isGround: onGround,
      outsideC: null
    }
  };
}
