'use strict';
// The home page must not jump while the photo deck and Volau's guide load. deck-hold.js keeps their room from the first paint.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8').replace(/\r\n/g,'\n'),flat=s=>s.replace(/\s+/g,'');
const html=read('index.html'),hold=read('deck-hold.js'),home=read('sota-deck-home.js');
const tpl=(html.match(/<template id="sx-first-paint">([\s\S]*?)<\/template>/)||[])[1]||'';
const code=hold.slice(hold.indexOf('*/\n')+3);
test('the first-paint copy starts with the deck box, holding its room with deck-hold.js word for word',()=>{
 assert.match(tpl,/<main id="sx-content"[^>]*><section class="sota-deck" id="sota-deck" aria-label="Explore Sota Kece" data-no-glow=""><div class="dd" data-dd-key="home"><\/div><script data-guide="0:\d+/);
 assert.ok(code.length>1000&&tpl.includes(code+'</script></section>'),'copy deck-hold.js (without its notes) into the template again');
 assert.ok(!code.includes('</'),'nothing in the code can close the inline script early');
});
test('the waiting photo is the first photo of the deck',()=>{
 const first=/var KEYS=\['(\w+)'/.exec(home)[1];
 assert.ok(tpl.includes(`data-photo="/assets/page-scenes-dec01b/${first}-1200.webp"`));
 assert.ok(fs.existsSync(path.join(__dirname,'../assets/page-scenes-dec01b',first+'-1200.webp')));
});
test('the same box is kept when the app redraws, and the deck script fills it',()=>{
 assert.match(html,/if\(box\.isConnected\)return;/);assert.match(html,/window\.SotaDeckBox=\{box:box/);
 assert.match(home,/first\.stop\(\);window\.SotaDeckBox=null;if\(!box\)box=first\.box;/);
 assert.match(home,/if\(!box\.querySelector\('\.dd-stage'\)\)controller=window\.DimauDeck\.mount\(box\.querySelector\('\.dd'\)/);
});
const deck=read('dimau-deck.js');
test('the held deck height uses the same numbers as the shared deck', () => {
  const size = flat(deck.slice(deck.indexOf('function sizeDeck()'), deck.indexOf('sizeDeck();')));
  for (const sum of ['tall=(vh-(above||110)-80)*4/3', 'top>vh*0.5?110:clamp(top,64,280)', 'Math.max(240,tall):Math.max(320,tall)',
    'vw*(ph?0.84:vw<900?0.8:0.62)', 'col*(vw<900?0.9:0.76)', 'w*0.75+16']) assert.ok(size.includes(sum), 'dimau-deck.js changed: ' + sum);
  const h = flat(hold);
  for (const sum of ['tall=(vh-(above||110)-80)*4/3', 'top>vh*0.5?110:clamp(top,64,280)', 'Math.max(240,tall):Math.max(320,tall)',
    'vw*(ph?0.84:vw<900?0.8:0.62)', 'col*(vw<900?0.9:0.76)', 'h=Math.round(w*0.75),room=h+16+']) assert.ok(h.includes(sum), 'deck-hold.js changed: ' + sum);
  // once the room is given back, a late Volau error must not take it again
  assert.ok(h.includes('functiondraw(){if(over)return;')&&h.includes('functionstop(){over=true;'));
});
// 24 Dec 2026: with a slow script the deck was taken out and put back, and the page jumped by 1.26 on a computer.
let JSDOM;try{({JSDOM}=require(process.env.JSDOM_MODULE||'jsdom'));}catch(_){}
for(const worlds of [true,false])test((worlds?'':'(sota-worlds.js failed) ')+'a deck script that runs before the app has drawn Home leaves the held deck alone, then fills that same box',{skip:!JSDOM},async()=>{
 const dom=new JSDOM('<div id="app" class="bv-welcome sx-app"><main class="sx-content"><section id="sota-deck"><div class="dd"></div></section><div class="sx-panel"></div></main></div>',{runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window,app=w.document.getElementById('app'),box=w.document.getElementById('sota-deck');let stopped=0,mounts=0;
 w.SotaDeckBox={box,stop(){stopped++;}};if(worlds)w.SotaWorlds={worlds:{}};
 w.DimauDeck={mount(el){mounts++;el.innerHTML='<div class="dd-stage"></div>';}};
 const frame=()=>new Promise(r=>w.requestAnimationFrame(()=>w.requestAnimationFrame(r)));
 w.eval(home);if(w.document.readyState==='loading')await new Promise(r=>w.document.addEventListener('DOMContentLoaded',r));
 await frame();
 assert.ok(box.isConnected,'still there while the page is not known');assert.equal(stopped,0);assert.equal(mounts,0);
 app.setAttribute('data-front-page','home');await frame();
 if(!worlds){assert.ok(!box.isConnected,'no empty box is left behind');dom.window.close();return;}
 assert.ok(box.isConnected,'half known is not known');
 app.setAttribute('data-world-page','home');await frame();
 assert.equal(w.document.getElementById('sota-deck'),box);assert.equal(stopped,1);assert.equal(mounts,1);
 app.setAttribute('data-front-page','people');app.setAttribute('data-world-page','people');await frame();
 assert.equal(w.document.getElementById('sota-deck'),null,'never on other pages');
 dom.window.close();
});
test('the redraw puts the deck back at once, before anything measures the page',()=>{
 const x=read('sota-experience.js'),draw=x.indexOf('app.innerHTML=`<a class="sx-skip"'),put=x.indexOf('root.SotaDeckBox?.put?.();',draw);
 assert.ok(draw>0&&put>draw);
 assert.equal(x.slice(x.indexOf('\n',draw),put).trim(),'','it is the very next line');
 assert.match(html,/window\.SotaDeckBox=\{box:box,put:put,/);
});
test('the first paint is as wide as the finished Home',()=>{
 const css=read('sota-front.css').replace(/\/\*[\s\S]*?\*\//g,'');
 assert.doesNotMatch(css,/\[data-front-page=home\]\[data-world-page=home\]/,'use the selector that also covers the first paint');
 assert.match(css,/#app\.bv-welcome:is\(\[data-front-page=home\],:not\(\[data-front-page\]\)\):is\(\[data-world-page=home\],:not\(\[data-world-page\]\)\) > main\.sx-content \{/);
});
