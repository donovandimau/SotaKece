/* 13 Dec 2026: the owner's approved "Discover" deck (shared /dimau-deck.js, byte-identical in every app; do not edit it here).
   On public Home, one big photo sits in front with smaller ones overlapping behind it:
   swipe, arrows, dots or arrow keys. The six public pages' own photos (assets/page-scenes-dec01b/*-1200.webp, all 1200x800),
   so the card shape is the photo shape and nothing is cropped. Words from sota-worlds.js. The app redraws Home, so the deck
   is put back whenever Home is drawn again; it never shows on other pages. */
(function(){
  'use strict';
  var KEYS=['people','talanoa','music','profile','skins','world'];
  var FALLBACK={people:'People',talanoa:'Talanoa',music:'Music',profile:'My space',skins:'Skins & Room Studio',world:'3D world'};
  var ALT={people:'Two friends hug at an airport welcome, with flower garlands and smiling family around them',talanoa:'Friends sit together on mats at night, sharing a kava bowl by lamplight',music:'Friends play guitars and a drum on the beach at dusk under palm trees',profile:'A young woman with headphones smiles in her bright room, with art and fairy lights on the wall',skins:'A waterfall in a green rainforest pool',world:'A small island in a turquoise lagoon from above'};
  function items(){
    var w=(window.SotaWorlds&&window.SotaWorlds.worlds)||{};
    return KEYS.map(function(k){var x=w[k]||{},f=FALLBACK[k];return {title:x.label||f,src:'/assets/page-scenes-dec01b/'+k+'-1200.webp',alt:ALT[k],href:'#'+k,track:'home-deck-'+k};});
  }
  // Keep the shared ring in charge of gestures, focus, destinations and wrapping.
  var dispose=null;
  function films(box,member){
    if(dispose)dispose();
    var ring=box.querySelector('.dd'), cards=Array.from(ring.querySelectorAll('.dd-card'));
    if(cards.length!==KEYS.length)return;
    var lines=[["Remember a face from school?","Open People, find a friend, and say hello."],["Pull up a seat in the circle.","Open Talanoa and share a story from your day."],["What does home sound like to you?","Choose a song from the Island Mix and watch the colours dance."],["Let friends see a little of your world.","Open My Space and make your profile your own."],["Imagine waking up beside a waterfall.","Choose a new look for your room in the studio."],["There’s an island waiting beyond the waves.","Step into the three dimensional world and look around."]];
    var controls=document.createElement('div');
    controls.setAttribute('data-story-controls','');
    controls.style.cssText='display:flex;flex-wrap:wrap;max-width:570px;margin:auto;justify-content:center;gap:8px;padding:8px 4px';
    function button(){
      var b=document.createElement('button');
      b.type='button';
      b.style.cssText='border:1px solid #478b94;color:white;background:#083a46;border-radius:24px;min-height:44px;padding:8px 15px;font:600 14px system-ui;cursor:pointer';
      controls.appendChild(b);return b;
    }
    var toggle=button(), audio=button(), caption=document.createElement('div');
    if(member){
      // Volau can insert its own panel after the ring at any point.
      ring.style.order='-3';
      ring.style.width='100%';
      controls.style.order='-1';
      var dots=box.querySelector('.dd-dots');
      if(dots)dots.style.order='-2';
      var music=document.createElement('a');
      music.href='#music';music.textContent='Open Music ↗';
      music.style.cssText='display:inline-flex;align-items:center;min-height:44px;box-sizing:border-box;padding:0 14px;border-radius:24px;background:#e1f8f5;color:#083a46;font:600 14px system-ui';
      controls.appendChild(music);
    }
    caption.style.cssText='flex:1 0 100%;min-height:3em;text-align:center;font:500 15px/1.5 system-ui;color:white;background:#083a46;box-sizing:border-box;padding:7px 14px;border-radius:14px;max-width:550px';
    controls.appendChild(caption);box.appendChild(controls);
    var motion=matchMedia('(prefers-reduced-motion: reduce)'), stopped=motion.matches, sound=false;
    var visible=false, video=null, index=-1, timer, dead=false;
    // Small, silent derivatives keep all six moving without downloading six full films.
    var clips=[],position=null;
    if(member){
      cards.forEach(function(card,k){
        var clip=document.createElement('button'),preview=document.createElement('video'),name=document.createElement('span');
        clip.type='button';clip.className='sk-clip';
        clip.setAttribute('aria-label','Watch '+FALLBACK[KEYS[k]]);
        name.textContent=['People','Talanoa','Music','My space','Studio','3D world'][k];
        card.querySelector('b').style.setProperty('font-size','clamp(13px,4cqw,25px)','important');
        preview.muted=true;preview.defaultMuted=true;preview.playsInline=true;preview.loop=true;
        preview.preload='none';preview.poster=card.querySelector('img').src;
        preview.setAttribute('aria-hidden','true');
        preview.src='/assets/discover/previews/'+KEYS[k]+'.mp4';
        clip.append(preview,name);ring.appendChild(clip);
        clip.onpointerdown=function(e){e.stopPropagation();};
        clip.onclick=function(e){
          e.stopPropagation();
          if(k!==index)controller.go(k);
          else if(video)video.currentTime=0;
        };
        clips.push({button:clip,video:preview});
      });
    }
    function rotateClips(){
      var start=position;
      position=index;
      clips.forEach(function(clip,k){
        function point(distance){
          var angle=(k-distance)*Math.PI/3;
          return {left:(50+38*Math.cos(angle))+'%',top:(50+34*Math.sin(angle))+'%'};
        }
        var target=point(index);
        clip.button.setAttribute('aria-pressed',String(k===index));
        clip.button.style.left=target.left;clip.button.style.top=target.top;
        if(start!==null&&!motion.matches&&clip.button.animate){
          var delta=(index-start+9)%6-3,frames=[];
          for(var j=0;j<=16;j++)frames.push(point(start+delta*j/16));
          clip.button.animate(frames,{duration:750,easing:'ease-in-out'});
        }
      });
    }
    function labels(){
      toggle.textContent=stopped?'Play stories':'Pause stories';
      audio.textContent=sound?'Mute narration':'Hear narration';
      audio.setAttribute('aria-pressed',String(sound));
    }
    function mute(){sound=false;if(video)video.muted=true;labels();}
    function other(e){if(e.target!==video && e.target instanceof HTMLMediaElement && !e.target.muted)mute();}
    function advance(){
      if(!running())return;
      if(ring.classList.contains('dd-dragging')){timer=setTimeout(advance,500);return;}
      ring.querySelector('.dd-next').click();
    }
    function running(){return !dead && visible && !document.hidden && !stopped && box.isConnected;}
    function clear(){
      clearTimeout(timer);
      if(video){
        var old=video;video=null;
        old.pause();old.remove();old.removeAttribute('src');old.load();
      }
    }
    function update(){
      clearTimeout(timer);labels();
      clips.forEach(function(clip){
        if(!running())clip.video.pause();
        else if(clip.video.paused)clip.video.play().catch(function(){/* Retain the poster when autoplay is unavailable. */});
      });
      if(!running()){if(video)video.pause();return;}
      if(!video){
        var v=document.createElement('video');video=v;
        v.playsInline=true;v.muted=!sound;v.setAttribute('aria-hidden','true');
        v.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none;opacity:0;transition:opacity .35s';
        cards[index].querySelector('img').after(v);
        v.onplaying=function(){if(v===video){v.style.opacity='1';clearTimeout(timer);}};
        v.ontimeupdate=function(){if(v===video)caption.textContent=lines[index][v.currentTime<3.8?0:1];};
        v.onended=function(){if(v===video)advance();};
        v.onerror=function(){
          if(v!==video)return;
          v.style.opacity='0';caption.textContent=lines[index].join(' ');
          clearTimeout(timer);if(running())timer=setTimeout(advance,8500);
        };
        v.onwaiting=function(){if(v===video && running()){clearTimeout(timer);timer=setTimeout(advance,15000);}};
        v.src='/assets/discover/'+KEYS[index]+'.mp4?v=269';
      }
      var current=video;
      if(current.error){current.onerror();return;}
      if(current.ended)current.currentTime=0;
      if(!current.paused)return;
      timer=setTimeout(advance,15000);
      current.play().catch(function(e){
        if(current!==video||!running()||e.name==='AbortError'||current.error)return;
        if(sound){mute();update();}else{stopped=true;update();}
      });
    }
    function select(){
      clear();index=cards.findIndex(function(c){return c.classList.contains('dd-active');});
      if(index<0)return;
      if(member)rotateClips();
      // Bend the side cards around the centre without overriding the shared swipe transform.
      if(!member)cards.forEach(function(card,k){
        var offset=(k-index+cards.length)%cards.length;
        if(offset>cards.length/2)offset-=cards.length;
        card.style.transition=motion.matches?'none':'rotate .65s ease, translate .65s ease';
        card.style.rotate=(offset*2.4)+'deg';
        card.style.translate='0 '+(Math.abs(offset)*3)+'%';
      });
      caption.textContent=lines[index][0];update();
    }
    toggle.onclick=function(){stopped=!stopped;update();};
    audio.onclick=function(){
      if(sound){mute();return;}
      if(Array.from(document.querySelectorAll('audio,video')).some(function(m){return m!==video&&!m.paused&&!m.muted;})){
        caption.textContent='Pause your other audio to hear the story.';return;
      }
      if(member){
        var frame=ring.getBoundingClientRect();
        if(frame.top<50||frame.bottom>innerHeight)ring.scrollIntoView({block:'center',behavior:'instant'});
      }
      sound=true;stopped=false;
      if(video){video.muted=false;video.currentTime=0;}
      update();
    };
    function preference(){stopped=motion.matches;update();}
    var watch=new IntersectionObserver(function(entries){
      visible=entries[entries.length-1].isIntersecting;update();
    });
    ring.addEventListener('dd:change',select);
    document.addEventListener('visibilitychange',update);
    document.addEventListener('play',other,true);
    motion.addEventListener('change',preference);
    watch.observe(ring);select();
    dispose=function(){
      dead=true;watch.disconnect();clear();controls.remove();
      clips.forEach(function(clip){clip.video.pause();clip.video.removeAttribute('src');clip.video.load();clip.button.remove();});
      ring.removeEventListener('dd:change',select);
      document.removeEventListener('visibilitychange',update);
      document.removeEventListener('play',other,true);
      motion.removeEventListener('change',preference);dispose=null;
    };
  }
  var mounted=null, controller=null;
  function release(){
    if(dispose)dispose();
    if(controller)controller.destroy();
    mounted=null;controller=null;
  }
  function place(){
    var app=document.getElementById('app');
    if(!app||!window.DimauDeck)return;
    var home=app.getAttribute('data-world-page')==='home'&&app.getAttribute('data-front-page')==='home';
    var member=app.dataset.worldPage==='pulse'&&app.dataset.frontPage==='pulse'&&document.body.classList.contains('sx-member');
    var box=document.getElementById('sota-deck'),first=window.SotaDeckBox;
    // First paint still showing: the app has not said which page this is yet, so leave the held box alone. Taking it out
    // here made the page jump up and down again when a script was late. The observer below calls back once it is known (no SotaWorlds: its script failed, so its mark never comes).
    if(first&&!(app.hasAttribute('data-front-page')&&(app.hasAttribute('data-world-page')||!window.SotaWorlds)))return;
    if(first){first.stop();window.SotaDeckBox=null;if(!box)box=first.box;} // the box the first paint already drew (index.html)
    if(mounted&&box!==mounted)release();
    if(!home&&!member){release();if(box)box.remove();return;}
    var main=member?app.querySelector('main#view.sx-member-content'):app.querySelector('main.sx-content')||app.querySelector('main');
    if(!main)return;
    var after=member?null:main.querySelector(':scope > .sx-room-track')||main.querySelector(':scope > .sx-hero-room')||main.querySelector(':scope > .sx-hero');
    if(member&&!main.querySelector(':scope > .sx-member-world-heading'))return;
    if(member&&box&&box.parentNode===main&&main.firstElementChild!==box)main.prepend(box);
    if(box&&box.parentNode===main&&box.querySelector('.dd-stage')&&(!after||box.previousElementSibling===after))return;
    if(!box){
      box=document.createElement('section');box.id='sota-deck';box.className='sota-deck';box.setAttribute('aria-label','Explore Sota Kece');box.setAttribute('data-no-glow','');
      var deck=document.createElement('div');deck.className='dd';deck.setAttribute('data-dd-key','home');box.appendChild(deck);
    }
    if(member)box.classList.add('sk-orbit');
    if(member)box.style.cssText='display:flex;flex-direction:column;grid-column:1/-1;width:100%;min-width:0;box-sizing:border-box;padding:8px 0 18px';
    if(after)after.after(box);else main.prepend(box);
    if(!box.querySelector('.dd-stage'))controller=window.DimauDeck.mount(box.querySelector('.dd'),items(),{ratio:800/1200,label:'Explore Sota Kece'});
    mounted=box;
    if(!box.querySelector("[data-story-controls]") && window.IntersectionObserver)films(box,member);
  }
  var queued=false;
  function soon(){if(queued)return;queued=true;requestAnimationFrame(function(){queued=false;place();});}
  function start(){
    place();
    var app=document.getElementById('app');
    if(app)new MutationObserver(function(){if(app.isConnected)soon();}).observe(app,{childList:true,subtree:true,attributes:true,attributeFilter:['data-world-page','data-front-page']});
    addEventListener('hashchange',soon);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
