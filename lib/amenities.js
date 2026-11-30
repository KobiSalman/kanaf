// מה יש במטוס (מחלקת תיירים): שקעים, מסך אישי, בידור לטלפון ו-Wi-Fi, לפי חברת התעופה המפעילה ודגם המטוס.
// הנתונים ב-data/amenities.json, ממה שהחברות והמקורות מפרסמים, ומתעדכנים במשימה השבועית
import DATA from '../data/amenities.json';

const FIELDS = ['power', 'screen', 'stream', 'wifi'];

// type: קוד ICAO של הדגם (A21N, B788...). בלי דגם, רק כלל שחל על כל הצי ('*')
export function amenitiesFor(airline, type) {
  const rules = DATA.airlines[airline];
  if (!rules) return null;
  const exact = type ? rules.find((r) => r.types.includes(type)) : null;
  const any = rules.find((r) => r.types.includes('*'));
  const r = exact || any;
  if (!r) return null;
  const out = { airline, type: exact ? type : null, whole: !exact };
  for (const k of FIELDS) if (r[k] !== undefined) out[k] = r[k];
  // מה שלא ידוע בדגם המדויק אבל ידוע לכל הצי (למשל Wi-Fi)
  if (exact && any) for (const k of FIELDS) if (out[k] === undefined && any[k] !== undefined) out[k] = any[k];
  if (!FIELDS.some((k) => out[k] !== undefined)) return null;
  out.sources = [...new Set([...(r.src || []), ...((exact && any?.src) || [])])].map((i) => DATA.sources[i]).filter(Boolean);
  return out;
}

export const AMENITIES_UPDATED = DATA.updatedAt;
