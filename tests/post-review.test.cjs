const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = require('node:fs').readFileSync(require.resolve('../sota-plus.js'), 'utf8');

function setup() {
  const writes = [], state = { user: { id: 'a' } };
  const elements = {};
  const get = id => elements[id] ||= { value: '', hidden: true, isConnected: true,
    dataset: {}, focus() {}, setAttribute() {}, addEventListener() {} };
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

const { JSDOM } = require(process.env.JSDOM_MODULE || 'jsdom');
function composer(t) {
  const dom = new JSDOM('<main></main>', { url: 'https://example.test/', runScripts: 'outside-only' });
  const w = dom.window, doc = w.document, state = { user: { id: 'a' } };
  t.after(() => w.close());
  let timer;
  w.setTimeout = (fn, ms) => { if (ms === 8000) timer = fn; return 1; };
  w.setInterval = () => 2;
  const posts = [];
  const client = { from(table) {
    assert.equal(table, 'bv_moments');
    return { insert(row) { posts.push(row); return this; }, select() { return this; },
      single: async () => ({ data: { id: 9 }, error: state.fail }) };
  } };
  w.eval(source);
  const api = w.SotaPlus;
  api.init({ state, client, toast() {}, render() {} });
  function mount() {
    doc.querySelector('main').innerHTML = '<textarea id="m-body"></textarea><input id="m-url">' + api.composerExtras();
    api.wireComposer();
  }
  mount();
  return { w, state, mount, posts, api, fire: () => timer(), q: s => doc.querySelector(s) };
}

test('real composer ignores unowned storage and keeps suggestion edits out of autosave', async t => {
  const { w, state, mount, q, posts, api } = composer(t);
  w.localStorage.setItem('sp-draft-moment', JSON.stringify({body:'Legacy'}));
  mount();
  assert.equal(q('#m-body').value, '');
  q('#sp-idea').click();
  q('#sp-copy').value = 'Edited';
  q('#sp-copy').dispatchEvent(new w.Event('input', { bubbles:true }));
  await api.post();
  assert.equal(q('.sp-undo'), null);
  assert.equal(w.localStorage.length, 1);
  q('#sp-dismiss').click();
  assert.equal(q('#sp-copy').value, '');
  assert.equal(w.localStorage.length, 1);
  q('#sp-idea').click();
  q('#sp-copy').value = 'Private';
  q('#sp-save').click();
  assert.equal(q('#m-body').value, 'Private');
  state.user.id = 'b'; mount();
  assert.equal(q('#m-body').value, '');
  assert.deepEqual(posts, []);
});

test('Undo preserves the draft and stale buttons cannot cancel another attempt', async t => {
  const { w, api, q, posts, fire } = composer(t);
  q('#sp-audience').value = 'close';
  q('#m-url').value = 'https://example.test/pic';
  q('#sp-idea').click();
  q('#sp-copy').value = 'Edited';
  q('#sp-save').click();
  await api.post(); await api.post();
  assert.equal(w.document.querySelectorAll('.sp-undo').length, 1);
  const first = q('.sp-undo button');
  first.click();
  await fire();
  assert.equal(posts.length, 0);
  assert.equal(q('#m-body').value, 'Edited');
  assert.equal(q('#m-url').value, 'https://example.test/pic');
  assert.equal(q('#sp-audience').value, 'close');
  assert.equal(q('#m-body').disabled, false);
  assert.equal(JSON.parse(w.localStorage.getItem('sp-draft-moment:a')).body, 'Edited');
  await api.post(); first.click();
  assert.ok(q('.sp-undo'));
  await fire();
  assert.equal(posts.length, 1);
  assert.equal(posts[0].audience, 'close');
  assert.equal(q('#m-body').value, '');
  assert.equal(w.localStorage.length, 0);
});

test('failed insert retains text and switching accounts cancels queued writes', async t => {
  const { w, api, q, state, posts, fire } = composer(t);
  q('#m-body').value = 'Keep';
  q('#m-body').dispatchEvent(new w.Event('input'));
  state.fail = true;
  await api.post(); await fire();
  assert.equal(q('#m-body').value, 'Keep');
  assert.equal(q('#m-body').disabled, false);
  await api.post(); state.user.id = 'b'; await fire();
  assert.equal(posts.length, 1);
  assert.equal(JSON.parse(w.localStorage.getItem('sp-draft-moment:a')).body, 'Keep');
});
