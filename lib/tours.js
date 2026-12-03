// סיורים ביעד: מתוך data/tours.json (הסוכן השבועי ממלא אותו, כל סיור עם קישור למקור).
// לכל סיור יש לוח זמנים קבוע (ימים בשבוע ושעה, בשעון המקומי של העיר), ומכאן מחשבים את 3 הימים הקרובים.
import { localToInstant, toLocal } from './time';

const DAY = 864e5;

export function cityTours(data, iata) {
  return (data?.cities || []).find((c) => (c.airports || []).includes(iata)) || null;
}

// מתי הסיורים מתקיימים בין from (מספר) ל-from + days ימים. days: 0 = ראשון ... 6 = שבת
export function upcomingTours(city, from, days = 3) {
  if (!city?.tz) return [];
  const startDay = toLocal(from, city.tz).slice(0, 10);
  const out = [];
  for (let d = 0; d < days; d++) {
    const day = toLocal(Date.parse(`${startDay}T12:00:00Z`) + d * DAY, 'UTC').slice(0, 10);
    const dow = new Date(`${day}T12:00:00Z`).getUTCDay();
    for (const t of city.tours || []) {
      for (const s of t.schedule || []) {
        const ok = s.days === 'daily' || (Array.isArray(s.days) && s.days.includes(dow));
        if (!ok || !/^\d{2}:\d{2}$/.test(s.time || '')) continue;
        const at = localToInstant(`${day}T${s.time}:00`, city.tz);
        if (at < from - 30 * 60e3) continue; // סיור שכבר התחיל לפני יותר מחצי שעה
        out.push({ ...t, day, time: s.time, at });
      }
    }
  }
  // בעברית קודם, ואז לפי שעה
  return out.sort((a, b) => a.at - b.at || (b.lang.includes('he') - a.lang.includes('he')));
}
