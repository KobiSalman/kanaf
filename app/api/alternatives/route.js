import { NextResponse } from 'next/server';
import { fullBoard, titleCase } from '../../../lib/iaa';
import { alternativesFor, compensationFor } from '../../../lib/alternatives';
import { cdnHeaders, noStore } from '../../../lib/cache';
import { tOf } from '../../../lib/i18nServer';
import { airlineName } from '../../../lib/localize';

export const dynamic = 'force-dynamic';

// טיסה שבוטלה: טיסות חלופיות מהלוח של נתב״ג (בלי עלות, אותו מטמון של הלוח)
// ?dir=D&loc=LHR&op=LY&no=315&stol=2026-12-01T08:00:00
export async function GET(request) {
  const t = tOf(request);
  const p = new URL(request.url).searchParams;
  const dir = p.get('dir') === 'A' ? 'A' : 'D';
  const loc = (p.get('loc') || '').toUpperCase().slice(0, 4);
  const op = (p.get('op') || '').toUpperCase().slice(0, 3);
  const no = (p.get('no') || '').replace(/^0+(?=\d)/, '').slice(0, 6);
  const stol = (p.get('stol') || '').slice(0, 19);
  if (!/^[A-Z]{3}$/.test(loc)) return NextResponse.json({ error: t('חסר יעד') }, { status: 400, headers: noStore });

  let board;
  try { board = await fullBoard(); } catch {
    return NextResponse.json({ error: t('הלוח של נתב״ג לא זמין כרגע. נסה שוב בעוד כמה דקות.') }, { status: 502, headers: noStore });
  }
  const { next, list } = alternativesFor(board.rows, { dir, loc, op, no, stol });
  const loc10n = (g) => g && ({ ...g, opName: airlineName(g.opName, g.opNameEn, t), also: g.also.map((x) => ({ ...x, opName: airlineName(x.opName, x.opNameEn, t) })), city: t.lang === 'he' ? g.city : titleCase(g.cityEn) || g.city });
  return NextResponse.json({
    next: loc10n(next), list: list.map(loc10n),
    // הפיצוי לפי החוק הישראלי: חל על כל טיסה מישראל, ועל טיסה לישראל רק בחברה ישראלית
    comp: compensationFor(loc),
    at: new Date(board.at).toISOString()
  }, { headers: cdnHeaders(60, 300) });
}
