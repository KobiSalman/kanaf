// בונה את מפת העולם הקטנה לכנף בלי אינטרנט: גבולות מדינות (Natural Earth 1:110m דרך world-atlas)
// עם שמות בעברית ובאנגלית. הפלט נשמר ב-public/offline/world.json ונשמר בטלפון יחד עם האתר.
// הרצה: node scripts/build-world.mjs
import { readFileSync, writeFileSync } from 'fs';
import { feature } from 'topojson-client';
import countries from 'i18n-iso-countries';

const topo = JSON.parse(readFileSync('node_modules/world-atlas/countries-110m.json', 'utf8'));
const he = JSON.parse(readFileSync('node_modules/i18n-iso-countries/langs/he.json', 'utf8'));
const en = JSON.parse(readFileSync('node_modules/i18n-iso-countries/langs/en.json', 'utf8'));
countries.registerLocale(he); countries.registerLocale(en);
const fc = feature(topo, topo.objects.countries);
const r = (n) => Math.round(n * 10) / 10; // 0.1 מעלה, בערך 10 ק״מ: מספיק לשאלה "מעל איזו מדינה"
const simplify = (ring) => {
  const out = [];
  for (const [x, y] of ring) { const p = [r(x), r(y)]; const l = out[out.length - 1]; if (!l || l[0] !== p[0] || l[1] !== p[1]) out.push(p); }
  return out.length >= 4 ? out : null;
};
// שמות שהספרייה נותנת בצורה פחות מוכרת, ואזורים בלי קוד מדינה במפה
const FIX = { GB: ['בריטניה', 'United Kingdom'], 'N. Cyprus': ['קפריסין', 'Cyprus', 'CY'], Kosovo: ['קוסובו', 'Kosovo', 'XK'], Somaliland: ['סומלילנד', 'Somaliland', null] };
const list = [];
for (const f of fc.features) {
  const a2 = countries.numericToAlpha2(f.id);
  const nameEn = (a2 && countries.getName(a2, 'en', { select: 'alias' })) || f.properties.name;
  const nameHe = (a2 && countries.getName(a2, 'he')) || nameEn;
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [];
  const p = polys.map((poly) => poly.map(simplify).filter(Boolean)).filter((x) => x.length);
  const fix = FIX[a2] || FIX[f.properties.name];
  if (p.length) list.push(fix ? { a2: fix[2] !== undefined ? fix[2] : a2, he: fix[0], en: fix[1], p } : { a2: a2 || null, he: nameHe, en: nameEn, p });
}
writeFileSync('public/offline/world.json', JSON.stringify({ v: 1, src: 'Natural Earth via world-atlas 110m', countries: list }));
console.log(list.length, 'countries');
