// קובץ יומן (.ics) לטיסה, עם שלוש תזכורות שמחזירות לכנף בזמנים הנכונים

const stamp = (ms) => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const esc = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

// שורות ארוכות מקופלות לפי בתים (75), בלי לחתוך תו עברי באמצע
export function fold(line) {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const out = []; let cur = ''; let len = 0;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    if (len + b > (out.length ? 74 : 75)) { out.push(cur); cur = ''; len = 0; }
    cur += ch; len += b;
  }
  out.push(cur);
  return out.join('\r\n ');
}

export function buildIcs({ flight, depAt, arrAt, fromName, toName, url, alarms, title, now = Date.now() }) {
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kanaf//kanafly.com//HE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${flight}-${stamp(depAt)}@kanafly.com`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${stamp(depAt)}`,
    `DTEND:${stamp(arrAt && arrAt > depAt ? arrAt : depAt + 3600e3)}`,
    `SUMMARY:${esc(title)}`,
    `LOCATION:${esc(fromName)}`,
    `DESCRIPTION:${esc(`${fromName} → ${toName}\n${url}`)}`,
    `URL:${url}`
  ];
  for (const a of alarms) {
    if (depAt - a.before <= now) continue; // תזכורת שכבר עברה לא נכנסת
    lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `TRIGGER:-PT${Math.round(a.before / 60000)}M`, `DESCRIPTION:${esc(`${a.text}\n${url}`)}`, 'END:VALARM');
  }
  lines.push('END:VEVENT', 'END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
