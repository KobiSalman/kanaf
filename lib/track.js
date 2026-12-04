'use client';
// ספירה פשוטה משלנו: מבקרים ביום, חוזרים, מי פתח טיסה ומאיפה הגיעו. בלי פרטים אישיים: מזהה אקראי בטלפון בלבד.
const OWN = /(^|\.)(kanafly\.com|kanaf-seven\.vercel\.app|localhost)$/;

function today() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(new Date());
}

function send(body) {
  try {
    const data = JSON.stringify(body);
    if (navigator.sendBeacon) navigator.sendBeacon('/api/t', new Blob([data], { type: 'application/json' }));
    else fetch('/api/t', { method: 'POST', body: data, keepalive: true, headers: { 'Content-Type': 'application/json' } });
  } catch {}
}

function ident() {
  let id = localStorage.getItem('kanaf:uid');
  if (!id) {
    id = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    localStorage.setItem('kanaf:uid', id);
    localStorage.setItem('kanaf:first', today());
  }
  return { id, first: localStorage.getItem('kanaf:first') || today() };
}

function source() {
  const q = new URLSearchParams(location.search);
  const utm = q.get('utm_source');
  if (utm) return utm.toLowerCase();
  try {
    const host = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, '') : '';
    if (!host || OWN.test(host)) return 'direct';
    return host.replace(/^(l|m|lm)\./, '');
  } catch { return 'direct'; }
}

export function trackVisit() {
  try {
    if (localStorage.getItem('kanaf:me') === '1') return;
    const d = today();
    if (localStorage.getItem('kanaf:seen') === d) return;
    localStorage.setItem('kanaf:seen', d);
    send({ k: 'visit', ...ident(), src: source() });
  } catch {}
}

export function trackFlight(flight) {
  try {
    if (localStorage.getItem('kanaf:me') === '1') return;
    const mark = `kanaf:t:${flight}`;
    if (sessionStorage.getItem(mark)) return;
    sessionStorage.setItem(mark, '1');
    send({ k: 'flight', ...ident() });
  } catch {}
}
