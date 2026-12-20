'use strict';
// The Dimau app switcher (dimau-platform-standard/super-app/dimau-shell.js), added 21 Nov 2026 once Sota Kece
// moved onto the shared Dimau account. It opens from a header button, never floats, and offers no second
// sign-in: Sota Kece already signs people in on the shared project itself.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

test('dimau-shell.js is the unchanged master copy', () => {
  // Update together with a byte copy from dimau-platform-standard/super-app; never edit it here.
  // 1 Dec 2026: this copy carries the Sota member sign-out controls (27 Nov) that the master does not have yet;
  // the hash below is that copy. Port those lines to the master, then go back to a byte copy.
  const sha = crypto.createHash('sha256').update(fs.readFileSync(path.join(root, 'dimau-shell.js'))).digest('hex');
  assert.equal(sha, 'dcd17027500932bdfe964542e1095753f8daaae21ef95b9abdd50e7a6683ec1a');
});

test('the page loads the shell once, deferred, as Sota Kece, with no floating button and no second sign-in', () => {
  const html = read('index.html');
  const tags = html.match(/<script src="\/dimau-shell\.js[^>]*><\/script>/g) || [];
  assert.equal(tags.length, 1);
  assert.match(tags[0], /data-app="sota-kece"/);
  assert.match(tags[0], /data-launcher="none"/);
  assert.match(tags[0], / defer>/);
  assert.doesNotMatch(tags[0], /data-client-id/);
  const block = html.slice(html.lastIndexOf('<!-- js-later', html.indexOf(tags[0])), html.indexOf(tags[0]));
  assert.ok(!block.includes('-->'), 'the shell loads inside a js-later block, after first paint');
});

test('"Dimau apps" is the last Menu row, with no header button, in the live header and the first-paint copy', () => {
  // 20 Dec 2026: Donovan asked for the header icon to go and the apps to sit at the bottom of the Menu.
  for (const [file, text] of [['sota-experience.js', read('sota-experience.js')], ['index.html', read('index.html')]]) {
    assert.doesNotMatch(text, /sx-header-apps/, file);
    assert.match(text, /class="sx-menu-apps" data-dimau-shell-open(="")? aria-haspopup="dialog" aria-expanded="false">.*? Dimau apps<\/button><\/div>/, file + ': last row');
  }
  assert.doesNotMatch(read('sota-premium-shell.css'), /sx-header-apps/);
  assert.match(read('sota-premium-shell.css'), /\.sx-menu-apps\{order:999!important\}/);
  assert.match(read('index.html'), /mw="[^"]* \.sx-menu-apps /);
  assert.match(read('sota-premium-shell.js'), /\.sx-menu-apps[\s\S]*\[data-dimau-menu-toggle\][\s\S]*focus\(\)/, 'focus returns to the menu button');
});

test('the shell is cached for offline use with the rest of the shell', () => {
  assert.match(read('sw.js'), /'\/dimau-shell\.js'/);
});
