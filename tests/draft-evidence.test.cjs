const { JSDOM } = require(process.env.JSDOM_MODULE || 'jsdom');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
function boot(t) {
  const dom = new JSDOM('<main></main>', { url:'https://example.test/', runScripts:'outside-only' });
  const w = dom.window, q = s => w.document.querySelector(s);
  t.after(() => w.close());
  const writes = [], state = { user:{id:'one'} };
  const client = {
    auth:{getSession:async()=>({data:{session:{access_token:'fixture'}}})},
    from(table) {
      return {select:async()=>({data:[]}), insert(data){ writes.push({table,data}); return {select:()=>({single:async()=>({data:{id:1}})})}; }};
    }, rpc(name){writes.push(name);}
  };
  const cfg = {state, client, esc:v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'), toast(){}, render(){}};
  for (const f of ['sota-plus.js','sere-maker.js']) w.eval(fs.readFileSync(require.resolve('../'+f),'utf8'));
  w.SotaPlus.init(cfg); w.SotaSere.init(cfg);
  const input = (s,v) => { q(s).value = v; q(s).dispatchEvent(new w.Event('input',{bubbles:true})); };
  function mount() {
    q('main').innerHTML = '<textarea id="m-body"></textarea><input id="m-url">' + w.SotaPlus.composerExtras();
    w.SotaPlus.wireComposer();
  }
  return { w, q, input, writes, state, mount };
}
for (const [status,message] of [[429,/limit/],[503,/service/],[403,/declined/],[0,/offline/]]) {
  test('manual text draft survives service failure '+status+' without replay', async t => {
    const {w,q,input,state,writes,mount} = boot(t);
    let requests = 0;
    Object.defineProperty(w.navigator,'onLine',{value:status !== 0});
    w.fetch = async () => { requests++; return {ok:false,status,json:async()=>({error:'sensitive details'})}; };
    await w.SotaSere.open({mode:'say'});
    w.SotaSere.state().image = {ext:'jpg', previewUrl:'about:blank'};
    input('[data-sere=text]','My own words');
    input('[data-sere=caption]','My caption');
    q('[data-sere=create]').click();
    await new Promise(resolve=>setImmediate(resolve));
    assert.match(q('.sere-error').textContent,message);
    assert.doesNotMatch(q('.sere-error').textContent,/sensitive/);
    assert.equal(q('[data-sere=text]').value,'My own words');
    q('[data-sere=manual]').click();
    assert.equal(q('[data-sere=manual-text]').value,'My own words\nMy caption');
    input('[data-sere=manual-text]','Handwritten');
    q('[data-sere=manual-back]').click();
    assert.equal(q('[data-sere=caption]').value,'My caption');
    input('[data-sere=caption]','Changed caption');
    q('[data-sere=manual]').click();
    assert.equal(w.localStorage.length,0);
    q('[data-sere=manual-save]').click();
    assert.equal(w.SotaPlus.manualDraft('one','overwrite'),'occupied');
    state.user.id='two'; mount(); assert.equal(q('#m-body').value,'');
    state.user.id='one'; mount(); assert.equal(q('#m-body').value,'Handwritten');
    assert.equal(requests,status ? 1 : 0);
    assert.deepEqual(writes,[]);
  });
}
test('an unsupported price requires a dated source, editing revokes the private check', async t => {
  const { w,q,input,writes,mount,state } = boot(t);
  mount();
  input('#m-body','Tickets FJ$15 each');
  assert.match(q('#sp-label').textContent,/Unsupported/);
  assert.match(q('#sp-figures').textContent,/15/);
  input('#sp-source','Private price sheet');
  input('#sp-date','2099-01-01');
  assert.equal(q('#sp-check').disabled,true);
  input('#sp-date','2026-01-01'); q('#sp-check').click();
  mount(); assert.match(q('#sp-label').textContent,/Checked by you/);
  input('#m-body','Tickets FJ$55 each');
  mount(); assert.doesNotMatch(q('#sp-label').textContent,/Checked by you/);
  q('#sp-check').click(); input('#sp-source','Different record');
  assert.doesNotMatch(q('#sp-label').textContent,/Checked by you/);
  assert.deepEqual(writes,[]);
  state.user.id='two'; mount(); assert.equal(q('#sp-source').value,'');
  state.user.id='one'; mount();
  let send;
  w.setTimeout = fn => {send=fn;};
  await w.SotaPlus.post();
  assert.equal(q('#sp-source').disabled,true);
  await send();
  assert.equal(writes.length,1);
  assert.deepEqual(Object.keys(writes[0].data).sort(),['audience','author','body','media_url']);
  assert.doesNotMatch(JSON.stringify(writes),/Different record|2026-01-01/);
});
