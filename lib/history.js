import { redisPipeline, sharedCacheEnabled } from './cache';
import { localToInstant } from './time';

// היסטוריית עיכובים: לכל טיסה, לכל תאריך, כמה דקות איחור (או C לביטול). נבנית מהלוח שמתעדכן ממילא
const TZ = 'Asia/Jerusalem';
const KEEP = 400 * 86400;

export function historyEntries(rows, now = Date.now()) {
  const out = [];
  for (const r of rows || []) {
    if (!r.stol || !r.op || !r.no) continue;
    const s = localToInstant(r.stol, TZ);
    if (!s || s > now || now - s > 36 * 3600e3) continue;
    const cancelled = /CANCEL/.test(r.st);
    const done = (r.dir === 'D' && /DEPARTED/.test(r.st)) || (r.dir === 'A' && /LANDED/.test(r.st));
    if (!cancelled && !done) continue;
    const p = localToInstant(r.ptol || r.stol, TZ);
    out.push({ code: `${r.op}${r.no}`, date: r.stol.slice(0, 10), v: cancelled ? 'C' : String(Math.round((p - s) / 60000)) });
  }
  return out;
}

// נשמר לכל היותר פעם בחצי שעה (נעילה ב-Redis). מפתח אחד לכל יום עם כל הטיסות בפקודת HSET אחת,
// כי Upstash סופר פקודות (500 אלף בחודש בחינם), לא שדות: בערך 5 פקודות בכל שמירה
export async function recordHistory(rows, now = Date.now()) {
  if (!sharedCacheEnabled) return 0;
  const [lock] = await redisPipeline([['SET', 'hist:tick', '1', 'NX', 'EX', 1800]]);
  if (lock !== 'OK') return 0;
  const entries = historyEntries(rows, now);
  if (!entries.length) return 0;
  const byDay = {};
  for (const e of entries) (byDay[e.date] ||= []).push(e.code, e.v);
  const cmds = [];
  for (const [d, kv] of Object.entries(byDay)) cmds.push(['HSET', `hist:d:${d}`, ...kv], ['EXPIRE', `hist:d:${d}`, KEEP]);
  await redisPipeline(cmds);
  return entries.length;
}

// סיכום להצגה: מתוך הטיסות שנשמרו
export function delaySummary(hash) {
  const vals = Object.entries(hash || {}).sort((a, b) => (a[0] < b[0] ? 1 : -1)).slice(0, 30).map(([, v]) => v);
  const flown = vals.filter((v) => v !== 'C').map(Number);
  const late = flown.filter((m) => m > 15);
  return {
    count: vals.length,
    cancelled: vals.length - flown.length,
    late: late.length,
    avgLate: late.length ? Math.round(late.reduce((a, b) => a + b, 0) / late.length) : 0
  };
}
