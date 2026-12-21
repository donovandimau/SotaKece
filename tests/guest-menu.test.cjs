// 20 Dec 2026 (owner: "do the same keyboard fix in Sota Kece"). Signed-out visitors had no ☰ menu, so no way to
// Dimau apps. The guest bar now has the same menu, ending with Dimau apps; sota-premium-shell.js keeps that row last.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

for (const file of ['sota-experience.js', 'index.html']) {
  test(file + ': the guest bar ends with a ☰ menu whose last row is Dimau apps', () => {
    const bar = read(file).match(/<header class="sx-guest-bar">([\s\S]*?)<\/header>/)[1];
    assert.match(bar, /data-sx-auth="in">Sign in<\/button><dimau-app-switcher><\/dimau-app-switcher><div class="sx-guest-menu" data-dimau-header><div data-dimau-menu-host><button type="button" data-dimau-menu-toggle aria-label="Menu" aria-controls="sota-guest-menu" aria-expanded="false">/);
    const panel = bar.match(/<div id="sota-guest-menu" data-dimau-menu-panel hidden>([\s\S]*)$/)[1];
    assert.match(panel, /<button type="button" class="sx-menu-apps" data-dimau-shell-open aria-haspopup="dialog" aria-expanded="false">Dimau apps<\/button><\/div><\/div><\/div><\/div>$/);
  });
}

test('the guest menu wrapper keeps the guest bar look', () => {
  assert.match(read('sota-experience.css'), /@layer dimau-header-standard\{\s*html body \.sx-guest-bar \.sx-guest-menu\[data-dimau-header\]\{position:relative!important;[^}]*background:none!important/);
});

test('every menu keeps Dimau apps as its last row', () => {
  assert.match(read('sota-premium-shell.js'), /querySelectorAll\('\[data-dimau-menu-panel\]'\)[\s\S]*?querySelector\('\.sx-menu-apps'\)[\s\S]*?appendChild\(apps\)/);
});
