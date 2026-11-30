'use client';

import { Fragment, useEffect, useState } from 'react';
import { useT, apiUrl } from './i18n';
import AirlineLogo from './AirlineLogo';
import STATUS from '../data/airlines-status.json';
import { googleFlightsUrl } from '../lib/alternatives';

const ISRAELI = new Set(STATUS.airlines.filter((a) => a.israeli).map((a) => a.iata));

// האייקון של "בוטלה, יש חלופות": מטוס עם חץ שמתפצל לדרך אחרת
export function AltIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ flex: 'none' }}>
      <path d="M3 17h6c2 0 3-1 4-3l2-4c1-2 2-3 4-3h2" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M18 4l3 3-3 3" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M3 7h5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeDasharray="1 3" />
      <path d="M16 15l2 2-2 2M13 17h5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function dayLabel(day, now, tr) {
  const jlm = (ms) => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'Asia/Jerusalem' });
  const name = new Date(Date.parse(`${day}T12:00:00Z`)).toLocaleDateString(tr.locale, { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'numeric' });
  const rel = day === jlm(now) ? tr('היום') : day === jlm(now + 864e5) ? tr('מחר') : null;
  return rel ? `${rel} · ${name}` : name;
}

const nis = (n, tr) => `₪${Math.round(n).toLocaleString(tr.locale)}`;

function AltRow({ g, onPick, highlight }) {
  const tr = useT();
  return (
    <button type="button" className={`alt-row${highlight ? ' hl' : ''}`} onClick={() => onPick(g.flight, g.stol.slice(0, 10))}>
      <span className="alt-time">
        <span className={g.ptol !== g.stol ? 'was' : ''}>{g.stol.slice(11, 16)}</span>
        {g.ptol !== g.stol && <span className="now">{g.ptol.slice(11, 16)}</span>}
      </span>
      <span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
        <AirlineLogo iata={g.op} name={g.opName} size={24} />
        <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <span className="strong" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            <bdi>{g.flight}</bdi> · {g.opName}
          </span>
          <span className="muted small">
            {g.otherAirport ? tr('שדה אחר: {city} ({iata})', { city: g.city, iata: g.loc }) : `${g.city} (${g.loc})`}
            {g.also.length > 0 && <> · {tr('גם {flights}', { flights: g.also.map((x) => x.flight).join(', ') })}</>}
          </span>
        </span>
      </span>
      <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
        {g.sameAirline && <span className="badge good" style={{ fontSize: 11 }}>{tr('אותה חברה')}</span>}
        {/DELAY/.test(g.st) && <span className="badge warn" style={{ fontSize: 11 }}>{g.stHe || g.st}</span>}
      </span>
    </button>
  );
}

// כרטיס "הטיסה בוטלה": מה עושים עכשיו, טיסות חלופיות מהלוח, ומה מגיע לפי החוק
export function CancelledCard({ f, now, onPick }) {
  const tr = useT();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const dep = f.direction === 'departure' || f.departure.iata === 'TLV';
  const away = dep ? f.arrival : f.departure;
  const op = f.airlineIata || f.flight.match(/^[A-Z0-9]{2}/)?.[0] || '';
  const no = f.flight.slice(op.length);
  const stol = (dep ? f.departure.scheduled : f.arrival.scheduled) || '';
  const lawApplies = dep || ISRAELI.has(op);

  useEffect(() => {
    let stop = false;
    setData(null); setError('');
    const q = new URLSearchParams({ dir: dep ? 'D' : 'A', loc: away.iata || '', op, no, stol });
    fetch(apiUrl(tr, `/api/alternatives?${q}`))
      .then(async (r) => { const b = await r.json(); if (stop) return; if (!r.ok) setError(b.error || tr('משהו השתבש')); else setData(b); })
      .catch(() => { if (!stop) setError(tr('אין חיבור לאינטרנט')); });
    return () => { stop = true; };
  }, [f.flight, stol, away.iata, dep, op, no, tr]);

  const list = data?.list || [];
  const next = data?.next;
  const from = dep ? 'TLV' : away.iata, to = dep ? away.iata : 'TLV';
  const day = (stol || '').slice(0, 10);
  const comp = data?.comp;

  return (
    <>
      <section className="card alt-card" aria-live="polite">
        <div className="alt-head">
          <span className="alt-icon"><AltIcon size={22} /></span>
          <span style={{ display: 'flex', flexDirection: 'column' }}>
            <span className="strong" style={{ fontSize: 18 }}>{tr('הטיסה בוטלה')}</span>
            <span className="small">{tr('הנה טיסות אחרות ל{city} שעוד לא המריאו', { city: dep ? away.cityHe || away.iata : tr('ישראל') })}</span>
          </span>
        </div>
        <ol className="alt-steps">
          <li>{tr('בדקו באפליקציה או במייל של {airline} אם כבר שובצתם לטיסה אחרת.', { airline: f.airline || op })}</li>
          <li>{tr('אם לא, מגיע לכם לבחור: כרטיס חלופי או החזר כספי מלא.')}</li>
          <li>{tr('הטיסה הבאה של אותה חברה היא בדרך כלל החלופה הכי קלה לקבל בלי תוספת תשלום.')}</li>
        </ol>
      </section>

      <section className="card" style={{ padding: 8, gap: 0 }}>
        <h2 style={{ padding: '6px 8px' }}>{tr('טיסות חלופיות')}</h2>
        {!data && !error && <p className="muted small" style={{ padding: '0 8px 8px' }}>{tr('מחפש טיסות חלופיות בלוח נתב״ג…')}</p>}
        {error && <div className="error" role="alert">{error}</div>}
        {data && list.length === 0 && <p style={{ padding: '0 8px 8px' }}>{tr('לא מצאנו בלוח נתב״ג טיסות ל{city} ב-3 הימים הקרובים. כדאי לחפש עם עצירת ביניים.', { city: dep ? away.cityHe || away.iata : tr('ישראל') })}</p>}
        {next && (
          <>
            <div className="board-day">{tr('הטיסה הבאה של {airline}', { airline: f.airline || op })}</div>
            <AltRow g={next} onPick={onPick} highlight />
          </>
        )}
        {list.length > 0 && list.map((g, i) => {
          const d = g.ptol.slice(0, 10);
          const newDay = i === 0 || d !== list[i - 1].ptol.slice(0, 10);
          return (
            <Fragment key={`${g.flight}${g.stol}`}>
              {newDay && <div className="board-day">{dayLabel(d, now, tr)}</div>}
              <AltRow g={g} onPick={onPick} />
            </Fragment>
          );
        })}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', padding: 8 }}>
          <a className="btn-dark" style={{ textDecoration: "none", display: "inline-flex", alignItems: "center" }} href={googleFlightsUrl(from, to, day)} target="_blank" rel="noopener noreferrer">{tr('חיפוש מחירים בגוגל פלייטס')}</a>
        </div>
        <p className="small muted" style={{ margin: 0, padding: '0 8px 8px' }}>{tr('מהלוח הרשמי של נתב״ג. מקומות פנויים ומחירים רק אצל חברת התעופה. לחיצה על טיסה פותחת אותה.')}</p>
      </section>

      {lawApplies && (
        <section className="card">
          <h2>{tr('מה מגיע לכם לפי החוק')}</h2>
          <ul className="alt-rights">
            <li>{tr('בחירה שלכם: כרטיס חלופי או החזר כספי מלא. את ההחזר החברה חייבת לשלם תוך 21 יום מהבקשה בכתב.')}</li>
            <li>{tr('בזמן ההמתנה בשדה: אוכל ושתייה, אמצעי תקשורת, ואם צריך גם מלון והסעה אליו.')}</li>
            {comp && <li>{tr('פיצוי כספי לטיסה של כ-{km} ק״מ: {full} לנוסע, או {half} אם הוצעה חלופה שנוחתת קרוב לשעה המקורית (סכומי {year}).', { km: comp.km.toLocaleString(tr.locale), full: <b>{nis(comp.full, tr)}</b>, half: nis(comp.half, tr), year: comp.year })}</li>}
            <li>{tr('אין פיצוי כספי אם הודיעו לכם 14 יום מראש או יותר, או קרוב יותר לטיסה עם חלופה בשעות דומות. גם לא כשהסיבה מזג אוויר קיצוני, מצב ביטחוני, שביתה או שמירת שבת.')}</li>
          </ul>
          <p className="small muted" style={{ margin: 0 }}>
            {tr('לפי חוק שירותי תעופה (פיצוי וסיוע בשל ביטול טיסה). זה מידע כללי ולא ייעוץ משפטי.')}{' '}
            <a href="https://www.kolzchut.org.il/he/%D7%A4%D7%99%D7%A6%D7%95%D7%99_%D7%91%D7%9E%D7%A7%D7%A8%D7%94_%D7%A9%D7%9C_%D7%98%D7%99%D7%A1%D7%94_%D7%A9%D7%94%D7%AA%D7%91%D7%98%D7%9C%D7%94" target="_blank" rel="noopener noreferrer">{tr('למידע המלא')}</a>
          </p>
        </section>
      )}
    </>
  );
}
