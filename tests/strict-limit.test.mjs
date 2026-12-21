// Strict request limit, 21 Dec 2026: one exact count per caller, however many connections are used.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { StrictLimit, callerKey, strictTake } from '../cloudflare/strict-limit.mjs';

// A Durable Object namespace in memory: storage reads yield, and events to one object queue as on Cloudflare.
function namespace() {
  const objects = new Map();
  return { objects, idFromName: n => n, get(name) {
    if (!objects.has(name)) {
      const data = new Map(), o = { data, alarm: null, queue: Promise.resolve() };
      o.storage = {
        async get(k) { await null; return data.get(k); },
        async put(entries) { if (o.broken) throw new Error('disk'); for (const [k, v] of Object.entries(entries)) data.set(k, structuredClone(v)); },
        async setAlarm(t) { o.alarm = t; }, async deleteAll() { data.clear(); o.alarm = null; },
      };
      o.object = new StrictLimit({ storage: o.storage });
      objects.set(name, o);
    }
    const o = objects.get(name);
    return { fetch: (url, init) => { const r = o.queue.then(() => o.object.fetch(new Request(url, init))); o.queue = r.catch(() => {}); return r; } };
  } };
}
const from = ip => new Request('https://example.test/', { headers: { 'cf-connecting-ip': ip, 'x-forwarded-for': '1.2.3.4' } });

test('200 requests at once: exactly 30 get through, and another caller is unaffected', async () => {
  const ns = namespace();
  const got = await Promise.all(Array.from({ length: 200 }, () => strictTake(ns, 'a', 30)));
  assert.equal(got.filter(Boolean).length, 30);
  assert.equal(await strictTake(ns, 'b', 30), true);
});
test('never more than the limit in any 60 seconds, and the count is deleted afterwards', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
  const ns = namespace(), take = () => strictTake(ns, 'a', 2);
  assert.equal(await take(), true);
  t.mock.timers.tick(50_000); assert.equal(await take(), true);
  t.mock.timers.tick(9_999); assert.equal(await take(), false);
  t.mock.timers.tick(1); assert.equal(await take(), true); // the first one is now 60 seconds old
  assert.equal(await take(), false);
  const o = ns.objects.get('a');
  await o.object.alarm(); assert.equal(o.alarm, 1_120_000); assert.ok(o.data.size); // still in use: kept
  t.mock.timers.tick(60_000); await o.object.alarm(); assert.equal(o.data.size, 0);
});
test('a request whose count could not be saved is not reported as allowed', async () => {
  const ns = namespace();
  assert.equal(await strictTake(ns, 'a', 2), true);
  ns.objects.get('a').broken = true; await assert.rejects(strictTake(ns, 'a', 2));
  ns.objects.get('a').broken = false; assert.equal(await strictTake(ns, 'a', 2), true);
});
test('callers are keyed on the address Cloudflare saw; IPv6 on its /64 network', () => {
  assert.equal(callerKey(from('203.0.113.9')), '203.0.113.9');
  assert.equal(callerKey(from('2001:DB8:1:2:aaaa::1')), '2001:db8:1:2::/64');
  assert.equal(callerKey(from('2001:db8:1:2:ffff:1:2:3')), callerKey(from('2001:0db8:0001:0002::9')));
  assert.notEqual(callerKey(from('2001:db8:1:3::1')), callerKey(from('2001:db8:1:2::1')));
  assert.equal(callerKey(from('2001:db8::1')), '2001:db8:0:0::/64');
  assert.equal(callerKey(new Request('https://example.test/')), 'unknown');
});
test('a counter that cannot be reached throws, so each caller decides', async () => {
  await assert.rejects(strictTake({ idFromName: n => n, get: () => ({ fetch: async () => new Response('', { status: 500 }) }) }, 'a', 1));
});
test('wrangler declares the counter and the Worker exports it', () => {
  const w = readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
  assert.match(w, /"name": "STRICT_LIMIT", "class_name": "StrictLimit"/);
  assert.match(w, /"new_sqlite_classes": \["StrictLimit"\]/);
  assert.match(readFileSync(new URL('../cloudflare/site-worker.js', import.meta.url), 'utf8'), /export ?\{ ?StrictLimit ?\} from '\.\/strict-limit\.mjs'/);
});

const { guestCallAllowed } = await import('../cloudflare/site-worker.js');
const rough = { limit: async () => ({ success: true }) }, ASSETS = {};
test('guest calls: 10 a minute even when the rough limiter lets everything through', async () => {
  const env = { ASSETS, GUEST_CALL_LIMIT: rough, STRICT_LIMIT: namespace() };
  const got = await Promise.all(Array.from({ length: 80 }, () => guestCallAllowed(from('203.0.113.9'), env)));
  assert.equal(got.filter(Boolean).length, 10);
  assert.equal(await guestCallAllowed(from('198.51.100.1'), env), true);
});
test('on the deployed Worker a missing or failing strict counter refuses the call', async () => {
  const down = { idFromName: n => n, get: () => ({ fetch: async () => { throw new Error('down'); } }) };
  assert.equal(await guestCallAllowed(from('203.0.113.9'), { ASSETS, GUEST_CALL_LIMIT: rough }), false);
  assert.equal(await guestCallAllowed(from('203.0.113.9'), { ASSETS, GUEST_CALL_LIMIT: rough, STRICT_LIMIT: down }), false);
});
