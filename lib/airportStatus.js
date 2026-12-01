// "מצב השדה עכשיו": מה קורה בנתב״ג היום ומחר, מתוך הלוח, ומה השתנה אצל חברות התעופה
import { localToInstant, toLocal } from './time';

const H = 3600e3, DAY = 24 * H;
const TZ = 'Asia/Jerusalem';
const ilDate = (ms) => toLocal(ms, TZ).slice(0, 10);
const GONE = /DEPARTED|LANDED|FINAL/;

// rows: הלוח המלא (slimRow). שיתופי קוד (אותה שעה, אותו יעד, אותו כיוון) נספרים כטיסה אחת
export function boardSummary(rows, now = Date.now()) {
  const today = ilDate(now), tomorrow = ilDate(now + DAY);
  const groups = new Map();
  for (const r of rows) {
    const key = `${r.dir}|${r.ptol}|${r.loc}`;
    const g = groups.get(key);
    const flight = `${r.op}${r.no}`;
    if (g) { g.codes.push(flight); continue; }
    groups.set(key, { ...r, flight, codes: [flight], t: localToInstant(r.ptol || r.stol, TZ) });
  }
  // המספר הנמוך הוא בדרך כלל המפעיל (LY328 ולא AF7074)
  const num = (c) => parseInt(c.replace(/^[A-Z0-9]{2}/, ''), 10) || 9999;
  const list = [...groups.values()].map((g) => {
    const codes = [...g.codes].sort((a, b) => num(a) - num(b));
    return { ...g, flight: codes[0], op: codes[0].slice(0, 2), also: codes.slice(1) };
  });

  const days = list.filter((g) => [today, tomorrow].includes((g.stol || '').slice(0, 10)));
  const cancelled = days.filter((g) => /CANCEL/.test(g.st)).sort((a, b) => a.t - b.t)
    .map((g) => ({ flight: g.flight, also: g.also, dir: g.dir, loc: g.loc, city: g.city, cityEn: g.cityEn, stol: g.stol }));

  // עיכובים והמראות בזמן: רק טיסות של 24 השעות הקרובות שעוד לא יצאו או נחתו
  const next = list.filter((g) => g.t && g.t > now - H && g.t < now + DAY && !GONE.test(g.st || ''));
  const delayed = next.filter((g) => /DELAY/.test(g.st)).length;
  const deps = next.filter((g) => g.dir === 'D' && !/CANCEL/.test(g.st));
  const late = deps.filter((g) => /DELAY/.test(g.st) || (g.ptol && g.stol && localToInstant(g.ptol, TZ) - localToInstant(g.stol, TZ) >= 15 * 60e3)).length;
  const onTime = deps.length >= 10 ? Math.round(((deps.length - late) / deps.length) * 100) : null;
  return { cancelled, delayed, onTime, departures: deps.length };
}

// מה השתנה אצל חברות התעופה: חזרו בשבוע האחרון, חוזרות בשבועיים הקרובים, ומי עדיין לא טסה.
// status: data/airlines-status.json. אם יש בו changes (רשומות שהסוכן השבועי מוסיף), הן קודמות
export function airlineChanges(status, now = Date.now()) {
  const today = ilDate(now), weekAgo = ilDate(now - 7 * DAY), soon = ilDate(now + 14 * DAY);
  const uniq = [];
  for (const a of status.airlines) if (!uniq.some((b) => b.name === a.name)) uniq.push(a);
  const out = [];
  for (const c of status.changes || []) {
    if (c.date >= weekAgo && c.date <= today) {
      const a = uniq.find((x) => x.iata === c.iata);
      if (a) out.push({ kind: c.kind, iata: a.iata, name: a.name, date: c.date, dest: c.dest || null });
    }
  }
  for (const a of uniq) {
    if (out.some((x) => x.iata === a.iata)) continue;
    if (a.status === 'returning' && a.date && a.date >= weekAgo && a.date <= today) out.push({ kind: 'resumed', iata: a.iata, name: a.name, date: a.date });
    else if (a.status === 'returning' && a.date && a.date > today && a.date <= soon) out.push({ kind: 'returning', iata: a.iata, name: a.name, date: a.date });
  }
  const order = { resumed: 0, suspended: 1, returning: 2 };
  out.sort((x, y) => (order[x.kind] ?? 3) - (order[y.kind] ?? 3) || (x.kind === 'returning' ? x.date.localeCompare(y.date) : y.date.localeCompare(x.date)));
  const stillOff = uniq.filter((a) => a.status === 'suspended' && !out.some((x) => x.iata === a.iata)).map((a) => ({ iata: a.iata, name: a.name }));
  return { list: out, stillOff };
}
