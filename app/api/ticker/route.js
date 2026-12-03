import { NextResponse } from 'next/server';
import { fullBoard, titleCase } from '../../../lib/iaa';
import { tickerItems } from '../../../lib/airportStatus';
import { cdnHeaders, noStore } from '../../../lib/cache';
import { tOf } from '../../../lib/i18nServer';

export const dynamic = 'force-dynamic';

// השורה הרצה מתחת לכותרת: המראות ונחיתות אחרונות, ביטולים ועיכובים גדולים. מהלוח של נתב״ג, בלי עלות
export async function GET(request) {
  const t = tOf(request);
  let board;
  try { board = await fullBoard(); } catch {
    return NextResponse.json({ items: [] }, { status: 502, headers: noStore });
  }
  const items = tickerItems(board.rows).map((i) => ({ ...i, city: t.lang === 'he' ? i.city : titleCase(i.cityEn) || i.city }));
  return NextResponse.json({ items, at: new Date(board.at).toISOString() }, { headers: cdnHeaders(60, 180) });
}
