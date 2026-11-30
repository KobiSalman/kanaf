// "יש אוכל בטיסה?": לפי החברה המפעילה ואורך הקו. הנתונים ב-data/meals.json, עם מקורות, ומתעדכנים במשימה השבועית.
// כשאין לנו מידע על החברה או על סוג הקו הזה, אומרים את זה במפורש ולא מנחשים
import MEALS from '../data/meals.json';
import { heT } from './i18n';

export const LONG_KM = 5000; // קו ארוך: ארה״ב, דרום אמריקה, המזרח הרחוק

const TEXT = {
  ly: {
    short: 'גם בטיסות לאירופה מגישים ארוחה קלה ושתייה: כריך או פוקי בול.',
    long: 'ארוחה מלאה ושתייה כלולות בכל סוג כרטיס. בטיסות של יותר משבע שעות מגישים גם ארוחה שנייה לפני הנחיתה.'
  },
  nofree: { any: 'אין אוכל או שתייה חינם. אפשר לקנות במטוס, או להביא אוכל מהבית (בבידוק מגבילים רק נוזלים).' },
  israir: { short: 'אוכל ושתייה בתשלום: כריכים ושתייה קלה שאפשר לקנות במטוס.' },
  arkia: { long: 'בטיסות הארוכות מגישים ארוחה, אבל זה תלוי בסוג הכרטיס. כדאי לבדוק בהזמנה.' }
};
const GENERIC = {
  included: { short: 'ארוחה או חטיף ושתייה כלולים בכרטיס.', long: 'ארוחה ושתייה כלולות בכרטיס.' },
  paid: { short: 'אין ארוחות חינם. אפשר לקנות אוכל ושתייה במטוס.', long: 'אין ארוחות חינם. אפשר לקנות אוכל ושתייה במטוס.' },
  depends: { short: 'תלוי בסוג הכרטיס. כדאי לבדוק בהזמנה.', long: 'תלוי בסוג הכרטיס. כדאי לבדוק בהזמנה.' }
};

// distanceKm: אורך הקו. kind: included | paid | depends | unknown
export function mealInfo(iata, { distanceKm = null } = {}, t = heT) {
  const long = distanceKm != null && distanceKm >= LONG_KM;
  const side = long ? 'long' : 'short';
  const a = iata ? MEALS.airlines[iata] : null;
  const kind = a?.[side];
  if (!kind) return { kind: 'unknown', known: false, text: t('אין בידינו מידע על הארוחות בטיסה הזו. כדאי לבדוק באתר של החברה או בהזמנה.'), sources: [] };
  const own = a.note && TEXT[a.note] ? TEXT[a.note][side] || TEXT[a.note].any : null;
  return {
    kind, known: true, long,
    text: t.raw(own || GENERIC[kind][side]),
    sources: (a.src || []).map((i) => MEALS.sources[i]).filter(Boolean)
  };
}

export const MEAL_LABEL = { included: 'כלול', paid: 'בתשלום', depends: 'תלוי בכרטיס', unknown: 'אין לנו מידע' };
export const mealLabel = (kind, t = heT) => t.raw(MEAL_LABEL[kind] || '');

// כל הנוסחים, כדי שבדיקת התרגומים תמצא אותם
export const MEAL_TEXTS = [...Object.values(TEXT).flatMap((x) => Object.values(x)), ...Object.values(GENERIC).flatMap((x) => Object.values(x)), ...Object.values(MEAL_LABEL)];
