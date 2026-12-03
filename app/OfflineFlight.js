'use client';

// כנף בלי אינטרנט: מה שרואים במטוס, מתוך "חבילת הטיסה" שנשמרה בטלפון לפני ההמראה
import { useEffect, useMemo, useRef, useState } from 'react';
import { useT } from './i18n';
import { estimate, fromGps, whereIs, route, along, packageActive, makePackage } from '../lib/offlineFlight';
import { toLocal } from '../lib/time';

const KEY = 'kanaf:pkg';
const MIN = 60e3;

// --- שמירה וטעינה של חבילת הטיסה ---
export function savePackage(f, times, names) {
  try {
    const pkg = makePackage(f, { ...times, ...names });
    if (pkg) localStorage.setItem(KEY, JSON.stringify(pkg));
    return pkg;
  } catch { return null; }
}
export function loadPackage() {
  try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; }
}
const takeoffKey = (pkg) => `kanaf:takeoff:${pkg.flight}:${new Date(pkg.dep.at).toISOString().slice(0, 10)}`;
const readTakeoff = (pkg) => { try { return Number(localStorage.getItem(takeoffKey(pkg))) || null; } catch { return null; } };

// --- חיבור לאינטרנט ---
export function useOnline() {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const up = () => setOnline(navigator.onLine !== false);
    up();
    window.addEventListener('online', up); window.addEventListener('offline', up);
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', up); };
  }, []);
  return online;
}

// --- Service Worker: שומר את האתר בטלפון ---
export function useOfflineShell() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').then(() => navigator.serviceWorker.ready).then((reg) => {
      // הקבצים שנטענו לפני שה-Service Worker היה פעיל (בביקור הראשון)
      const urls = performance.getEntriesByType('resource').map((r) => r.name)
        .filter((u) => u.startsWith(location.origin) && /\/_next\/static\/|\/offline\//.test(u));
      reg.active?.postMessage({ type: 'cache-urls', urls: [...new Set(urls)] });
    }).catch(() => {});
    // מפת העולם נטענת מראש, כדי שתהיה בטלפון לפני הטיסה
    fetch('/offline/world.json').catch(() => {});
  }, []);
}

// --- סימולציה: ?sim=1 (טיסה לדוגמה, 4 שעות בדקה), ?sim=1&gps=1 (עם GPS מדומה) ---
const DEMO = (now, he) => ({
  v: 1, demo: true, flight: 'LY315', airline: 'אל על', airlineIata: 'LY', aircraft: 'B738', savedAt: now - 40 * MIN,
  dep: { iata: 'TLV', name: he ? 'תל אביב' : 'Tel Aviv', tz: 'Asia/Jerusalem', lat: 32.0114, lon: 34.8867, at: now - 20 * MIN, airborneAt: null },
  arr: { iata: 'LHR', name: he ? 'לונדון' : 'London', tz: 'Europe/London', lat: 51.47, lon: -0.4543, at: now + 310 * MIN, touchdownAt: null, landedAt: null }
});
export function simParams() {
  if (typeof window === 'undefined') return null;
  const q = new URLSearchParams(location.search);
  if (!q.get('sim')) return null;
  return { speed: Number(q.get('sim')) > 1 ? Number(q.get('sim')) : 240, gps: q.get('gps') === '1', startedAt: Date.now() };
}

// --- מפה ---

function RouteMap({ world, pkg, pos, heading, frac, errKm, gps }) {
  const a = [pkg.dep.lat, pkg.dep.lon], b = [pkg.arr.lat, pkg.arr.lon];
  const pts = useMemo(() => route(a, b, 64), [pkg.dep.iata, pkg.arr.iata]); // eslint-disable-line react-hooks/exhaustive-deps
  // מסגרת סביב המסלול, בהיטל פשוט (קו אורך מתוקן לפי קו הרוחב האמצעי)
  const lats = pts.map((p) => p[0]), lons = pts.map((p) => p[1]);
  const midLat = (Math.min(...lats) + Math.max(...lats)) / 2, k = Math.cos((midLat * Math.PI) / 180);
  const W = 360, H = 190, pad = 22;
  let x0 = Math.min(...lons), x1 = Math.max(...lons), y0 = Math.min(...lats), y1 = Math.max(...lats);
  const sx = (x1 - x0) * k || 1, sy = y1 - y0 || 1;
  const scale = Math.min((W - 2 * pad) / sx, (H - 2 * pad) / sy);
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const P = ([lat, lon]) => [W / 2 + (lon - cx) * k * scale, H / 2 - (lat - cy) * scale];
  // המערב בשמאל, כמו בכל מפה, גם בעברית
  const path = (list) => list.map((p, i) => `${i ? 'L' : 'M'}${P(p)[0].toFixed(1)} ${P(p)[1].toFixed(1)}`).join(' ');
  const flownN = Math.max(1, Math.round(frac * 64));
  const flown = gps ? [...pts.slice(0, flownN), pos] : [...pts.slice(0, flownN), along(a, b, frac)];
  const [px, py] = P(pos);
  const viewLon = [cx - W / 2 / (k * scale), cx + W / 2 / (k * scale)], viewLat = [cy - H / 2 / scale, cy + H / 2 / scale];
  const visible = (poly) => poly[0].some(([lon, lat]) => lon > viewLon[0] - 8 && lon < viewLon[1] + 8 && lat > viewLat[0] - 8 && lat < viewLat[1] + 8);
  const rPx = Math.max(10, Math.min(60, (errKm / 111) * scale));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-hidden="true" style={{ display: 'block', borderRadius: 18, background: '#C9E6FF' }}>
      {world?.countries.map((c) => c.p.filter(visible).map((poly, i) => (
        <path key={c.en + i} d={poly.map((ring) => ring.map(([lon, lat], j) => `${j ? 'L' : 'M'}${P([lat, lon])[0].toFixed(1)} ${P([lat, lon])[1].toFixed(1)}`).join(' ') + 'Z').join(' ')} fill="#F4EFE3" stroke="#D9CFB8" strokeWidth="0.6" />
      )))}
      <path d={path(pts)} fill="none" stroke="#0E2340" strokeWidth="2.2" strokeDasharray="4 6" opacity=".45" />
      <path d={path(flown)} fill="none" stroke={gps ? '#11804F' : '#FF6B4A'} strokeWidth="3.4" strokeLinecap="round" />
      {!gps && <circle cx={px} cy={py} r={rPx} fill="#FF6B4A" opacity=".16" />}
      <g transform={`translate(${px} ${py}) rotate(${heading - 90})`}>
        <path d="M11 0 L-9 0 M3 0 L-3 -9 M3 0 L-3 9 M-8 0 L-11 -4 M-8 0 L-11 4" stroke="#0E2340" strokeWidth="3" strokeLinecap="round" />
      </g>
      {[[a, pkg.dep.iata], [b, pkg.arr.iata]].map(([p, code]) => {
        const [x, y] = P(p);
        return <g key={code}><circle cx={x} cy={y} r="4.5" fill="#0E2340" /><text x={x} y={y + (y > H - 30 ? -9 : 17)} textAnchor="middle" fontSize="11" fontWeight="800" fill="#0E2340">{code}</text></g>;
      })}
    </svg>
  );
}

const clock = (ms, tz, locale) => new Date(ms).toLocaleTimeString(locale || 'he-IL', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false });
const hm = (min) => { const m = Math.max(0, Math.round(min)); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };

// --- המסך ---
export function OfflineFlight({ pkg: savedPkg, now: realNow, online }) {
  const tr = useT();
  const sim = useMemo(simParams, []);
  const pkg = useMemo(() => (sim && (!savedPkg || !packageActive(savedPkg, realNow)) ? DEMO(sim.startedAt, tr.lang === 'he') : savedPkg), [savedPkg, sim, tr.lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const world = useWorldOnce();
  const [tick, setTick] = useState(0);
  useEffect(() => { if (!sim) return; const id = setInterval(() => setTick((x) => x + 1), 500); return () => clearInterval(id); }, [sim]);
  const now = sim ? pkg.dep.at + 20 * MIN + (Date.now() - sim.startedAt) * sim.speed : realNow;
  void tick;

  const [takeoff, setTakeoff] = useState(null);
  useEffect(() => { if (pkg && !pkg.demo) setTakeoff(readTakeoff(pkg)); }, [pkg]);
  const confirmTakeoff = (at) => { setTakeoff(at); try { if (!pkg.demo) localStorage.setItem(takeoffKey(pkg), String(at)); } catch {} };
  const [editing, setEditing] = useState(false);

  // GPS
  const [gps, setGps] = useState(null);
  const [gpsState, setGpsState] = useState('off'); // off | asking | on | denied | lost
  const watch = useRef(null);
  const startGps = () => {
    if (sim?.gps || sim) { setGpsState('on'); return; }
    if (!navigator.geolocation) { setGpsState('denied'); return; }
    setGpsState('asking');
    watch.current = navigator.geolocation.watchPosition(
      (p) => { setGps({ lat: p.coords.latitude, lon: p.coords.longitude, speed: p.coords.speed, heading: p.coords.heading, alt: p.coords.altitude, accuracy: p.coords.accuracy, at: p.timestamp }); setGpsState('on'); },
      (err) => setGpsState(err.code === 1 ? 'denied' : 'lost'),
      { enableHighAccuracy: true, maximumAge: 15000, timeout: 60000 }
    );
  };
  useEffect(() => () => { if (watch.current != null) navigator.geolocation?.clearWatch(watch.current); }, []);
  useEffect(() => { if (sim?.gps) startGps(); }, [sim]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!pkg) return null;
  const est = estimate(pkg, now, takeoff);
  // GPS מדומה בסימולציה: המיקום האמיתי מעט לפני ההערכה, במהירות שיוט
  const simGps = sim && gpsState === 'on' && est.phase !== 'ground' && est.phase !== 'landed'
    ? { lat: along([pkg.dep.lat, pkg.dep.lon], [pkg.arr.lat, pkg.arr.lon], Math.min(1, est.frac + 0.02))[0], lon: along([pkg.dep.lat, pkg.dep.lon], [pkg.arr.lat, pkg.arr.lon], Math.min(1, est.frac + 0.02))[1], speed: est.phase === 'cruise' ? 243 : 150, heading: est.heading, alt: est.phase === 'cruise' ? 11300 : 6000, accuracy: 25, at: Date.now() }
    : null;
  const g = simGps || (gps && Date.now() - gps.at < 3 * MIN ? gps : null);
  const s = g ? fromGps(pkg, now, g, takeoff) : est;
  const place = whereIs(s.pos, world, tr.lang);
  const phase = est.phase;
  const PH = { ground: tr('לפני המראה'), climb: tr('טיפוס'), cruise: tr('שיוט'), descent: tr('ירידה'), landed: tr('נחתתם') };

  return (
    <>
      <div className="off-bar" role="status">
        <span>✈️ {sim ? tr('סימולציה: טיסה לדוגמה, 4 שעות בדקה') : online ? tr('מצב טיסה') : tr('מצב טיסה, בלי אינטרנט')}</span>
        <small>{tr('נשמר לפני ההמראה · {time}', { time: clock(pkg.savedAt, 'Asia/Jerusalem', tr.locale) })}</small>
      </div>
      <header className="hero short off-hero">
        <span className="pill">{pkg.flight} · {pkg.dep.name} {tr.dir === 'rtl' ? '←' : '→'} {pkg.arr.name}</span>
        <h1>{phase === 'landed' ? tr('נחתתם ב{city}!', { city: pkg.arr.name }) : phase === 'ground' ? tr('ממריאים ל{city}', { city: pkg.arr.name }) : tr('בדרך ל{city}', { city: pkg.arr.name })}</h1>
        <p>{phase === 'ground' ? tr('ההמראה צפויה ב-{time}', { time: clock(est.takeoff, pkg.dep.tz, tr.locale) }) : est.sure ? tr('המראתם ב-{time}', { time: clock(est.takeoff, pkg.dep.tz, tr.locale) }) : tr('המראתם ב-{time} (הערכה)', { time: clock(est.takeoff, pkg.dep.tz, tr.locale) })}</p>
      </header>

      <div className="content flat off-content">
        <section className="card off-main">
          {phase !== 'ground' && phase !== 'landed' && (
            <>
              <span className="off-where">{g ? tr('עכשיו מעל') : tr('בערך מעל')}</span>
              <div className="off-place">{place.name || (place.kind === 'sea' ? tr('מעל המים') : '—')}</div>
            </>
          )}
          <div className="off-row">
            <div className="off-eta">
              <div className="n" dir="ltr">{phase === 'landed' ? '0:00' : hm(s.leftMin)}</div>
              <div className="l">{tr('שע׳ לנחיתה')}{!g && phase !== 'landed' ? ` (±${est.errMin} ${tr('דק׳')})` : ''}</div>
            </div>
            <div className="off-land">
              {tr('נחיתה משוערת')}<br />
              <b dir="ltr">{clock(s.landAt, pkg.arr.tz, tr.locale)}</b> {tr('שעון {city}', { city: pkg.arr.name })}<br />
              {pkg.arr.tz !== 'Asia/Jerusalem' && <>{tr('{time} בישראל', { time: clock(s.landAt, 'Asia/Jerusalem', tr.locale) })}</>}
            </div>
          </div>
          <div style={{ marginTop: 12 }}>
            <RouteMap world={world} pkg={pkg} pos={s.pos} heading={s.heading} frac={s.frac} errKm={s.errKm} gps={!!g} />
          </div>
          {g ? (
            <div className="off-stats">
              <div><b>{s.kmh ? Math.round(s.kmh).toLocaleString(tr.locale) : '—'}</b><span>{tr('קמ״ש')}</span></div>
              <div><b>{g.alt ? (g.alt / 1000).toFixed(1) : '—'}</b><span>{tr('ק״מ גובה')}</span></div>
              <div><b>{Math.round(s.leftKm).toLocaleString(tr.locale)}</b><span>{tr('ק״מ שנותרו')}</span></div>
            </div>
          ) : (
            <div className="off-prog">
              <div className="off-bar2"><i style={{ width: `${Math.round(est.frac * 100)}%` }} /></div>
              <div className="off-ph"><span>{PH.climb}</span><b>{PH[phase]}{phase !== 'ground' && phase !== 'landed' ? ` · ${Math.round(est.frac * 100)}%` : ''}</b><span>{PH.descent}</span></div>
            </div>
          )}
          <div style={{ marginTop: 12 }}>
            {g ? <span className="off-chip gps">📍 {tr('מיקום אמיתי מה-GPS')}</span> : <span className="off-chip est">⏱️ {tr('הערכה לפי זמן, לא מיקום אמיתי')}</span>}
          </div>
        </section>

        {phase !== 'landed' && (
          <section className="card off-card">
            <b>{est.sure && takeoff ? tr('שעת ההמראה עודכנה') : tr('המראתם בשעה אחרת?')}</b>
            <p className="small muted" style={{ margin: '6px 0 0' }}>
              {takeoff ? tr('ההערכה מתחילה מ-{time}, השעה שסימנתם.', { time: clock(takeoff, pkg.dep.tz, tr.locale) }) : est.sure ? tr('שעת ההמראה נשמרה לפני שהאינטרנט נותק.') : tr('ההערכה מתחילה מ-{time}: שעת היציאה המשוערת ועוד נסיעה למסלול. לחיצה אחת מדייקת אותה.', { time: clock(est.takeoff, pkg.dep.tz, tr.locale) })}
            </p>
            {editing ? (
              <div className="off-btns">
                <input type="time" defaultValue={clock(est.takeoff, pkg.dep.tz, 'en-GB')} aria-label={tr('שעת ההמראה')} className="off-time"
                  onChange={(e) => {
                    const [h, m] = e.target.value.split(':').map(Number);
                    if (Number.isNaN(h)) return;
                    const day = toLocal(est.takeoff, pkg.dep.tz).slice(0, 10);
                    const guess = Date.parse(`${day}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00Z`);
                    const offset = Date.parse(`${toLocal(guess, pkg.dep.tz)}Z`) - guess;
                    confirmTakeoff(guess - offset);
                  }} />
                <button type="button" className="off-btn light" onClick={() => setEditing(false)}>{tr('סיום')}</button>
              </div>
            ) : (
              <div className="off-btns">
                <button type="button" className="off-btn dark" onClick={() => confirmTakeoff(now)}>🛫 {tr('המראנו עכשיו')}</button>
                <button type="button" className="off-btn light" onClick={() => setEditing(true)}>{tr('שינוי שעה')}</button>
              </div>
            )}
          </section>
        )}

        {phase !== 'landed' && !g && (
          <section className="card off-card">
            <b>{tr('רוצים מיקום מדויק?')}</b>
            <p className="small muted" style={{ margin: '6px 0 0' }}>
              {gpsState === 'denied' ? tr('אין הרשאה למיקום. אפשר לאשר אותה בהגדרות הדפדפן.') : gpsState === 'lost' || gpsState === 'asking' ? tr('מחפש אות GPS… הכי טוב ליד החלון.') : tr('ה-GPS בטלפון עובד גם במצב טיסה. הכי טוב ליד החלון.')}
            </p>
            {gpsState === 'off' && <div className="off-btns"><button type="button" className="off-btn light" onClick={startGps}>📍 {tr('הפעלת מיקום')}</button></div>}
          </section>
        )}
        {g && (
          <section className="card off-card">
            <b>{tr('איך זה עובד?')}</b>
            <p className="small muted" style={{ margin: '6px 0 0' }}>{tr('הזמן לנחיתה מחושב מהמרחק שנותר ומהמהירות של המטוס עכשיו. אם ה-GPS לא קולט, נחזור להערכה לפי הזמן.')}</p>
          </section>
        )}
      </div>
    </>
  );
}

// מפת העולם פעם אחת לכל המסך (גם לשם המדינה וגם למפה)
let worldCache = null;
function useWorldOnce() {
  const [w, setW] = useState(worldCache);
  useEffect(() => { if (worldCache) return; fetch('/offline/world.json').then((r) => r.json()).then((x) => { worldCache = x; setW(x); }).catch(() => {}); }, []);
  return w;
}
