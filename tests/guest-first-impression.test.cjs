// Ops task 2445 (Donovan, 8 Dec 2026): the example room's theme picker is grouped into five tabs with a
// scrolling row of themes that swap the room live; Tanoa 8 and Uro respond to taps; navigation survives
// an analytics script that throws from history.pushState.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const skins = require('../skins.js');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const js = read('skin-studio.js');
const css = read('sota-experience.css');
const html = read('index.html');

function groupsFromSource() {
  const start = js.indexOf('const guestThemeGroups = [');
  const body = js.slice(js.indexOf('[', start), js.indexOf('];', start) + 1);
  return Function('return ' + body)();
}

test('five theme groups, and every theme belongs to one', () => {
  const groups = groupsFromSource();
  assert.deepEqual(groups.map(g => g.name), ['Top picks', 'Viti & Islands', 'Schools & Alumni', 'Vibes & Music', 'Milestones']);
  const named = new Set(groups.flatMap(g => g.categories || []));
  for (const category of new Set(skins.presets.map(p => p.category))) {
    assert(named.has(category), `category "${category}" has a tab`);
  }
  for (const g of groups.slice(1)) {
    assert(skins.presets.some(p => g.categories.includes(p.category)), `${g.name} is not empty`);
  }
});

test('the picker uses tabs and theme buttons, keeping the full list as one small select', () => {
  assert.match(js, /role="tablist" aria-label="Theme groups"/);
  assert.match(js, /role="tab" id="bv-theme-tab-\$\{g\.id\}"/);
  assert.match(js, /role="tabpanel"/);
  assert.match(js, /data-guest-theme-pick=/);
  assert.match(js, /Or choose from all \$\{skins\.presets\.length\} <select data-guest-theme>/);
  // The picker sits right above the room cover so a tap shows the change without scrolling.
  assert.match(js, /\$\{guestSoundtrack\?guestThemePicker\(s\):''\}\s*<div class="bv-cover"/);
});

test('tapping a theme button goes through the same saved change as the select', () => {
  const start = js.indexOf('function bindGuestRoom(host)');
  const body = js.slice(start, js.indexOf('function bindGuestCircle(', start));
  assert.match(body, /theme\.value=pill\.dataset\.guestThemePick;\s*pickVia=[^;]+;\s*theme\.dispatchEvent\(new Event\('change'\)\)/);
  assert.match(body, /ArrowRight:1,ArrowLeft:-1/, 'arrow keys move between tabs');
});

test('theme rows scroll sideways instead of wrapping into a wall', () => {
  assert.match(css, /\.bv-theme-tabs, \.bv-theme-pills \{ display:flex; gap:6px; overflow-x:auto;/);
  assert.doesNotMatch(css, /\.bv-theme-pills \{[^}]*flex-wrap:wrap/);
});

test('Tanoa 8 mates are buttons that wave back, and presence pauses off screen', () => {
  assert.match(js, /<button type="button" data-guest-mate="\$\{name\}"/);
  assert.match(js, /data-guest-circle-status role="status" aria-live="polite"/);
  assert.match(js, /new IntersectionObserver/);
  assert.match(js, /if\(document\.hidden\|\|!visible\)return;/);
  assert.match(css, /\.bv-preview-mates \{ order:-1; \}/, 'Tanoa 8 comes first on phones');
});

test('Uro starts from a demo count and adds one when tapped', () => {
  assert.match(js, /const guestUro = \{Donu:4,Jo:2\};/);
  assert.match(js, /const count=Number\(button\.dataset\.count\|\|0\)\+\(pressed\?1:0\);/);
  assert.match(css, /@media \(prefers-reduced-motion:reduce\) \{\s*\.bv-uro-pop \{ animation:none; \}/);
});

test('history.pushState is never called bare, so an analytics error cannot stop navigation', () => {
  for (const file of ['front-pages.js']) {
    const src = read(file);
    assert.match(src, /function safePush\(url,state=null\)\{try\{root\.history\.pushState\(state,'',url\);\}catch\(_\)\{\}\}/, file);
    assert.equal((src.match(/pushState\(/g) || []).length, 1, file + ' only calls pushState inside safePush');
  }
  const bare = html.match(/(^|[^{])history\.pushState\(/gm) || [];
  assert.deepEqual(bare, [], 'index.html wraps every pushState in try');
});

test('page asks for the new script and stylesheet versions', () => {
  for (const file of ['front-pages.js']) {
    assert.match(html, new RegExp('/' + file.replace('.', '\\.') + '\\?v=20261208-first-impression'), file);
  }
  assert.match(html, /\/skin-studio\.js\?v=20261208-guest-events/);
  // Later releases may move these on (Ops task 2465 bumped both to first-visit).
  assert.match(html, /\/sota-experience\.js\?v=(20261208-first-(impression|visit)|20261220-apps-menu|20261220-guest-menu|20261221-switcher|20261224-late|20261225-tools|20261226-music)/);
  assert.match(html, /\/sota-experience\.css\?v=(20261208-(room-intro-ink|first-visit)|20261220-guest-menu|20261221-switcher)/);
});
