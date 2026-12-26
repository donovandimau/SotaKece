// Ops task 2465 (Donovan, 8 Dec 2026): 543 visits, 1 action in 24 hours. First-time visitors must see the headline,
// one clear no-sign-up button and the example room on the first screen, and we count "opened" vs "used" for the room.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const js = fs.readFileSync(path.join(root, 'sota-experience.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'sota-experience.css'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const bundle = fs.readFileSync(path.join(root, 'sota-styles.css'), 'utf8');

test('the first button tries the room without signing up; sign-up stays one tap away', () => {
  for (const [name, src] of [['sota-experience.js', js], ['index.html first paint', html]]) {
    assert.match(src, /<button type="button" class="sx-button sx-primary" data-sx-try>Try it now, no sign-up/, name);
    assert.match(src, /<button type="button" class="sx-try-join" data-sx-auth="up">or create your space<\/button>/, name);
    const hero = (src.match(/<div class="sx-hero-copy">[\s\S]*?<\/picture><\/div>/) || [])[0];
    assert.ok(hero, name + ': welcome markup found');
    assert.equal((hero.match(/sx-primary/g) || []).length, 1, name + ': one primary button in the welcome');
  }
  assert.match(js, /if\(event\.target\.closest\('\[data-sx-try\]'\)\)\{tryNow\(\);return;\}/);
});

test('desktop hero is top-aligned, so the headline is not pushed below an empty block', () => {
  const guest = css.match(/body\.sx-guest #app\.sx-app:not\(\[data-space-palette="volcanic"\]\) \.sx-hero \{[^}]*\}/)[0];
  assert.match(guest, /align-items: start;/);
  assert.doesNotMatch(guest, /align-items: center/);
  assert.match(bundle, /align-items:start/);
});

test('on phones the room follows the button and the whole photo follows the room', () => {
  const phone = css.slice(css.indexOf('First visit (Ops task 2465'));
  assert.match(phone, /\.sx-hero-copy \{ display: contents; \}/);
  assert.match(phone, /\.sx-hero-room \{ order: 1; \}/);
  assert.match(phone, /\.sx-hero-social \{ order: 2; margin: 0; \}/);
  assert.match(css, /aspect-ratio: 3 \/ 2; \/\* the photo's own shape/, 'photo is still shown whole');
});

test('opened and used events: registered names, fixed words only, once per page, never throw', () => {
  assert.match(js, /tryEvent\('try_it_open',\{item:'guest_room',via\}\)/);
  assert.match(js, /tryEvent\('try_it_use',\{item:'guest_room',what\}\)/);
  assert.match(js, /function tryEvent\(name,props\)\{try\{root\.SKEvent\?\.\(name,props\);\}catch\(_\)\{\}\}/);
  assert.match(js, /if\(tried\.open\)return;tried\.open=true;/);
  assert.match(js, /if\(tried\.use\)return;/);
  const hook = js.slice(js.indexOf('function tryUse'), js.indexOf('function tryNow'));
  assert.doesNotMatch(hook, /\.value|textContent|innerText/, 'never reads typed text');
  assert.match(js, /s\.listeners\.push\(\(\)=>root\.removeEventListener\('scroll',onScroll\)\)/, 'scroll watch stops with the page');
  assert.match(js, /if\(event\.type==='click'&&t\.closest\('a\[href\]'\)\)return;/, 'links are not counted as use');
});

test('the page asks for the new versions', () => {
  assert.match(html, /\/sota-experience\.js\?v=(20261208-first-visit|20261220-apps-menu|20261220-guest-menu|20261221-switcher|20261224-late|20261225-tools|20261226-music)/);
  assert.match(html, /\/sota-experience\.css\?v=(20261208-first-visit|20261220-guest-menu|20261221-switcher)/);
  // The page and the offline worker must name the same release, at or after the one this change shipped in.
  const release = /name="sota-release" content="(sota-kece-shell-\d{8}-v(\d+)-[a-z-]+)"/.exec(html);
  assert.ok(release && Number(release[2]) >= 258, 'a release name on the page');
  assert.ok(fs.readFileSync(path.join(__dirname, '../sw.js'), 'utf8').includes("const CACHE='" + release[1] + "'"), 'the offline worker names the same release');
  // An old feed script can show the full body instead of the approved preview.
  for (const script of ['sota-plus', 'sota-pulse']) {
    assert.ok(html.includes('src="/' + script + '.js?v=20261224-moment-preview-1"'));
  }
});
