// בודק שלכל יעד בלוח של נתב״ג יש אזור זמן (lib/timezones.js) וקואורדינטות (lib/airports.js).
// בלי אזור זמן השעה ביעד מוצגת לפי ישראל; בלי קואורדינטות אין שעת נחיתה משוערת.
// שימוש: node scripts/check-airports.mjs   (יוצא עם קוד 1 אם חסר משהו)
import { readFileSync } from 'node:fs';

const RES = 'https://data.gov.il/api/3/action/datastore_search?resource_id=e83f763b-b7d7-479e-b172-ae981ddc6de5&limit=5000';
const codesIn = (file, re) => new Set([...readFileSync(new URL(`../lib/${file}`, import.meta.url), 'utf8').matchAll(re)].map((m) => m[1]));
const tz = codesIn('timezones.js', /\b([A-Z]{3})\b/g);
const coords = codesIn('airports.js', /\b([A-Z]{3}):\s*\[/g);

const res = await fetch(RES);
if (!res.ok) { console.error(`data.gov.il ${res.status}`); process.exit(2); }
const rows = (await res.json()).result.records;
const dests = new Map();
for (const r of rows) if (r.CHLOC1 && r.CHLOC1 !== 'TLV') dests.set(r.CHLOC1, `${r.CHLOC1T || ''} (${r.CHLOCCT || ''})`.trim());

const missing = [...dests].filter(([c]) => !tz.has(c) || !coords.has(c))
  .map(([c, name]) => ({ code: c, name, timezone: tz.has(c), coords: coords.has(c) }));
console.log(JSON.stringify({ destinations: dests.size, missing }, null, 1));
process.exit(missing.length ? 1 : 0);
