// Owner rule (Donovan, 2 Dec 2026): real photos only, never cut off.
// Home photo boxes must take the shape of their photos, and the feature photos sit above their words.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const css = fs.readFileSync(path.join(__dirname, '..', 'sota-experience.css'), 'utf8');
const js = fs.readFileSync(path.join(__dirname, '..', 'sota-experience.js'), 'utf8');

test('home hero photo is 3:2, the shape of the home-*.webp photos', () => {
  const rule = css.match(/\.sx-hero-social > img \{[^}]*\}/)[0];
  assert.match(rule, /aspect-ratio: 3 \/ 2/);
  assert.doesNotMatch(rule, /aspect-ratio: 2 \/ 1/);
});

test('example room cover is the 3:2 shape of the photo skin, not a 150px strip', () => {
  const rule = css.match(/body\.sx-enabled \.sx-hero-room \.bv-cover\{[^}]*\}/)[0];
  assert.match(rule, /aspect-ratio:3\/2!important/);
  assert.match(rule, /height:auto!important/);
  assert.doesNotMatch(rule, /150px/);
});

test('feature photos keep their own shape and sit above the words', () => {
  const photo = css.match(/\.sx-discover-card\.sx-photo-card>\.sx-card-photo\{[^}]*\}/)[0];
  assert.match(photo, /position:static/);
  assert.match(photo, /height:auto/);
  assert.match(photo, /flex:none/);
  assert.doesNotMatch(photo, /inset:0|height:100%/);
  const sizes = { 'sx-discover-people': '880/587', 'sx-discover-space': '880/495', 'sx-photo-wide': '1400/788' };
  for (const [cls, ratio] of Object.entries(sizes)) {
    assert.ok(css.includes(`.sx-discover-card.${cls}>.sx-card-photo{aspect-ratio:${ratio}}`), cls);
    const [w, h] = ratio.split('/');
    assert.match(js, new RegExp(`class="[^"]*${cls}[^"]*"[^>]*>[^<]*<img class="sx-card-photo"[^>]*width="${w}" height="${h}"`), cls + ' markup matches its ratio');
  }
});
