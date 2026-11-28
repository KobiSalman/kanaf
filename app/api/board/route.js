import { NextResponse } from 'next/server';
import { fullBoard } from '../../../lib/iaa';
import { localToInstant } from '../../../lib/time';
import { cdnHeaders, noStore } from '../../../lib/cache';
import { tOf } from '../../../lib/i18nServer';
import { localizeRow } from '../../../lib/localize';

export const dynamic = 'force-dynamic';

// לוח המראות/נחיתות של נתב״ג: חלון של שעתיים אחורה ו-12 שעות קדימה, עם חיפוש.
// ahead: כמה שעות קדימה ("הצג עוד" מוסיף 12 בכל פעם). more: יש עוד טיסות אחרי החלון
export async function GET(request) {
  const t = tOf(request);
  const { searchParams } = new URL(request.url);
  const dir = searchParams.get('dir') === 'A' ? 'A' : 'D';
  const q = (searchParams.get('q') || '').trim().toLowerCase();
  const loc = (searchParams.get('loc') || '').trim().toUpperCase().slice(0, 4);
  const ahead = Math.min(120, Math.max(12, Number(searchParams.get('ahead')) || 12));
  const hoursBack = loc ? 0.5 : 2, hoursAhead = q || loc ? Math.max(72, ahead) : ahead;

  let board;
  try { board = await fullBoard(); } catch {
    return NextResponse.json({ error: t('הלוח של נתב״ג לא זמין כרגע. נסה שוב בעוד כמה דקות.') }, { status: 502, headers: noStore });
  }
  const now = Date.now();
  const until = now + hoursAhead * 3600e3;
  const all = board.rows
    .filter((r) => r.dir === dir)
    .map((r) => ({ ...r, t: localToInstant(r.ptol, 'Asia/Jerusalem') }))
    .filter((r) => r.t && r.t > now - hoursBack * 3600e3)
    .filter((r) => !loc || r.loc === loc)
    .filter((r) => !q || [r.city, r.cityEn, r.country, r.loc, r.opName, r.op, `${r.op}${r.no ?? r.fn}`].some((x) => String(x).toLowerCase().includes(q)));
  const rows = all
    .filter((r) => r.t < until)
    .sort((a, b) => a.t - b.t)
    .slice(0, 800)
    .map((r) => localizeRow(r, t));
  const more = all.some((r) => r.t >= until);

  return NextResponse.json({ dir, rows, ahead: hoursAhead, more, at: new Date(board.at).toISOString(), stale: !!board.stale }, { headers: cdnHeaders(60, 300) });
}
