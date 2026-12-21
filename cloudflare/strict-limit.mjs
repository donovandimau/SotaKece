// Strict request limit, shared by every connection (21 Dec 2026).
// Cloudflare's "ratelimits" binding only counts roughly: on 21 Dec 2026 a 30-a-minute limit let 160
// requests through in 45 seconds when each used a new connection. Here each caller has one Durable
// Object, so there is one exact count wherever the requests land. The rough binding still runs first
// at the call sites and turns away simple floods for free.
// Stored: only the times of the last minute's requests, deleted by an alarm. No address is stored.

const SPAN = 60_000; // every limit is "so many in any 60 seconds"

export class StrictLimit {
  constructor(ctx) { this.storage = ctx.storage; }

  async fetch(request) {
    const { limit } = await request.json();
    const now = Date.now();
    // Other requests to this object wait while storage is read, so two can't take the same place.
    const saved = await this.storage.get('times');
    const times = (saved || []).filter(t => t > now - SPAN);
    if (times.length >= limit) return Response.json({ success: false });
    times.push(now);
    // Saved together, before answering. If the save fails this throws, and the request isn't counted as allowed.
    await Promise.all([saved ? null : this.storage.setAlarm(now + SPAN), this.storage.put({ times })]);
    return Response.json({ success: true });
  }

  async alarm() {
    const until = Math.max(0, ...((await this.storage.get('times')) || [])) + SPAN;
    if (until > Date.now()) await this.storage.setAlarm(until);
    else await this.storage.deleteAll();
  }
}

// Who is calling: the address Cloudflare saw (a caller can't fake it). One IPv6 customer holds a whole
// /64 network and can change address at will, so IPv6 callers are counted by network.
export function callerKey(request) {
  const ip = (request.headers.get('cf-connecting-ip') || 'unknown').toLowerCase();
  if (!ip.includes(':') || ip.includes('.')) return ip;
  const [head, tail] = ip.split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const full = tail === undefined ? left : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right];
  return full.slice(0, 4).map(g => g.replace(/^0+(?=.)/, '')).join(':') + '::/64';
}

// true = allowed, false = over the limit. Throws if the counter can't be reached: each call site
// decides whether that refuses the request.
export async function strictTake(namespace, name, limit) {
  const stub = namespace.get(namespace.idFromName(name));
  const res = await stub.fetch('https://strict-limit/', { method: 'POST', body: JSON.stringify({ limit }) });
  if (!res.ok) throw new Error('strict limit ' + res.status);
  return (await res.json()).success === true;
}
