// מה ללבוש בנחיתה, לפי הטמפרטורה המורגשת, גשם, שלג ושמש
import { heT } from './i18n';

export function weatherKind(sym) {
  const s = String(sym || '');
  if (/thunder/.test(s)) return 'storm';
  if (/snow/.test(s)) return 'snow';
  if (/sleet/.test(s)) return 'sleet';
  if (/rain/.test(s)) return 'rain';
  if (/fog/.test(s)) return 'fog';
  if (/cloudy/.test(s) && !/partly/.test(s)) return 'cloudy';
  if (/partlycloudy|fair/.test(s)) return 'partly';
  if (/clearsky/.test(s)) return 'clear';
  return 'cloudy';
}

const LABEL = {
  storm: 'סופת רעמים', snow: 'שלג', sleet: 'שלג מעורב בגשם', rain: 'גשם', fog: 'ערפל',
  cloudy: 'מעונן', partly: 'מעונן חלקית', clear: 'בהיר'
};
const ICON = { storm: '⛈️', snow: '❄️', sleet: '🌨️', rain: '🌧️', fog: '🌫️', cloudy: '☁️', partly: '⛅', clear: '☀️' };

export function weatherLabel(w, t = heT) {
  const k = weatherKind(w.sym);
  const light = /light/.test(w.sym || '') && (k === 'rain' || k === 'snow');
  const heavy = /heavy/.test(w.sym || '');
  const night = /_night/.test(w.sym || '');
  const label = light ? t(k === 'rain' ? 'גשם קל' : 'שלג קל') : heavy ? t(k === 'rain' ? 'גשם כבד' : k === 'snow' ? 'שלג כבד' : LABEL[k]) : t(LABEL[k]);
  return { kind: k, label, icon: k === 'clear' && night ? '🌙' : ICON[k], night };
}

// שכבות הלבוש: מהקל לכבד. הדמות מצוירת לפי tier
export function outfitFor(w, t = heT) {
  const f = w.feels ?? w.temp;
  const k = weatherKind(w.sym);
  const wet = ['rain', 'storm', 'sleet'].includes(k) || (w.rain ?? 0) >= 0.3 * (w.span || 1);
  const snow = k === 'snow' || k === 'sleet';
  const night = /_night/.test(w.sym || '');
  let tier, text;
  if (f <= 2) { tier = 5; text = t('מעיל חורף, כובע, צעיף וכפפות'); }
  else if (f <= 9) { tier = 4; text = t('מעיל חם'); }
  else if (f <= 15) { tier = 3; text = t('ז׳קט או סווטשירט'); }
  else if (f <= 21) { tier = 2; text = t('שרוולים ארוכים, ואולי שכבה דקה'); }
  else if (f <= 27) { tier = 1; text = t('חולצה קצרה'); }
  else { tier = 0; text = t('בגדים קלים, וכדאי לשתות'); }
  const extras = [];
  if (snow) extras.push(t('נעליים סגורות'));
  else if (wet) extras.push(t('מטרייה'));
  if (k === 'clear' && !night && f >= 18) extras.push(t('משקפי שמש'));
  return { tier, text, extras, umbrella: wet && !snow, snow, sun: k === 'clear' && !night && f >= 18 };
}
