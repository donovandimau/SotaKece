const { JSDOM } = require(process.env.JSDOM_MODULE || 'jsdom');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const flush = () => new Promise(resolve => setImmediate(resolve));
function boot(t) {
  const dom = new JSDOM('<main></main>', { url:'https://example.test/', runScripts:'outside-only' });
  const w = dom.window, q = s => w.document.querySelector(s);
  t.after(() => w.close());
  const writes = [], state = { user:{id:'one'} };
  let send;
  const client = {
    from(table) {
      return {
        select:()=>({eq:()=>({single:async()=>client.result})}),
        insert(data){ writes.push({table,data}); return {select:()=>({single:async()=>({data:{id:1}})})}; }
      };
    }, rpc(name,args){writes.push({name,args}); return Promise.resolve({data:true});}
  };
  w.eval(fs.readFileSync(require.resolve('../sota-plus.js'),'utf8'));
  const api = w.SotaPlus;
  api.init({state, client, esc:v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'), toast(){}, render(){}});
  w.setTimeout = fn => {send=fn;};
  const input = (s,v) => { q(s).value = v; q(s).dispatchEvent(new w.Event(s==='#sp-audience'?'change':'input',{bubbles:true})); };
  function mount() {
    q('main').innerHTML = '<textarea id="m-body"></textarea><input id="m-url">' + api.composerExtras();
    api.wireComposer();
  }
  mount();
  return { w, q, input, writes, state, mount, api, client, send:()=>send(), pending:()=>typeof send==="function" };
}
const body = 'First sentence. Details left out.';
const post = {id:1, body, audience:'friends', caption:'sk-preview-v1:friends:Short <img src=x>'};
test('author controls wording, saved per account and rechecked after draft edits',async t=>{
  const {q,input,writes,mount,state,api,send} = boot(t);
  input('#m-body',body);
  q('#sp-suggest-excerpt').click();
  assert.equal(q('#sp-excerpt-text').value,'First sentence.');
  input('#sp-excerpt-text','My version');
  q('#sp-approve-excerpt').click();
  state.user.id='two'; mount(); assert.equal(q('#sp-excerpt-text').value,'');
  state.user.id='one'; mount(); assert.equal(q('#sp-excerpt-text').value,'My version');
  assert.equal(q('#m-body').value,body);
  input('#m-body',body+' Edited');
  assert.match(q('#sp-excerpt-note').textContent,/Check the preview/);
  await api.post();
  assert.equal(q('#m-body').disabled,false);
  q('#sp-approve-excerpt').click();
  await api.post();
  assert.equal(q('#sp-excerpt-text').disabled,true);
  assert.deepEqual(writes,[]);
  await send();
  assert.equal(writes.length,1);
  assert.equal(writes[0].data.caption,'sk-preview-v1:friends:My version');
  assert.equal(writes[0].data.body,body+' Edited');
  assert.equal(q('#sp-excerpt-text').value,'');
});
test('changing audience revokes approval and close captions store only positions',async t=>{
  const {q,input,writes,api,send} = boot(t);
  input('#m-body',body);
  q('#sp-suggest-excerpt').click();
  input('#sp-excerpt-text','Separate wording');
  q('#sp-approve-excerpt').click();
  input('#sp-audience','close');
  assert.equal(q('#sp-approve-excerpt').disabled,true);
  await api.post();
  assert.equal(q('#m-body').disabled,false);
  input('#sp-excerpt-text','Details');
  q('#sp-approve-excerpt').click();
  await api.post(); await send();
  const row=writes[0].data;
  assert.equal(row.audience,'close');
  assert.match(row.caption,/^sk-preview-v1:close:\d+:7$/);
  assert.equal(api.feedText(row),'Details');
  assert.equal(api.feedText({...row,audience:'friends'}),'');
});
test('collapsed cards omit excluded text and check current access on every expansion',async t=>{
  const {q,api,client} = boot(t);
  q('main').innerHTML=api.momentBody(post);
  assert.doesNotMatch(q('main').innerHTML,/Details/);
  assert.equal(q('img'),null);
  const btn=q('[data-sp="read-moment"]');
  client.result={data:post};
  btn.click(); await flush();
  assert.equal(q('.body').textContent,body);
  btn.click(); await flush();
  client.result={error:true};
  btn.click(); await flush();
  assert.doesNotMatch(q('main').innerHTML,/Details/);
  assert.equal(btn.getAttribute('aria-expanded'),'false');
});
test('edited, compatibility, hidden, mismatched and quoted rows never substitute full text',t=>{
  const {api} = boot(t);
  for (const change of [{edited_at:'today'},{edit_count:1},{visible:false},{compat:true},{audience:null},
    {audience:'close'},{caption:'sk-preview-v1:friends:'},{caption:'sk-preview-v1:friends:'+'a'.repeat(111)}]) {
    assert.equal(api.feedText({...post,...change}),'');
    assert.doesNotMatch(api.momentBody({...post,...change}),/Details|Short/);
  }
  assert.doesNotMatch(api.momentBody({id:1,body},true),/Details/);
  assert.equal(api.feedText({body}),body);
});
test('read button only survives Undo and an invalid audience cannot publish',async t=>{
  const {q,input,writes,api,send} = boot(t);
  input('#m-body',body);
  q('#sp-suggest-excerpt').click();
  q('#sp-hide-excerpt').click();
  await api.post(); q('.sp-undo button').click();
  assert.deepEqual(writes,[]);
  assert.equal(q('#m-body').value,body);
  input('#sp-audience','invalid');
  await api.post();
  assert.equal(q('.sp-undo'),null);
  input('#sp-audience','friends');
  q('#sp-hide-excerpt').click();
  await api.post(); await send();
  assert.equal(api.feedText(writes[0].data),'');
});
test('published edits use the full original, preserve media and allow cancellation',async t=>{
  const {w,q,writes,client} = boot(t);
  client.result={data:{...post,author:'one',media_url:'https://example.test/image'}};
  q('main').innerHTML='<article class="sp-moment" data-mid="1"><button data-sp="edit">Edit</button></article>';
  let initial,warning;
  w.prompt=(_,value)=>{initial=value;return 'Revised';};
  w.confirm=message=>{warning=message;return false;};
  q('button').click(); await flush();
  assert.equal(initial,body);
  assert.match(warning,/hide the previous excerpt/);
  assert.deepEqual(writes,[]);
  w.confirm=()=>true;
  q('button').click(); await flush();
  assert.equal(writes[0].name,'bv_moment_edit');
  assert.equal(writes[0].args.p_media_url,client.result.data.media_url);
  assert.equal(writes[0].args.p_body,'Revised');
});
test('an audience selector replacement cannot silently widen a reviewed post',async t=>{
  const {q,input,api,writes,pending}=boot(t);
  input('#sp-audience','close');
  input('#m-body',body);
  q('#sp-suggest-excerpt').click();
  q('#sp-approve-excerpt').click();
  q('#sp-audience').outerHTML='<select id="sp-audience"><option value="friends">All</option></select>';
  await api.post();
  assert.equal(q('.sp-undo'),null);
  assert.equal(pending(),false);
  assert.deepEqual(writes,[]);
});
test('a reader switching accounts during an in-flight read never receives the body',async t=>{
  const {q,client,api,state}=boot(t);
  q('main').innerHTML=api.momentBody(post);
  let finish;
  client.from=()=>({select:()=>({eq:()=>({single:()=>new Promise(resolve=>{finish=resolve;})})})});
  const button=q('[data-sp="read-moment"]');
  button.click();
  assert.equal(typeof finish,'function');
  assert.equal(button.disabled,true);
  state.user.id='two';
  finish({data:post});
  await flush();
  assert.doesNotMatch(q('main').innerHTML,/Details/);
});
test('the Home strip uses approved copy only and excludes nested repost bodies',async t=>{
  const {w,q,client,state}=boot(t);
  state.me={id:'one',handle:'ana'}; state.tab='pulse';
  w.fetch=async()=>({ok:true,json:async()=>[]});
  w.IntersectionObserver=class{observe(){} disconnect(){}};
  w.scrollTo=()=>{};
  client.channel=()=>({on(){return this;},subscribe(){return this;}});
  client.removeChannel=()=>{};
  client.rpc=async name=>({data:name==='bv_moments_feed2'?[{...post,visible:false},post,{repost:{body}}, {...post,edited_at:'today'}]:[]});
  w.eval(fs.readFileSync(require.resolve('../sota-pulse.js'),'utf8'));
  w.SotaPulse.init({client,state,toast(){},esc:s=>String(s).replaceAll('<','&lt;'),ago:()=>'now',openRoom(){},
    shell:html=>{q('main').innerHTML=html;},go(){}});
  await w.SotaPulse.view(); await flush();
  const cards=q('#tw-moments');
  assert.equal(cards.querySelectorAll('.tw-moment').length,3);
  assert.equal(cards.textContent.split('Short').length,2);
  assert.doesNotMatch(cards.innerHTML,/Details|<img/);
  client.rpc=async name=>({data:name==='bv_moments_feed2'?[{...post,visible:false}]:[]});
  await w.SotaPulse.view(); await flush();
  assert.equal(q('.tw-moments'),null);
});
test('without Plus, both page and room keep a working access-checked reader',async t=>{
  const {q,w,client}=boot(t);
  const html=fs.readFileSync(require.resolve('../index.html'),'utf8');
  const src=html.slice(html.indexOf('function fallbackMoment('),html.indexOf('async function viewMoments('));
  assert.equal(html.split('fallbackMoment(m)').length-1,3);
  const [render,read]=w.Function('sb','esc','viewRun','currentView','requestResult','toast',
    src+';return [fallbackMoment,readFallbackMoment]')(client,s=>s,()=>({user:'one'}),()=>true,r=>r,()=>{});
  assert.equal(render({...post,caption:'ordinary'}),body);
  q('main').innerHTML=render(post);
  assert.doesNotMatch(q('main').innerHTML,/Details|Short/);
  const button=q('[data-post]');
  client.result={data:{...post,body:'Details <img>'}};
  await read(button);
  assert.equal(button.nextElementSibling.textContent,'Details <img>');
  assert.equal(q('img'),null);
  await read(button);
  client.result={error:true};
  await read(button);
  assert.doesNotMatch(q('main').innerHTML,/Details/);
});
test('missing audience-aware RPC never retries through the unrestricted feed',async t=>{
  const {api}=boot(t);
  const calls=[];
  const unavailable={error:{code:'PGRST202'}};
  const result=await api.feedCompat({rpc:async name=>{
    calls.push(name);
    return name==='bv_moments_feed2'?unavailable:{data:[post]};
  }});
  assert.equal(result,unavailable);
  assert.deepEqual(calls,['bv_moments_feed2']);
  for(const file of ['index.html','sota-pulse.js','sota-plus.js']){
    const source=fs.readFileSync(require.resolve('../'+file),'utf8');
    assert.doesNotMatch(source,/\bbv_moments_feed\b/,file);
    assert.match(source,/\bbv_moments_feed2\b/,file);
  }
});
