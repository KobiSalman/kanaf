import { createHash } from 'node:crypto';

// היום בשעון ישראל, YYYY-MM-DD
export function statsDay(at = Date.now()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(new Date(at));
}

// המפתח לעמוד הנתונים לא נשמר בקוד (ה-repository ציבורי), רק ה-hash שלו
const KEY_HASH = '42f7016a0443f7908989094a01a95ecddbab85ef07ae64dbaeb674472d981628';
export function statsKeyOk(k) {
  return typeof k === 'string' && k.length >= 10 && createHash('sha256').update(k).digest('hex') === KEY_HASH;
}

export function lastDays(n, at = Date.now()) {
  return Array.from({ length: n }, (_, i) => statsDay(at - i * 86400000));
}
