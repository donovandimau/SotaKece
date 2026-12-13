// Support box: a voluntary Stripe Payment Link, nothing unlocked (13 Dec 2026).
// Hidden until the owner switches it on ("set it up but keep it all hidden, for now").
// Owner rule "All apps free until 7 Nov 2027": this is a pay-what-you-like link, not a product.
// The behavioural checks run the real dimau-support.js in node:vm (tests/support-harness.mjs).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const LINK = 'https://buy.stripe.com/4gM00jdemdlLet03z07kc09';
const harness = () => import('./support-harness.mjs');
const pageTag = () => {
  const tags = read('index.html').match(/<script[^>]*dimau-support\.js[^>]*>/g) || [];
  assert.equal(tags.length, 1);
  return tags[0];
};

test('the home page mounts the box once, outside #app so app renders keep it, with the Sota Kece link and no data-show', () => {
  const html = read('index.html');
  assert.equal((html.match(/<div id="dimauSupport"[^>]*><\/div>/g) || []).length, 1);
  assert.match(html, /<div id="app"><\/div>\s*<div id="dimauSupport"/);
  assert.equal(pageTag(), '<script src="/dimau-support.js?v=20261213" data-link="' + LINK + '" data-name="Sota Kece" defer>');
  for (const f of fs.readdirSync(path.join(__dirname, '..')).filter((n) => n.endsWith('.html')))
    assert.doesNotMatch(read(f), /data-show="on"/, f);
});

test('the script tag sits inside a js-later block (first-paint rule)', () => {
  const html = read('index.html');
  const at = html.indexOf('<script src="/dimau-support.js');
  const open = html.lastIndexOf('<!-- js-later', at), close = html.lastIndexOf('-->', at);
  assert.ok(open > close, 'inside an open js-later comment');
});

test('the real script stays hidden without data-show="on"', async () => {
  const { runSupport } = await harness();
  const r = runSupport(read('dimau-support.js'), { link: LINK, name: 'Sota Kece' });
  assert.equal(r.rendered, false);
  assert.equal(r.network, false);
  assert.equal(r.unsafeHtml, false);
});

test('switched on, the real script draws the exact link and makes no network call', async () => {
  const { runSupport } = await harness();
  const r = runSupport(read('dimau-support.js'), { link: LINK, show: 'on', name: 'Sota Kece' });
  assert.equal(r.rendered, true);
  assert.equal(r.href, LINK);
  assert.deepEqual(r.hrefs, [LINK]);
  assert.match(r.text, /not a charity donation/);
  assert.match(r.text, /nothing locked away/);
  assert.equal(r.network, false);
  assert.equal(r.unsafeHtml, false);
});

test('the real script draws nothing for links that are not a bare Stripe Payment Link', async () => {
  const { runSupport } = await harness();
  for (const bad of ['https://evil.example/x', 'javascript:alert(1)', 'https://buy.stripe.com.evil.io/abcdef', LINK + '?x=1', ''])
    assert.equal(runSupport(read('dimau-support.js'), { link: bad, show: 'on' }).rendered, false, bad);
});

test('not a money-engine product', () => {
  assert.doesNotMatch(pageTag(), /data-product=/);
});

test('the service worker keeps the exact versioned address the page loads', () => {
  const sw = read('sw.js');
  const src = pageTag().match(/src="([^"]+)"/)[1];
  const url = new URL(src, 'https://sotakece.com');
  const onDemand = JSON.parse(sw.match(/const ON_DEMAND=(\[[^\]]*\]);/)[1].replace(/'/g, '"'));
  assert.ok(onDemand.includes(url.pathname), url.pathname + ' is not in ON_DEMAND');
  const versionOnly = new Function('return ' + sw.match(/function versionOnly\(url\)\{[^\n]*\}/)[0])();
  assert.equal(versionOnly(url), true, src + ' would not be cached (its query is not a bare ?v=)');
  const release = sw.match(/const CACHE='([^']+)'/)[1];
  assert.ok(read('index.html').includes('<meta name="sota-release" content="' + release + '">'));
});

// Standard check: no page or component anywhere in the repo switches the box on.
test('no page switches it on (recursive scan of .html/.htm/.tsx/.jsx/.astro/.njk)', () => {
  const root = path.join(__dirname, '..'), skip = new Set(['node_modules', '.git', 'dist', 'build', '.next']), hits = [];
  const walk = (dir) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) { if (!skip.has(e.name)) walk(path.join(dir, e.name)); }
    else if (/\.(html?|tsx|jsx|astro|njk)$/i.test(e.name) && /data-show\s*=\s*["']?on\b/i.test(fs.readFileSync(path.join(dir, e.name), 'utf8'))) hits.push(path.relative(root, path.join(dir, e.name)));
  } };
  walk(root);
  assert.deepEqual(hits, []);
});

test('static check: the script has no network or HTML-writing calls (alongside the harness)', () => {
  assert.doesNotMatch(read('dimau-support.js'), /fetch\(|XMLHttpRequest|sendBeacon|WebSocket|innerHTML|insertAdjacentHTML|document\.write/);
});

test('?support=1: thank-you only when switched on; nothing drawn while hidden', async () => {
  const { runSupport } = await harness();
  const on = runSupport(read('dimau-support.js'), { link: LINK, show: 'on', name: 'Sota Kece', search: '?support=1' });
  assert.equal(on.thanks, true);
  assert.equal(on.network, false);
  assert.equal(on.unsafeHtml, false);
  assert.equal(runSupport(read('dimau-support.js'), { link: LINK, show: 'on', name: 'Sota Kece' }).thanks, false);
  assert.equal(runSupport(read('dimau-support.js'), { link: LINK, name: 'Sota Kece', search: '?support=1' }).rendered, false);
});
