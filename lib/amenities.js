// מה יש במטוס (מחלקת תיירים): שקעים, מסך אישי, בידור לטלפון ו-Wi-Fi, לפי חברת התעופה המפעילה ודגם המטוס.
// הנתונים ב-data/amenities.json, ממה שהחברות והמקורות מפרסמים, ומתעדכנים במשימה השבועית
import DATA from '../data/amenities.json';

const FIELDS = ['power', 'screen', 'stream', 'wifi'];

// קו ארוך: 5,000 ק״מ ומעלה מנתב״ג (ארה״ב, דרום אמריקה, תאילנד...)
export const LONG_HAUL_KM = 5000;

// type: קוד ICAO של הדגם (A21N, B788...). בלי דגם: כלל לקווים ארוכים (longHaul) אם הקו ארוך, ואחרת כלל לכל הצי ('*').
// אל על: בכל קו ארוך יש מסך אישי ושקע טעינה (קובי, לשעבר דייל באל על; הקווים האלה מוטסים ב-787 וב-777)
export function amenitiesFor(airline, type, { distanceKm = null } = {}) {
  const rules = DATA.airlines[airline];
  if (!rules) return null;
  const exact = type ? rules.find((r) => r.types.includes(type)) : null;
  const long = !exact && distanceKm != null && distanceKm >= LONG_HAUL_KM ? rules.find((r) => r.longHaul) : null;
  const any = rules.find((r) => r.types.includes('*'));
  const r = exact || long || any;
  if (!r) return null;
  const out = { airline, type: exact ? type : null, whole: !exact && !long, longHaul: !!long };
  for (const k of FIELDS) if (r[k] !== undefined) out[k] = r[k];
  // מה שלא ידוע בדגם המדויק אבל ידוע לכל הצי (למשל Wi-Fi)
  if (exact && any) for (const k of FIELDS) if (out[k] === undefined && any[k] !== undefined) out[k] = any[k];
  if (!FIELDS.some((k) => out[k] !== undefined)) return null;
  out.sources = [...new Set([...(r.src || []), ...((exact && any?.src) || [])])].map((i) => DATA.sources[i]).filter(Boolean);
  return out;
}

export const AMENITIES_UPDATED = DATA.updatedAt;
