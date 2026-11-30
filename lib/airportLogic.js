// חישובי שדה התעופה, בלי תצוגה: עומס, מתי להיות בשדה, מתי הנוסע יוצא
import { heT } from './i18n';

const HOUR = 3600e3, MIN = 60e3;
export const floor15 = (ms) => Math.floor(ms / (15 * MIN)) * 15 * MIN;
export const ceil5 = (ms) => Math.ceil(ms / (5 * MIN)) * 5 * MIN;

const bucket = (crowd, t) => crowd?.hours?.find((h) => t >= h.t && t < h.t + HOUR);

// עומס בצ׳ק-אין בשעה מסוימת: לפי הטיסות שממריאות כשלוש שעות אחר כך (2 עד 4 שעות, עם משקל)
export function checkinLoad(crowd, t) {
  if (!crowd) return null;
  const d = (h) => bucket(crowd, t + h * HOUR)?.dep ?? null;
  const [a, b, c] = [d(2), d(3), d(4)];
  if (b == null) return null;
  return ((a ?? b) * 0.5 + b + (c ?? b) * 0.5) / 2;
}

// כמה מטוסים נוחתים בסביבת שעת הנחיתה (שעה לפני ושעה אחרי, עם משקל)
export function arrivalLoad(crowd, t) {
  if (!crowd) return null;
  const n = (h) => bucket(crowd, t + h * HOUR)?.arr ?? null;
  const [a, b, c] = [n(-1), n(0), n(1)];
  if (b == null) return null;
  return ((a ?? b) * 0.5 + b + (c ?? b) * 0.5) / 2;
}

export function levelOf(n, t = heT) {
  if (n == null) return null;
  if (n >= 12) return { key: 'high', text: t('עמוס'), color: '#B4471F', bg: '#FFD9D2' };
  if (n >= 7) return { key: 'mid', text: t('בינוני'), color: '#7A5A00', bg: '#FFF3C4' };
  return { key: 'low', text: t('רגוע'), color: '#0B5A33', bg: '#C8F5DC' };
}


// טיסה שממריאה: 3 שעות לפני (לאילת שעתיים), ועוד חצי שעה כשצפוי עומס בצ׳ק-אין. מעוגל לרבע שעה
export function leaveTarget(f, dep, crowd) {
  // 3 שעות לפני (לאילת שעתיים), ועוד חצי שעה כשצפוי עומס בצ׳ק-אין
  const domestic = f.arrival.iata === 'ETM' || f.arrival.iata === 'EIL';
  const raw = dep - (domestic ? 2 : 3) * HOUR;
  const extra = !domestic && levelOf(checkinLoad(crowd, raw))?.key === 'high' ? 30 : 0;
  return floor15(raw - extra * MIN);
}

// טיסה שנוחתת: הנוסע יוצא כ-30 דקות אחרי הנחיתה, ועוד 10 או 20 דקות כשהרבה מטוסים נוחתים יחד
export function pickupTarget(land, crowd) {
  // יציאה מהטרמינל: ירידה מהמטוס, ביקורת גבולות ומזוודות. כ-30 דקות, יותר כשהרבה מטוסים נוחתים יחד
  const lv = levelOf(arrivalLoad(crowd, land));
  const add = lv?.key === 'high' ? 20 : lv?.key === 'mid' ? 10 : 0;
  return ceil5(land + (30 + add) * MIN);
}

// ---------- זמן משוער בשדה: צ׳ק-אין, בידוק כבודת יד וביקורת דרכונים ----------
// אין מקור רשמי לזמני התורים בנתב״ג, אז זו הערכה: כמה טיסות ממריאות מאותו טרמינל
// כשעתיים עד ארבע שעות אחרי שהנוסע מגיע (אז הנוסעים שלהן עומדים איתו בתור),
// ביחס למה שנחשב "עמוס" באותו טרמינל. טרמינל 1 קטן יותר, אז בו פחות טיסות כבר נחשבות עומס.
// זמני המינימום לכל תחנה, גם כשאין תור בכלל: צ׳ק-אין או מעבר עם עגלה כ-5 דקות,
// בידוק כבודת יד לפחות 8 דקות (ועד כחצי שעה בשעות הכי עמוסות), ביקורת דרכונים לרוב כ-5 דקות
export const TERM_BUSY = { 1: 6, 3: 14 };
const ALL_BUSY = 18;
// מינימום לכל תחנה, גם כשאין תור (לפי קובי, מהניסיון בנתב״ג): צ׳ק-אין עם מזוודה 20, רק תיק יד 10, בידוק 10
export const STAGE_MIN = { checkin: 20, wlane: 10, security: 10, passport: 4 };

export function terminalLoad(crowd, t, term) {
  if (!crowd) return null;
  const key = term && TERM_BUSY[term] ? String(term) : null;
  const d = (h) => {
    const b = bucket(crowd, t + h * HOUR);
    if (!b) return null;
    return key ? (b.term?.[key] ?? 0) : b.dep;
  };
  const [a, b, c] = [d(2), d(3), d(4)];
  if (b == null) return null;
  return ((a ?? b) * 0.5 + b + (c ?? b) * 0.5) / 2;
}

// טווח סביב ההערכה: עד 20 דקות בדקות שלמות, מעל זה בקפיצות של 5
const nice = (m, dir) => (m < 20 ? (dir < 0 ? Math.floor(m) : Math.ceil(m)) : (dir < 0 ? Math.floor(m / 5) * 5 : Math.ceil(m / 5) * 5));
const span = (m, min, spread = 0.15) => {
  const lo = Math.max(min, nice(m * (1 - spread), -1));
  return [lo, Math.max(lo + 2, nice(m * (1 + spread), 1))];
};

// מחזיר טווחים בדקות: { checkin, security, passport (או null), total, ratio, flights, term }
// bags: false = רק תיק יד, דרך מסלול W (בלי דלפק הצ׳ק-אין). התור שם קצר בהרבה
export function queueEstimate(crowd, t, { term, domestic = false, bags = true } = {}) {
  const n = terminalLoad(crowd, t, term);
  if (n == null) return null;
  const busy = TERM_BUSY[term] || ALL_BUSY;
  const ratio = n / busy; // 1 = עמוס רגיל
  const first = bags ? Math.min(50, STAGE_MIN.checkin + 16 * ratio) : Math.min(22, STAGE_MIN.wlane + 6 * ratio);
  const mids = { checkin: first, security: Math.min(40, STAGE_MIN.security + 18 * ratio), passport: STAGE_MIN.passport + 1 + 3 * ratio };
  const checkin = span(mids.checkin, bags ? STAGE_MIN.checkin : STAGE_MIN.wlane);
  // בידוק כבודת יד: 10 דקות כשאין תור, כ-28 בעומס רגיל, ועד כ-40 עד 45 בשעות הכי עמוסות
  const security = span(mids.security, STAGE_MIN.security);
  // טיסה פנימית (אילת): אין ביקורת דרכונים
  const passport = domestic ? null : span(mids.passport, STAGE_MIN.passport);
  // הסך הכול: סביב סכום ההערכות (חיבור של כל הקצוות העליונים היה נותן טווח רחב מדי)
  const sum = mids.checkin + mids.security + (domestic ? 0 : mids.passport);
  const floor = (bags ? STAGE_MIN.checkin : STAGE_MIN.wlane) + STAGE_MIN.security + (domestic ? 0 : STAGE_MIN.passport);
  const total = span(sum, floor);
  return { checkin, security, passport, total, ratio, bags, flights: Math.round(n), term: term && TERM_BUSY[term] ? String(term) : null };
}
