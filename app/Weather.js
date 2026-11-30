'use client';
// כרטיס "מזג האוויר בנחיתה": התחזית בשדה היעד ברגע הנחיתה, ודמות שמראה מה ללבוש
import { useEffect, useState } from 'react';
import { useT, apiUrl } from './i18n';
import { localToInstant, hhmm } from '../lib/time';

const CITY_TIME = (f) => f.arrival.actual || f.arrival.estimated || f.arrival.scheduled;

export function LandingWeather({ f, now }) {
  const tr = useT();
  const [w, setW] = useState(null);
  const at = f?.arrival?.iata ? localToInstant(CITY_TIME(f), f.arrival.timezone || 'Asia/Jerusalem') : null;
  // מעגלים לחצי שעה, כדי שכל מי שנוחת באותה חצי שעה יחלוק את אותה תשובה במטמון
  const slot = at ? Math.round(at / 1800e3) * 1800e3 : null;
  useEffect(() => {
    if (!slot) return;
    let stop = false;
    fetch(apiUrl(tr, `/api/weather?iata=${f.arrival.iata}&at=${slot}`)).then((r) => r.json()).then((b) => { if (!stop) setW(b); }).catch(() => {});
    return () => { stop = true; };
  }, [f?.arrival?.iata, slot, tr]);
  // אחרי שלוש שעות מהנחיתה זה כבר לא מעניין
  if (!at || (now && now - at > 3 * 3600e3)) return null;
  if (!w || (!w.found && !w.tooFar)) return null;
  const city = f.arrival.cityHe && tr.lang === 'he' ? f.arrival.cityHe : (f.arrival.cityEn || f.arrival.iata);
  const time = hhmm(CITY_TIME(f));
  if (w.tooFar) {
    return (
      <section className="card wx-card">
        <span className="wx-kicker">{tr('מזג האוויר בנחיתה')}</span>
        <span className="muted" style={{ fontSize: 15 }}>{tr('התחזית ל{city} תופיע כאן כ-9 ימים לפני הטיסה.', { city })}</span>
      </section>
    );
  }
  const o = w.outfit;
  return (
    <section className={`card wx-card wx-${w.kind}${w.night ? ' wx-night' : ''}`}>
      <div className="wx-top">
        <div className="wx-main">
          <span className="wx-kicker">{tr('מזג האוויר בנחיתה')}</span>
          <span className="wx-where">{tr('{city} ב-{time}', { city, time })}</span>
          <span className="wx-temp"><span aria-hidden="true">{w.icon}</span> <bdi dir="ltr">{Math.round(w.temp)}°</bdi></span>
          <span className="wx-desc">
            {w.label}
            {w.feels != null && Math.round(w.feels) !== Math.round(w.temp) ? <> · {tr('מרגיש כמו {n}', { n: <bdi key="f" dir="ltr">{w.feels}°</bdi> })}</> : null}
            {w.windKmh >= 20 ? ` · ${tr('רוח {n} קמ״ש', { n: w.windKmh })}` : ''}
          </span>
        </div>
        <Outfit o={o} night={w.night} kind={w.kind} />
      </div>
      <div className="wx-wear">
        <span className="wx-wear-t">{tr('מה ללבוש')}</span>
        <span>{o.text}{o.extras.length ? `, ${o.extras.join(', ')}` : ''}</span>
      </div>
      <span className="small muted">{w.hourly ? tr('תחזית לשעת הנחיתה.') : tr('תחזית כללית לשעות האלה, תתעדכן כשהטיסה תתקרב.')} {tr('מקור: MET Norway')}</span>
    </section>
  );
}

// הדמות: אותו אדם, עם שכבות לבוש לפי tier (0 קל מאוד, 5 חורף), מטרייה, משקפי שמש, שלג או גשם
function Outfit({ o, night, kind }) {
  const tr = useT();
  const t = o.tier;
  const top = ['#FFB547', '#4FC3F7', '#7E57C2', '#2E7D6B', '#C0392B', '#2F5F98'][t];
  const legs = t <= 1 ? 'shorts' : 'pants';
  const longSleeve = t >= 2;
  const coat = t >= 4;
  const skin = '#F2C29B';
  return (
    <svg className="wx-figure" viewBox="0 0 120 170" role="img" aria-label={tr('דמות לבושה: {text}', { text: o.text })}>
      {kind === 'rain' || kind === 'storm' ? [14, 34, 92, 108, 22, 100].map((x, i) => <line key={i} className="wx-drop" x1={x} y1={20 + (i % 3) * 22} x2={x - 3} y2={30 + (i % 3) * 22} stroke="#5AA9E6" strokeWidth="2.5" strokeLinecap="round" style={{ animationDelay: `${i * 0.25}s` }} />) : null}
      {o.snow ? [16, 36, 90, 106, 26, 98].map((x, i) => <circle key={i} className="wx-flake" cx={x} cy={22 + (i % 3) * 24} r="3" fill="#fff" stroke="#BFD7EA" style={{ animationDelay: `${i * 0.3}s` }} />) : null}
      {o.sun && !night ? <g className="wx-sun"><circle cx="100" cy="18" r="11" fill="#FFC93C" />{[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <line key={a} x1="100" y1="18" x2={100 + 17 * Math.cos(a * Math.PI / 180)} y2={18 + 17 * Math.sin(a * Math.PI / 180)} stroke="#FFC93C" strokeWidth="2.5" strokeLinecap="round" />)}</g> : null}
      {/* רגליים */}
      {legs === 'shorts' ? (
        <>
          <rect x="47" y="112" width="11" height="40" rx="5" fill={skin} /><rect x="62" y="112" width="11" height="40" rx="5" fill={skin} />
          <path d="M44 104h32v20H62l-2-6-2 6H44z" fill="#34495E" />
        </>
      ) : (
        <path d="M45 104h30l-2 50H63l-3-38-3 38H47z" fill={t >= 4 ? '#2C3E50' : '#3D5A80'} />
      )}
      <ellipse cx="52" cy="156" rx="9" ry="4.5" fill={o.snow ? '#6D4C41' : '#263238'} /><ellipse cx="68" cy="156" rx="9" ry="4.5" fill={o.snow ? '#6D4C41' : '#263238'} />
      {/* זרועות */}
      <rect x="31" y="66" width="11" height={longSleeve ? 40 : 38} rx="5.5" fill={longSleeve ? top : skin} transform="rotate(8 36 66)" />
      <rect x="78" y="66" width="11" height={longSleeve ? 40 : 38} rx="5.5" fill={longSleeve ? top : skin} transform="rotate(-8 84 66)" />
      {!longSleeve && <><rect x="31" y="64" width="12" height="13" rx="5" fill={top} transform="rotate(8 36 66)" /><rect x="77" y="64" width="12" height="13" rx="5" fill={top} transform="rotate(-8 84 66)" /></>}
      <circle cx="33" cy="106" r="5" fill={t >= 5 ? '#B03A2E' : skin} /><circle cx="87" cy="106" r="5" fill={t >= 5 ? '#B03A2E' : skin} />
      {/* גוף */}
      <path d={coat ? 'M40 62h40l4 66H36z' : 'M41 62h38l2 46H39z'} fill={top} />
      {t === 3 && <line x1="60" y1="64" x2="60" y2="106" stroke="#1E5246" strokeWidth="2" />}
      {coat && <><line x1="60" y1="64" x2="60" y2="126" stroke="rgba(0,0,0,.25)" strokeWidth="2" />{[78, 94, 110].map((y) => <circle key={y} cx="64" cy={y} r="2" fill="rgba(0,0,0,.3)" />)}</>}
      {/* ראש */}
      <rect x="54" y="52" width="12" height="12" fill={skin} />
      <circle cx="60" cy="40" r="16" fill={skin} />
      {t >= 5 ? <path d="M43 38a17 17 0 0 1 34 0z" fill="#E74C3C" /> : <path d="M44 38c0-12 7-17 16-17s16 5 16 15c-5-5-12-6-16-6s-11 2-16 8z" fill="#4E342E" />}
      {t >= 5 && <circle cx="60" cy="20" r="4" fill="#fff" />}
      {o.sun ? <><rect x="49" y="37" width="9" height="6" rx="2" fill="#1B1B1B" /><rect x="62" y="37" width="9" height="6" rx="2" fill="#1B1B1B" /><line x1="58" y1="39" x2="62" y2="39" stroke="#1B1B1B" strokeWidth="1.5" /></> : <><circle cx="54" cy="40" r="1.8" fill="#263238" /><circle cx="66" cy="40" r="1.8" fill="#263238" /></>}
      <path d={t >= 4 ? 'M55 48q5 2 10 0' : 'M54 47q6 5 12 0'} stroke="#8D4B3A" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      {t >= 5 && <path d="M44 58h32v8H44z" fill="#F39C12" />}
      {t >= 5 && <rect x="64" y="62" width="7" height="18" rx="2" fill="#F39C12" />}
      {/* מטרייה */}
      {o.umbrella && (
        <g className="wx-umbrella">
          <line x1="87" y1="106" x2="84" y2="8" stroke="#455A64" strokeWidth="2.5" />
          <path d="M50 24a34 18 0 0 1 68 0q-5.67-4-11.33 0q-5.67-4-11.33 0q-5.67-4-11.33 0q-5.67-4-11.33 0q-5.67-4-11.33 0q-5.67-4-11.33 0z" fill="#E94F37" />
        </g>
      )}
    </svg>
  );
}
