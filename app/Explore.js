'use client';
import { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import EXPLORE from '../data/explore.json';
import INFO from '../data/destinations-info.json';
import { AIRPORTS } from '../lib/airports';
import { TIMEZONES } from '../lib/timezones';
import { tData } from '../lib/i18n';
import { plugInfo } from '../lib/destLogic';
import { DestinationTab } from './Destination';
import { useT } from './i18n';

const Globe = dynamic(() => import('./Globe'), { ssr: false, loading: () => null });

// "לאן טסים?": כל המדינות שיש לנו עליהן מידע, עם גלובוס מסתובב. עוד לפני שיש טיסה
const title = (x) => String(x || '').toLowerCase().replace(/(^|[\s-])\S/g, (m) => m.toUpperCase());
const nameOf = (k, tr) => (tr.lang === 'he' ? EXPLORE[k].he : tr.lang === 'ru' ? EXPLORE[k].ru : EXPLORE[k].en);
const cityOf = (a, tr) => (tr.lang === 'he' ? a.he : title(a.en));

// כל הערים (לפי שדה התעופה הראשי בכל עיר), עם המדינה שלהן
export function useCities(tr) {
  return useMemo(() => {
    const out = [];
    for (const k of Object.keys(EXPLORE)) {
      if (!INFO.countries[k]) continue;
      const names = [];
      for (const a of EXPLORE[k].airports) {
        if (!AIRPORTS[a.iata]) continue;
        const name = cityOf(a, tr);
        // לונדון לוטון, פריס אורלי וכו׳: אותה עיר, מוצגת פעם אחת
        if (names.some((n) => name === n || name.startsWith(`${n} `))) continue;
        names.push(name);
        const [lat, lon] = AIRPORTS[a.iata];
        out.push({ id: a.iata, key: k, num: EXPLORE[k].num, name, country: nameOf(k, tr), iso: INFO.countries[k].iso, lonlat: [lon, lat] });
      }
    }
    return out.sort((a, b) => a.name.localeCompare(b.name, tr.locale));
  }, [tr]);
}

// הכרטיס בדף הבית
export function GlobeCard({ onOpen }) {
  const tr = useT();
  const points = useCities(tr);
  return (
    <button type="button" className="card globe-card" onClick={onOpen}>
      <div className="globe-wrap"><Globe size={132} points={points} /></div>
      <span style={{ display: 'flex', flexDirection: 'column', gap: 3, flex: 1, minWidth: 0 }}>
        <span style={{ fontSize: 13, fontWeight: 700, color: '#7A3A1E' }}>{tr('עוד לפני שיש כרטיס')}</span>
        <span style={{ fontSize: 20, fontWeight: 800, lineHeight: 1.25 }}>{tr('לאן בא לכם לטוס?')}</span>
        <span style={{ fontSize: 14, lineHeight: 1.45 }}>{tr('מטבע, שקעים, שפה וטיפים ל-{n} יעדים', { n: points.length })}</span>
        <span style={{ fontSize: 15, fontWeight: 800, color: 'var(--coral-ink)', marginTop: 2 }}>{tr('גלו יעדים')} {tr.dir === 'rtl' ? '←' : '→'}</span>
      </span>
    </button>
  );
}

// מסך היעדים: גלובוס גדול, חיפוש וכל המדינות
export function ExploreTab({ back, onCountry }) {
  const tr = useT();
  const points = useCities(tr);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(null);
  const size = typeof window === 'undefined' ? 300 : Math.min(320, window.innerWidth - 64);
  const norm = (s) => String(s || '').toLowerCase().replace(/["'״׳\-.]/g, '');
  const list = q ? points.filter((p) => norm(p.name).includes(norm(q)) || norm(p.country).includes(norm(q))) : points;
  const c = sel ? tData(INFO.countries[sel.key], tr) : null;
  return (
    <>
      <header className="explore-hero">
        <button type="button" className="pill" onClick={back} style={{ border: 'none', cursor: 'pointer', fontSize: 14, background: 'rgba(255,255,255,.8)', alignSelf: 'flex-start' }}>{tr.dir === 'rtl' ? '→' : '←'} {tr('חזרה')}</button>
        <h1>{tr('לאן בא לכם לטוס?')}</h1>
        <span className="muted" style={{ fontSize: 15 }}>{tr('סובבו, הגדילו בשתי אצבעות ולחצו על יעד, או בחרו מהרשימה')}</span>
        <div className="globe-big"><Globe size={size} points={points} interactive focus={sel?.id} onPick={setSel} zoomIn={tr('הגדלה')} zoomOut={tr('הקטנה')} /></div>
        {sel && c && (
          <button type="button" className="card explore-sel" onClick={() => onCountry(sel.key, sel.id)}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {sel.iso && <img src={`/flags/${sel.iso}.svg`} alt="" width="36" height="27" style={{ borderRadius: 5, boxShadow: '0 1px 3px rgba(0,0,0,.2)' }} />}
              <span style={{ display: 'flex', flexDirection: 'column', flex: 1 }}><span style={{ fontSize: 20, fontWeight: 800 }}>{sel.name}</span><span className="small muted">{sel.country}</span></span>
              <span style={{ fontSize: 15, fontWeight: 800, color: 'var(--coral-ink)' }}>{tr('לכל המידע')} {tr.dir === 'rtl' ? '←' : '→'}</span>
            </span>
            <span style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {[['💬', c.lang.split(',')[0]], ['💰', c.currency.name], ['🔌', plugInfo(c.plugs, tr).short]].map(([e, v]) => (
                <span key={e} className="explore-chip">{e} {v}</span>
              ))}
            </span>
          </button>
        )}
      </header>
      <div className="content flat">
        <input className="explore-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr('חיפוש מדינה או עיר')} aria-label={tr('חיפוש מדינה או עיר')} />
        <div className="explore-grid">
          {list.map((p) => (
            <button key={p.id} type="button" className="explore-item" onClick={() => onCountry(p.key, p.id)}>
              {p.iso && <img src={`/flags/${p.iso}.svg`} alt="" width="28" height="21" loading="lazy" />}
              <span className="nm"><span>{p.name}</span><span className="ct">{p.country}</span></span>
            </button>
          ))}
          {!list.length && <span className="muted">{tr('לא מצאנו יעד כזה. יש לנו מידע על {n} יעדים.', { n: points.length })}</span>}
        </div>
      </div>
    </>
  );
}

// מסך מדינה: אותו מסך טיפים של הטיסה, לפי העיר שנבחרה
export function CountryTab({ k, start, back }) {
  const tr = useT();
  const airports = (EXPLORE[k]?.airports || []).filter((a, i, all) => all.findIndex((b) => cityOf(b, tr) === cityOf(a, tr)) === i);
  const [iata, setIata] = useState(airports.some((x) => x.iata === start) ? start : airports[0]?.iata);
  const a = airports.find((x) => x.iata === iata) || airports[0];
  if (!a) return null;
  const f = {
    departure: { iata: 'TLV' },
    arrival: { iata: a.iata, countryEn: k, countryHe: nameOf(k, tr), cityHe: cityOf(a, tr), timezone: TIMEZONES[a.iata] || null }
  };
  return (
    <DestinationTab f={f} back={back} backLabel={tr('לכל היעדים')}>
      {airports.length > 1 && (
        <div className="explore-cities" role="tablist">
          {airports.map((x) => (
            <button key={x.iata} type="button" role="tab" aria-selected={x.iata === a.iata} className={x.iata === a.iata ? 'on' : ''} onClick={() => setIata(x.iata)}>{cityOf(x, tr)}</button>
          ))}
        </div>
      )}
      {!EXPLORE[k].noFlights && <a href={tr.href(`/to/${a.iata}`)} className="card" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', textDecoration: 'none', color: 'inherit' }}>
        <span className="strong">✈️ {tr('טיסות ל{city} היום ומחר', { city: cityOf(a, tr) })}</span>
        <span style={{ fontWeight: 800, color: 'var(--coral-ink)' }}>{tr.dir === 'rtl' ? '←' : '→'}</span>
      </a>}
    </DestinationTab>
  );
}
