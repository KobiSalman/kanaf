import { redisPipeline, noStore } from '../../../lib/cache';
import { statsKeyOk, lastDays } from '../../../lib/stats';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  const k = new URL(req.url).searchParams.get('k');
  if (!statsKeyOk(k)) return Response.json({ error: 'forbidden' }, { status: 403, headers: noStore });
  const days = lastDays(14);
  const cmds = days.flatMap((d) => [['PFCOUNT', `st:v:${d}`], ['PFCOUNT', `st:r:${d}`], ['PFCOUNT', `st:fo:${d}`], ['GET', `st:f:${d}`], ['HGETALL', `st:s:${d}`]]);
  const week = days.slice(0, 7);
  cmds.push(['PFCOUNT', ...week.map((d) => `st:v:${d}`)], ['PFCOUNT', ...week.map((d) => `st:fo:${d}`)]);
  cmds.push(['SCARD', 'hist:flights']);
  const r = await redisPipeline(cmds);
  const rows = days.map((d, i) => {
    const [v, ret, fo, f, s] = r.slice(i * 5, i * 5 + 5);
    const src = {};
    for (let j = 0; j < (s || []).length; j += 2) src[s[j]] = Number(s[j + 1]);
    return { date: d, visitors: v || 0, returning: ret || 0, openers: fo || 0, opens: Number(f || 0), src };
  });
  const [weekVisitors, weekOpeners, histFlights] = r.slice(days.length * 5);
  return Response.json({ rows, week: { visitors: weekVisitors || 0, openers: weekOpeners || 0 }, histFlights: histFlights || 0 }, { headers: noStore });
}
