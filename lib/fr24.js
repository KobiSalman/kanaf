// מיקום חי מ-Flightradar24 API (מסלול Explorer: מחיר קבוע, 30,000 קרדיטים בחודש).
// היתרון על adsb.lol: Flightradar24 מתאים בעצמו בין מספר הטיסה לאות הקריאה, כך שגם טיסה
// שמשדרת אות קריאה אחר (וויז: W62327 משדרת WZZ894M) נמצאת לפי מספר הטיסה, בלי ניחוש לפי המסלול.
// בלי FR24_API_TOKEN ב-Vercel, או אחרי התקרה היומית, כנף ממשיכה כרגיל עם adsb.lol.
import { countUsage, usageToday, inCooldown, startCooldown, cacheGet, cacheSet } from './cache';

const BASE = 'https://fr24api.flightradar24.com/api';
// התקציב נמדד בקרדיטים, לפי מה ש-Flightradar24 עצמם מדווחים על 24 השעות האחרונות.
// מסלול Explorer: 60,000 קרדיטים בחודש עד סוף 2026, ומינואר 30,000. אפשר לקבוע ב-Vercel עם FR24_MONTHLY_CREDITS
export const MONTHLY_CREDITS = (now = Date.now()) =>
  Number(process.env.FR24_MONTHLY_CREDITS) || (now < Date.parse('2026-12-31T22:00:00Z') ? 60000 : 30000);
// תקציב יומי: החודשי חלקי 31, עם 5% מרווח ביטחון
export const DAILY_CREDITS = (now = Date.now()) => Math.floor((MONTHLY_CREDITS(now) * 0.95) / 31);
// רשת ביטחון נוספת לפי מספר בקשות, למקרה שדף הניצול לא עונה
export const DAILY_CAP = () => Number(process.env.FR24_DAILY_CAP) || 1000;

export const fr24Enabled = () => !!process.env.FR24_API_TOKEN;

const HEADERS = () => ({ Accept: 'application/json', 'Accept-Version': 'v1', Authorization: `Bearer ${process.env.FR24_API_TOKEN}` });

// קרדיטים שנוצלו ב-24 השעות האחרונות, לפי Flightradar24. נשמר במטמון ל-5 דקות. null: לא ידוע
// הפירוט האחרון של הניצול (לפי סוג בקשה), מהמטמון של credits24h. בלי פנייה נוספת
export async function usageRows() {
  const c = await cacheGet('fr24:credits24h');
  return c?.rows ? { rows: c.rows, at: c.at } : null;
}

export async function credits24h({ fresh = false } = {}) {
  if (!fr24Enabled()) return null;
  if (!fresh) {
    const c = await cacheGet('fr24:credits24h');
    if (c && typeof c.credits === 'number') return c.credits;
  }
  try {
    const res = await fetch(`${BASE}/usage?period=24h`, { cache: 'no-store', headers: HEADERS() });
    if (!res.ok) return null;
    const body = await res.json();
    const rows = Array.isArray(body?.data) ? body.data : [];
    const credits = rows.reduce((n, r) => n + (Number(r.credits) || 0), 0);
    await cacheSet('fr24:credits24h', { credits, rows, at: Date.now() }, 300);
    return credits;
  } catch {
    return null;
  }
}

// האם מותר לפנות עכשיו: יש מפתח, אין הפסקה אחרי שגיאה, ולא עברנו את התקציב היומי
export async function fr24Available() {
  if (!fr24Enabled()) return false;
  if (await inCooldown('fr24')) return false;
  const used = await usageToday('fr24');
  if (used != null && used >= DAILY_CAP()) return false;
  const credits = await credits24h();
  return credits == null || credits < DAILY_CREDITS();
}

async function fr24Fetch(path, params) {
  const qs = new URLSearchParams(params).toString();
  await countUsage('fr24');
  const res = await fetch(`${BASE}${path}?${qs}`, {
    cache: 'no-store',
    headers: HEADERS()
  });
  // 429: יותר מדי בקשות. 402/403: נגמרו הקרדיטים או שהמפתח לא בתוקף. בכל המקרים: הפסקה, וחוזרים ל-adsb.lol
  if (res.status === 429) { await startCooldown('fr24', Number(res.headers.get('retry-after')) || 60); throw new Error('fr24 429'); }
  if (res.status === 401 || res.status === 402 || res.status === 403) { await startCooldown('fr24', 3600); throw new Error(`fr24 ${res.status}`); }
  const text = await res.text();
  // התשובה האחרונה נשמרת ל-/api/health, כדי שנוכל לראות מה Flightradar24 החזיר
  cacheSet('fr24:last', { at: new Date().toISOString(), path, params, status: res.status, body: text.slice(0, 300) }, 86400).catch(() => {});
  if (!res.ok) throw new Error(`fr24 ${res.status}`);
  let body = null; try { body = JSON.parse(text); } catch {}
  return Array.isArray(body?.data) ? body.data : [];
}

// מחפש את המטוס לפי מספרי הטיסה (כולל שיתוף קוד), ואם לא נמצא, לפי אותות הקריאה.
// from/to: כשיש כמה תוצאות, מעדיפים את זו שבמסלול שלנו
// מטמון פנימי לפי הבקשה עצמה (מספרי טיסה או אותות קריאה), בלי פרטי המשתמש: שני אנשים שצופים באותה טיסה,
// גם אם האפליקציה שלהם שולחת פרטים קצת שונים, חולקים פנייה אחת. מטוס שנמצא: דקה וחצי. לא נמצא: שתי דקות וחצי
async function liveRows(param, list) {
  const key = `fr24pos:${param}:${list.join(',')}`;
  const c = await cacheGet(key);
  if (c && Array.isArray(c.rows)) return c.rows;
  const rows = await fr24Fetch('/live/flight-positions/full', { [param]: list.join(',') });
  await cacheSet(key, { rows }, rows.length ? 90 : 150);
  return rows;
}

// beforeDep: לפני ההמראה המטוס לרוב לא משדר, ולכן לא מחפשים שוב לפי אות קריאה (חוסך בקשה ריקה)
export async function fr24Live({ flights = [], callsigns = [], from, to, beforeDep = false }) {
  const fl = [...new Set(flights.filter((x) => /^[A-Z0-9]{2}\d{1,4}[A-Z]?$/.test(x)))].slice(0, 15).sort();
  const cs = [...new Set(callsigns.filter((x) => /^[A-Z]{3}[A-Z0-9]{1,5}$/.test(x)))].slice(0, 15).sort();
  if (!fl.length && !cs.length) return null;
  // Flightradar24 מצליב בין הפרמטרים (וגם), ולכן מספר טיסה עם אות קריאה שהמטוס לא משדר
  // מחזיר ריק. קודם מספר הטיסה לבד, ורק אם לא נמצא, אותות הקריאה
  let rows = fl.length ? await liveRows('flights', fl) : [];
  if (!rows.length && cs.length && !(beforeDep && fl.length)) rows = await liveRows('callsigns', cs);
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

// שעת ההמראה בפועל (ושעת הנחיתה, אם נחתה) של טיסה, לפי המזהה שלה ב-Flightradar24.
// נשמר במטמון לחצי יום: שעת ההמראה לא משתנה. אם עוד לא ידוע, בודקים שוב בעוד רבע שעה
export async function fr24Times(id) {
  if (!id) return null;
  const key = `fr24:times:${id}`;
  const c = await cacheGet(key);
  if (c) return c.takeoff || c.landed ? c : null;
  let rows = [];
  // גם בשגיאה שומרים לרבע שעה, כדי לא לנסות שוב בכל רענון
  try { rows = await fr24Fetch('/flight-summary/light', { flight_ids: id }); } catch { await cacheSet(key, {}, 900); return null; }
  const r = rows[0] || {};
  const v = { takeoff: r.datetime_takeoff || null, landed: r.datetime_landed || null };
  await cacheSet(key, v, v.takeoff ? 43200 : 900);
  return v.takeoff || v.landed ? v : null;
}

// נחיתה ביעד של טיסה שיצאה מנתב״ג: הלוח של נתב״ג לא יודע מתי היא נחתה בחו״ל, אז שואלים את Flightradar24.
// מחפשים לפי מספר הטיסה בחלון של 4 שעות סביב ההמראה. אחרי נחיתה שומרים ליום, לפני כן לעשר דקות
export async function fr24Landing(flight, depAt) {
  if (!flight || !depAt) return null;
  const key = `fr24:landing:${flight}:${new Date(depAt).toISOString().slice(0, 13)}`;
  const c = await cacheGet(key);
  if (c) return c.landed || c.takeoff ? c : null;
  if (!(await fr24Available())) return null;
  const iso = (ms) => new Date(ms).toISOString().slice(0, 19);
  let rows = [];
  try { rows = await fr24Fetch('/flight-summary/light', { flights: flight, flight_datetime_from: iso(depAt - 4 * 3600e3), flight_datetime_to: iso(depAt + 4 * 3600e3) }); }
  catch { await cacheSet(key, {}, 600); return null; }
  const near = rows
    .filter((r) => r.datetime_takeoff)
    .sort((a, b) => Math.abs(Date.parse(a.datetime_takeoff) - depAt) - Math.abs(Date.parse(b.datetime_takeoff) - depAt))[0];
  const v = near ? { takeoff: near.datetime_takeoff, landed: near.datetime_landed || null, dest: near.dest_iata_actual || near.dest_iata || null } : {};
  await cacheSet(key, v, v.landed ? 86400 : 600);
  return v.landed || v.takeoff ? v : null;
}
