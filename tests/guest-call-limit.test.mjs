// Red team 20 Dec 2026: guest call settings are limited per caller before any relay credentials.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker, { guestCallAllowed } from '../cloudflare/site-worker.js';

const ROOM = '61025000-0000-4000-8000-000000000091';
const req = (ip = '203.0.113.9') => new Request('https://sotakece.com/api/guest-call-config?room=' + ROOM, { headers: { 'cf-connecting-ip': ip, 'x-forwarded-for': '1.2.3.4' } });
const limiter = (max) => { const seen = new Map(); return { keys: seen, async limit({ key }) { const n = (seen.get(key) || 0) + 1; seen.set(key, n); return { success: n <= max }; } }; };

test('the limit is keyed on Cloudflare\'s address, not X-Forwarded-For', async () => {
  const L = limiter(10);
  await guestCallAllowed(req(), { GUEST_CALL_LIMIT: L });
  assert.deepEqual([...L.keys.keys()], ['203.0.113.9']);
});
test('after 10 a minute the Worker answers 429 without running the handler', async () => {
  const env = { GUEST_CALL_LIMIT: limiter(10) };
  for (let i = 0; i < 10; i++) assert.equal((await worker.fetch(req(), env)).status, 200);
  const r = await worker.fetch(req(), env);
  assert.equal(r.status, 429);
  assert.equal(r.headers.get('retry-after'), '60');
  assert.equal((await worker.fetch(req('198.51.100.1'), env)).status, 200);
});
test('local tests (no ASSETS) run without the limiter', async () => {
  assert.equal(await guestCallAllowed(req(), {}), true);
  assert.equal(await guestCallAllowed(req(), { GUEST_CALL_LIMIT: { limit: async () => { throw new Error('down'); } } }), true);
});
test('on the deployed Worker a missing or failing limiter refuses the call', async () => {
  const ASSETS = { fetch: async () => new Response('') };
  const STRICT_LIMIT = { idFromName: n => n, get: () => ({ fetch: async () => Response.json({ success: true }) }) };
  assert.equal(await guestCallAllowed(req(), { ASSETS }), false);
  assert.equal(await guestCallAllowed(req(), { ASSETS, GUEST_CALL_LIMIT: { limit: async () => { throw new Error('down'); } } }), false);
  assert.equal((await worker.fetch(req(), { ASSETS })).status, 429);
  assert.equal(await guestCallAllowed(req(), { ASSETS, GUEST_CALL_LIMIT: limiter(10), STRICT_LIMIT }), true);
});
test('wrangler.jsonc declares the binding', () => {
  assert.match(readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8'), /"name": "GUEST_CALL_LIMIT", "namespace_id": "20261220", "simple": \{ "limit": 10, "period": 60 \}/);
});
