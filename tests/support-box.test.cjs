// Support box: a voluntary Stripe Payment Link, nothing unlocked (13 Dec 2026).
// Hidden until the owner switches it on (13 Dec 2026: "set it up but keep it all hidden, for now").
// Owner rule "All apps free until 7 Nov 2027": this is a pay-what-you-like link, not a product.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const LINK = 'https://buy.stripe.com/4gM00jdemdlLet03z07kc09';

test('the home page mounts the box once, outside #app so app renders keep it, with the Sota Kece link', () => {
  const html = read('index.html');
  assert.equal((html.match(/<div id="dimauSupport"[^>]*><\/div>/g) || []).length, 1);
  assert.ok(html.includes('<div id="app"></div>\n<div id="dimauSupport"'));
  assert.ok(html.includes('<script src="/dimau-support.js?v=20261213" data-link="' + LINK + '" data-name="Sota Kece" defer></script>'));
});

test('the script tag sits inside a js-later block (first-paint rule)', () => {
  const html = read('index.html');
  const at = html.indexOf('<script src="/dimau-support.js');
  const open = html.lastIndexOf('<!-- js-later', at), close = html.lastIndexOf('-->', at);
  assert.ok(open > close, 'inside an open js-later comment');
});

test('script accepts only Stripe Payment Links, makes no network call, unlocks nothing', () => {
  const js = read('dimau-support.js');
  assert.match(js, /\^https:\\\/\\\/buy\\\.stripe\\\.com\\\//);
  assert.doesNotMatch(js, /fetch\(|XMLHttpRequest|sendBeacon|innerHTML/);
  assert.match(js, /not a charity donation/);
  assert.match(js, /nothing locked away/);
});

test('it is hidden: the tag has no data-show="on" and the script draws nothing without it', () => {
  const tag = read('index.html').match(/<script src="\/dimau-support\.js[^>]*>/)[0];
  assert.doesNotMatch(tag, /data-show="on"/);
  assert.doesNotMatch(tag, /data-product=/, 'not a money-engine product');
  assert.match(read('dimau-support.js'), /if \(tag\.getAttribute\('data-show'\) !== 'on'\) return;/);
});

test('service worker may keep it (pathname match, ?v= allowed) and the release matches the page', () => {
  const sw = read('sw.js');
  assert.match(sw, /const ON_DEMAND=\[[^\]]*'\/dimau-support\.js'\];/);
  const release = sw.match(/const CACHE='([^']+)'/)[1];
  assert.ok(read('index.html').includes('<meta name="sota-release" content="' + release + '">'));
});
