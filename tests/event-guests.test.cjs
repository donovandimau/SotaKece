'use strict';
// Event invite links (6 Dec 2026, Ops task 2224): the host shares /e/<token>; people without an account
// answer going / maybe / can't, pick a reminder and add the event to their calendar (.ics). No emails or
// texts are sent. The database side is tested in tests/event-guests-db.sql (node tests/run-event-guests-db.cjs).
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
let JSDOM;try{({JSDOM}=require(process.env.JSDOM_MODULE||'jsdom'));}catch(_){}
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const event=require('../api/event.js');
const guest=require('../event-guest.js');
const routes=require('../cloudflare/site-routes.cjs');
const dom=JSDOM?{}:{skip:'jsdom is not installed'};
const windows=[];test.after(()=>windows.forEach(w=>w.close()));
const TOKEN='0123456789abcdef'.repeat(4);
const KEY='fedcba9876543210'.repeat(4);
const EV={title:'Lovo <at> the beach',about:'Bring a plate & a mat',place:'Natadola, Fiji',starts_at:'2026-12-20T05:00:00Z',ends_at:null,
  cancelled:false,open:true,host_name:'Ana',host_handle:'ana',going:3,maybe:1,mine:null};
const response=()=>({headers:{},code:null,body:null,setHeader(k,v){this.headers[k]=v;},status(c){this.code=c;return this;},send(b){this.body=b;return this;}});
const withFetch=async(impl,fn)=>{const old=global.fetch;global.fetch=impl;try{await fn();}finally{global.fetch=old;}};

test('the event page shows the event, escapes it, carries preview tags and the answer form',()=>{
  const {status,html}=event.eventPage(EV,TOKEN);
  assert.equal(status,200);
  assert.match(html,/<title>Lovo &lt;at&gt; the beach · Ana invited you<\/title>/);
  assert.match(html,/og:url" content="https:\/\/sotakece.com\/e\/0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"/);
  assert.match(html,/name="robots" content="noindex"/);
  assert.doesNotMatch(html,/<at>/);
  assert.match(html,/Sun 20 Dec, 17:00 Fiji time/);
  assert.match(html,/3 going, 1 maybe/);
  assert.match(html,/data-ev-form/);
  assert.match(html,/value="going"[\s\S]*value="maybe"[\s\S]*value="no"/);
  assert.match(html,/Email \(optional\)[\s\S]*Phone \(optional\)/);
  assert.match(html,/Only Ana sees your name, email and phone\. Other guests don't\./);
  assert.match(html,/does not send emails or texts/);
  assert.match(html,/<script src="\/event-guest\.js\?v=[^"]+" defer><\/script>/);
});

test('the event data inside the page cannot break out of its script tag',()=>{
  const html=event.eventPage({...EV,title:'</script><script>alert(1)</script>'},TOKEN).html;
  const json=html.match(/<script type="application\/json" id="ev-data">([\s\S]*?)<\/script>/)[1];
  assert.doesNotMatch(json,/<\/script/i);
  assert.equal(JSON.parse(json).title,'</script><script>alert(1)</script>');
  assert.equal(JSON.parse(json).token,TOKEN);
});

test('a cancelled or finished event shows why and has no form',()=>{
  let html=event.eventPage({...EV,cancelled:true,open:false},TOKEN).html;
  assert.match(html,/This event has been cancelled/);assert.doesNotMatch(html,/data-ev-form/);
  html=event.eventPage({...EV,open:false},TOKEN).html;
  assert.match(html,/This event has finished/);assert.doesNotMatch(html,/data-ev-form/);
});

test('the page never asks the database for guest names: only bv_event_guest_open with the token and the publishable key',async()=>{
  let call=null;
  const got=await event.openEvent(TOKEN,async(url,opts)=>{call={url,opts};return {ok:true,json:async()=>EV};});
  assert.equal(got.title,EV.title);
  assert.equal(call.url,'https://xnxmumbvgtmlpenutlii.supabase.co/rest/v1/rpc/bv_event_guest_open');
  assert.ok(call.opts.headers.apikey.startsWith('sb_publishable_'));
  assert.equal(call.opts.headers.Authorization,undefined);
  assert.deepEqual(JSON.parse(call.opts.body),{p_token:TOKEN});
  assert.equal(await event.openEvent(TOKEN,async()=>({ok:true,json:async()=>null})),null);
});

test('malformed and unknown links are 404 and not cached; a database error is 503; only GET and HEAD',async()=>{
  let res=response();await event({method:'GET',query:{t:'abc'}},res);
  assert.equal(res.code,404);assert.equal(res.headers['Cache-Control'],'no-store');assert.match(res.body,/That event link is not here/);
  await withFetch(async()=>({ok:true,json:async()=>null}),async()=>{res=response();await event({method:'GET',query:{t:TOKEN}},res);});
  assert.equal(res.code,404);
  await withFetch(async()=>({ok:false}),async()=>{res=response();await event({method:'GET',query:{t:TOKEN}},res);});
  assert.equal(res.code,503);
  await withFetch(async()=>({ok:true,json:async()=>EV}),async()=>{res=response();await event({method:'GET',query:{t:TOKEN.toUpperCase()}},res);});
  assert.equal(res.code,200);assert.equal(res.headers['Cache-Control'],'private, no-store');
  // Red team 6 Dec: only our own script may run on the page, and it may only talk to Supabase.
  const csp=res.headers['Content-Security-Policy'];
  assert.match(csp,/script-src 'self'(;|$)/);assert.match(csp,/default-src 'none'/);assert.match(csp,/connect-src https:\/\/xnxmumbvgtmlpenutlii\.supabase\.co(;|$)/);
  assert.match(csp,/base-uri 'none'/);assert.match(csp,/frame-ancestors 'self'/);assert.doesNotMatch(csp,/unsafe-eval|script-src[^;]*unsafe-inline/);
  res=response();await event({method:'POST',query:{t:TOKEN}},res);assert.equal(res.code,405);
});

test('the Worker answers /e/<64 hex> with the event page',async t=>{
  const real=globalThis.fetch,calls=[];
  globalThis.fetch=async(url,o)=>{calls.push(String(url));return Response.json(JSON.parse(o.body).p_token===TOKEN?EV:null);};
  t.after(()=>{globalThis.fetch=real;});
  const ASSETS={fetch:async()=>new Response('static')};
  let r=await routes.handle(new Request('https://sotakece.com/e/'+TOKEN),{ASSETS});
  assert.equal(r.status,200);assert.match(await r.text(),/Lovo &lt;at&gt; the beach/);
  assert.match(r.headers.get('content-security-policy'),/frame-ancestors/);
  assert.match(r.headers.get('content-security-policy'),/script-src 'self'/);
  const siteCsp=Object.fromEntries(routes.SITE_HEADERS.map(([k,v])=>[k.toLowerCase(),v]))['content-security-policy'];
  assert.ok(r.headers.get('content-security-policy').endsWith(siteCsp),'the invite page keeps the same frame-ancestors as the rest of the site');
  r=await routes.handle(new Request('https://sotakece.com/e/'+'a'.repeat(64)),{ASSETS});assert.equal(r.status,404);
  assert.deepEqual(calls.map(u=>u.replace(/^https:\/\/[^/]+/,'')),['/rest/v1/rpc/bv_event_guest_open','/rest/v1/rpc/bv_event_guest_open']);
});

test('the calendar file is valid: CRLF lines, UTC times, escaped text, folded long lines, the chosen reminder',()=>{
  const ev={token:TOKEN,title:'Lovo, kava; and songs',about:'Line one\nLine two '+'x'.repeat(120),place:'Natadola',starts_at:'2026-12-20T05:00:00Z',ends_at:null,host:'Ana',url:'https://sotakece.com/e/'+TOKEN};
  const text=guest.ics(ev,'1d',Date.UTC(2026,11,6,1,2,3));
  assert.ok(text.endsWith('\r\n'));
  assert.doesNotMatch(text.replace(/\r\n/g,''),/\r|\n/,'every line ends in CRLF');
  for(const line of text.split('\r\n'))assert.ok(Buffer.byteLength(line)<=75,'line too long: '+line);
  const unfolded=text.replace(/\r\n /g,'');
  assert.match(unfolded,/^BEGIN:VCALENDAR\r\nVERSION:2.0\r\n/);
  assert.match(unfolded,/DTSTART:20261220T050000Z\r\nDTEND:20261220T080000Z\r\n/,'no end time means three hours');
  assert.match(unfolded,/DTSTAMP:20261206T010203Z/);
  assert.match(unfolded,/SUMMARY:Lovo\\, kava\\; and songs\r\n/);
  assert.match(unfolded,/DESCRIPTION:Line one\\nLine two x+\\n\\nInvited by Ana on Sota Kece\.\\n\\nhttps:\/\/sotakece\.com\/e\//);
  assert.match(unfolded,/BEGIN:VALARM\r\nACTION:DISPLAY\r\nDESCRIPTION:[^\r]+\r\nTRIGGER:-P1D\r\nEND:VALARM/);
  assert.match(guest.ics(ev,'1h'),/TRIGGER:-PT1H/);
  assert.match(guest.ics(ev,'1w'),/TRIGGER:-P1W/);
  assert.doesNotMatch(guest.ics(ev,'none'),/VALARM/);
  assert.doesNotMatch(guest.ics(ev,'bogus'),/VALARM/);
  assert.match(guest.ics({...ev,ends_at:'2026-12-20T09:30:00Z'},'none'),/DTEND:20261220T093000Z/);
  assert.equal(guest.fileName('Lovo at the beach!'),'lovo-at-the-beach.ics');
  assert.equal(guest.fileName('🌺🌺'),'event.ics');
});

test('no kind of line break in a title or place can add its own calendar lines',()=>{
  const ev={token:TOKEN,title:'Lovo\rATTENDEE:mailto:x@example.com',about:'a\r\nb\nc\rd',place:'Beach\rLOCATION:Elsewhere',starts_at:'2026-12-20T05:00:00Z',ends_at:null,host:'Ana',url:'https://sotakece.com/e/'+TOKEN};
  const lines=guest.ics(ev,'1d').split('\r\n');
  assert.ok(!lines.some(l=>/^(ATTENDEE|LOCATION:Elsewhere)/.test(l)),'an injected line got through');
  assert.ok(!guest.ics(ev,'1d').replace(/\r\n/g,'').includes('\r'),'a lone CR is left in the file');
  assert.match(guest.ics(ev,'none'),/SUMMARY:Lovo\\nATTENDEE/);
});

test('folding counts bytes, not letters, so emoji and Fijian vowels never split a line past 75 bytes',()=>{
  const out=guest.fold('SUMMARY:'+'ā🌺'.repeat(40));
  for(const line of out.split('\r\n'))assert.ok(Buffer.byteLength(line)<=75);
  assert.equal(out.replace(/\r\n /g,''),'SUMMARY:'+'ā🌺'.repeat(40));
});

function boot({stored=null,answers={}}={}){
  const html=event.eventPage(EV,TOKEN).html.replace(/<script src="\/event-guest[^>]*><\/script>/,'');
  const d=new JSDOM(html,{runScripts:'outside-only',url:'https://sotakece.com/e/'+TOKEN});
  const w=d.window;windows.push(w);
  if(stored)w.localStorage.setItem('sk-event:'+TOKEN,stored);
  const calls=[];
  const fetcher=async(url,o)=>{const name=url.split('/rpc/')[1],args=JSON.parse(o.body);calls.push({name,args,headers:o.headers});
    const a=answers[name];const out=typeof a==='function'?a(args):a;
    if(out instanceof Error)return {ok:false,json:async()=>({message:out.message})};
    return {ok:true,json:async()=>out===undefined?null:out};};
  w.confirm=()=>true;
  w.URL.createObjectURL=()=>'blob:x';w.URL.revokeObjectURL=()=>{};
  const page=guest.mount(w.document,w,fetcher);
  const q=s=>w.document.querySelector(s);
  return {w,calls,page,q};
}
const tick=()=>new Promise(r=>setTimeout(r,0));

test('a guest answers: name and status are needed, then the answer is sent and the key kept on this phone',dom,async()=>{
  const h=boot({answers:{bv_event_guest_rsvp:{key:KEY,status:'going',reminder:'1w'},bv_event_guest_open:{...EV,going:4}}});
  await h.page.ready;
  const f=h.q('[data-ev-form]');
  f.dispatchEvent(new h.w.Event('submit',{cancelable:true}));await tick();
  assert.equal(h.q('[data-ev-msg]').textContent,'Choose going, maybe or can\'t.');
  f.querySelector('input[value=going]').checked=true;
  f.dispatchEvent(new h.w.Event('submit',{cancelable:true}));await tick();
  assert.equal(h.q('[data-ev-msg]').textContent,'Please write your name.');
  assert.equal(h.calls.length,0);
  f.elements.namedItem('who').value='  Mere ';f.elements.namedItem('email').value='mere@example.com';f.elements.namedItem('reminder').value='1w';
  f.dispatchEvent(new h.w.Event('submit',{cancelable:true}));await tick();await tick();
  assert.equal(h.calls[0].name,'bv_event_guest_rsvp');
  assert.deepEqual(h.calls[0].args,{p_token:TOKEN,p_name:'Mere',p_status:'going',p_reminder:'1w',p_email:'mere@example.com',p_phone:null,p_key:null});
  assert.ok(h.calls[0].headers.apikey.startsWith('sb_publishable_'));assert.equal(h.calls[0].headers.Authorization,undefined);
  assert.equal(h.w.localStorage.getItem('sk-event:'+TOKEN),KEY);
  assert.equal(f.hidden,true);assert.equal(h.q('[data-ev-done]').hidden,false);
  assert.equal(h.q('[data-ev-done-msg]').textContent,'Thanks, you are going.');
  assert.equal(h.q('[data-ev-count]').textContent,'4 going, 1 maybe');
  const text=h.page.download();
  assert.match(text,/TRIGGER:-P1W/,'the calendar file carries the reminder the guest chose');
});

test('a database refusal is shown in plain words',dom,async()=>{
  const h=boot({answers:{bv_event_guest_rsvp:new Error('BAD_EMAIL')}});
  const f=h.q('[data-ev-form]');f.querySelector('input[value=maybe]').checked=true;f.elements.namedItem('who').value='Sai';f.elements.namedItem('email').value='x';
  f.dispatchEvent(new h.w.Event('submit',{cancelable:true}));await tick();await tick();
  assert.equal(h.q('[data-ev-msg]').textContent,'That email does not look right.');
  assert.equal(h.w.localStorage.getItem('sk-event:'+TOKEN),null);
});

test('coming back on the same phone shows the answer already given, and changing it sends the key',dom,async()=>{
  const mine={name:'Mere',email:null,phone:'+679 999 1234',status:'maybe',reminder:'1h'};
  const h=boot({stored:KEY,answers:{bv_event_guest_open:a=>a.p_key===KEY?{...EV,mine}:EV,bv_event_guest_rsvp:{key:KEY}}});
  await h.page.ready;
  assert.deepEqual(h.calls[0].args,{p_token:TOKEN,p_key:KEY});
  const f=h.q('[data-ev-form]');
  assert.equal(f.hidden,true);assert.equal(f.elements.namedItem('who').value,'Mere');assert.equal(f.elements.namedItem('phone').value,'+679 999 1234');assert.equal(f.elements.namedItem('reminder').value,'1h');
  assert.equal(h.q('[data-ev-done-msg]').textContent,'Thanks, you are a maybe.');
  h.q('[data-ev-change]').click();assert.equal(f.hidden,false);
  f.querySelector('input[value=no]').checked=true;
  f.dispatchEvent(new h.w.Event('submit',{cancelable:true}));await tick();await tick();
  const sent=h.calls.find(c=>c.name==='bv_event_guest_rsvp');
  assert.equal(sent.args.p_key,KEY);assert.equal(sent.args.p_status,'no');
  assert.equal(h.q('[data-ev-ics]').hidden,true,'no calendar button for someone who can\'t come');
});

test('a guest can remove their answer and details',dom,async()=>{
  const h=boot({stored:KEY,answers:{bv_event_guest_open:a=>a.p_key?{...EV,mine:{name:'Mere',status:'going',reminder:'none'}}:EV,bv_event_guest_forget:true}});
  await h.page.ready;
  h.q('[data-ev-forget]').click();await tick();await tick();
  const call=h.calls.find(c=>c.name==='bv_event_guest_forget');
  assert.deepEqual(call.args,{p_token:TOKEN,p_key:KEY});
  assert.equal(h.w.localStorage.getItem('sk-event:'+TOKEN),null);
  assert.equal(h.q('[data-ev-form]').hidden,false);
  assert.equal(h.q('[data-ev-form]').elements.namedItem('who').value,'');
  assert.match(h.q('[data-ev-msg]').textContent,/Nothing of yours is kept/);
});

test('a key that no longer matches is dropped from the phone',dom,async()=>{
  const h=boot({stored:KEY,answers:{bv_event_guest_open:EV}});
  await h.page.ready;
  assert.equal(h.w.localStorage.getItem('sk-event:'+TOKEN),null);
  assert.equal(h.q('[data-ev-form]').hidden,false);
});

test('the host sees guests escaped, with contact links and the reminder each chose; members only see the counts',dom,()=>{
  const d=new JSDOM('<!doctype html><body></body>',{runScripts:'outside-only',url:'https://sotakece.com/'});
  const w=d.window;windows.push(w);
  w.eval(read('sota-plus.js'));
  w.SotaPlus.init({client:{rpc:async()=>({data:null})},state:{},toast(){},render(){},openRoom(){},
    esc:s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),ago(){return '';},mediaMarkup(){return '';},shell(){}});
  const html=w.SotaPlus.guestList({link:'/e/'+TOKEN,going:1,maybe:0,no:1,guests:[
    {name:'<b>Mere</b>',email:'mere@example.com',phone:'+679 999 1234',status:'going',reminder:'1d'},
    {name:'Sai',email:null,phone:null,status:'no',reminder:'none'}]});
  assert.doesNotMatch(html,/event-guest-remove/,'no Remove button without an id');
  const withIds=w.SotaPlus.guestList({link:'/e/'+TOKEN,going:1,maybe:0,no:0,guests:[{id:42,name:'"><img src=x>',status:'going',reminder:'none'}]});
  assert.match(withIds,/data-sp="event-guest-remove" data-gid="42"/);assert.doesNotMatch(withIds,/<img src=x>/);
  assert.match(withIds,/Remove them, then make a new link/);
  assert.doesNotMatch(html,/<b>Mere<\/b>/);assert.match(html,/&lt;b&gt;Mere&lt;\/b&gt;/);
  assert.match(html,/href="mailto:mere@example.com"/);assert.match(html,/href="tel:\+6799991234"/);
  assert.match(html,/reminder 1 day before/);assert.match(html,/1 going, 0 maybe, 1 can't\. Only you see this list\./);
  assert.match(html,/data-sp="event-link-new"/);assert.match(html,/data-sp="event-link-off"/);
  const off=w.SotaPlus.guestList({link:null,going:0,maybe:0,no:0,guests:[]});
  assert.match(off,/Your link is off/);assert.match(off,/Nobody has answered/);assert.doesNotMatch(off,/event-link-off/);
  // The public RPC used by the page and the browser script returns counts only (checked in the SQL suite);
  // here, check the guest page script never calls the host's list.
  assert.doesNotMatch(read('event-guest.js'),/bv_event_guests\b/);
  assert.doesNotMatch(read('api/event.js'),/bv_event_guests\b/);
});

test('a guest who is turned away by the rate limit is told plainly to try again',()=>{
  assert.match(read('event-guest.js'),/TOO_MANY: 'Lots of people are answering right now\. Please try again in a minute\.'/);
  assert.match(read('sota-plus.js'),/bv_event_guest_remove/);
});

test('the guest page sends no email or text: no mail or SMS service is called anywhere in it',()=>{
  for(const f of ['event-guest.js','api/event.js'])assert.doesNotMatch(read(f),/resend|sendgrid|mailgun|twilio|smtp|send_email|sendEmail/i,f);
});
