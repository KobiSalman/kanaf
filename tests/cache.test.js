import { describe, it, expect, vi, beforeAll } from 'vitest';

describe('cachedFetch', () => {
  let cachedFetch; const calls = [];
  beforeAll(async () => {
    process.env.KV_REST_API_URL = 'https://kv.example'; process.env.KV_REST_API_TOKEN = 't';
    const store = new Map();
    vi.stubGlobal('fetch', async (_u, { body }) => {
      const [cmd, key, val] = JSON.parse(body); calls.push(cmd);
      if (cmd === 'GET') return new Response(JSON.stringify({ result: store.get(key) ?? null }));
      if (cmd === 'SET') { if (!(key.startsWith('lock:') && store.has(key))) store.set(key, val); return new Response(JSON.stringify({ result: 'OK' })); }
      if (cmd === 'DEL') { store.delete(key); return new Response(JSON.stringify({ result: 1 })); }
      return new Response(JSON.stringify({ result: null }));
    });
    ({ cachedFetch } = await import('../lib/cache.js'));
  });

  it('a fresh value is served from memory without reading Redis again', async () => {
    const fetcher = vi.fn(async () => ({ big: 'board' }));
    const opts = { freshMs: 60000, keepSeconds: 3600 };
    expect((await cachedFetch('k1', opts, fetcher)).value).toEqual({ big: 'board' });
    const before = calls.filter((c) => c === 'GET').length;
    for (let i = 0; i < 5; i++) await cachedFetch('k1', opts, fetcher);
    expect(calls.filter((c) => c === 'GET').length).toBe(before);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});
