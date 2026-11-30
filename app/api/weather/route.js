import { NextResponse } from 'next/server';
import { AIRPORTS } from '../../../lib/airports';
import { forecastAt, pickAt } from '../../../lib/weather';
import { weatherLabel, outfitFor } from '../../../lib/outfit';
import { cdnHeaders, noStore } from '../../../lib/cache';
import { tOf } from '../../../lib/i18nServer';

// מזג האוויר בשדה היעד ברגע הנחיתה. at: זמן הנחיתה במילישניות (UTC)
export async function GET(request) {
  const t = tOf(request);
  const { searchParams } = new URL(request.url);
  const iata = String(searchParams.get('iata') || '').toUpperCase();
  const at = Number(searchParams.get('at'));
  const c = AIRPORTS[iata];
  if (!c || !at) return NextResponse.json({ found: false }, { headers: noStore });
  try {
    const w = pickAt(await forecastAt(c[0], c[1]), at);
    if (!w) return NextResponse.json({ found: false }, { headers: cdnHeaders(600, 1800) });
    if (w.tooFar) return NextResponse.json({ found: false, tooFar: true, from: w.from }, { headers: cdnHeaders(3600, 7200) });
    return NextResponse.json({ found: true, ...w, ...weatherLabel(w, t), outfit: outfitFor(w, t) }, { headers: cdnHeaders(600, 1800) });
  } catch {
    return NextResponse.json({ found: false, error: true }, { headers: noStore });
  }
}
