'use client';
import { useEffect, useState } from 'react';
import { destOf, plugInfo } from './Destination';
import { useT } from './i18n';

// צ'ק ליסט רגע לפני: דברים כלליים לכל טיסה, דברים לפי היעד (אישור כניסה, מתאם, מטבע), והטיפים של הטיסה עצמה
export function checklistItems(f, tips, tr) {
  const d = destOf(f, tr);
  const iso = d?.c?.iso;
  const items = [
    { id: 'passport', text: tr('דרכון בתוקף'), sub: tr('בהרבה מדינות דורשים שהדרכון יהיה בתוקף עוד 3 עד 6 חודשים אחרי החזרה.') }
  ];
  if (iso === 'gb') items.push({ id: 'eta-uk', text: tr('אישור כניסה (ETA) לבריטניה'), sub: tr('חובה לישראלים. כדאי להגיש לפחות 3 ימי עבודה לפני הטיסה.'), links: [['GOV.UK', 'https://www.gov.uk/eta']] });
  if (iso === 'us') items.push({ id: 'esta', text: tr('אישור כניסה (ESTA) לארה״ב'), sub: tr('חובה לישראלים בלי ויזה. כדאי להגיש לפחות 72 שעות לפני הטיסה.'), links: [['ESTA', 'https://esta.cbp.dhs.gov/']] });
  if (iso === 'ca') items.push({ id: 'eta-ca', text: tr('אישור כניסה (eTA) לקנדה'), sub: tr('חובה לטיסה לקנדה בלי ויזה.'), links: [['Canada.ca', 'https://www.canada.ca/en/immigration-refugees-citizenship/services/visit-canada/eta.html']] });
  items.push(
    { id: 'insurance', text: tr('ביטוח נסיעות לחו״ל'), sub: tr('כולל ביטוח רפואי. כדאי לבדוק גם מה כבר מכוסה דרך כרטיס האשראי.') },
    { id: 'esim', text: tr('חבילת גלישה (eSIM)'), sub: tr('קונים ומתקינים לפני הטיסה, ומפעילים בנחיתה.'), links: [['Airalo', 'https://www.airalo.com/'], ['Holafly', 'https://holafly.com/'], ['Saily', 'https://saily.com/']] },
    { id: 'checkin', text: tr('צ׳ק-אין אונליין וכרטיס עלייה בטלפון') },
    { id: 'powerbank', text: tr('מטען נייד רק בתיק היד'), sub: tr('אסור להכניס אותו למזוודה שנשלחת לבטן המטוס.') }
  );
  if (d?.c?.plugs) {
    const p = plugInfo(d.c.plugs, tr);
    if (!p.fits) items.push({ id: 'plug', text: tr('מתאם לשקע חשמל'), sub: p.text });
  }
  if (d?.c?.currency?.code && d.c.currency.code !== 'ILS') items.push({ id: 'cash', text: tr('קצת מזומן ב{currency}', { currency: d.c.currency.name }), sub: tr('לתחבורה ולטיפים, למקרה שלא מקבלים כרטיס.') });
  tips.forEach((t, i) => { const [a, ...b] = t.split(': '); items.push({ id: `tip${i}`, text: b.length ? a : t, sub: b.length ? b.join(': ') : null }); });
  return items;
}

export default function Checklist({ f, tips = [] }) {
  const tr = useT();
  const key = `kanaf:check:${f.flight}:${String(f.departure?.scheduled || '').slice(0, 10)}`;
  const [done, setDone] = useState({});
  const [open, setOpen] = useState(false);
  useEffect(() => {
    try { setDone(JSON.parse(localStorage.getItem(key) || '{}')); } catch { setDone({}); }
  }, [key]);
  const toggle = (id) => setDone((prev) => {
    const next = { ...prev, [id]: !prev[id] };
    try { localStorage.setItem(key, JSON.stringify(next)); } catch {}
    return next;
  });
  const items = checklistItems(f, tips, tr);
  const count = items.filter((x) => done[x.id]).length;
  return (
    <section className="card check-card">
      <button type="button" className="check-head" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="strong" style={{ fontSize: 17 }}><span aria-hidden="true">🎒 </span>{tr('צ׳ק ליסט רגע לפני')}</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className={`badge ${count === items.length ? 'good' : ''}`}>{count}/{items.length}</span>
          <span aria-hidden="true" className={`check-chev${open ? ' open' : ''}`}>⌄</span>
        </span>
      </button>
      {open && <ul className="check-list">
        {items.map((x) => (
          <li key={x.id} className={done[x.id] ? 'done' : ''}>
            <button type="button" className="check-box" role="checkbox" aria-checked={!!done[x.id]} aria-label={x.text} onClick={() => toggle(x.id)}>
              {done[x.id] ? '✓' : ''}
            </button>
            <div className="check-body">
              <span className="check-text" onClick={() => toggle(x.id)}>{x.text}</span>
              {x.sub && !done[x.id] && <span className="check-sub">{x.sub}</span>}
              {x.links && !done[x.id] && (
                <span className="check-links">
                  {x.links.map(([label, url]) => <a key={url} href={url} target="_blank" rel="noopener noreferrer">{label} ↗</a>)}
                </span>
              )}
            </div>
          </li>
        ))}
      </ul>}
    </section>
  );
}
