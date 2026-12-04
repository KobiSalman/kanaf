import { redisPipeline, rateLimited, noStore } from '../../../lib/cache';
import { statsDay } from '../../../lib/stats';

export const dynamic = 'force-dynamic';
const KEEP = 120 * 86400;

export async function POST(req) {
  try {
    const b = await req.json();
    if (!['visit', 'flight'].includes(b?.k) || !/^[a-z0-9]{8,24}$/.test(b?.id || '')) return new Response(null, { status: 204, headers: noStore });
    const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'x';
    if (await rateLimited(`t:${ip}`, 60, 3600)) return new Response(null, { status: 204, headers: noStore });
    const d = statsDay();
    const cmds = [];
    if (b.k === 'visit') {
      const src = String(b.src || 'direct').toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 40) || 'direct';
      cmds.push(['PFADD', `st:v:${d}`, b.id], ['HINCRBY', `st:s:${d}`, src, 1], ['EXPIRE', `st:v:${d}`, KEEP], ['EXPIRE', `st:s:${d}`, KEEP]);
      if (/^\d{4}-\d{2}-\d{2}$/.test(b.first || '') && b.first < d) cmds.push(['PFADD', `st:r:${d}`, b.id], ['EXPIRE', `st:r:${d}`, KEEP]);
    } else {
      cmds.push(['INCR', `st:f:${d}`], ['PFADD', `st:fo:${d}`, b.id], ['EXPIRE', `st:f:${d}`, KEEP], ['EXPIRE', `st:fo:${d}`, KEEP]);
    }
    await redisPipeline(cmds);
  } catch {}
  return new Response(null, { status: 204, headers: noStore });
}
