import { NextResponse } from 'next/server';
import { sharedCacheEnabled, cacheGet, cacheSet, usageToday, inCooldown } from '../../../lib/cache';
import { DAILY_CAP, DAILY_CREDITS, MONTHLY_CREDITS, credits24h } from '../../../lib/fr24';

export const dynamic = 'force-dynamic';

async function fr24Usage() {
  if (!process.env.FR24_API_TOKEN) return null;
  try {
    const res = await fetch('https://fr24api.flightradar24.com/api/usage', { cache: 'no-store', headers: { Accept: 'application/json', 'Accept-Version': 'v1', Authorization: `Bearer ${process.env.FR24_API_TOKEN}` } });
    return res.ok ? await res.json() : { error: res.status };
  } catch {
    return { error: 'unreachable' };
  }
}

// בדיקת מצב: האם המטמון המשותף מחובר ועובד (בלי לחשוף סודות)
export async function GET() {
  let sharedCacheWorks = false;
  if (sharedCacheEnabled) {
    try {
      const stamp = Date.now();
      await cacheSet('health:ping', stamp, 60);
      const got = await cacheGet('health:ping');
      sharedCacheWorks = got?.value === stamp;
    } catch {}
  }
  return NextResponse.json({
    ok: true,
    aviationstackKey: Boolean(process.env.AVIATIONSTACK_KEY),
    adsbKey: Boolean(process.env.ADSB_API_KEY),
    adsbRequestsToday: await usageToday('adsb'),
    // true = adsb.lol החזיר "יותר מדי בקשות", וכל האתר בהפסקה קצרה ממנו
    adsbCooldown: await inCooldown('adsb'),
    // Flightradar24: האם יש מפתח, כמה בקשות היום מתוך התקרה, והאם בהפסקה
    fr24Key: Boolean(process.env.FR24_API_TOKEN),
    fr24RequestsToday: await usageToday('fr24'),
    fr24DailyCap: DAILY_CAP(),
    fr24MonthlyCredits: MONTHLY_CREDITS(),
    fr24DailyCredits: DAILY_CREDITS(),
    fr24Credits24h: await credits24h({ fresh: true }),
    fr24Cooldown: await inCooldown('fr24'),
    // הניצול לפי Flightradar24 עצמו (קרדיטים), כשיש מפתח
    fr24Usage: await fr24Usage(),
    fr24Last: await cacheGet('fr24:last'),
    sharedCacheConnected: sharedCacheEnabled,
    sharedCacheWorks,
    message: sharedCacheWorks
      ? 'המטמון המשותף מחובר ועובד ✓'
      : sharedCacheEnabled
        ? 'פרטי החיבור קיימים, אבל המטמון לא הגיב. כדאי לבדוק את מסד הנתונים ב-Vercel.'
        : 'המטמון המשותף לא מחובר: לא נמצאו KV_REST_API_URL ו-KV_REST_API_TOKEN בפרויקט.'
  });
}
