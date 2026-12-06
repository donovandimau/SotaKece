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
  assert.doesNotMatch(html.replace(/<!--[\s\S]*?-->/g, ''), /<script[^>]*dimau-connect\.js/, 'Connect is not loaded');
  assert.match(read('sota-experience.js'), /<button type="button" class="sx-menu-pulse" data-dimau-pulse>/);
  assert.match(html, /@data-dimau-pulse /, 'member header word list knows the new attribute');
  assert.match(read('sota-premium-shell.css'), /\[data-dimau-pulse\]\[data-alerts\]::after\{content:attr\(data-alerts\)/);
});
