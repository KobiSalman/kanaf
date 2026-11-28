import { NextResponse } from 'next/server';
import { sharedCacheEnabled, cacheGet, cacheSet, usageToday, inCooldown } from '../../../lib/cache';

export const dynamic = 'force-dynamic';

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
    sharedCacheConnected: sharedCacheEnabled,
    sharedCacheWorks,
    message: sharedCacheWorks
      ? 'המטמון המשותף מחובר ועובד ✓'
      : sharedCacheEnabled
        ? 'פרטי החיבור קיימים, אבל המטמון לא הגיב. כדאי לבדוק את מסד הנתונים ב-Vercel.'
        : 'המטמון המשותף לא מחובר: לא נמצאו KV_REST_API_URL ו-KV_REST_API_TOKEN בפרויקט.'
  });
}
