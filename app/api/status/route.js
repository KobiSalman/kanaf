import { NextResponse } from 'next/server';
import { fullBoard, titleCase } from '../../../lib/iaa';
import { boardSummary } from '../../../lib/airportStatus';
import { cdnHeaders, noStore } from '../../../lib/cache';
import { tOf } from '../../../lib/i18nServer';

export const dynamic = 'force-dynamic';

// "מצב השדה עכשיו" בלשונית "מי טס": ביטולים, עיכובים והמראות בזמן, מתוך הלוח של נתב״ג (בלי עלות)
export async function GET(request) {
  const t = tOf(request);
  let board;
  try { board = await fullBoard(); } catch {
    return NextResponse.json({ error: t('הלוח של נתב״ג לא זמין כרגע.') }, { status: 502, headers: noStore });
  }
  const s = boardSummary(board.rows);
  const cancelled = s.cancelled.map((c) => ({ ...c, city: t.lang === 'he' ? c.city : titleCase(c.cityEn) || c.city }));
  return NextResponse.json({ ...s, cancelled, at: new Date(board.at).toISOString() }, { headers: cdnHeaders(120, 300) });
}
