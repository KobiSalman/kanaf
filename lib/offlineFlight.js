// כנף בלי אינטרנט: איפה המטוס ומתי נוחתים, רק מתוך מה שנשמר בטלפון לפני ההמראה.
// בלי GPS: לפי הזמן שעבר מההמראה, עם פרופיל של טיפוס, שיוט וירידה. עם GPS: מהמיקום והמהירות האמיתיים.
import { AIRPORTS } from './airports';

const R = 6371; // ק״מ
const rad = (d) => (d * Math.PI) / 180, deg = (r) => (r * 180) / Math.PI;
const MIN = 60e3;

export function distKm([lat1, lon1], [lat2, lon2]) {
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

// נקודה על הדרך הקצרה ביותר (קשת גדולה) בין שתי נקודות, f בין 0 ל-1
export function along([lat1, lon1], [lat2, lon2], f) {
  const φ1 = rad(lat1), λ1 = rad(lon1), φ2 = rad(lat2), λ2 = rad(lon2);
  const d = distKm([lat1, lon1], [lat2, lon2]) / R;
  if (d === 0) return [lat1, lon1];
  const A = Math.sin((1 - f) * d) / Math.sin(d), B = Math.sin(f * d) / Math.sin(d);
  const x = A * Math.cos(φ1) * Math.cos(λ1) + B * Math.cos(φ2) * Math.cos(λ2);
  const y = A * Math.cos(φ1) * Math.sin(λ1) + B * Math.cos(φ2) * Math.sin(λ2);
  const z = A * Math.sin(φ1) + B * Math.sin(φ2);
  return [deg(Math.atan2(z, Math.hypot(x, y))), deg(Math.atan2(y, x))];
}

export function bearing([lat1, lon1], [lat2, lon2]) {
  const y = Math.sin(rad(lon2 - lon1)) * Math.cos(rad(lat2));
  const x = Math.cos(rad(lat1)) * Math.sin(rad(lat2)) - Math.sin(rad(lat1)) * Math.cos(rad(lat2)) * Math.cos(rad(lon2 - lon1));
  return (deg(Math.atan2(y, x)) + 360) % 360;
}

export const route = (a, b, n = 64) => Array.from({ length: n + 1 }, (_, i) => along(a, b, i / n));

// כמה מהדרך עברנו אחרי elapsed דקות מתוך total דקות באוויר.
// בטיפוס ובירידה המטוס איטי יותר (בערך 60% ממהירות השיוט), ולכן ההתקדמות לא קווית
export function distanceFraction(elapsed, total) {
  if (!(total > 0)) return 0;
  const t = Math.max(0, Math.min(total, elapsed));
  const climb = Math.min(20, total * 0.3), descent = Math.min(25, total * 0.35), cruise = Math.max(0, total - climb - descent);
  const slow = 0.6, whole = slow * climb + cruise + slow * descent;
  let done;
  if (t <= climb) done = slow * t;
  else if (t <= climb + cruise) done = slow * climb + (t - climb);
  else done = slow * climb + cruise + slow * (t - climb - cruise);
  return done / whole;
}

export function phaseAt(elapsed, total) {
  if (elapsed < 0) return 'ground';
  if (elapsed >= total) return 'landed';
  const climb = Math.min(20, total * 0.3), descent = Math.min(25, total * 0.35);
  return elapsed < climb ? 'climb' : total - elapsed < descent ? 'descent' : 'cruise';
}

const TAXI_OUT = 15, TAXI_IN = 7; // דקות: מהשער למסלול ומהמסלול לשער

// pkg: חבילת הטיסה שנשמרה (makePackage). takeoffAt: שעת המראה שהמשתמש אישר, אם יש
export function timeline(pkg, takeoffOverride) {
  const gateOut = pkg.dep.at, gateIn = pkg.arr.at;
  let takeoff, sure;
  if (takeoffOverride) { takeoff = takeoffOverride; sure = true; }
  else if (pkg.dep.airborneAt) { takeoff = pkg.dep.airborneAt; sure = true; }
  else { takeoff = gateOut + TAXI_OUT * MIN; sure = false; }
  const touchdown = pkg.arr.landedAt || pkg.arr.touchdownAt || gateIn - TAXI_IN * MIN;
  // אם המשתמש אמר שהמראנו מאוחר יותר, גם הנחיתה זזה
  const planned = (pkg.arr.touchdownAt || gateIn - TAXI_IN * MIN) - (pkg.dep.airborneAt || gateOut + TAXI_OUT * MIN);
  const land = takeoffOverride ? takeoff + planned : touchdown;
  return { takeoff, land, sure, total: (land - takeoff) / MIN };
}

// הערכה לפי הזמן
export function estimate(pkg, now, takeoffOverride) {
  const tl = timeline(pkg, takeoffOverride);
  const elapsed = (now - tl.takeoff) / MIN;
  const frac = distanceFraction(elapsed, tl.total);
  const a = [pkg.dep.lat, pkg.dep.lon], b = [pkg.arr.lat, pkg.arr.lon];
  const pos = along(a, b, frac);
  const next = along(a, b, Math.min(1, frac + 0.01));
  // אי-ודאות: 5 דקות בסיס, עוד 10 אם שעת ההמראה רק משוערת, ועוד 5% מהזמן שעבר
  const errMin = Math.round(5 + (tl.sure ? 0 : 10) + Math.max(0, elapsed) * 0.05);
  return {
    mode: 'estimate', pos, heading: bearing(pos, next), frac, elapsed, total: tl.total,
    phase: phaseAt(elapsed, tl.total), leftMin: Math.max(0, (tl.land - now) / MIN), landAt: tl.land, takeoff: tl.takeoff, sure: tl.sure, errMin,
    leftKm: distKm(pos, b), errKm: errMin * 13 // בערך 800 קמ״ש
  };
}

// עם GPS: מיקום ומהירות אמיתיים. speed במטר לשנייה (מה-Geolocation API), יכול להיות null
export function fromGps(pkg, now, gps, takeoffOverride) {
  const est = estimate(pkg, now, takeoffOverride);
  const b = [pkg.arr.lat, pkg.arr.lon];
  const pos = [gps.lat, gps.lon];
  const leftKm = distKm(pos, b);
  const kmh = gps.speed != null && gps.speed > 0 ? gps.speed * 3.6 : null;
  // מהירות סבירה למטוס באוויר; אחרת (למשל בלי מהירות מהמכשיר) נשארים עם זמן הנחיתה המשוער
  let leftMin = est.leftMin;
  if (kmh && kmh > 250) leftMin = leftKm / Math.max(kmh, 300) * 60 + Math.min(12, leftKm / 40); // ועוד האטה בירידה
  const total = distKm([pkg.dep.lat, pkg.dep.lon], b);
  return {
    ...est, mode: 'gps', pos, heading: gps.heading != null && !Number.isNaN(gps.heading) ? gps.heading : bearing(pos, b),
    frac: Math.max(0, Math.min(1, 1 - leftKm / total)), leftKm, leftMin, landAt: now + leftMin * MIN, kmh, altM: gps.alt, errMin: 0, errKm: (gps.accuracy || 0) / 1000
  };
}

// --- איפה זה: מדינה מתחת למטוס, או ים ---
function inRing([x, y], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

const SEAS = [
  // [שם בעברית, באנגלית, דרום, צפון, מערב, מזרח]
  ['הים השחור', 'the Black Sea', 40.8, 46.8, 27.4, 41.8],
  ['הים הכספי', 'the Caspian Sea', 36.5, 47.2, 46.5, 54.8],
  ['ים סוף', 'the Red Sea', 12.5, 30, 32.2, 43.6],
  ['המפרץ הפרסי', 'the Persian Gulf', 23.5, 30.5, 47.5, 57],
  ['הים התיכון', 'the Mediterranean', 30, 46.2, -5.6, 36.3],
  ['הים הצפוני', 'the North Sea', 51, 61, -4, 9],
  ['הים הבלטי', 'the Baltic Sea', 53.5, 66, 9.5, 30.5],
  ['מפרץ ביסקאיה', 'the Bay of Biscay', 43.3, 48.5, -10, -1],
  ['האוקיינוס האטלנטי', 'the Atlantic', -60, 70, -80, -5],
  ['הים הערבי', 'the Arabian Sea', 0, 25, 51, 77],
  ['מפרץ בנגל', 'the Bay of Bengal', 5, 23, 80, 95],
  ['ים סין הדרומי', 'the South China Sea', 0, 23, 105, 121],
  ['האוקיינוס ההודי', 'the Indian Ocean', -60, 0, 20, 120],
  ['האוקיינוס השקט', 'the Pacific', -60, 66, 120, 180],
  ['האוקיינוס השקט', 'the Pacific', -60, 66, -180, -80]
];

export function whereIs([lat, lon], world, lang = 'he') {
  for (const c of world?.countries || []) {
    for (const poly of c.p) {
      if (inRing([lon, lat], poly[0]) && !poly.slice(1).some((hole) => inRing([lon, lat], hole))) {
        return { kind: 'land', name: lang === 'he' ? c.he : c.en, a2: c.a2 };
      }
    }
  }
  const sea = SEAS.find(([, , s, n, w, e]) => lat >= s && lat <= n && lon >= w && lon <= e);
  return { kind: 'sea', name: sea ? (lang === 'he' ? sea[0] : sea[1]) : null };
}

// --- חבילת הטיסה: מה נשמר בטלפון כשהטיסה נפתחת עם אינטרנט ---
// f: אובייקט הטיסה של האפליקציה. depAt/arrAt: הזמנים (מספרים) כפי שהאפליקציה כבר חישבה.
// כשהזמנים מ-FR24 (by: 'fr24') הם זמני המראה ונגיעה אמיתיים; אחרת אלה זמני שער, ומוסיפים נסיעה למסלול
export function makePackage(f, { depAt, arrAt, depName, arrName }, now = Date.now()) {
  const A = AIRPORTS[f.departure?.iata], B = AIRPORTS[f.arrival?.iata];
  if (!A || !B || !depAt || !arrAt) return null;
  const fr24 = (x) => x?.by === 'fr24';
  return {
    v: 1, savedAt: now, flight: f.flight, date: f.date || null, airline: f.airline || null, airlineIata: f.airlineIata || null,
    aircraft: f.aircraft?.type || null,
    dep: { iata: f.departure.iata, name: depName || f.departure.iata, tz: f.departure.timezone, lat: A[0], lon: A[1], at: depAt, airborneAt: fr24(f.departure) && f.departure.actual ? depAt : null },
    arr: { iata: f.arrival.iata, name: arrName || f.arrival.iata, tz: f.arrival.timezone, lat: B[0], lon: B[1], at: arrAt, touchdownAt: fr24(f.arrival) ? arrAt : null, landedAt: null }
  };
}

// האם עכשיו רלוונטי להציג את מצב הטיסה בלי אינטרנט (שעה לפני ההמראה ועד שעה אחרי הנחיתה)
export const packageActive = (pkg, now) => !!pkg && now > pkg.dep.at - 60 * MIN && now < pkg.arr.at + 60 * MIN;
