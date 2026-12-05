import { buildIcs } from '../../../lib/ics';
import { tOf } from '../../../lib/i18nServer';

export const dynamic = 'force-dynamic';
const H = 3600e3;

// הכל מגיע מהדף (מספר טיסה, זמנים, שמות), כאן רק בונים את הקובץ
export async function GET(request) {
  const t = tOf(request);
  const q = new URL(request.url).searchParams;
  const flight = (q.get('f') || '').toUpperCase();
  const depAt = Number(q.get('dep')), arrAt = Number(q.get('arr')) || 0;
  const from = (q.get('from') || '').slice(0, 60), to = (q.get('to') || '').slice(0, 60);
  const fromTlv = q.get('tlv') === '1';
  if (!/^[A-Z0-9]{2}\d{1,5}[A-Z]?$/.test(flight) || !Number.isFinite(depAt) || depAt < Date.now() - 6 * H || depAt > Date.now() + 400 * 24 * H) {
    return new Response('bad request', { status: 400 });
  }
  const origin = new URL(request.url).origin;
  const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(new Date(depAt));
  const url = `${origin}${t.lang === 'he' ? '' : '/' + t.lang}/?f=${flight}&d=${date}`;
  const alarms = [
    ...(fromTlv ? [{ before: 48 * H, text: t('עוד יומיים טסים: הצ׳ק ליסט מחכה בכנף (דרכון, ביטוח, eSIM)') }] : []),
    { before: 24 * H, text: t('מחר טסים: מזג האוויר ביעד, ומה כדאי לארוז') },
    { before: (fromTlv ? 4.5 : 3) * H, text: t('היום טסים: בדקו בכנף אם יש עיכוב ומתי לצאת מהבית') }
  ];
  const body = buildIcs({ flight, depAt, arrAt, fromName: from, toName: to, url, alarms, title: t('✈️ טיסה {flight} ל{city}', { flight, city: to }) });
  return new Response(body, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="kanaf-${flight}.ics"`,
      'Cache-Control': 'no-store'
    }
  });
}
