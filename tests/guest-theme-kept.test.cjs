// Ops task 2021 (Donovan, 5 Dec 2026): the theme a guest tries in the example room is kept on the phone,
// and sign-up starts their room with it (initialSkin in index.html reads the same key).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const js = fs.readFileSync(path.join(root, 'skin-studio.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'sota-experience.css'), 'utf8');

function guestBinding() {
  const start = js.indexOf('function bindGuestRoom(host)');
  return js.slice(start, js.indexOf('function preview(', start));
}

test('changing the example room theme saves it under bv-picked-skin', () => {
  const body = guestBinding();
  assert.match(body, /theme\.addEventListener\('change'/);
  assert.match(body, /localStorage\.setItem\('bv-picked-skin',JSON\.stringify\(settings\)\)/);
  assert.match(body, /homeSkinChosen=true/);
  assert.match(body, /remix\(picked\(\),theme\.value\)/, 'keeps any song or interests the guest already saved');
});

test('a browser that cannot save says so instead of failing silently', () => {
  assert.match(guestBinding(), /catch\(_\)\{if\(note\)note\.textContent='This browser could not keep your choice/);
});

test('the example room tells the guest their room starts with the theme they pick', () => {
  assert.match(js, /data-guest-theme-note role="status"/);
  assert.match(css, /\.bv-guest-theme-note \{/);
});

test('sign-up reads the same key for both sign-up paths', () => {
  assert.match(html, /function initialSkin\(\)\{\s*try\{const saved=localStorage\.getItem\('bv-picked-skin'\)/);
  assert.equal((html.match(/\.\.\.initialSkin\(\)/g) || []).length, 2);
});

test('page asks for the new script and stylesheet versions', () => {
  assert.match(html, /\/skin-studio\.js\?v=20261208-join-photos-search/);
  assert.doesNotMatch(html, /skin-studio\.js\?v=20261126-guest-controls/);
});
