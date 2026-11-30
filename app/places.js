// נגיעה מקומית לדמות במזג האוויר: אתר מוכר מאחוריה ופריט קטן של המקום.
// הלבוש עצמו נשאר לפי מזג האוויר, כדי ש"מה ללבוש" יישאר נכון
const P = {
  bigben: ['LHR', 'LGW', 'LTN', 'STN', 'LCY'],
  eiffel: ['CDG', 'ORY', 'BVA'],
  colosseum: ['FCO', 'CIA'],
  duomo: ['MXP', 'LIN', 'BGY'],
  parthenon: ['ATH'],
  canal: ['AMS', 'EIN'],
  gate: ['BER'],
  wheel: ['VIE'],
  liberty: ['JFK', 'EWR', 'LGA'],
  wat: ['BKK', 'DMK', 'HKT'],
  burj: ['DXB', 'DWC'],
  mosque: ['IST', 'SAW', 'AUH'],
  sagrada: ['BCN'],
  parliament: ['BUD'],
  prague: ['PRG'],
  tram: ['LIS', 'OPO'],
  onion: ['MUC'],
  alps: ['ZRH', 'GVA', 'SZG', 'INN'],
  palms: ['LCA', 'PFO', 'ETM', 'HER', 'RHO', 'SSH'],
  church: ['TBS', 'BUS', 'KUT', 'EVN'],
  azrieli: ['TLV']
};
const ITEMS = { CDG: 'baguette', ORY: 'baguette', BVA: 'baguette', FCO: 'gelato', CIA: 'gelato', AMS: 'tulip', MUC: 'pretzel', BKK: 'garland', HKT: 'garland', DMK: 'garland', ATH: 'wreath' };
const HATS = { CDG: 'beret', ORY: 'beret', BVA: 'beret', ATH: 'wreath' };
const SCENE = Object.fromEntries(Object.entries(P).flatMap(([s, codes]) => codes.map((c) => [c, s])));

export const localTouch = (iata) => ({ scene: SCENE[iata] || null, item: ITEMS[iata] || null, hat: HATS[iata] || null });

// האתר: צללית בצבע הרקע, משמאל לדמות (x מ- -55 עד 30, הקרקע ב-y 178)
export function Landmark({ scene, night }) {
  if (!scene) return null;
  const f = night ? 'rgba(255,255,255,.2)' : 'rgba(14,42,71,.16)';
  const l = night ? 'rgba(255,233,168,.75)' : 'rgba(255,255,255,.85)';
  const g = { fill: f };
  switch (scene) {
    case 'bigben': return (
      <g {...g}>
        <path d="M-52 178v-46h22v46z" /><path d="M-32 178V52h28v126z" /><path d="M-36 52h36l-4-8h-28z" /><path d="M-30 44l12-40l12 40z" />
        <circle cx="-18" cy="68" r="10" fill={l} /><circle cx="-18" cy="68" r="1.6" fill={f} />
        <line className="wx-hand-m" x1="-18" y1="68" x2="-18" y2="61" stroke={night ? '#33476E' : '#7B8CA3'} strokeWidth="1.4" strokeLinecap="round" />
        <line className="wx-hand-h" x1="-18" y1="68" x2="-13" y2="68" stroke={night ? '#33476E' : '#7B8CA3'} strokeWidth="1.8" strokeLinecap="round" />
        {[92, 112, 132, 152].map((y) => <rect key={y} x="-26" y={y} width="16" height="10" rx="2" fill={night ? l : 'rgba(255,255,255,.5)'} opacity={night ? 0.5 : 1} />)}
      </g>
    );
    case 'eiffel': return (
      <g {...g}>
        <path d="M-54 178l24-66l6-50l6-56h3l6 56l6 50l24 66h-14q-12-34-24-34t-24 34z" />
        <rect x="-36" y="106" width="34" height="5" rx="1" /><rect x="-28" y="58" width="18" height="4" rx="1" />
        {night && [[-19, 20], [-24, 70], [-12, 84], [-30, 126], [-6, 132], [-19, 46]].map(([x, y], i) => <circle key={i} className="wx-sparkle" cx={x} cy={y} r="1.6" fill="#FFE9A8" style={{ animationDelay: `${i * 0.33}s` }} />)}
      </g>
    );
    case 'colosseum': return (
      <g {...g}>
        <path d="M-56 178v-62q34-16 84-2v18q-10-6-18-6v52z" />
        {[0, 1, 2].map((r) => [0, 1, 2, 3, 4].map((c) => <rect key={`${r}${c}`} x={-51 + c * 13} y={126 + r * 17} width="7" height="11" rx="3.5" fill={l} opacity=".6" />))}
      </g>
    );
    case 'duomo': return (
      <g {...g}>
        <path d="M-54 178v-60l38-22l38 22v60z" />
        {[-50, -38, -26, -16, -6, 6, 18].map((x, i) => <path key={x} d={`M${x} ${118 - (i === 3 ? 46 : i % 2 ? 14 : 24)}l3-12l3 12v${(i === 3 ? 46 : i % 2 ? 14 : 24) + 4}h-6z`} />)}
        <rect x="-22" y="146" width="12" height="32" rx="6" fill={l} opacity=".5" />
      </g>
    );
    case 'parthenon': return (
      <g {...g}>
        <path d="M-56 178h82v-6h-82zM-52 172h74v-6h-74zM-52 118l37-20l37 20z" /><rect x="-52" y="118" width="74" height="7" />
        {[-48, -36, -24, -12, 0, 12].map((x) => <rect key={x} x={x} y="125" width="7" height="41" rx="2" />)}
      </g>
    );
    case 'canal': return (
      <g {...g}>
        {[[-56, 116, 22], [-34, 100, 20], [-14, 122, 22]].map(([x, y, w], i) => (
          <g key={i}><path d={`M${x} 178V${y}h4v-6h4v-6h${w - 16}v6h4v6h4V178z`} />
            {[0, 1, 2].map((r) => <rect key={r} x={x + 5} y={y + 10 + r * 18} width={w - 10} height="9" rx="1.5" fill={l} opacity=".55" />)}</g>
        ))}
        <path d="M-58 178q10-4 20 0t20 0t20 0t20 0v4h-80z" fill={night ? 'rgba(120,170,230,.3)' : 'rgba(90,169,230,.25)'} />
      </g>
    );
    case 'gate': return (
      <g {...g}>
        <rect x="-56" y="112" width="82" height="12" /><path d="M-30 112h30l-4-14h-22z" /><path d="M-22 98l7-8l7 8z" />
        {[-54, -40, -26, -10, 4, 18].map((x) => <rect key={x} x={x} y="124" width="6" height="54" rx="1.5" />)}
      </g>
    );
    case 'wheel': return (
      <g>
        <path d="M-40 178l20-64l20 64h-6l-14-48l-14 48z" fill={f} />
        <g className="wx-wheel" style={{ transformOrigin: '-20px 104px' }}>
          <circle cx="-20" cy="104" r="34" fill="none" stroke={f} strokeWidth="4" />
          {[0, 30, 60, 90, 120, 150].map((a) => <line key={a} x1={-20 - 34 * Math.cos(a * Math.PI / 180)} y1={104 - 34 * Math.sin(a * Math.PI / 180)} x2={-20 + 34 * Math.cos(a * Math.PI / 180)} y2={104 + 34 * Math.sin(a * Math.PI / 180)} stroke={f} strokeWidth="1.6" />)}
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <rect key={a} x={-20 + 34 * Math.cos(a * Math.PI / 180) - 4} y={104 + 34 * Math.sin(a * Math.PI / 180) - 3} width="8" height="6" rx="1.5" fill={night ? '#FFB59A' : '#E8604C'} opacity=".75" />)}
        </g>
      </g>
    );
    case 'liberty': return (
      <g {...g}>
        <path d="M-46 178v-34h40v34z" /><path d="M-40 144l4-8h28l4 8z" />
        <path d="M-34 136q-2-30 4-50q2-10 6-12q4 2 6 12q4 18 2 50z" /><circle cx="-26" cy="66" r="6" />
        {[-34, -30, -26, -22, -18].map((x, i) => <path key={x} d={`M${x} 62l${(i - 2) * 1.5} -7l2 6z`} />)}
        <path d="M-20 90l8-46h4l-6 46z" />
        <path className="wx-flame" d="M-10 44q-4-6 0-14q4 8 0 14z" fill={night ? '#FFD15C' : '#F2A33A'} opacity=".8" />
      </g>
    );
    case 'wat': return (
      <g {...g}>
        <path d="M-56 178v-34h80v34z" /><path d="M-62 146l46-30l46 30z" /><path d="M-50 124l34-24l34 24z" /><path d="M-40 104l24-18l24 18z" />
        <path d="M-16 86v-26l2-6l2 6v26z" />
        <path d="M-62 146q-4-6 0-10M30 146q4-6 0-10M-50 124q-4-6 0-10M18 124q4-6 0-10" stroke={f} strokeWidth="3" fill="none" strokeLinecap="round" />
        <rect x="-24" y="152" width="16" height="26" rx="8" fill={l} opacity=".5" />
      </g>
    );
    case 'burj': return (
      <g {...g}>
        <path d="M-40 178v-40h8v-36h6v-34h5v-30h3v-32h2l1-6l1 6h2v32h3v30h5v34h6v36h8v40z" />
        {night && [80, 110, 140, 160].map((y, i) => <rect key={y} className="wx-sparkle" x="-20" y={y} width="2" height="5" fill="#FFE9A8" style={{ animationDelay: `${i * 0.5}s` }} />)}
      </g>
    );
    case 'mosque': return (
      <g {...g}>
        <path d="M-50 178v-38h68v38z" /><path d="M-38 140a22 22 0 0 1 44 0z" /><path d="M-50 146a9 9 0 0 1 18 0zM0 146a9 9 0 0 1 18 0z" />
        <path d="M-16 118v-8h0l0-6" stroke={f} strokeWidth="2" />
        <path d="M-58 178V70l3-12l3 12v108zM22 178V70l3-12l3 12v108z" />
      </g>
    );
    case 'sagrada': return (
      <g {...g}>
        <path d="M-58 178v-44q30-14 84 0v44z" />
        {[[-54, 76], [-42, 52], [-30, 40], [-14, 40], [-2, 52], [10, 76]].map(([x, top]) => <path key={x} d={`M${x} 136L${x + 3} ${top + 6}q3-8 6 0L${x + 12} 136z`} />)}
        {[[-54, 76], [-42, 52], [-30, 40], [-14, 40], [-2, 52], [10, 76]].map(([x, top]) => <circle key={x} cx={x + 6} cy={top + 2} r="2.6" fill={night ? '#FFB59A' : '#E8604C'} opacity=".75" />)}
        {[-46, -34, -22, -6, 6].map((x) => [0, 1, 2].map((r) => <rect key={`${x}${r}`} x={x} y={92 + r * 12} width="3" height="5" rx="1.5" fill={l} opacity=".6" />))}
      </g>
    );
    case 'parliament': return (
      <g {...g}>
        <path d="M-60 178v-36h92v36z" /><path d="M-30 142a16 18 0 0 1 32 0z" /><path d="M-15 124l1-16l1 16z" />
        {[-58, -46, 18, 30].map((x) => <path key={x} d={`M${x} 142v-14l2-6l2 6v14z`} />)}
        {[-54, -42, 6, 18].map((x) => <rect key={x} x={x} y="150" width="6" height="14" rx="3" fill={l} opacity=".5" />)}
      </g>
    );
    case 'prague': return (
      <g {...g}>
        <path d="M-40 178V96h34v82z" /><path d="M-44 96l21-30l21 30z" /><path d="M-24 66v-14l1-4l1 4v14z" />
        <path d="M-44 96l-4-16l4 0zM-2 96l4-16l-4 0z" />
        <rect x="-30" y="150" width="14" height="28" rx="7" fill={l} opacity=".5" />
        <path d="M-60 178q12-12 24 0M-6 178q12-12 24 0M18 178q12-12 24 0" stroke={f} strokeWidth="6" fill="none" />
      </g>
    );
    case 'tram': return (
      <g>
        <path d="M-58 112l40-14" stroke={f} strokeWidth="1.6" />
        <path d="M-42 116l6-10" stroke={f} strokeWidth="2" />
        <rect x="-58" y="116" width="76" height="50" rx="8" fill={night ? 'rgba(255,209,92,.55)' : 'rgba(255,193,7,.6)'} />
        <rect x="-58" y="150" width="76" height="7" fill={night ? 'rgba(255,255,255,.25)' : 'rgba(255,255,255,.8)'} />
        {[-52, -36, -20, -4].map((x) => <rect key={x} x={x} y="124" width="12" height="18" rx="2" fill={night ? 'rgba(255,233,168,.6)' : 'rgba(255,255,255,.85)'} />)}
        <circle cx="-44" cy="170" r="6" fill={f} /><circle cx="4" cy="170" r="6" fill={f} />
      </g>
    );
    case 'onion': return (
      <g {...g}>
        <path d="M-56 178v-60h80v60z" /><path d="M-52 118V70h20v48zM0 118V70h20v48z" />
        <path d="M-54 70q0-18 12-24q12 6 12 24zM-2 70q0-18 12-24q12 6 12 24z" /><path d="M-43 46v-6M9 46v-6" stroke={f} strokeWidth="2" />
        <rect x="-24" y="140" width="16" height="38" rx="8" fill={l} opacity=".5" />
      </g>
    );
    case 'alps': return (
      <g>
        <path d="M-62 178l34-70l18 28l22-52l40 94z" fill={f} />
        <path d="M-28 108l10 20l-8-4l-6 6l-6-4zM12 84l14 32l-8-6l-6 6l-6-6l-7 4z" fill={night ? 'rgba(255,255,255,.55)' : '#fff'} />
      </g>
    );
    case 'palms': return (
      <g>
        <path d="M-60 170q20-6 40 0t40 0v8h-80z" fill={night ? 'rgba(120,170,230,.3)' : 'rgba(90,169,230,.28)'} />
        {[[-40, 90], [-14, 110]].map(([x, y], i) => (
          <g key={i} fill={f}>
            <path d={`M${x} 178q-4-${(178 - y) / 2} 4-${178 - y}h3q-6 ${(178 - y) / 2} -3 ${178 - y}z`} />
            <g className="wx-palm" style={{ transformOrigin: `${x + 5}px ${y}px`, animationDelay: `${i * 0.6}s` }}>
              <path d={`M${x + 5} ${y}q-18-8-26 4q12-10 26-4zM${x + 5} ${y}q18-8 26 4q-12-10-26-4zM${x + 5} ${y}q-8-18-22-16q14 2 22 16zM${x + 5} ${y}q8-18 22-16q-14 2-22 16z`} />
            </g>
          </g>
        ))}
      </g>
    );
    case 'church': return (
      <g>
        <path d="M-62 178l30-56l20 24l24-40l34 72z" fill={f} opacity=".7" />
        <g {...g}><path d="M-36 178v-36h30v36z" /><path d="M-30 142v-16h18v16z" /><path d="M-32 126l11-18l11 18z" /><path d="M-22 108v-8M-25 103h6" stroke={f} strokeWidth="2" /></g>
      </g>
    );
    case 'azrieli': return (
      <g {...g}>
        <rect x="-54" y="62" width="22" height="116" rx="11" /><path d="M-28 178V54l22 22v102z" /><rect x="-2" y="70" width="22" height="108" />
        {night && [[-46, 90], [-22, 110], [6, 96], [-46, 140], [10, 150]].map(([x, y], i) => <rect key={i} className="wx-sparkle" x={x} y={y} width="4" height="3" fill="#FFE9A8" style={{ animationDelay: `${i * 0.4}s` }} />)}
      </g>
    );
    default: return null;
  }
}

// פריט ביד שמאל (x 40, y 119), וכובע או זר על הראש
export function HandItem({ item }) {
  switch (item) {
    case 'baguette': return <g transform="rotate(-28 40 119)"><rect x="34" y="92" width="11" height="44" rx="5.5" fill="#E2A65A" /><path d="M36 100l7-3M36 110l7-3M36 120l7-3" stroke="#B9783A" strokeWidth="1.8" strokeLinecap="round" /></g>;
    case 'gelato': return <g><path d="M34 112l6 18l6-18z" fill="#E5B36C" /><circle cx="37" cy="108" r="5" fill="#FF9EB5" /><circle cx="43" cy="107" r="5" fill="#9BE1C4" /><circle cx="40" cy="102" r="5" fill="#FFE08A" /></g>;
    case 'tulip': return <g><path d="M40 119q-2-14 0-26" stroke="#3E9B55" strokeWidth="2.2" fill="none" /><path d="M40 106q-8-2-6 6q4-2 6-6z" fill="#3E9B55" /><path d="M34 88q0 10 6 10t6-10l-3 4l-3-6l-3 6z" fill="#F2545B" /></g>;
    case 'pretzel': return <g><path d="M33 114q-4-12 7-12t7 12q-2 6-7 0q-5 6-7 0z" fill="none" stroke="#B86B2F" strokeWidth="3.4" strokeLinecap="round" /><circle cx="37" cy="108" r=".8" fill="#fff" /><circle cx="43" cy="110" r=".8" fill="#fff" /></g>;
    default: return null;
  }
}

export function NeckItem({ item }) {
  if (item !== 'garland') return null;
  return <g>{[54, 58, 62, 66, 70, 74, 78, 82, 86].map((x, i) => <circle key={x} cx={x} cy={68 + Math.sin((i / 8) * Math.PI) * 14} r="3.2" fill={i % 2 ? '#FFD15C' : '#FFF4DA'} stroke="#E8A93A" strokeWidth=".6" />)}<circle cx="70" cy="86" r="4" fill="#F2545B" /></g>;
}

export function Hat({ hat }) {
  if (hat === 'beret') return <g><path d="M46 30q2-14 26-14q20 0 22 12q-10-3-24-2q-14 1-24 4z" fill="#1F2A44" /><circle cx="72" cy="15" r="2.4" fill="#1F2A44" /></g>;
  if (hat === 'wreath') return <g>{[48, 54, 60, 66, 74, 80, 86, 92].map((x, i) => <ellipse key={x} cx={x} cy={30 - Math.sin((i / 7) * Math.PI) * 8} rx="4" ry="2.2" fill="#7BAA4B" transform={`rotate(${i < 4 ? -30 : 30} ${x} ${30 - Math.sin((i / 7) * Math.PI) * 8})`} />)}</g>;
  return null;
}
