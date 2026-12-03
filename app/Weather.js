'use client';
// כרטיס "מזג האוויר בנחיתה": התחזית בשדה היעד ברגע הנחיתה, ודמות שמראה מה ללבוש
import { useEffect, useState } from 'react';
import { useT, apiUrl } from './i18n';
import { localToInstant, hhmm } from '../lib/time';
import { localTouch, Landmark, HandItem, NeckItem, Hat } from './places';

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
  const feels = w.feels != null && Math.round(w.feels) !== Math.round(w.temp) ? w.feels : null;
  return (
    <section className={`card wx-card wx-${w.kind}${w.night ? ' wx-night' : ''}`}>
      <div className="wx-top">
        <div className={`wx-scene${localTouch(f.arrival.iata).scene ? ' wide' : ''}`}>
          <Outfit o={o} night={w.night} kind={w.kind} wind={w.windKmh || 0} iata={f.arrival.iata} />
        </div>
        <div className="wx-main">
          <span className="wx-kicker">{tr('מזג האוויר בנחיתה')} · {tr('{city} ב-{time}', { city, time })}</span>
          <span className="wx-temp-row">
            <span className="wx-temp"><bdi dir="ltr">{Math.round(w.temp)}°</bdi></span>
            <span className="wx-desc">
              <span>{w.icon} {w.label}</span>
              {(feels != null || w.windKmh >= 20) && (
                <span className="wx-sub">
                  {feels != null ? tr('מרגיש כמו {n}', { n: <bdi key="f" dir="ltr">{feels}°</bdi> }) : null}
                  {feels != null && w.windKmh >= 20 ? ' · ' : ''}
                  {w.windKmh >= 20 ? tr('רוח {n} קמ״ש', { n: w.windKmh }) : ''}
                </span>
              )}
            </span>
          </span>
          <span className="wx-wear"><span className="wx-wear-t">{tr('מה ללבוש')}:</span> {o.text}{o.extras.length ? `, ${o.extras.join(', ')}` : ''}</span>
          <span className="wx-src">{w.hourly ? tr('תחזית לשעת הנחיתה.') : tr('תחזית כללית לשעות האלה, תתעדכן כשהטיסה תתקרב.')} {tr('מקור: MET Norway')}</span>
        </div>
      </div>
    </section>
  );
}

// ענן: כמה עיגולים על בסיס שטוח
function Cloud({ x, y, s = 1, tone = '#fff', cls = '' }) {
  return (
    <g className={`wx-cloud ${cls}`} transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-22 8a9 9 0 0 1 4-16a12 12 0 0 1 22-5a10 10 0 0 1 17 6a8 8 0 0 1 1 15z" fill={tone} />
    </g>
  );
}

// הדמות: אותו אדם, עם שכבות לבוש לפי tier (0 קל מאוד, 5 חורף), ואנימציות שמתאימות למזג האוויר:
// נושמת ומתנדנדת, ממצמצת, מנופפת לשלום, רועדת בקור, מזיעה בחום, מטרייה שמתנדנדת בגשם, צעיף ברוח
const PALETTE = [
  ['#FFC15E', '#F29B30'], // גופייה
  ['#5CC8F5', '#2E9FD6'], // חולצה קצרה
  ['#9B7BE0', '#7254C4'], // שרוולים ארוכים
  ['#3BA88E', '#23806A'], // ז׳קט
  ['#E8604C', '#C2412F'], // מעיל
  ['#3F7BC4', '#2A5A99']  // מעיל חורף
];

export function Outfit({ o, night, kind, wind, iata }) {
  const local = localTouch(iata);
  const tr = useT();
  const t = o.tier;
  const [c1, c2] = PALETTE[t];
  const shorts = t <= 1;
  const sleeves = t >= 2;
  const coat = t >= 4;
  const winter = t >= 5;
  const cold = t >= 4;
  const hot = t === 0;
  const windy = wind >= 25;
  const skin = '#F5C9A5', skinD = '#E8AE85';
  const id = `wx${t}${o.umbrella ? 'u' : ''}`;
  return (
    <svg className={`wx-figure${local.scene ? ' has-place' : ''}${cold ? ' is-cold' : ''}${hot ? ' is-hot' : ''}${windy ? ' is-windy' : ''}`} viewBox={local.scene ? '-62 0 202 190' : '-15 0 170 190'} preserveAspectRatio="xMidYMax meet" role="img" aria-label={tr('דמות לבושה: {text}', { text: o.text })}>
      <defs>
        <linearGradient id={`${id}-top`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c1} /><stop offset="1" stopColor={c2} /></linearGradient>
        <linearGradient id={`${id}-leg`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={night ? '#7D97C2' : coat ? '#34495E' : '#4A6FA5'} /><stop offset="1" stopColor={night ? '#5F7CAD' : coat ? '#22313F' : '#34548A'} /></linearGradient>
        <radialGradient id={`${id}-face`} cx=".45" cy=".4" r=".65"><stop offset="0" stopColor="#FBD9BC" /><stop offset="1" stopColor={skin} /></radialGradient>
        <radialGradient id="wx-glow" cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="rgba(255,233,168,.28)" /><stop offset="1" stopColor="rgba(255,233,168,0)" /></radialGradient>
        <linearGradient id={`${id}-umb`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#FF7A59" /><stop offset=".5" stopColor="#F2545B" /><stop offset="1" stopColor="#D63D5A" /></linearGradient>
      </defs>

      {/* האתר המוכר של היעד, מאחור */}
      <Landmark scene={local.scene} night={night} />
      {/* רקע: שמש, ירח וכוכבים, גשם, שלג, רוח */}
      {(o.sun || kind === 'partly') && !night && (
        <g className="wx-sun">
          <circle cx="118" cy="22" r="12" fill="#FFD54A" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <line key={a} x1={118 + 16 * Math.cos(a * Math.PI / 180)} y1={22 + 16 * Math.sin(a * Math.PI / 180)} x2={118 + 22 * Math.cos(a * Math.PI / 180)} y2={22 + 22 * Math.sin(a * Math.PI / 180)} stroke="#FFC93C" strokeWidth="3" strokeLinecap="round" />)}
        </g>
      )}
      {night && (
        <g>
          <path d="M120 12a12 12 0 1 0 8 21a10 10 0 0 1-8-21z" fill="#FFE9A8" className="wx-moon" />
          {[[16, 18], [34, 8], [104, 46], [12, 60]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.8" fill="#fff" className="wx-star" style={{ animationDelay: `${i * 0.7}s` }} />)}
        </g>
      )}
      {(kind === 'rain' || kind === 'storm') && [10, 26, 40, 98, 112, 126, 18, 120].map((x, i) => (
        <line key={i} className="wx-drop" x1={x} y1={8 + (i % 4) * 14} x2={x - 3} y2={18 + (i % 4) * 14} stroke="#6BB6EE" strokeWidth="2.6" strokeLinecap="round" style={{ animationDelay: `${(i * 0.19).toFixed(2)}s` }} />
      ))}
      {o.snow && [12, 30, 108, 126, 20, 116, 40].map((x, i) => (
        <g key={i} className="wx-flake" style={{ animationDelay: `${(i * 0.45).toFixed(2)}s` }}>
          <circle cx={x} cy={14 + (i % 3) * 22} r={i % 2 ? 2.6 : 3.4} fill="#fff" />
        </g>
      ))}
      {windy && [[6, 70], [2, 92], [10, 114]].map(([x, y], i) => (
        <path key={i} className="wx-wind" d={`M${x} ${y}h20q6 0 6-5`} stroke="#9FC3E0" strokeWidth="2.4" fill="none" strokeLinecap="round" style={{ animationDelay: `${i * 0.35}s` }} />
      ))}

      {/* עננים לפי מזג האוויר */}
      {['cloudy', 'partly', 'rain', 'storm', 'sleet', 'snow', 'fog'].includes(kind) && (() => {
        const dark = kind === 'rain' || kind === 'storm' || kind === 'sleet';
        const tone = night ? (dark ? '#5D6F8F' : '#8697B5') : dark ? '#B7C4D3' : '#FFFFFF';
        const back = night ? '#46597A' : dark ? '#9FB0C3' : '#E3EEF8';
        return (
          <g>
            <Cloud x={kind === 'partly' ? 28 : 112} y={30} s={1.1} tone={back} cls="wx-drift-b" />
            <Cloud x={22} y={20} s={1.25} tone={tone} cls="wx-drift" />
            {kind !== 'partly' && <Cloud x={122} y={48} s={0.9} tone={tone} cls="wx-drift" />}
            {kind === 'storm' && <path d="M118 52l-6 12h6l-4 11 11-15h-6l4-8z" fill="#FFD54A" />}
          </g>
        );
      })()}
      {kind === 'fog' && [96, 120, 144].map((y, i) => <rect key={y} x={i % 2 ? -10 : 0} y={y} width="150" height="5" rx="2.5" fill={night ? 'rgba(255,255,255,.18)' : 'rgba(255,255,255,.75)'} />)}
      {/* קרקע */}
      <path d={`M${local.scene ? -62 : -15} 176q${local.scene ? 101 : 85}-10 ${local.scene ? 202 : 170} 0v14H${local.scene ? -62 : -15}z`} fill={o.snow ? '#F4F8FC' : night ? '#2A3D63' : '#CFE8C2'} />
      {night && <ellipse cx="70" cy="100" rx="56" ry="80" fill="url(#wx-glow)" />}
      {/* צל על הקרקע */}
      <ellipse className="wx-shadow" cx="70" cy="181" rx="30" ry="5" fill="rgba(14,42,71,.16)" />

      <g className="wx-body">
        {/* רגליים */}
        {shorts ? (
          <>
            <rect x="55" y="128" width="12" height="40" rx="6" fill={skin} />
            <rect x="73" y="128" width="12" height="40" rx="6" fill={skin} />
            <path d="M51 120h38v18q0 4-4 4H72l-2-7-2 7H55q-4 0-4-4z" fill={`url(#${id}-leg)`} />
          </>
        ) : (
          <>
            <path d="M53 120h16l-1 48h-13z" fill={`url(#${id}-leg)`} />
            <path d="M71 120h16l-2 48H72z" fill={`url(#${id}-leg)`} />
          </>
        )}
        <path d="M50 168h18q3 0 3 4v2H47q0-6 3-6z" fill={o.snow ? '#9A6A48' : night ? '#4B5A70' : '#2B3442'} />
        <path d="M72 168h18q3 0 3 6H69v-2q0-4 3-4z" fill={o.snow ? '#9A6A48' : night ? '#4B5A70' : '#2B3442'} />

        {/* יד שמאל (בצד הצופה): לצד הגוף */}
        <g className="wx-arm-l">
          <rect x="40" y="74" width="13" height="44" rx="6.5" fill={sleeves ? `url(#${id}-top)` : skin} transform="rotate(8 46 76)" />
          {!sleeves && <rect x="39" y="72" width="15" height="15" rx="6" fill={`url(#${id}-top)`} transform="rotate(8 46 76)" />}
          <circle cx="40" cy="119" r="6.5" fill={winter ? '#C0392B' : skin} />
          <HandItem item={local.item} />
        </g>

        {/* גוף */}
        <path d={coat ? 'M47 72q23-8 46 0l5 66q-28 7-56 0z' : 'M48 72q22-8 44 0l2 52q-24 6-48 0z'} fill={`url(#${id}-top)`} />
        {coat && <path d="M70 70v68" stroke="rgba(0,0,0,.2)" strokeWidth="2" />}
        {coat && [88, 104, 120].map((y) => <circle key={y} cx="75" cy={y} r="2.2" fill="rgba(255,255,255,.55)" />)}
        {coat && <path d="M52 112h12v10H52zM76 112h12v10H76z" fill="rgba(0,0,0,.12)" rx="2" />}
        {t === 3 && <><path d="M70 72v50" stroke="rgba(255,255,255,.7)" strokeWidth="1.6" strokeDasharray="2 2" /><path d="M54 80q16 6 32 0" stroke="rgba(0,0,0,.15)" strokeWidth="3" fill="none" /></>}
        {t === 1 && <text x="70" y="104" textAnchor="middle" fontSize="13" fontWeight="800" fill="rgba(255,255,255,.85)">✈</text>}
        {t === 0 && <path d="M58 72q12 12 24 0" fill={skin} />}

        {/* צוואר וראש */}
        <rect x="64" y="60" width="12" height="13" rx="4" fill={skinD} />
        <g className="wx-head">
          <circle cx="70" cy="44" r="22" fill={`url(#${id}-face)`} />
          <ellipse cx="48" cy="46" rx="4" ry="5.5" fill={skin} /><ellipse cx="92" cy="46" rx="4" ry="5.5" fill={skin} />
          {winter ? (
            <g>
              <path d="M46 40a24 22 0 0 1 48 0v3H46z" fill="#E74C3C" />
              <path d="M46 38h48v7H46z" fill="#C0392B" />
              {[50, 56, 62, 68, 74, 80, 86].map((x) => <line key={x} x1={x} y1="38" x2={x} y2="45" stroke="rgba(255,255,255,.25)" strokeWidth="1.4" />)}
              <circle cx="70" cy="17" r="5.5" fill="#fff" className="wx-pompom" />
            </g>
          ) : (
            <g>
              <path d="M47 42q-1-22 23-22t23 20q-8-9-22-9q-6 0-12 4q-6 1-12 7z" fill="#5A3A2B" />
              <path d="M58 25q8-4 18-1" stroke="#7A5440" strokeWidth="2.4" fill="none" strokeLinecap="round" />
              <Hat hat={local.hat} />
            </g>
          )}
          {/* עיניים: מצמוץ, או משקפי שמש */}
          {o.sun ? (
            <g>
              <rect x="55" y="41" width="12" height="8" rx="3.5" fill="#1C2733" />
              <rect x="73" y="41" width="12" height="8" rx="3.5" fill="#1C2733" />
              <path d="M67 44h6" stroke="#1C2733" strokeWidth="2" />
              <path d="M57 43l4-1" stroke="rgba(255,255,255,.6)" strokeWidth="1.5" strokeLinecap="round" />
            </g>
          ) : (
            <g className="wx-eyes">
              <ellipse cx="62" cy="45" rx="2.4" ry="3" fill="#2B2B33" />
              <ellipse cx="78" cy="45" rx="2.4" ry="3" fill="#2B2B33" />
              <circle cx="62.8" cy="44" r=".8" fill="#fff" /><circle cx="78.8" cy="44" r=".8" fill="#fff" />
            </g>
          )}
          <circle cx="57" cy="53" r="3.5" fill={cold ? '#F59A9A' : '#F7A8A0'} opacity={cold ? 0.9 : 0.55} />
          <circle cx="83" cy="53" r="3.5" fill={cold ? '#F59A9A' : '#F7A8A0'} opacity={cold ? 0.9 : 0.55} />
          {/* תמיד מחייכת: חיוך פתוח עם לשון קטנה */}
          <path d="M62 53q8 9 16 0z" fill="#9C4A3A" />
          <path d="M66 57q4 2.2 8 0q-4-2.5-8 0z" fill="#F27D7D" />
          <path d="M62 53q8 9 16 0" stroke="#9C4A3A" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          {hot && <path className="wx-sweat" d="M89 30q3 5 0 7q-3-2 0-7z" fill="#7EC8F2" />}
        </g>

        {!winter && <NeckItem item={local.item} />}
        {/* צעיף ברוח */}
        {winter && (
          <g>
            <path d="M52 64q18 8 36 0v8q-18 7-36 0z" fill="#FFB020" />
            <path className="wx-scarf" d="M78 70q2 14 0 26h9q2-12-1-25z" fill="#F59E0B" />
            <path d="M80 82h7M80 88h7" stroke="rgba(255,255,255,.5)" strokeWidth="1.5" />
          </g>
        )}

        {/* יד ימין: מחזיקה מטרייה, או מנופפת לשלום */}
        {o.umbrella ? (
          <g className="wx-umbrella">
            <path d="M101 48v58" stroke="#455A64" strokeWidth="2.6" />
            <path d="M101 106q0 6-5 6" stroke="#455A64" strokeWidth="2.6" fill="none" strokeLinecap="round" />
            <path d="M64 50a37 22 0 0 1 74 0q-6-5-12.3 0q-6.2-5-12.4 0q-6.1-5-12.3 0q-6.2-5-12.3 0q-6.2-5-12.4 0q-6.2-5-12.3 0z" fill={`url(#${id}-umb)`} />
            <path d="M101 28v22M84 32l-4 18M118 32l4 18" stroke="rgba(255,255,255,.35)" strokeWidth="1.4" />
            <circle cx="101" cy="27" r="2.4" fill="#455A64" />
            <g>
              <path d="M86 76q14 6 15 28" stroke={sleeves ? c2 : skin} strokeWidth="13" strokeLinecap="round" fill="none" />
              <circle cx="101" cy="104" r="6" fill={winter ? '#C0392B' : skin} />
            </g>
          </g>
        ) : (
          <g className="wx-arm-wave">
            <rect x="91" y="40" width="13" height="40" rx="6.5" fill={sleeves ? `url(#${id}-top)` : skin} />
            {!sleeves && <rect x="90" y="66" width="14" height="15" rx="6" fill={`url(#${id}-top)`} />}
            <circle cx="97.5" cy="38" r="6.5" fill={winter ? '#C0392B' : skin} />
          </g>
        )}
      </g>
    </svg>
  );
}
