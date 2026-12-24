const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = require('node:fs').readFileSync(require.resolve('../sota-plus.js'), 'utf8');

function setup() {
  const writes = [], state = { user: { id: 'a' } };
  const elements = {};
  const get = id => elements[id] ||= { value: '', hidden: true, isConnected: true,
    focus() {}, setAttribute() {}, addEventListener() {} };
  const context = { window: {}, document: { getElementById: get, addEventListener() {} },
    setTimeout() {}, setInterval() {}, localStorage: { getItem() {}, setItem(k,v) { writes.push(JSON.parse(v)); } } };
  vm.runInNewContext(source, context);
  const api = context.window.SotaPlus;
  api.init({ state, toast() {} });
  const markup = api.composerExtras();
  for (const id of ['idea','save','dismiss']) assert.ok(markup.includes('id="sp-'+id+'"'));
  get('sp-audience').value = 'friends';
  api.wireComposer();
  return { get, writes, state, context };
}

test('audience explains the suggestion, edits stay private and dismissal clears them', () => {
  const { get, writes } = setup();
  get('sp-audience').value = 'close';
  get('sp-idea').onclick();
  assert.match(get('sp-why').textContent, /close friends/);
  get('sp-copy').value = 'Edited';
  get('sp-idea').onclick();
  assert.equal(get('sp-copy').value, 'Edited');
  get('sp-dismiss').onclick();
  get('sp-save').onclick();
  assert.equal(get('sp-copy').value, '');
  assert.equal(get('m-body').value, '');
  assert.deepEqual(writes, []);
});

test('only explicit save copies the edit, preserving any existing post and link', () => {
  const { get, writes, context, state } = setup();
  get('m-url').value = 'https://example.org';
  get('sp-idea').onclick();
  assert.match(get('sp-why').textContent, /all friends/);
  const save = get('sp-save').onclick;
  get('sp-copy').value = '   '; save();
  get('sp-copy').value = ' Edited ';
  get('sp-audience').value = 'close'; save(); get('sp-audience').value = 'friends';
  get('m-body').value = 'Existing'; save();
  assert.equal(get('m-body').value, 'Existing');
  get('m-body').value = '';
  state.user.id = 'b'; save(); state.user.id = 'a';
  assert.deepEqual(writes, []);
  const store = context.localStorage.setItem;
  context.localStorage.setItem = () => { throw Error(); };
  save();
  assert.equal(get('m-body').value, '');
  assert.equal(get('sp-copy').value, ' Edited ');
  context.localStorage.setItem = store;
  save(); save();
  assert.equal(get('m-body').value, 'Edited');
  assert.deepEqual(writes, [{ body: 'Edited', url: 'https://example.org', audience: 'friends' }]);
});

test('saved close-friends drafts restore only for the same account and audience', async () => {
  const { get, context, state } = setup();
  const storage = new Map();
  context.localStorage = { getItem: k => storage.get(k), setItem: (k,v) => storage.set(k,v) };
  get('sp-audience').value = 'close';
  get('sp-idea').onclick();
  get('sp-copy').value = 'Private';
  get('m-url').value = 'https://example.org';
  await context.window.SotaPlus.post();
  assert.equal(storage.size, 0);
  get('sp-save').onclick();
  get('m-body').value = '';
  get('sp-audience').value = 'friends';
  state.user.id = 'b';
  context.window.SotaPlus.wireComposer();
  assert.equal(get('m-body').value, '');
  state.user.id = 'a';
  context.window.SotaPlus.wireComposer();
  assert.equal(get('m-body').value, 'Private');
  assert.equal(get('sp-audience').value, 'close');
});
