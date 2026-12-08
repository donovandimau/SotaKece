// Ops task 2448 (Donovan, 8 Dec 2026: "build 1-3"): in the guest example room, a one-time join invite
// after the first wave or Uro, tiny whole-photo theme buttons, and a search box for themes.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const skins = require('../skins.js');
const discovery = require('../skin-discovery.js');
const root = path.join(__dirname, '..');
const js = fs.readFileSync(path.join(root, 'skin-studio.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'sota-experience.css'), 'utf8');

test('every theme has a small photo under 6 KB', () => {
  for (const p of skins.presets) {
    const file = path.join(root, 'assets/skins/mini-20261208', p.id + '.webp');
    assert(fs.existsSync(file), p.id + ' has a mini photo');
    assert(fs.statSync(file).size < 6 * 1024, p.id + ' mini photo is small');
  }
});

test('theme buttons load photos lazily, keep the whole photo, and fall back to a colour', () => {
  assert.match(js, /<img class="bv-theme-thumb" src="\/assets\/skins\/mini-20261208\/\$\{esc\(p\.id\)\}\.webp" width="\$\{width\}" height="28" alt="" loading="lazy"/);
  assert.match(css, /\.bv-theme-thumb \{[^}]*object-fit:contain;/);
  assert.doesNotMatch(css, /\.bv-theme-thumb \{[^}]*object-fit:cover/);
  assert.match(js, /pills\.addEventListener\('error',event=>\{/);
});

test('search finds themes by school, place or song name and says so when nothing matches', () => {
  assert.match(js, /data-guest-theme-search placeholder="Find your school, province or song"/);
  assert.match(js, /discovery\.matching\(skins\.presets,'All',query\)/);
  assert.match(js, /No theme matches “\$\{esc\(query\)\}”/);
  assert.deepEqual(discovery.matching(skins.presets, 'All', 'natabua').map(p => p.id)[0], 'school-natabua-high-school');
  assert(discovery.matching(skins.presets, 'All', 'makare').length >= 1, 'finds a band');
  assert.equal(discovery.matching(skins.presets, 'All', 'zzqq').length, 0);
});

test('one join invite after the first wave or Uro, which can be closed for the visit', () => {
  assert.match(js, /bindGuestCircle\(room,offerJoin,guestEvent\)/);
  assert.match(js, /offerJoin\(button,name\+' waved back\.'/);
  assert.match(js, /offerJoin\(button,'You gave Uro to '/);
  assert.match(js, /if\(joinOffered\)return;/);
  assert.match(js, /sessionStorage\.setItem\('bv-guest-join-closed','1'\)/);
  assert.match(js, /<button type="button" data-sx-auth="up">Join free<\/button>/, 'uses the existing sign-up handler');
});

test('the example handle and bio use the theme text colour (were cream on 67 light themes)', () => {
  assert.match(css, /\[data-guest-demo\] :is\(\.bv-mini-card h3 small,\.bv-guest-circle small,\.bv-room-handle,\.bv-room-bio\) \{ color:var\(--bv-muted,var\(--bv-ink\)\)!important; \}/);
});
