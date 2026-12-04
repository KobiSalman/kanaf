import { NextResponse } from 'next/server';
import { fullBoard, titleCase } from '../../../lib/iaa';
import { exampleFlights } from '../../../lib/airportStatus';
import { cdnHeaders, noStore } from '../../../lib/cache';
import { tOf } from '../../../lib/i18nServer';

export const dynamic = 'force-dynamic';

// טיסות אמיתיות לדוגמה במסך הראשון, מהלוח של נתב״ג
export async function GET(request) {
  const t = tOf(request);
  let board;
  try { board = await fullBoard(); } catch {
    return NextResponse.json({ items: [] }, { status: 502, headers: noStore });
  }
  const items = exampleFlights(board.rows).map((i) => ({ ...i, city: t.lang === 'he' ? i.city : titleCase(i.cityEn) || i.city }));
  return NextResponse.json({ items }, { headers: cdnHeaders(120, 300) });
}
