'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {JSDOM}=require('jsdom');
const read=file=>readFileSync(join(__dirname,'..',file),'utf8');

// Use the real deck and media controller with a deterministic frame clock.
// Record the Canvas draw calls so the test sees the film itself, not just
// a decorative curve that could conceal a rectangular player.
function home(t,width,member,reduced=false,start=0,blockSound=false,choice=null){
  const page=member?'pulse':'home';
  const dom=new JSDOM('<body class="'+(member?'sx-member':'sx-guest')+'"><div id="app" data-world-page="'+page+'" data-front-page="'+page+'"><main id="'+(member?'view':'sx-content')+'" class="'+(member?'sx-member-content':'sx-content')+'"><div class="sx-member-world-heading"></div></main></div>',{url:'https://sotakece.com/',runScripts:'outside-only',pretendToBeVisual:true});
  const w=dom.window,d=w.document;
  t.after(()=>w.close());
  if(choice)w.localStorage.setItem('sk-home-narration',choice);
  w.sessionStorage.setItem('dd:/:home',start);
  w.innerWidth=width;
  w.HTMLElement.prototype.scrollIntoView=function(options){this.lastScroll=options.block;};
  const column=Math.round(width*.92);
  let surfaceWidth=Math.min(465,Math.round(column*.55));
  const height=Math.min(260,Math.round(column*.35));
  Object.defineProperties(w.HTMLElement.prototype,{
    clientWidth:{get:()=>surfaceWidth}, clientHeight:{get:()=>height},
    offsetWidth:{get:()=>surfaceWidth*.75}
  });
  Object.defineProperties(w.HTMLImageElement.prototype,{
    naturalWidth:{get:()=>1200},naturalHeight:{get:()=>800}
  });
  Object.defineProperties(w.HTMLVideoElement.prototype,{
    videoWidth:{get:()=>704},videoHeight:{get:()=>924},readyState:{get:()=>4},
    paused:{get(){return !this.running;}}
  });
  Object.assign(w.HTMLVideoElement.prototype,{
    play(){
      if(blockSound&&!this.muted){
        blockSound=false;
        return Promise.reject(new w.DOMException('Gesture required','NotAllowedError'));
      }
      this.running=true;this.onplaying?.();return Promise.resolve();
    },
    pause(){this.running=false;},load(){},
    requestVideoFrameCallback(fn){this.render=fn;return 1;},
    cancelVideoFrameCallback(){this.render=null;}
  });
  const strips=[],movieFrames=[],regions=[];
  const gradient={addColorStop(){}};
  w.HTMLCanvasElement.prototype.getContext=function(){
    const canvas=this;
    return {beginPath(){},lineTo(){},closePath(){},clip(){},save(){},restore(){},
      stroke(){},fillRect(){},clearRect(){strips.length=0;},createLinearGradient(){return gradient;},
      drawImage(source,...args){
        if(source.tagName==='VIDEO'){movieFrames.push(source.src);regions.push(args.slice(0,4));}
        else strips.push({src:source.tagName,x:args[4],height:args[7],width:canvas.width});
      }};
  };
  const observers=new Map();
  w.IntersectionObserver=class{
    constructor(fn){this.fn=fn;}
    observe(element){this.element=element;observers.set(element,this.fn);}
    disconnect(){observers.delete(this.element);}
  };
  let resizeSurface;
  w.ResizeObserver=class{
    constructor(fn){this.fn=fn;}
    observe(element){if(element.classList.contains('dd-stage'))resizeSurface=this.fn;}
    disconnect(){}
  };
  const resizeTo=width=>{surfaceWidth=width;resizeSurface();};
  w.matchMedia=q=>({matches:q.includes('reduced-motion')?reduced:width<=640,addEventListener(){},removeEventListener(){}});
  const frames=new Map();
  let id=0;
  w.requestAnimationFrame=fn=>{frames.set(++id,fn);return id;};
  w.cancelAnimationFrame=key=>frames.delete(key);
  async function render(dt=4000){
    for(let i=0;i<3;i++){
      await Promise.resolve();
      const pending=[...frames.values()];frames.clear();
      pending.forEach(fn=>fn(w.performance.now()+dt));
    }
  }
  w.eval(read('dimau-deck.js'));
  w.eval(read('sota-deck-home.js'));
  d.dispatchEvent(new w.Event('DOMContentLoaded'));
  const ring=d.querySelector('#sota-deck .dd');
  const visible=(value,element=ring)=>observers.get(element)([{target:element,isIntersecting:value}]);
  visible(true);
  return {d,w,ring,render,visible,observers,resizeTo,strips,movieFrames,regions,video:()=>ring.querySelector('.dd-stage video')};
}

for(const [width,member] of [[320,false],[390,false],[390,true],[768,false],[768,true],[1440,false],[1440,true]]){
  test('the film and its neighbours form a single arc at '+width+'px on '+(member?'member':'guest')+' Home',async t=>{
    const {ring,render,video,strips,movieFrames,visible,d}=home(t,width,member,false,5,false,'on');
    assert.equal(d.querySelector('main').firstElementChild,ring.closest('.sk-orbit'));
    const centre=video();
    for(const name of ['world','people','talanoa','music','profile','skins','world']){
      await render();
      assert.ok(ring.hasAttribute('data-projected'));
      {
        assert.equal(ring.querySelectorAll('.sk-clip img').length,6);
        assert.equal(d.querySelectorAll('#sota-deck video').length,1);
        assert.ok(ring.querySelector('.sk-clip[aria-pressed=true] img').src.endsWith('/'+name+'-scene.webp'));
      }
      assert.equal(ring.querySelectorAll('[data-sector]').length,3);
      assert.equal(ring.querySelector('[data-sector=front]').hash,'#'+name);
      assert.equal(ring.querySelectorAll('.dd-stage video').length,1);
      assert.equal(video(),centre);
      assert.equal(video().muted,false);
      assert.ok(movieFrames.at(-1).endsWith('/'+name+'.mp4?v=281'));
      const frame=strips.find(s=>s.src==='CANVAS');
      assert.ok(frame&&frame.height>0);
      assert.ok(strips.filter(s=>s.src==='IMG').length>=2);
      assert.ok(frame.x>0&&frame.x<.15*frame.width);
      video().onended();
    }
    visible(false);assert.ok(video().paused);assert.equal(video().render,null);
    visible(true);assert.ok(!video().paused);
    const [pause,sound]=d.querySelectorAll('[data-story-controls] button');
    sound.click();assert.equal(video().muted,true);
    video().onended();await render();assert.equal(video().muted,true);
    sound.click();assert.equal(video().muted,false);
    assert.equal(ring.lastScroll,"center");
    pause.click();assert.ok(video().paused);
    assert.ok([...ring.querySelectorAll('.sk-clip video')].every(v=>v.paused));
    const old=video();
    d.querySelector('#app').dataset.worldPage='people';await render();
    assert.equal(old.render,null);
    assert.equal(d.querySelector('#sota-deck'),null);
  });
}

test('reduced motion keeps the curved poster, keyboard focus and opt-in playback',async t=>{
  const {d,w,ring,render,video,strips}=home(t,390,false,true);
  await render();
  assert.equal(video(),null);assert.ok(strips.every(s=>s.src==='IMG'));
  ring.querySelector('.dd-active').focus();
  for(const key of ['ArrowLeft','ArrowRight','ArrowRight']){
    d.activeElement.dispatchEvent(new w.KeyboardEvent('keydown',{key,bubbles:true}));
    await render();
    assert.equal(d.activeElement,ring.querySelector('[data-sector=front]'));
    assert.equal(video(),null);
  }
  assert.equal(d.activeElement.hash,'#talanoa');
  d.querySelector('[data-story-controls] button').click();await render();
  assert.ok(!video().paused);
  Object.defineProperty(video(),'error',{value:{code:2}});
  video().onerror();await render();
  assert.ok(strips.every(s=>s.src==='IMG'));
  assert.ok(d.querySelector('[data-story-controls]').textContent.includes('share a story from your day'));
});

test('turns across the wrap seam use intermediate longitudes',async t=>{
  const {ring,render}=home(t,768,false,false,5);
  await render();
  const people=ring.querySelector('a[href="#people"]');
  const left=()=>parseFloat(people.style.getPropertyValue('--story-left'));
  const from=left();
  ring.querySelector('.dd-next').click();await render(290);
  const between=left();
  await render();
  assert.ok(from>between&&between>left());
  assert.equal(people.dataset.sector,'front');
});

test('resizing a paused ring repaints the film before the browser paints',async t=>{
  const {d,ring,render,visible,resizeTo,strips,video}=home(t,768,true);
  await render();
  d.querySelector('[data-story-controls] button').click();
  const canvas=ring.querySelector('canvas');
  resizeTo(180);
  assert.equal(canvas.width,180);
  assert.ok(strips.some(s=>s.width===180&&s.src==='CANVAS'));
  visible(false);
  resizeTo(245);
  assert.equal(canvas.width,180,'keep the last complete frame while hidden');
  visible(true);
  assert.equal(canvas.width,245);
  assert.ok(strips.some(s=>s.width===245&&s.src==='CANVAS'));
  assert.ok(video().paused);
});

for(const member of [false,true]){
  test('one tap enables later stories after sound is blocked on '+(member?'member':'guest')+' Home',async t=>{
    const {d,ring,video,render}=home(t,390,member,false,0,true,'on');
    await render();
    const sound=d.querySelectorAll('[data-story-controls] button')[1];
    assert.equal(sound.textContent,'Hear narration');
    assert.ok(video().muted&&!video().paused);
    assert.equal(ring.querySelectorAll('.sk-clip video').length,0);
    sound.click();
    for(let i=0;i<6;i++){
      video().onended();await render();
      assert.ok(!video().muted&&!video().paused);
      assert.equal(sound.textContent,'Mute narration');
    }
  });
}

for (const member of [false,true]) {
  test('paired scene and demonstration share one frame and clock on '+(member?'member':'guest')+' Home',async t=>{
    const {w,d,ring,render,visible,observers,video,regions}=home(t,390,member);
    const panel=d.querySelector('.sk-photos'),stage=panel.querySelector('.sk-photo-stage');
    const [prev,next,play]=panel.querySelectorAll('button');
    const face=()=>stage.querySelector('[tabindex="0"]');
    const source=video();
    visible(true,stage);
    panel.querySelector('.sk-film-footer button').click();
    for(const [i,key] of ["people","talanoa","music","profile","skins","world","people"].entries()){
      await render();
      assert.equal(face().hash,'#'+key);
      assert.equal(ring.querySelector('.dd-active').hash,face().hash);
      assert.ok(face().querySelector('img').src.endsWith(key+'-demo.webp'));
      assert.equal(d.querySelectorAll('#sota-deck video').length,1);
      assert.equal(video(),source);
      assert.ok(!source.muted&&!source.paused);
      assert.equal(face().querySelector('canvas').hidden,false);
      assert.deepEqual(regions.slice(-2),[[0,0,704,528],[0,528,704,396]]);
      source.currentTime=6;source.ontimeupdate();
      assert.equal(panel.querySelector('.sk-film-footer span').textContent,d.querySelector('[data-story-controls] div').textContent);
      if(i===6)break;
      source.onended();
    }
    assert.equal(face().style.getPropertyValue('--x'),'0cqw');
    play.click();assert.ok(source.paused);
    assert.equal(d.querySelector('[data-story-controls] button').textContent,'Play stories');
    prev.click();await render();assert.equal(face().hash,'#world');
    next.click();await render();assert.equal(face().hash,'#people');
    face().focus();
    face().dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true}));
    await render();assert.equal(d.activeElement,face());assert.equal(face().hash,'#world');
    play.focus();play.click();await render();
    visible(false);assert.ok(!video().paused);
    visible(false,stage);assert.ok(video().paused);
    visible(true,stage);assert.ok(!video().paused);
    d.querySelector('#app').dataset.worldPage='people';await render();
    assert.equal(observers.has(stage),false);assert.ok(!panel.isConnected);
  });
}
test('enabling low data releases the stream and requires explicit playback',async t=>{
  const {d,render,video,ring}=home(t,390,false);
  await render();const old=video();
  d.documentElement.classList.add('sk-low-data');await render();
  assert.ok(old.paused);assert.equal(video(),null);
  ring.querySelector('.dd-next').click();await render();
  assert.equal(video(),null);
  d.querySelector('.sk-photo-play').click();await render();
  assert.ok(!video().paused);assert.equal(d.querySelectorAll('#sota-deck video').length,1);
});

test('reduced motion, side taps and horizontal swipes on the photo ring',async t=>{
  const {d,w,visible,video}=home(t,320,false,true);
  const panel=d.querySelector('.sk-photos'),stage=panel.querySelector('.sk-photo-stage');
  const photo=()=>stage.querySelector('[tabindex="0"]');
  const play=panel.querySelector('.sk-photo-play');
  visible(true,stage);
  assert.equal(play.dataset.playing,'false');
  stage.getBoundingClientRect=()=>({left:0,width:260});
  stage.dispatchEvent(new w.MouseEvent('click',{clientX:5,bubbles:true,cancelable:true}));
  assert.equal(photo().hash,'#world');
  stage.setPointerCapture=()=>{};
  const pointer=(type,x,y)=>stage['on'+type]({isPrimary:true,button:0,pointerId:4,clientX:x,clientY:y,type});
  pointer('pointerdown',140,100);pointer('pointermove',135,70);pointer('pointerup',135,70);
  assert.equal(photo().hash,'#world');
  pointer('pointerdown',140,100);pointer('pointermove',48,100);pointer('pointerup',48,100);
  assert.equal(photo().hash,'#people');
  assert.equal(photo().dispatchEvent(new w.MouseEvent('click',{detail:1,cancelable:true,bubbles:true})),false);
  const image=photo().querySelector('img');
  assert.match(image.src,/people-demo.webp$/);
  image.onerror();assert.equal(image.hidden,true);
  assert.equal(photo().textContent,'People');
  assert.equal(video(),null);
});

for(const member of [true,false]){
  test('automatic rotation cannot grant sound and explicit choices persist on '+(member?'member':'guest')+' Home',async t=>{
    const {d,w,video,render}=home(t,390,member);
    await render();
    assert.equal(video().muted,true);
    video().onended();await render();
    assert.equal(video().muted,true);
    assert.equal(w.localStorage.getItem('sk-home-narration'),null);
    const sound=d.querySelectorAll('[data-story-controls] button')[1];
    sound.click();
    assert.equal(w.localStorage.getItem('sk-home-narration'),'on');
    sound.click();
    assert.equal(w.localStorage.getItem('sk-home-narration'),'off');
    const next=home(t,768,!member,false,0,false,'off');
    await next.render();
    assert.equal(next.video().muted,true);
  });
}
