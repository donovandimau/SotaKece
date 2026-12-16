// Support box: a voluntary Stripe Payment Link, nothing unlocked (13 Dec 2026).
// Switched on by the owner, 13 Dec 2026: "switch on the support box for the other apps too".
// Owner rule "All apps free until 7 Nov 2027": this is a pay-what-you-like link, not a product.
// The behavioural checks run the real dimau-support.js in node:vm (tests/support-harness.mjs).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const LINK = 'https://buy.stripe.com/4gM00jdemdlLet03z07kc09';
// Owner, 16 Dec 2026: "use the Viti Market wording style for the other apps too. Put Bula as first word. And Vinaka as last word."
const TEXT = 'Bula! Sota Kece is free to use for keeping your village talking. If it has helped you, you can chip in to help us keep improving it. Entirely optional. Vinaka!';
const THANKS = 'Bula! If you have just chipped in, it helps us keep improving Sota Kece. Vinaka!';
const harness = () => import('./support-harness.mjs');
const pageTag = () => {
  const tags = read('index.html').match(/<script[^>]*dimau-support\.js[^>]*>/g) || [];
  assert.equal(tags.length, 1);
  return tags[0];
};

test('the home page mounts the box once, outside #app so app renders keep it, with the Sota Kece link, switched on', () => {
  const html = read('index.html');
  assert.equal((html.match(/<div id="dimauSupport"[^>]*><\/div>/g) || []).length, 1);
  assert.match(html, /<div id="app"><\/div>\s*<div id="dimauSupport"/);
  assert.equal(pageTag(), '<script src="/dimau-support.js?v=20261216-bula" data-link="' + LINK + '" data-name="Sota Kece" data-show="on" data-text="' + TEXT + '" data-thanks="' + THANKS + '" defer>');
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

// Standard check (switched on 13 Dec 2026): every support script tag in the served pages has data-show="on" and this app's exact link.
test('switched on: every support script tag in the served pages has data-show="on" and the Sota Kece link', () => {
  const root = path.join(__dirname, '..'), skip = new Set(['node_modules', '.git', 'dist', 'build', '.next', 'tests']), tags = [];
  const walk = (dir) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) { if (!skip.has(e.name)) walk(path.join(dir, e.name)); }
    else if (/\.(html?|tsx|jsx|astro|njk)$/i.test(e.name)) for (const t of fs.readFileSync(path.join(dir, e.name), 'utf8').match(/<script[^>]*dimau-support\.js[^>]*>/g) || []) tags.push([path.relative(root, path.join(dir, e.name)), t]);
  } };
  walk(root);
  assert.ok(tags.length >= 1, 'at least one page carries the support script');
  for (const [f, t] of tags) {
    assert.match(t, /\sdata-show="on"[\s>]/, f);
    assert.ok(t.includes('data-link="' + LINK + '"'), f);
  }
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

test('small print and the thank-you message stay clear of the floating "Ask Volau" button on narrower screens', () => {
  // dimau-shell.js: the Volau button carries both classes, so it is 56px wide (.fab) and 16px from the right (.volau).
  const shell = read('dimau-shell.js');
  assert.match(shell, /class: 'fab volau'/);
  assert.match(shell, /\.volau\{right:16px/);
  assert.match(shell, /\.fab\{position:fixed;[^}]*width:56px/);
  // Two separate rules, so a browser without :has() drops only the thank-you one and keeps the small-print one.
  const small = '#dimauSupport .dimau-support>p:not(:first-of-type){padding-right:44px}';
  const thanks = '#dimauSupport .dimau-support:not(:has(a[data-support-kind]))>p{padding-right:44px}';
  const src = read('premium-finish.css');
  const block = src.slice(src.indexOf('@media (max-width:1100px){'));
  assert.ok(block.includes(small) && block.includes(thanks), 'both rules sit in the 1100px block');
  assert.doesNotMatch(src, /p:not\(:first-of-type\),[^{]*:has\(/, 'the :has() selector must not share a rule with the small-print selector');
  // The built bundle the page loads carries both, inside the same narrow-screen wrapper.
  assert.ok(read('sota-styles.css').includes('@media (max-width:1100px){' + small + thanks + '}'));
  assert.match(read('index.html'), /\/premium-finish\.css\?v=20261215-support-thanks-1/);
});

test('the support script is the Viti Market copy that reads data-text and data-thanks (16 Dec 2026)', () => {
  const src = read('dimau-support.js');
  assert.match(src, /getAttribute\('data-text'\)/);
  assert.match(src, /getAttribute\('data-thanks'\)/);
});

test('"Bula ... Vinaka" wording, as rendered by the real script from the page tag', async () => {
  const { runSupport } = await harness();
  assert.match(TEXT, /^Bula! .*Vinaka!$/);
  assert.match(THANKS, /^Bula! .*Vinaka!$/);
  const t = pageTag();
  const attr = (k) => (t.match(new RegExp('\\s' + k + '="([^"]*)"')) || [])[1] ?? null;
  assert.equal(attr('data-text'), TEXT);
  assert.equal(attr('data-thanks'), THANKS);
  const opts = { link: attr('data-link'), name: attr('data-name'), show: attr('data-show'), text: attr('data-text'), thanks: attr('data-thanks') };
  const on = runSupport(read('dimau-support.js'), opts);
  assert.equal(on.rendered, true);
  assert.ok(on.text.includes(TEXT));
  assert.ok(on.text.trim().startsWith('Support Sota Kece Bula! '));
  assert.doesNotMatch(on.text, /nothing locked away/);
  assert.match(on.text, /not a charity donation and is not tax-deductible/);
  const back = runSupport(read('dimau-support.js'), { ...opts, search: '?support=1' });
  assert.equal(back.thanks, true);
  assert.ok(back.text.includes(THANKS));
  assert.doesNotMatch(back.text, /free for everyone/);
});

test('markup in data-text and data-thanks stays plain text', async () => {
  const { runSupport } = await harness();
  for (const search of ['', '?support=1']) {
    const r = runSupport(read('dimau-support.js'), { link: LINK, show: 'on', search, text: '<img src=x onerror=alert(1)>', thanks: '<img src=x onerror=alert(1)>' });
    assert.equal(r.unsafeHtml, false);
    assert.equal(r.network, false);
  }
});
