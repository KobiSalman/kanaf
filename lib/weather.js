// מזג האוויר בנחיתה: תחזית לפי שעה מהמכון המטאורולוגי של נורווגיה (MET Norway, api.met.no).
// חינמי, גם לשימוש מסחרי, בתנאי שמציינים את המקור ושולחים User-Agent מזהה.
// התחזית מגיעה לכ-9 ימים קדימה: שעתית ביומיים-שלושה הראשונים, ואחר כך כל 6 שעות.
import { cachedFetch } from './cache';

const UA = 'kanaf/1.0 (+https://kanaf-seven.vercel.app; github.com/KobiSalman/kanaf)';

export async function forecastAt(lat, lon) {
  // הקואורדינטות מעוגלות ל-2 ספרות, כפי ש-MET מבקשים, וכך כל הטיסות לאותו שדה חולקות תחזית אחת
  const la = lat.toFixed(2), lo = lon.toFixed(2);
  const r = await cachedFetch(`wx:${la},${lo}`, { freshMs: 60 * 60e3, keepSeconds: 12 * 3600, source: 'metno' }, async () => {
    const res = await fetch(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${la}&lon=${lo}`, { cache: 'no-store', headers: { 'User-Agent': UA, Accept: 'application/json' } });
    if (!res.ok) throw new Error(`metno ${res.status}`);
    const body = await res.json();
    // רק מה שצריך, כדי לשמור את המטמון קטן
    return (body?.properties?.timeseries || []).map((x) => {
      const d = x.data || {}, i = d.instant?.details || {};
      const next = d.next_1_hours || d.next_6_hours || d.next_12_hours || {};
      return {
        t: Date.parse(x.time),
        temp: i.air_temperature,
        wind: i.wind_speed,
        cloud: i.cloud_area_fraction,
        hum: i.relative_humidity,
        sym: next.summary?.symbol_code || null,
        rain: next.details?.precipitation_amount ?? null,
        span: d.next_1_hours ? 1 : d.next_6_hours ? 6 : 12
      };
    });
  });
  return r.value;
}

// הנקודה בתחזית הכי קרובה לרגע הנחיתה. null אם הנחיתה רחוקה מדי (אחרי סוף התחזית)
export function pickAt(rows, at) {
  if (!rows?.length || !at) return null;
  const last = rows[rows.length - 1].t;
  if (at > last + 3 * 3600e3) return { tooFar: true, from: at - (last - rows[0].t) };
  let best = rows[0];
  for (const r of rows) if (Math.abs(r.t - at) < Math.abs(best.t - at)) best = r;
  // אם אין סמל לנקודה הזו (בסוף התחזית), לוקחים את הסמל מהנקודה הקודמת שיש לה
  if (!best.sym) { const prev = rows.filter((r) => r.t <= best.t && r.sym).pop(); if (prev) best = { ...best, sym: prev.sym, rain: prev.rain, span: prev.span }; }
  return {
    at: best.t,
    temp: best.temp,
    // תחושה: רוח מקררת מתחת ל-10 מעלות (נוסחת wind chill), בקמ״ש
    feels: feelsLike(best.temp, best.wind),
    windKmh: best.wind != null ? Math.round(best.wind * 3.6) : null,
    sym: best.sym,
    rain: best.rain,
    span: best.span,
    hourly: best.span === 1
  };
}

export function feelsLike(temp, windMs) {
  if (temp == null) return null;
  const v = (windMs || 0) * 3.6;
  if (temp > 10 || v < 5) return Math.round(temp);
  return Math.round(13.12 + 0.6215 * temp - 11.37 * v ** 0.16 + 0.3965 * temp * v ** 0.16);
}
