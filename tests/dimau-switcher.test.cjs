'use strict';
// The Dimau app switcher (dimau-platform-standard/super-app/dimau-shell.js), added 21 Nov 2026 once Sota Kece
// moved onto the shared Dimau account. It opens from the last row of the menu (not the header bar since
// 20 Dec 2026), never floats, and offers no second
// sign-in: Sota Kece already signs people in on the shared project itself.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

test('dimau-shell.js is the master copy plus the Sota member lines', () => {
  // 20 Dec 2026: the master from dimau-platform-standard PR 67 (redesigned apps panel), with Sota's member
  // sign-out block (watchSotaMember / sotaMember, 27 Nov) put back on top. Port those lines to the master,
  // then go back to a byte copy.
  const text = read('dimau-shell.js');
  const sha = crypto.createHash('sha256').update(fs.readFileSync(path.join(root, 'dimau-shell.js'))).digest('hex');
  assert.equal(sha, 'ea82c7d30ba8303637b1c733ece123fe8ed32621c5229c4a7875aba15598ab36');
  assert.ok(!text.includes('\r'), 'LF line endings');
  const acct = text.slice(text.indexOf('function accountRow()'));
  assert.ok(acct.indexOf('if (sotaMember)') < acct.indexOf('if (!auth.enabled) return null;'), 'the Sota member row comes before the SSO early return');
  assert.equal((text.match(/ensureHost\(\); watchSotaMember\(\);/g) || []).length, 2);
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

test('Dimau apps is the last row of the menu, never a header button (20 Dec 2026)', () => {
  for (const [file, text] of [['sota-experience.js', read('sota-experience.js')], ['index.html', read('index.html')]]) {
    assert.doesNotMatch(text, /sx-header-apps/, file + ': no apps button in the header bar');
    const rows = text.match(/class="sx-menu-apps" data-dimau-shell-open(="")? aria-haspopup="dialog" aria-expanded="false"><svg[^>]*>(<circle[^>]*><\/circle>){9}<\/svg><span>Dimau apps<\/span><\/button>/g) || [];
    assert.equal(rows.length, 1, file);
    const actions = text.match(/data-dimau-header-actions[\s\S]*?data-dimau-menu-host/g) || [];
    assert.ok(actions.length && actions.every((a) => !a.includes('data-dimau-shell-open')), file + ': nothing in the header bar opens the apps panel');
  }
  // Last in the live menu (guest, member and example views share one template) and in the first-paint copy.
  assert.match(read('sota-experience.js'), /\$\{member\|\|example\?endorsement\(\):''\}<button type="button" class="sx-menu-apps"[^`]*?<\/button><\/div><\/div><\/div><\/div>`;/);
  assert.match(read('index.html'), /<button type="button" class="sx-menu-apps"[^]*?<\/button><\/div><\/div><\/div><\/div><\/header>/);
  assert.doesNotMatch(read('index.html'), /mw="[^"]* \.sx-header-apps /);
  assert.match(read('index.html'), /mw="[^"]* \.sx-menu-apps /);
  const css = read('sota-premium-shell.css');
  assert.doesNotMatch(css, /sx-header-apps/);
  assert.match(css, /\[data-dimau-menu-panel\] \.sx-menu-apps\{[^}]*min-height:44px!important/);
  assert.match(read('sota-premium-shell.js'), /\.sx-menu-apps[\s\S]*\[data-dimau-menu-toggle\][\s\S]*focus\(\)/, 'focus returns to the menu button');
  // Rows that shared scripts add later (Bula Rewards) must not end up below it.
  assert.match(read('sota-premium-shell.js'), /lastElementChild!==apps\)panels\[i\]\.appendChild\(apps\)[\s\S]*new MutationObserver\(keepLast\)\.observe\(document\.documentElement,\{childList:true,subtree:true\}\)/);
});

test('the shell is cached for offline use with the rest of the shell', () => {
  assert.match(read('sw.js'), /'\/dimau-shell\.js'/);
});
