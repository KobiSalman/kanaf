// "המטוס שלך בדרך?": איזו נחיתה בנתב״ג מביאה ככל הנראה את המטוס של ההמראה שלך.
// רוב חברות התעופה הזרות מפעילות טיסות הלוך-חזור: המטוס שנוחת מגטוויק ב-20:30
// הוא בדרך כלל זה שממריא בחזרה לגטוויק ב-21:25. לכן מחפשים בלוח של נתב״ג נחיתה
// של אותה חברה, מאותו שדה, זמן קצר לפני ההמראה. אם היא מאחרת, גם ההמראה כנראה תאחר.
// זו הערכה: חברת התעופה יכולה להחליף מטוס, ואצל חברות שהמטוסים שלהן חונים בנתב״ג
// (למשל בטיסה הראשונה של הבוקר) אין נחיתה מתאימה בכלל.
import { localToInstant } from './time';

const MIN = 60e3;
export const TURN_MIN = 45; // זמן הכנה של המטוס בין נחיתה להמראה
const GAP_MIN = 30; // פחות מזה בין הנחיתה המתוכננת להמראה: כנראה לא אותו מטוס
// יותר מזה: כנראה לא אותו מטוס. בקווים ארוכים (ניו יורק, בנגקוק) המטוס נשאר בנתב״ג כמה שעות
// בין הנחיתה להמראה חזרה, אז שם הטווח ארוך יותר
const GAP_MAX = 5 * 60;
const GAP_MAX_LONG = 8 * 60;

// טיסות פנים (רמון, חיפה): ארקיע וישראייר מפעילות כמה מטוסים בהלוך-חזור לאורך היום,
// ואי אפשר לדעת מהלוח איזה מטוס יטוס. שם לא מנחשים
const DOMESTIC = new Set(['ETM', 'VDA', 'HFA', 'ETH']);

const at = (s) => localToInstant(s, 'Asia/Jerusalem');
const key = (r) => `${r.dir}|${r.loc}|${r.stol}`;

// טיסות בשיתוף קוד מופיעות בלוח כמה פעמים: מקבצים לפי כיוון, שדה ושעה מתוכננת
function groups(rows) {
  const m = new Map();
  for (const r of rows) {
    if (!r.loc || !r.stol) continue;
    const k = key(r);
    if (!m.has(k)) m.set(k, { dir: r.dir, loc: r.loc, stol: r.stol, ptol: r.ptol || r.stol, st: r.st || '', city: r.city, cityEn: r.cityEn, ops: new Set(), rows: [] });
    const g = m.get(k);
    g.ops.add(r.op);
    g.rows.push(r);
  }
  return [...m.values()];
}

const shares = (a, b) => [...a.ops].some((o) => b.ops.has(o));
const cancelled = (g) => /CANCEL/.test(g.st);

// dep: { op, no, loc, stol } של ההמראה. מחזיר את הנחיתה המתאימה, או null
export function findInbound(rows, dep, { longHaul = false } = {}) {
  const maxGap = (longHaul ? GAP_MAX_LONG : GAP_MAX) * MIN;
  if (!rows?.length || !dep?.loc || !dep?.stol || DOMESTIC.has(dep.loc)) return null;
  const all = groups(rows);
  const mine = all.find((g) => g.dir === 'D' && g.loc === dep.loc && g.stol === dep.stol && g.rows.some((r) => r.op === dep.op && String(r.no) === String(dep.no)));
  if (!mine) return null;
  // כל ההמראות והנחיתות של אותה חברה לאותו שדה, לפי הסדר. כל נחיתה משויכת להמראה אחת בלבד:
  // לכל המראה (מהמוקדמת) הנחיתה המאוחרת ביותר שעוד פנויה ובטווח הזמנים
  const deps = all.filter((g) => g.dir === 'D' && g.loc === mine.loc && shares(g, mine) && !cancelled(g)).sort((a, b) => at(a.stol) - at(b.stol));
  const arrs = all.filter((g) => g.dir === 'A' && g.loc === mine.loc && shares(g, mine)).sort((a, b) => at(a.stol) - at(b.stol));
  const used = new Set();
  for (const d of deps) {
    const t = at(d.stol);
    const pick = [...arrs].reverse().find((a) => !used.has(a) && t - at(a.stol) >= GAP_MIN * MIN && t - at(a.stol) <= maxGap);
    if (pick) used.add(pick);
    if (d === mine) return pick || null;
  }
  return null;
}

// מה זה אומר על ההמראה: מתי המטוס יהיה מוכן, והאם צפוי עיכוב
export function rotationOf(rows, dep, icaoOf = () => null, opts = {}) {
  const a = findInbound(rows, dep, opts);
  if (!a) return null;
  const r = a.rows.find((x) => x.op === dep.op) || a.rows[0];
  const landed = a.st === 'LANDED';
  const status = cancelled(a) ? 'cancelled' : landed ? 'landed' : a.st === 'LANDING' ? 'landing' : 'coming';
  const est = at(a.ptol);
  const ready = est + TURN_MIN * MIN;
  const depAt = at(dep.stol);
  const late = Math.max(0, Math.round((ready - depAt) / MIN));
  return {
    flight: `${r.op}${r.no}`,
    callsign: icaoOf(r.op) ? `${icaoOf(r.op)}${r.no}` : null,
    from: a.loc, city: a.city, cityEn: a.cityEn ? String(a.cityEn) : null,
    scheduled: a.stol, estimated: a.ptol, status,
    lateMin: Math.max(0, Math.round((est - at(a.stol)) / MIN)),
    earlyMin: Math.max(0, Math.round((at(a.stol) - est) / MIN)),
    // בכמה דקות ההמראה עלולה להתעכב (0 = בזמן), לפי הנחיתה ועוד זמן ההכנה
    expectedDelayMin: status === 'cancelled' ? null : late < 5 ? 0 : Math.max(5, Math.round(late / 5) * 5)
  };
}
