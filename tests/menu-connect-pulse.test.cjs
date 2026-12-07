const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

// Owner ask, 6 Dec 2026: no floating Pulse pill; Pulse opens from the header menu. (Sota Kece does not load Connect.)
test('Pulse loads in menu mode before the shared loader, and the header menu has a Pulse alerts item', () => {
  const html = read('index.html');
  assert.match(html, /<script src="https:\/\/pulse\.dimau-fintech\.com\/embed\.js" data-menu="true" defer><\/script>/);
  assert.ok(html.indexOf('pulse.dimau-fintech.com/embed.js" data-menu') < html.indexOf('dimau-consistency.js"'), 'direct Pulse tag first');
  assert.doesNotMatch(html, /<script[^>]*dimau-connect\.js/, 'Connect is not loaded');
  assert.match(read('sota-experience.js'), /<button type="button" class="sx-menu-pulse" data-dimau-pulse>/);
  assert.match(html, /@data-dimau-pulse /, 'member header word list knows the new attribute');
  // Signed-out guests see the guest bar, which has no menu: it carries its own Pulse button (first paint and rendered copy).
  assert.match(read('sota-experience.js'), /class="sx-header-share sx-guest-pulse" data-dimau-pulse/);
  assert.match(html, /class="sx-header-share sx-guest-pulse" data-dimau-pulse/);
  assert.match(read('sota-premium-shell.css'), /\[data-dimau-pulse\]\[data-alerts\]::after\{content:attr\(data-alerts\)/);
});

test('Signed-out guest Pulse button shows the red count as a corner badge that keeps the 44px size', () => {
  const css = read('sota-experience.css');
  assert.match(css, /\.sx-guest-bar \.sx-guest-pulse \{ position: relative; \}/);
  const rule = css.match(/\.sx-guest-bar \.sx-guest-pulse\[data-alerts\]::after \{([^}]*)\}/);
  assert.ok(rule, 'badge rule exists');
  assert.match(rule[1], /position: absolute;/, 'badge is out of the flow so the button does not grow');
  assert.match(rule[1], /pointer-events: none;/);
  // Empty or zero counts never show a badge.
  assert.match(css, /\.sx-guest-pulse\[data-alerts="0"\]::after/);
  // The built bundle carries it (index.html loads the bundle, not the source file).
  assert.match(read('sota-styles.css'), /\.sx-guest-pulse\[data-alerts\]::after/);
});
