'use client';

import { useEffect, useState } from 'react';
import { useT, apiUrl } from './i18n';

const ICON = { departed: '🛫', landed: '🛬', cancelled: '⛔', delayed: '⏱️' };

// שורה רצה מתחת לכותרת, בכל הלשוניות: מה קורה עכשיו בנתב״ג.
// בעברית היא זזה משמאל לימין, כך שתחילת המשפט נכנסת ראשונה. נגיעה עוצרת, ומי שביקש פחות תנועה מקבל רשימה שנגללת ביד
export default function Ticker({ onOpen }) {
  const tr = useT();
  const [items, setItems] = useState([]);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    let stop = false;
    const load = () => fetch(apiUrl(tr, '/api/ticker')).then((r) => (r.ok ? r.json() : null)).then((b) => { if (!stop && b?.items) setItems(b.items); }).catch(() => {});
    load();
    const id = setInterval(load, 3 * 60e3);
    return () => { stop = true; clearInterval(id); };
  }, [tr]);
  if (!items.length) return null;

  const text = (i) => {
    const place = i.dir === 'D' ? tr('ל{city}', { city: i.city }) : tr('מ{city}', { city: i.city });
    if (i.kind === 'departed') return tr('{time} המריאה {flight} {place}', { time: i.time, flight: i.flight, place });
    if (i.kind === 'landed') return tr('{time} נחתה {flight} {place}', { time: i.time, flight: i.flight, place });
    if (i.kind === 'cancelled') return tr('בוטלה {flight} {place} ({time})', { time: i.stol.slice(11, 16), flight: i.flight, place });
    return tr('{flight} {place} מתעכבת: {time} במקום {was}', { time: i.time, was: i.stol.slice(11, 16), flight: i.flight, place });
  };
  // הרשימה מוכפלת כדי שהגלילה תהיה רציפה. המהירות קבועה: בערך 6 שניות לפריט
  const row = (hidden) => items.map((i) => (
    <li key={(hidden ? 'b' : 'a') + i.kind + i.flight + i.stol} aria-hidden={hidden || undefined}>
      <button type="button" tabIndex={hidden ? -1 : 0} className={`tk-item ${i.kind}`} onClick={() => onOpen(i.flight, i.stol.slice(0, 10))}>
        <span aria-hidden="true">{ICON[i.kind]}</span> <span dir={tr.dir}>{text(i)}</span>
      </button>
    </li>
  ));
  return (
    <section className={`ticker${paused ? ' paused' : ''}`} aria-label={tr('עכשיו בנתב״ג')}>
      <span className="tk-live" aria-hidden="true"><span className="st-live" />{tr('עכשיו בנתב״ג')}</span>
      <div className="tk-window" onPointerDown={() => setPaused(true)} onPointerUp={() => setPaused(false)} onPointerLeave={() => setPaused(false)}>
        <ul className="tk-track" style={{ animationDuration: `${Math.max(30, items.length * 6)}s` }}>
          {row(false)}{row(true)}
        </ul>
      </div>
      <button type="button" className="tk-pause" onClick={() => setPaused((p) => !p)} aria-label={paused ? tr('הפעלת השורה הרצה') : tr('עצירת השורה הרצה')} aria-pressed={paused}>
        {paused ? '▶' : '❚❚'}
      </button>
    </section>
  );
}
