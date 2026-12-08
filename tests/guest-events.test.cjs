// Ops task 2449 (Donovan, 8 Dec 2026): register the sign-up and guest-room event names, and send guest
// events from the example room. public.track drops any name missing from public.event_names.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const js = fs.readFileSync(path.join(root, 'skin-studio.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const sql = fs.readFileSync(path.join(root, 'supabase/migrations/20261208180000_sota_event_names.sql'), 'utf8');

const sentNames = [...new Set([
  ...[...html.matchAll(/SKFunnel\("([a-z_]+)"/g)].map(m => m[1]),
  ...[...js.matchAll(/guestEvent\('([a-z_]+)'/g)].map(m => m[1]),
])];

test('every sign-up step and guest event the page sends is registered by the migration', () => {
  assert(sentNames.length >= 11, 'found the names: ' + sentNames.join(', '));
  for (const name of sentNames) assert.match(sql, new RegExp(`\\('${name}',`), name + ' is registered');
  assert.match(sql, /on conflict \(name\) do nothing;/, 'safe to run again');
});

test('guest events carry fixed words and counts only, never typed text or names', () => {
  const calls = [...js.matchAll(/guestEvent\('([a-z_]+)',(\{[^;]*?\})\)/g)].map(m => m[2]);
  assert(calls.length >= 6);
  for (const props of calls) {
    assert.doesNotMatch(props, /search\.value|\bquery\b|\bname\b|textContent|\blook\b/, props);
  }
  assert.match(js, /\{results:Math\.min\(pills\.querySelectorAll\('\[data-guest-theme-pick\]'\)\.length,20\)\}/);
});

test('guest events are capped per page and never throw', () => {
  assert.match(js, /if\(sent>=30\)return;/);
  assert.match(js, /try\{window\.SKEvent\?\.\(name,props\|\|\{\}\);\}catch\(_\)\{\}/);
});

test('page asks for the new script version', () => {
  assert.match(html, /\/skin-studio\.js\?v=20261208-guest-events/);
});
