import { NextResponse } from 'next/server';
import { fullBoard } from '../../../lib/iaa';
import { localToInstant } from '../../../lib/time';
import { cacheGet, cacheSet, noStore } from '../../../lib/cache';

export const dynamic = 'force-dynamic';

// בדיקה זמנית: האם ל-Aviationstack יש מספר שער לטיסות שממריאות מנתב״ג.
// שואלים על עד 5 טיסות שממריאות בשעתיים הקרובות (מחברות שונות), ושומרים את התוצאה ל-6 שעות,
// כדי שכניסות חוזרות לדף לא ינצלו עוד בקשות מהמכסה החינמית (100 בחודש)
export async function GET() {
  const key = process.env.AVIATIONSTACK_KEY;
  if (!key) return NextResponse.json({ error: 'no AVIATIONSTACK_KEY' }, { headers: noStore });
  const cached = await cacheGet('gatecheck:v2');
  if (cached) return NextResponse.json({ cached: true, ...cached }, { headers: noStore });

  const board = await fullBoard();
  const now = Date.now();
  const soon = board.rows
    .filter((r) => r.dir === 'D')
    .map((r) => ({ ...r, t: localToInstant(r.ptol, 'Asia/Jerusalem') }))
    .filter((r) => r.t > now + 20 * 60e3 && r.t < now + 2 * 3600e3)
    .sort((a, b) => a.t - b.t);
  // חברות שונות: אל על, וויז, ישראייר וזרות
  const picked = [];
  for (const r of soon) {
    if (picked.length >= 5) break;
    // בלי שיתופי קוד: אותה שעה ואותו יעד זו אותה טיסה
    if (picked.some((p) => p.op === r.op || (p.ptol === r.ptol && p.loc === r.loc))) continue;
    picked.push(r);
  }

  const results = [];
  for (const r of picked) {
    const flight = `${r.op}${r.no ?? r.fn}`;
    try {
      const q = `api.aviationstack.com/v1/flights?access_key=${encodeURIComponent(key)}&flight_iata=${flight}&dep_iata=TLV&limit=5`;
      let res = await fetch(`https://${q}`, { cache: 'no-store' });
      let body = await res.json().catch(() => null);
      // במסלול החינמי של Aviationstack לפעמים אין HTTPS
      if (body?.error?.code === 'https_access_restricted') { res = await fetch(`http://${q}`, { cache: 'no-store' }); body = await res.json().catch(() => null); }
      const rows = Array.isArray(body?.data) ? body.data : [];
      const today = rows.find((x) => x.departure?.iata === 'TLV') || rows[0];
      if (body?.error?.code === 'usage_limit_reached') { results.push({ flight, error: 'usage_limit_reached' }); break; }
      results.push({
        flight, to: r.loc, departs: r.ptol,
        status: res.status, error: body?.error?.code || null,
        found: !!today,
        gate: today?.departure?.gate ?? null,
        terminal: today?.departure?.terminal ?? null,
        flightDate: today?.flight_date ?? null
      });
    } catch (e) {
      results.push({ flight, error: String(e.message || e) });
    }
  }
  const out = { at: new Date().toISOString(), checked: results.length, withGate: results.filter((x) => x.gate).length, results };
  // שומרים רק תוצאה אמיתית: אם המכסה נגמרה או הייתה שגיאה, אפשר לנסות שוב מאוחר יותר
  if (results.some((x) => !x.error)) await cacheSet('gatecheck:v2', out, 6 * 3600);
  return NextResponse.json(out, { headers: noStore });
}
