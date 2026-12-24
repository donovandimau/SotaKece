// Taps everything in Sota Kece, in a real browser, signed out and signed in with a made-up member, with the two live
// usage counters running, and checks that none of the member's own words are in what they try to send.
// Nothing is really sent and no real account or database is touched: every request is answered here.
//   node scripts/check-tap-names.mjs            needs Playwright and a connection (it reads the live counters)
//   node scripts/check-tap-names.mjs --before   the same with the protection taken out, to prove the check can fail
//   --list prints every name that was counted
import { readFileSync, existsSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('..', import.meta.url)), arg = (n) => process.argv.includes(n), before = arg('--before');
const SITE = 'https://sotakece.com', DB = 'https://xnxmumbvgtmlpenutlii.supabase.co', BEACON = DB + '/functions/v1/track', OPS = 'https://ops.dimau-fintech.com/api/visit';
const live = async (u) => { const r = await fetch(u).catch(() => fetch(u)); if (!r.ok) throw new Error(u + ' answered ' + r.status); return r.text(); };
const beacon = await live(BEACON + '/beacon.js'), ops = await live(OPS + '?s=sota-kece');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.avif': 'image/avif', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/json', '.woff2': 'font/woff2' };

// The made-up member. Every word of theirs, and of their friends, carries "zq", which is in nothing the site says itself.
const ME = '11111111-1111-4111-8111-111111111111', PAL = '22222222-2222-4222-8222-222222222222', now = new Date().toISOString(), soon = new Date(Date.now() + 864e5).toISOString();
const who = (id, n) => ({ id, handle: 'zq' + n, display_name: 'Zq' + n, avatar_emoji: '🌺', emoji: '🌺', mood: 'zqmood', bio: 'zqbio words', accent: '#086779', room_accent: '#086779', vibe: 'zqvibe', song: 'zqhymn', created_at: now, last_seen: now, room_settings: {}, island: 'zqisland', status: 'zqstatus' });
const me = who(ME, 'seru'), pal = who(PAL, 'mere');
// Names can hold anything: code, quotes and thousands of letters.
pal.display_name = 'Zqmere <img src=x onerror=alert(1)> "\' ' + 'zq'.repeat(400);
// One row wide enough for every list the page asks for: it holds each name the page's scripts read.
const row = (n) => ({ ...pal, id: n, name: 'Zqvillage', title: 'zqtitle words', body: 'zqmessage hospital', text: 'zqmessage hospital', prompt: 'zqspark', message: 'zqmessage', caption: 'zqcaption', author: PAL, author_id: PAL, user_id: PAL, friend_id: PAL, member_id: PAL, author_handle: 'zqmere', author_name: 'Zqmere', author_display_name: 'Zqmere', author_emoji: '🌺', actor_name: 'Zqmere', actor_handle: 'zqmere', from_name: 'Zqmere', from_handle: 'zqmere', from_display_name: 'Zqmere', kind: 'text', actor: { ...pal }, sharer: { ...pal }, place: 'zqplace', location: 'zqplace', description: 'zqdescription', starts_at: soon, ends_at: soon, expires_at: soon, circle_type: 'family', members: 3, member_count: 3, role: 'owner', is_owner: true, joined: true, blurb: 'zqblurb', slug: 'zqslug', crew_id: 1, crew_name: 'Zqvillage', link: 'https://zqshop.example.com/a', link_url: 'https://zqshop.example.com/a', url: 'https://zqshop.example.com/a', like_count: 2, reply_count: 1, repost_count: 0, reactions: { counts: { luv: 1 }, mine: null }, read: false, position: 1, slot: 1, options: ['zqyes', 'zqno'], counts: [1, 0], label: 'zqlabel', opens: 1, joins: 1, token: 'zqtoken', target_id: 1, post_id: 1, code: 'zqcode', invite_code: 'zqcode', style: 'zqstyle', note: 'zqnote' });
const rows = [row(1), row(2)];
const SHAPE = {
  bv_touch: null, bv_activity_unread: 2, bv_luv_left: 3, bv_handle_free: true, bv_prefs_get: {}, bv_my_graph_visibility: { visibility: 'private' }, bv_blocked: [pal],
  bv_room: { found: true, visible: true, is_me: false, is_close: false, friend_status: 'accepted', profile: pal, highlights: [], top: [{ ...pal, slot: 1 }], moments: rows, wall: rows },
  bv_circle_groups: [1, 2].map((id) => ({ id, name: 'Zqvillage ' + 'ab'[id - 1], emoji: '🌺', circle_type: 'family', role: 'owner', members: 3, skin_id: 'occasion-family-reunion', graph_visibility: 'private', show_on_graph: false, owner: PAL, join_code: '', last_at: now, accent: '#086779' })),
  bv_crew_messages2: { settings: {}, pinned: rows[0], messages: rows },
  bv_coins: { balance: 5, buy_on: false, payout_on: false }, bv_call_snapshot: null, bv_call_list: [], bv_call_signals: [], bv_callback_list: [],
};
let served = new Set();
function db(u, req) {
  const p = u.pathname;
  if (p.startsWith('/auth/v1/user')) return { id: ME, aud: 'authenticated', email: 'zqseru@example.com', user_metadata: { welcome_sotakece: true }, created_at: '2026-01-01T00:00:00Z' };
  if (p.startsWith('/auth/v1')) return {};
  const m = /\/rest\/v1\/(rpc\/)?(\w+)/.exec(p); if (!m) return {};
  served.add(m[2]);
  if (m[1]) return m[2] in SHAPE ? SHAPE[m[2]] : rows;
  const single = /vnd\.pgrst\.object/.test(req.headers().accept || '');
  if (m[2] === 'bv_profiles') { const one = u.search.includes(ME) ? me : pal; return single || u.search.includes('id=eq.') ? (single ? one : [one]) : [pal, me]; }
  if (m[2] === 'bv_friendships') { const f = [{ ...row(1), requester: PAL, addressee: ME, a: PAL, b: ME, status: 'pending', bv_profiles: pal }]; return single ? f[0] : f; }
  if (m[2] === 'bv_circles') { const c = { ...rows[0], id: '33333333-3333-4333-8333-333333333333', host: PAL, topic: 'zqtopic', status: 'open', crew_id: 1 }; return single ? c : [c]; }
  return single ? rows[0] : rows;
}
const browser = await chromium.launch({ args: ['--disable-blink-features=AutomationControlled'] });
let bad = 0, total = 0;
const SAID = new Map();
await Promise.all([[390, 844, false], [390, 844, true], [1440, 900, false], [1440, 900, true]].map(async ([width, height, member]) => {
  const ctx = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block', reducedMotion: 'reduce', userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/130 Safari/537.36' });
  const sent = [], errors = []; let open = true;
  await ctx.route('**/*', async (route) => {
    const req = route.request(), u = new URL(req.url()), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    const js = (body) => route.fulfill({ contentType: 'text/javascript', body, headers: cors });
    // A tap that would leave the page is counted first; the page itself stays so the rest can be tapped.
    if (page && !open && req.isNavigationRequest() && req.frame() === page.mainFrame()) return route.fulfill({ status: 204, body: '' });
    if (u.origin === SITE) {
      const f = join(root, u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname));
      if (!existsSync(f) || statSync(f).isDirectory()) return route.fulfill({ status: 404, body: '' });
      let body = readFileSync(f);
      if (before && f.endsWith('index.html')) body = Buffer.from(String(body).replace(/<script id="tapNames">[\s\S]*?<\/script>/, ''));
      return route.fulfill({ body, contentType: TYPES[extname(f)] || 'application/octet-stream' });
    }
    if (u.href === BEACON + '/beacon.js') return js(beacon);
    if (u.href.startsWith(BEACON)) { sent.push(...JSON.parse(req.postData() || '[]').map((e) => 'first: ' + e.name + ' ' + e.path + ' ' + JSON.stringify(e.props))); return route.fulfill({ status: 204, body: '', headers: cors }); }
    if (u.href === OPS + '?s=sota-kece') return js(ops);
    if (u.href.startsWith(OPS)) { sent.push('second: ' + u.searchParams.get('e') + ' ' + u.searchParams.get('p') + ' ' + u.searchParams.get('pr')); return js(''); }
    if (u.origin === DB && !u.pathname.startsWith('/storage')) return req.method() === 'OPTIONS' ? route.fulfill({ status: 200, headers: cors, body: '' }) : route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify(db(u, req)) });
    return route.abort();
  });
  let page = null;
  await ctx.addInitScript(({ member, ME }) => {
    if (!member) return;
    const b = (o) => btoa(JSON.stringify(o)).replace(/=+$/, ''), exp = Math.round(Date.now() / 1000) + 36000;
    const user = { id: ME, aud: 'authenticated', email: 'zqseru@example.com', user_metadata: { welcome_sotakece: true }, created_at: '2026-01-01T00:00:00Z' };
    localStorage.setItem('sb-xnxmumbvgtmlpenutlii-auth-token', JSON.stringify({ access_token: b({ alg: 'HS256', typ: 'JWT' }) + '.' + b({ sub: ME, exp, role: 'authenticated' }) + '.x', refresh_token: 'x', token_type: 'bearer', expires_in: 36000, expires_at: exp, user }));
    localStorage.setItem('welcome_sotakece.' + ME, '1');
  }, { member, ME });
  page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(e.message)); page.on('dialog', (d) => d.dismiss());
  const views = member ? ['pulse', 'moments', 'room', 'circles', 'crews', 'crew:1', 'friends', 'connections', 'music', 'mate:zqmere', 'sp:activity', 'sp:events', 'sp:saved'] : ['home', 'people', 'talanoa', 'moments', 'music', 'studio', 'profile', 'skins'];
  for (const view of views) for (let part = 0, more = true; more && part < 40; part++) {
    // Each part gets a fresh page, since the second counter stops after 40 taps on one.
    open = true; await page.goto(SITE + '/' + (member ? '' : '#' + view)); await page.waitForFunction(() => window.go && document.querySelector('#app')?.children.length > 0 && window.dimau && window.__dimauAnalytics, null, { timeout: 30000 }); open = false; await page.waitForTimeout(700);
    const r = await page.evaluate(async ({ view, part, member }) => {
      const wait = (ms) => new Promise((ok) => setTimeout(ok, ms)), [kind, id] = view.split(':');
      if (member) { if (kind === 'mate') await window.openRoom(id); else if (kind === 'crew') { window.go('crews'); await wait(500); [...document.querySelectorAll('.koro-list button')][0]?.click(); } else if (kind === 'sp') { window.go('pulse'); await wait(500); const b = document.createElement('button'); b.dataset.sp = 'view'; b.dataset.view = id; document.querySelector('#view')?.append(b); b.click(); b.remove(); } else window.go(kind); await wait(900); for (let n = 0; n < 20 && !/zq/i.test(document.querySelector('#view')?.innerText || ''); n++) await wait(200); }
      document.querySelectorAll('details').forEach((x) => { x.open = true; }); window.zqFirst = document.querySelector('#view')?.innerText || '';
      if (part % 2) document.querySelectorAll('#app textarea,#app input[type=text],#app input:not([type])').forEach((x) => { x.value = 'zqtyped words'; });
      const zq = (e) => /zq/i.test(e.outerHTML), all = [...document.querySelectorAll('body *')].filter((e) => e.offsetParent !== null && !e.closest('dimau-app-switcher') && (member ? (zq(e) && e.children.length <= 8) || e.matches('button,a,summary,[role=button],[role=tab]') : e.matches('button,a,summary,[role=button],[role=tab]')));
      all.sort((a, b) => zq(b) - zq(a)); const some = all.slice(part * 18, part * 18 + 18), names = [];
      for (const e of some) if (e.isConnected) {
        if (e.closest('a')) e.closest('a').addEventListener('click', (x) => x.preventDefault(), { once: true });
        try { e.click ? e.click() : e.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true, cancelable: true })); } catch { /* it was redrawn */ }
        if (e.getAttribute('alt') === 'words' || (e.hasAttribute('data-track') && !/tw-track|dd-/.test(e.className))) names.push(e.outerHTML.slice(0, 80));
        await wait(8);
      }
      await wait(120);
      return { more: all.length > part * 18 + 18, broken: /Connection interrupted|No room at @/.test(window.zqFirst), zq: (window.zqFirst.match(/zq\w*/gi) || []), left: names, n: all.length };
    }, { view, part, member });
    if (!part) SAID.set(`${width}x${height} ` + (member ? 'member ' : 'guest ') + view, `${r.n} parts, own words: ${[...new Set(r.zq.map((x) => x.toLowerCase().slice(0, 12)))].slice(0, 6).join(' ') || 'none'}`);
    if (r.left.length) { bad++; console.log('   left marks on the page: ' + r.left.join(' ')); }
    if (r.broken) { bad++; console.log('   this view did not open, so it was not checked: ' + view); }
    more = r.more; await page.waitForTimeout(850);
  }
  const leaks = sent.filter((s) => /zq/i.test(s)); bad += leaks.length; total += sent.length;
  console.log(`${width}x${height} ${member ? 'signed in' : 'signed out'}: ${sent.length} counts caught, ${leaks.length} with someone's own words. Page errors: ${errors.length ? [...new Set(errors)].slice(0, 6).join(' | ') : 'none'}`);
  [...new Set(leaks)].slice(0, 30).forEach((l) => console.log('   ' + l.slice(0, 190)));
  if (arg('--list')) [...new Set(sent.map((s) => s.replace(/"(x|y|vw|n|pt|syn)":[^,}]*,?/g, '')))].sort().forEach((s) => console.log('   ' + s.slice(0, 200)));
  await ctx.close();
}));
await browser.close();
console.log([...SAID].sort().map(([k, v]) => `   ${k}: ${v}`).join('\n'));
if (arg('--list')) console.log('Asked for: ' + [...served].join(' '));
if (!total) { console.log('Nothing was caught, so nothing was proved.'); process.exit(1); }
process.exit(bad ? 1 : 0);
