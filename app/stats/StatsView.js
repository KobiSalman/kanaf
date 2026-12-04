'use client';
import { useEffect, useState } from 'react';

const DOW = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];
const SRC = { direct: 'ישיר / קישור', instagram: 'אינסטגרם', 'instagram.com': 'אינסטגרם', 'facebook.com': 'פייסבוק', 'google.com': 'גוגל', 'web.whatsapp.com': 'וואטסאפ', story: 'סטורי' };

export default function StatsView() {
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    try { localStorage.setItem('kanaf:me', '1'); } catch {}
    let k = new URLSearchParams(location.search).get('k');
    try { if (k) localStorage.setItem('kanaf:statsKey', k); else k = localStorage.getItem('kanaf:statsKey'); } catch {}
    if (!k) { setErr('חסר מפתח בכתובת.'); return; }
    fetch(`/api/stats?k=${encodeURIComponent(k)}`).then((r) => r.json()).then((j) => (j.error ? setErr('המפתח לא נכון.') : setData(j))).catch(() => setErr('לא הצלחתי לטעון.'));
  }, []);
  if (err) return <main className="stats"><p>{err}</p></main>;
  if (!data) return <main className="stats"><p>טוען…</p></main>;
  const rows = data.rows.filter((r) => r.date >= '2026-12-04');
  const w = rows.slice(0, 7);
  const sum = (key) => w.reduce((a, r) => a + r[key], 0);
  const src = {};
  w.forEach((r) => Object.entries(r.src).forEach(([k, v]) => { const name = SRC[k] || k; src[name] = (src[name] || 0) + v; }));
  const srcList = Object.entries(src).sort((a, b) => b[1] - a[1]);
  const conv = data.week.visitors ? Math.round((data.week.openers / data.week.visitors) * 100) : 0;
  const max = Math.max(1, ...rows.map((r) => r.visitors));
  return (
    <main className="stats" dir="rtl">
      <h1>נתוני כנף</h1>
      <p className="muted small">בלי המכשירים שלך. מתעדכן בכל טעינה.</p>
      <section className="st-tiles">
        <div><span>מבקרים · 7 ימים</span><b>{data.week.visitors}</b></div>
        <div><span>פתחו טיסה</span><b>{data.week.openers}</b><em>{conv}% מהמבקרים</em></div>
        <div><span>ביקורים חוזרים</span><b>{sum('returning')}</b><em>מבקרים שחזרו ביום אחר</em></div>
        <div><span>טיסות שנפתחו</span><b>{sum('opens')}</b></div>
      </section>
      <h2>לפי יום</h2>
      <table className="st-table">
        <thead><tr><th>יום</th><th>מבקרים</th><th>חוזרים</th><th>פתחו טיסה</th></tr></thead>
        <tbody>
          {rows.map((r) => {
            const d = new Date(`${r.date}T12:00:00Z`);
            return (
              <tr key={r.date}>
                <td>{DOW[d.getUTCDay()]} {d.getUTCDate()}.{d.getUTCMonth() + 1}</td>
                <td><span className="st-bar" style={{ width: `${(r.visitors / max) * 60}px` }} />{r.visitors}</td>
                <td>{r.returning}</td>
                <td>{r.openers}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <h2>מאיפה הגיעו · 7 ימים</h2>
      {srcList.length ? (
        <ul className="st-src">{srcList.map(([k, v]) => <li key={k}><span dir="auto">{k}</span><b>{v}</b></li>)}</ul>
      ) : <p className="muted small">עוד אין נתונים.</p>}
      <h2>היסטוריית עיכובים</h2>
      <p className="small">נשמרו נתונים על <b>{data.histFlights || 0}</b> מספרי טיסה שונים (מתחיל מ-4.12, מתעדכן כל חצי שעה).</p>
      <p className="muted small" style={{ marginTop: 16 }}>הספירה התחילה ב-4.12. "חוזרים" = מבקרים שהיו באתר ביום קודם. לסטורי, הוסיפו לקישור ?utm_source=story כדי שיופיע כאן בנפרד.</p>
    </main>
  );
}
