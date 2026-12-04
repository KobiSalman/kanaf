// "מצב השדה עכשיו": מה קורה בנתב״ג היום ומחר, מתוך הלוח, ומה השתנה אצל חברות התעופה
import { localToInstant, toLocal } from './time';

const H = 3600e3, DAY = 24 * H;
const TZ = 'Asia/Jerusalem';
const ilDate = (ms) => toLocal(ms, TZ).slice(0, 10);
const GONE = /DEPARTED|LANDED|FINAL/;

// שיתופי קוד (אותה שעה, אותו יעד, אותו כיוון) הם טיסה אחת. המספר הנמוך הוא בדרך כלל המפעיל (LY328 ולא AF7074)
export function groupBoard(rows) {
  const groups = new Map();
  for (const r of rows) {
    const key = `${r.dir}|${r.ptol}|${r.loc}`;
    const g = groups.get(key);
    const flight = `${r.op}${r.no}`;
    if (g) { g.codes.push(flight); continue; }
    groups.set(key, { ...r, flight, codes: [flight], t: localToInstant(r.ptol || r.stol, TZ) });
  }
  const num = (c) => parseInt(c.replace(/^[A-Z0-9]{2}/, ''), 10) || 9999;
  return [...groups.values()].map((g) => {
    const codes = [...g.codes].sort((a, b) => num(a) - num(b));
    return { ...g, flight: codes[0], op: codes[0].slice(0, 2), also: codes.slice(1) };
  });
}

// rows: הלוח המלא (slimRow)
export function boardSummary(rows, now = Date.now()) {
  const today = ilDate(now), tomorrow = ilDate(now + DAY);
  const list = groupBoard(rows);

  const days = list.filter((g) => [today, tomorrow].includes((g.stol || '').slice(0, 10)));
  const cancelled = days.filter((g) => /CANCEL/.test(g.st)).sort((a, b) => a.t - b.t)
    .map((g) => ({ flight: g.flight, also: g.also, dir: g.dir, loc: g.loc, city: g.city, cityEn: g.cityEn, stol: g.stol }));

  // טיסות של 24 השעות הקרובות שעוד לא יצאו או נחתו
  const next = list.filter((g) => g.t && g.t > now - H && g.t < now + DAY && !GONE.test(g.st || ''));
  // איחור טיפוסי (חציון) בהמראות של 12 השעות האחרונות. השעה בפועל בלוח היא שעת ההמראה,
  // ולכן היא כוללת גם 10–20 דקות של נסיעה מהשער למסלול. חציון ולא ממוצע, כדי שטיסה אחת של 3 שעות לא תעוות
  const lateMin = (g) => (g.ptol && g.stol ? (localToInstant(g.ptol, TZ) - localToInstant(g.stol, TZ)) / 60e3 : 0);
  const deps = list.filter((g) => g.dir === 'D' && /DEPARTED/.test(g.st || '') && g.t && g.t <= now && g.t > now - 12 * H);
  const sorted = deps.map(lateMin).sort((x, y) => x - y);
  const medianLate = sorted.length >= 8 ? Math.round(sorted.length % 2 ? sorted[(sorted.length - 1) / 2] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2) : null;
  // מתעכבות: טיסות שעוד לא יצאו, שהשעה המעודכנת שלהן מאוחרת ביותר מ-15 דקות מהמתוכנן (או שהלוח כותב "עיכוב")
  const delayed = next.filter((g) => /DELAY/.test(g.st || '') || lateMin(g) > 15).length;
  return { cancelled, delayed, medianLate, departures: deps.length };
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

// השורה הרצה: מה קרה בשדה בשעה האחרונה (המראות ונחיתות), וביטולים ועיכובים גדולים בשעות הקרובות
export function tickerItems(rows, now = Date.now(), max = 16) {
  const list = groupBoard(rows);
  const items = [];
  for (const g of list) {
    if (!g.t) continue;
    const ago = now - g.t;
    const late = g.stol && g.ptol ? (localToInstant(g.ptol, TZ) - localToInstant(g.stol, TZ)) / 60e3 : 0;
    let kind = null;
    if (/DEPARTED/.test(g.st) && ago >= 0 && ago <= H) kind = 'departed';
    else if (/LANDED/.test(g.st) && ago >= 0 && ago <= H) kind = 'landed';
    else if (/CANCEL/.test(g.st) && g.t > now - H && g.t < now + 6 * H) kind = 'cancelled';
    else if (!GONE.test(g.st || '') && late >= 30 && g.t > now && g.t < now + 4 * H) kind = 'delayed';
    if (kind) items.push({ kind, flight: g.flight, dir: g.dir, loc: g.loc, city: g.city, cityEn: g.cityEn, time: g.ptol.slice(11, 16), stol: g.stol, late: Math.round(late), t: g.t });
  }
  // קודם הכי חדש, וביטולים ועיכובים לפי מה שקרוב
  const rank = (i) => (i.kind === 'departed' || i.kind === 'landed' ? now - i.t : Math.abs(i.t - now));
  items.sort((a, b) => rank(a) - rank(b));
  return items.slice(0, max);
}

// טיסות לדוגמה למסך הראשון, למי שאין לו טיסה: אחת באוויר עכשיו, אחת מתעכבת, ואחת שנוחתת בקרוב
export function exampleFlights(rows, now = Date.now()) {
  const list = groupBoard(rows).filter((g) => g.t && g.stol);
  const lateMin = (g) => (g.ptol ? (localToInstant(g.ptol, TZ) - localToInstant(g.stol, TZ)) / 60e3 : 0);
  const pick = (arr, score) => arr.sort((a, b) => score(a) - score(b))[0];
  const out = [];
  const air = pick(list.filter((g) => g.dir === 'D' && /DEPARTED/.test(g.st) && now - g.t >= 10 * 60e3 && now - g.t <= 90 * 60e3), (g) => now - g.t); // הכי טרייה: בטוח עוד באוויר גם בטיסה קצרה
  if (air) out.push({ kind: 'air', g: air });
  const late = pick(list.filter((g) => g.dir === 'D' && !GONE.test(g.st) && !/CANCEL/.test(g.st) && lateMin(g) >= 20 && g.t > now && g.t < now + 5 * H), (g) => g.t);
  if (late) out.push({ kind: 'late', g: late });
  const soon = pick(list.filter((g) => g.dir === 'A' && !GONE.test(g.st) && !/CANCEL/.test(g.st) && g.t > now + 10 * 60e3 && g.t < now + 2 * H && !out.some((o) => o.g === g)), (g) => g.t);
  if (soon) out.push({ kind: 'soon', g: soon });
  // אם חסר משהו: הטיסה הבאה שממריאה
  if (out.length < 3) {
    const next = pick(list.filter((g) => g.dir === 'D' && !GONE.test(g.st) && !/CANCEL/.test(g.st) && g.t > now + 30 * 60e3 && !out.some((o) => o.g === g)), (g) => g.t);
    if (next) out.push({ kind: 'next', g: next });
  }
  return out.slice(0, 3).map(({ kind, g }) => ({ kind, flight: g.flight, dir: g.dir, city: g.city, cityEn: g.cityEn, time: (g.ptol || g.stol).slice(11, 16), stol: g.stol, late: Math.round(lateMin(g)) }));
}
