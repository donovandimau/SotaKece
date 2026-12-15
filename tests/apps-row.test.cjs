// 15 Dec 2026: the all-Dimau-apps picture row (dimaugroup.com/apps-row.js) first on Home, above the first-impression room
// and Sota Kece's own Discover deck; loaded, preloaded and on demand in the worker like the deck.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const html = read('index.html'), sw = read('sw.js'), row = read('sota-apps-row.js');

test('the row mount loads after the deck, is preloaded and kept by the worker', () => {
  const f = '/sota-apps-row.js?v=20261215';
  assert.ok(html.match(/var pre="([^"]+)"/)[1].split(' ').includes(f));
  assert.ok(html.includes('<script src="' + f + '" defer></script>'));
  assert.ok(html.indexOf('/sota-deck-home.js?v=') < html.indexOf(f));
  assert.match(sw, /'\/sota-apps-row\.js'/);
});

test('Home only, first in main, this app first, script from dimaugroup.com', () => {
  assert.match(row, /data-world-page'\)==='home'&&app\.getAttribute\('data-front-page'\)==='home'/);
  assert.match(row, /main\.prepend\(box\)/);
  assert.match(row, /setAttribute\('data-current','sota-kece'\)/);
  assert.match(row, /var SRC='https:\/\/dimaugroup\.com\/apps-row\.js'/);
});
