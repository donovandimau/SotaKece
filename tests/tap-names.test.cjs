// Tap counts never carry a person's own words (24 Dec 2026). The script is run as it stands in index.html; two stand-in
// counters read a tap the way the live ones do. scripts/check-tap-names.mjs does the same in a browser with the live ones.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
let JSDOM;try{({JSDOM}=require(process.env.JSDOM_MODULE||'jsdom'));}catch(_){}
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const src=/<script id="tapNames">([\s\S]*?)<\/script>/.exec(html)?.[1];
const windows=[];test.after(()=>windows.forEach(w=>w.close()));
function page(body){
  const w=new JSDOM('<!doctype html><body>'+body+'</body>',{runScripts:'outside-only',url:'https://sotakece.com/'}).window,d=w.document,first=[],second=[];windows.push(w);
  w.eval(src);
  const tidy=t=>String(t||'').replace(/\s+/g,' ').trim().slice(0,40),A=(e,n)=>e.getAttribute(n);
  d.addEventListener('click',ev=>{const t=ev.target,k=t.closest('[data-track]');if(k)return first.push(A(k,'data-track'));
    const b=t.closest('button,a,summary,[role=button],[role=tab],[role=menuitem],[role=link],input[type=submit],input[type=button]');
    if(b)first.push(b.tagName==='INPUT'?b.value:tidy(A(b,'aria-label')||A(b,'title')||A(b,'alt')||b.textContent));},true);
  d.addEventListener('click',ev=>{const t=ev.composedPath()[0],CTRL='a,button,[role=button],[role=tab],[role=menuitem],input[type=submit],input[type=button],summary,[data-track]';
    if(t.closest('[data-private]'))return;const el=t.closest(CTRL);
    if(!el)return second.push('dead '+tidy(A(t,'alt')||A(t,'aria-label')||(t.children.length?'':t.textContent)));
    if(el.hostname&&el.hostname!==w.location.hostname)second.push('to '+el.hostname);
    second.push(tidy(A(el,'data-track')||el.id||A(el,'aria-label')||A(el,'title')||A(el,'name')||el.textContent||el.value));},true);
  return {w,d,first,second,tap(sel){first.length=second.length=0;const e=d.querySelector(sel);e.dispatchEvent(new w.MouseEvent('click',{bubbles:true,cancelable:true,composed:true}));return [first[0],...second];}};
}
const opt={skip:!JSDOM};

test('the script is on the page once, in plain old JavaScript, ahead of both counters',()=>{
  assert.ok(src);assert.equal(html.split('id="tapNames"').length,2);
  assert.ok(html.indexOf('id="tapNames"')<html.indexOf('api/visit?s=sota-kece"></script>'));
  assert.ok(html.indexOf('id="tapNames"')<html.indexOf('track/beacon.js" data-surface'));
  assert.doesNotMatch(src,/=>|\?\.|\?\?|`|\b(const|let)\b/,'very old phones must be able to read it');
});

test("a friend's name, a Village, a message or a song never goes out with a tap",opt,()=>{
  const p=page(`<main id="view">
    <button class="tw-moment" id="m1"><b>Mere</b> 2m <span>I am in hospital</span></button>
    <button class="hub-pill on" aria-label="Open Church choir Village">Church choir</button>
    <button data-tw="like" data-id="7" aria-label="Like Mere's post">3</button>
    <button data-sk-snooze="mere" title="Not now for Mere">x</button>
    <button onclick="S.crew=7;render()" class="pulse-item">Church choir</button>
    <button onclick="go('wallet')">FJ$1,250.00</button><button onclick="openRoom('mere')">Mere</button>
    <a class="who" href="#r">Mere</a><button class="btn sm ghost">Mere</button>
    <div class="tw-track" data-track="9f0c1d2e"><span class="t">Isa Lei by Mere</span><button class="tw-play">Play Isa Lei by Mere</button></div>
    <svg><g role="button" class="hm-label" aria-label="Mere · friend"></g></svg>
    <input type="button" class="vote" value="Yes, marry him"><button class="odd" data-tab="Mere Tui">Mere</button><button class="cover" data-track="Mere Tui">Join free</button><details><summary class="fold">Mere's story</summary></details></main>`);
  const want=[['#m1','tw-moment'],['#m1 span','tw-moment'],['.hub-pill','hub-pill'],['[data-tw]','tw-like'],['[data-sk-snooze]','sk-snooze'],['.pulse-item','pulse-item'],['[onclick^=go]','go-wallet'],['[onclick^=open]','openRoom'],
    ['.who','who'],['.btn','view-button'],['.tw-play','tw-play'],['.t','tw-track'],['.hm-label','hm-label'],['.vote','vote'],['.odd','tab'],['.cover','cover'],['.fold','fold']];
  for(const [sel,name] of want)assert.deepEqual(p.tap(sel),[name,name],sel);
});

test('a tap on plain words keeps where it was, not the words',opt,()=>{
  const p=page('<div class="body">I am in hospital</div><img alt="Mere at church"><h1 aria-label="Bula, Mere">x</h1>');
  for(const s of ['.body','img','h1'])assert.deepEqual(p.tap(s),[undefined,'dead words'],s);
});

test("the site a friend's link goes to is not counted; Dimau's own and the share menu still are",opt,()=>{
  const p=page('<a id="x" class="tw-link" href="https://clinic.example/a">clinic.example</a><a id="y" class="sp-l" href="https://fijilearn.com/">Learn</a><a id="z" class="ds" data-social-app="telegram" href="https://t.me/share">Telegram</a><a id="m" class="em" href="mailto:mere@example.com">mere@example.com</a>');
  assert.deepEqual(p.tap('#x'),['x']);assert.deepEqual(p.tap('#y'),['y','to fijilearn.com','y']);assert.deepEqual(p.tap('#z').slice(1),['to t.me','z']);
  assert.doesNotMatch(p.tap('#m').join(),/mere/);
});

test("the site's own main buttons keep their wording, but only when every part of the button is on the list",opt,()=>{
  const p=page('<button class="a">Join free</button><button class="b" aria-label="Menu">☰ Mere</button><button class="c" title="Mere">Join free</button><button class="d" id="mere-7f3a">Join free</button><a class="e" data-track="home-deck-music" href="#music">Music, picked by Mere</a>');
  assert.deepEqual(p.tap('.a'),['Join free','Join free']);assert.deepEqual(p.tap('.b'),['b','b']);assert.deepEqual(p.tap('.c'),['c','c']);assert.deepEqual(p.tap('.d'),['d','d']);assert.deepEqual(p.tap('.e'),['home-deck-music','home-deck-music']);
});

test('the page is as it was before the button itself hears the tap, and after a tap that was stopped',opt,async()=>{
  const body='<div class="tw-track" data-track="9f0c1d2e"><button class="tw-play">Mere</button></div><p class="q">Mere</p><a class="l" href="https://a.example/" data-private="keep">Mere</a>';
  const p=page(body),before=p.d.body.innerHTML;let heard='';
  p.d.querySelector('.tw-play').addEventListener('click',()=>{heard=p.d.body.innerHTML;});
  p.tap('.tw-play');assert.equal(heard,before);
  p.d.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();},true);
  for(const s of ['.tw-play','.q','.l']){p.tap(s);await new Promise(r=>setTimeout(r,5));assert.equal(p.d.body.innerHTML,before,s);}
});

test('joining, signing in, sharing and support are counted by their own words, wherever those words are written',()=>{
  const say=JSON.parse(/var SAY=(\[.*?\]);/.exec(src)[1]),root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
  const want={'index.html':['Continue with Google','Continue with Facebook','Create my room','Make my room','Sign in'],'skin-studio.js':['Join free'],'sota-worlds.js':['Create your space'],'dimau-support.js':['Support with a one-off amount']};
  for(const f of Object.keys(want))for(const words of want[f]){assert.ok(read(f).replace(/<script id="tapNames">[\s\S]*?<\/script>/,'').includes(words),f+' still says '+words);assert.ok(say.includes(words),words);}
  const apps=[...read('sota-share.js').matchAll(/\['([A-Za-z]+)','[a-z]+','#[0-9a-f]{6}'/g)].map(m=>m[1]);
  assert.equal(apps.length,5);for(const name of apps)assert.ok(say.includes(name),name);
});

test("links the site itself wrote are still counted as leaving, the support link first of all; the same site in someone's post is not",opt,()=>{
  const p=page(`<section class="dimau-support"><a data-support-kind="once" href="https://buy.stripe.com/4gM">Support with a one-off amount</a></section><nav class="sota-share-grid"><a id="w" href="https://wa.me/?text=x">WhatsApp</a></nav>
    <div class="bv-identity-music"><a id="k" href="https://www.youtube.com/watch?v=1">Listen at the source ↗</a></div><a id="v" href="https://vitiauto.com/">VitiAuto</a>
    <div class="bv-shared-media"><a id="b" href="https://buy.stripe.com/mere">Open image link ↗</a><a id="f" href="https://notvitiauto.com/">x</a></div>`);
  assert.deepEqual(p.tap('.dimau-support a'),['Support with a one-off amount','to buy.stripe.com','Support with a one-off amount']);
  assert.equal(p.tap('#w')[1],'to wa.me');assert.equal(p.tap('#k')[1],'to www.youtube.com');assert.equal(p.tap('#v')[1],'to vitiauto.com');
  assert.equal(p.tap('#b')[1],undefined);assert.equal(p.tap('#f')[1],undefined);
});

test("opening somebody's photo is counted, its address is not; the site's own pictures keep theirs",opt,()=>{
  const p=page(''),out=[],send=(n,x)=>out.push([n,x]);
  assert.equal(p.w.dimau.track,undefined,'nothing pretends to be the counter before it has loaded');
  p.w.dimau=p.w.dimau||{};p.w.dimau.track=send;
  for(const src of ['https://zq.example/mere-in-hospital.jpg','//zq.example/mere.jpg','https://x.supabase.co/storage/v1/object/sign/22222222/covers/a.jpg?token=1','blob:https://sotakece.com/1','data:image/png;base64,AA',''])p.w.dimau.track('photo_expand',{src});
  p.w.dimau.track('photo_expand');
  assert.deepEqual(JSON.parse(JSON.stringify(out)),Array(7).fill(['photo_expand',{src:'shared-photo'}]));
  out.length=0;p.w.dimau.track('photo_expand',{src:'/assets/beach.jpg'});p.w.dimau.track('signup_open',{mode:'up'});
  assert.deepEqual(out,[['photo_expand',{src:'/assets/beach.jpg'}],['signup_open',{mode:'up'}]]);
});

test("a picture or song that does not load is counted without its name or whose site it was, and is itself never changed",opt,async()=>{
  const link='https://zqshop.example/zqmere-in-hospital.jpg',store='https://xnxmumbvgtmlpenutlii.supabase.co/storage/v1/object/sign/22222222/music/a.mp3?token=1';
  const p=page(`<img id="a" src="${link}"><audio id="b" src="${store}"></audio><video><source id="c" src="${link}"></video><img id="d" src="/assets/beach.jpg"><img id="e" src="https://sotakece.com/zqmere.jpg"><img id="f" src="blob:https://sotakece.com/zq"><script id="g" type="text/x" src="https://volau.dimau-fintech.com/widget.js"></script>`);
  const read=[],heard=[];p.w.addEventListener('error',e=>{read.push(e.target.src);},true);
  const fail=id=>{const e=p.d.getElementById(id);e.onerror=()=>heard.push(e.src);e.dispatchEvent(new p.w.Event('error'));assert.equal(Object.prototype.hasOwnProperty.call(e,'src'),false,id);};
  'abcdefg'.split('').forEach(fail);
  assert.deepEqual(read,['https://shared-link/shared-file','https://xnxmumbvgtmlpenutlii.supabase.co/shared-file','https://shared-link/shared-file','https://sotakece.com/assets/beach.jpg','https://sotakece.com/shared-file','https://sotakece.com/shared-file','https://volau.dimau-fintech.com/widget.js']);
  assert.deepEqual(heard.slice(0,3),[link,store,link],'the page hears the real address');
  // Something that stops the event early must not leave the picture without its address.
  p.w.addEventListener('error',e=>e.stopImmediatePropagation(),true);p.d.getElementById('a').dispatchEvent(new p.w.Event('error'));
  await new Promise(r=>setTimeout(r,5));assert.equal(p.d.getElementById('a').src,link);
});

test('one tap that makes another names both and leaves nothing behind',opt,()=>{
  const p=page('<button class="one">Mere</button><button class="two">Church choir</button>');
  p.d.querySelector('.one').addEventListener('click',()=>p.d.querySelector('.two').click());
  p.tap('.one');assert.deepEqual(p.first,['one','two']);assert.equal(p.d.querySelectorAll('[data-track],[data-private],[alt]').length,0);
});

test("no id on the page is made from a person's name, handle or words, since a plain id is used as the tap's name",()=>{
  const root=path.join(__dirname,'..'),files=['index.html',...fs.readdirSync(root).filter(f=>/\.m?js$/.test(f))],personal=/\.(?:name|handle|display_name|title|label|body|text|email)\b/;
  const made=src=>[...src.matchAll(/[\s"'`]id="([^"\n]{0,120})"|\.id\s*=(?!=)([^;,\n]{0,120})/g)].map(m=>m[1]||m[2]).filter(v=>v&&/\$\{|\+/.test(v)&&personal.test(v));
  assert.deepEqual(made('<b id="p-${esc(p.handle)}">; x.id = "m-" + mate.name;').length,2,'the check can see one');
  for(const f of files)assert.deepEqual(made(fs.readFileSync(path.join(root,f),'utf8')),[],f);
});
