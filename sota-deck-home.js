/* Sota Kece Home uses the shared Dimau deck for gestures, keyboard focus,
   links and navigation. Project the six live-action stories onto a curved
   surface on both guest and member Home. Leave the shared files unchanged. */
(function(){
  'use strict';
  var KEYS=['people','talanoa','music','profile','skins','world'];
  var FALLBACK={people:'People',talanoa:'Talanoa',music:'Music',profile:'My space',skins:'Skins & Room Studio',world:'3D world'};
  var ALT={people:'Two friends embracing outside a thatched lodge',talanoa:'Four friends share a laugh around a kava bowl on a seaside veranda',music:'A listener dancing outdoors in blue headphones',profile:'Two friends posing for a selfie',skins:'A woman twirling on the beach',world:'A paddleboarder crossing the lagoon beside an island'};
  function cover(key,view){return '/assets/discover/covers/'+key+'-'+view+'.webp';}
  function items(){
    const worlds=window.SotaWorlds?.worlds||{};
    return KEYS.map(k=>({title:worlds[k]?.label||FALLBACK[k],src:cover(k,'scene'),alt:ALT[k],href:'#'+k,track:'home-deck-'+k}));
  }

  // Both views use the shared deck's selection, including its saved start position.
  function photoRing(box,motion,go,pause,observe){
    const panel = document.createElement('section');
    panel.className = 'sk-photos';
    panel.setAttribute('aria-labelledby', 'sk-photo-title');
    panel.setAttribute('aria-roledescription', 'carousel');
    panel.innerHTML = [
      '<div class="sk-photo-bar">',
        '<h2 id="sk-photo-title">How it works</h2>',
        '<button type="button" aria-label="Previous film"><i></i></button>',
        '<span class="sk-photo-count" role="status"></span>',
        '<button type="button" aria-label="Next film"><i></i></button>',
        '<button type="button" class="sk-photo-play"><i></i></button>',
      '</div>',
      '<div class="sk-photo-stage"></div>',
      '<div class="sk-film-footer"><button type="button">Hear narration</button><span></span></div>'
    ].join('');
    const [prev, next, play] = panel.querySelectorAll('button');
    const stage = panel.querySelector('.sk-photo-stage');
    const count = panel.querySelector('.sk-photo-count');
    const voice = panel.querySelector('.sk-film-footer button');
    const subtitles = panel.querySelector('.sk-film-footer span');

    const demo=document.createElement('canvas');
    demo.width=704;demo.height=396;
    demo.setAttribute('aria-hidden','true');
    const context=demo.getContext('2d');
    let current=-1, turn=0, drag=null, suppressClick=false;
    const photos=items(),size=photos.length;
    const details=['Find a friend','Send a message','Play a song','Edit your bio','Preview a skin','Rotate connections'];
    const faces = photos.map(function(item, index) {
      const face = document.createElement('a');
      const img = document.createElement('img');
      const label = document.createElement('span');
      face.href = item.href;
      face.className = 'sk-photo-face';
      face.draggable = false;
      img.alt = details[index]+' demonstration';
      img.draggable = false;
      img.decoding = 'async';
      img.src = cover(KEYS[index],'demo');

      img.onerror=()=>{img.hidden=true;};
      label.textContent=item.title;
      label.dataset.detail=details[index];
      face.append(img,label);
      stage.appendChild(face);
      return face;
    });
    // Periodic positions keep the wrap from 6 to 1 continuous.
    // Only the active link is reachable. The two exposed edges turn the ring.
    function paint(offset) {
      const position = turn + offset;
      faces.forEach(function(face, i) {
        const delta = i - position;
        const side = delta - size * Math.round(delta / size);
        const depth = Math.abs(side);
        // Follow an ellipse, showing the adjacent cards in perspective
        // without reflecting the walkthrough text on the back of the ring.
        const t=side*2*Math.PI/size;
        face.style.setProperty('--x', (63*Math.sin(t))+'cqw');
        face.style.setProperty('--z', (42*(Math.cos(t)-1))+'cqw');
        face.style.setProperty('--angle', (-52*Math.sin(t))+'deg');
        face.style.zIndex = String(100 - Math.round(depth * 10));
        face.style.opacity = String(Math.max(0, 1 - depth * .30) * Math.min(1, Math.max(0, 5 - 2 * depth)));
        face.classList.toggle('sk-rear', depth>1.5);
      });
    }

    function select(index){
      const restore=stage.contains(document.activeElement);
      turn+=current<0?index:((index-current+size+size/2)%size)-size/2;
      current=index;
      demo.hidden=true;
      faces[index].appendChild(demo);
      faces.forEach(function(face, i) {
        face.tabIndex = i === index ? 0 : -1;
        face.setAttribute('aria-hidden', String(i !== index));
      });
      paint(0);
      count.textContent = (index + 1) + ' / ' + size;
      count.setAttribute('aria-label', photos[index].title + ', ' + (index + 1) + ' of ' + size);
      if (restore) faces[index].focus({preventScroll:true});
    }
    function move(direction){
      if(direction)go(current+direction);
      else paint(0);
    }
    prev.onclick=()=>move(-1);
    next.onclick=()=>move(1);
    panel.onfocusin=e=>{if(stage.contains(e.target)&&e.target.matches(':focus-visible'))pause();};
    panel.onkeydown = function(e) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      e.stopPropagation();
      move(e.key === 'ArrowLeft' ? -1 : 1);
    };
    stage.onpointerdown = function(e) {
      if (e.button !== 0 || !e.isPrimary) return;
      suppressClick = false;
      drag = {id:e.pointerId, x:e.clientX, y:e.clientY, offset:0};

    };
    stage.onpointermove = function(e) {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = drag.x - e.clientX;
      if (!suppressClick) {
        if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(drag.y - e.clientY)) return;
        stage.setPointerCapture(e.pointerId);
        stage.classList.add('sk-drag');
        suppressClick = true;
      }
      drag.offset = Math.max(-1, Math.min(1, dx / (stage.clientWidth * .55)));
      if (!motion.matches) paint(drag.offset);
    };
    function endDrag(e) {
      if (!drag || e.pointerId !== drag.id) return;
      const offset = drag.offset;
      drag = null;
      stage.classList.remove('sk-drag');
      if (suppressClick) move(e.type === 'pointerup' && Math.abs(offset) > .16 ? Math.sign(offset) : 0);
      else paint(0);
    }
    stage.onpointerup = stage.onpointercancel = stage.onlostpointercapture = endDrag;
    stage.onpointerleave = function(e){ if (!suppressClick) endDrag(e); };
    stage.onclick = function(e) {
      if (suppressClick && e.detail) { e.preventDefault(); suppressClick = false; return; }
      if (e.target.closest('.sk-photo-face[aria-hidden="false"]')) return;
      e.preventDefault();
      const rect = stage.getBoundingClientRect();
      move(e.clientX < rect.left + rect.width / 2 ? -1 : 1);
    };

    const observer=new IntersectionObserver(entries=>observe(entries[entries.length-1].isIntersecting));
    box.appendChild(panel);
    observer.observe(stage);
    return {stage,voice,play,subtitles,select,panel,
      dragging:()=>!!drag,
      draw(movie){
        if(!context||!movie){demo.hidden=true;return;}
        context.drawImage(movie,0,528,704,396,0,0,704,396);
        demo.hidden=false;
      },
      state(playing){
        play.dataset.playing=String(playing);
        play.setAttribute('aria-label',playing?'Pause film rotation':'Start film rotation');
        count.setAttribute('aria-live',playing?'off':'polite');
      },
      destroy(){observer.disconnect();panel.remove();}
    };
  }

  // Wrap one moving image and its neighbouring posters around the same
  // elliptical surface. Keep the shared links, focus and swipe physics.
  function projectRing(ring,cards,drawDemo){
    var stage=ring.querySelector('.dd-stage'), n=cards.length;
    var surface=document.createElement('canvas'), buffer=document.createElement('canvas');
    var ctx=surface.getContext('2d'), copy=buffer.getContext('2d');
    if(!ctx||!copy||!window.ResizeObserver)return null;
    var posters=cards.map(function(c){return c.querySelector('img');});
    var dims=cards.map(function(c){return c.querySelector('.dd-dim');});
    var frame=0, callback=0, fallback=0, movie=null, current=-1, active=false, disposed=false;
    var lastPos=null, sizePending=true;
    var sector=2*Math.PI/n, radius, limit, shade, shadow;
    surface.className='sota-ring-surface';
    surface.setAttribute('aria-hidden','true');
    stage.prepend(surface);

    // In the shared deck the two nearest dimming levels are linear in
    // distance. Their ratio gives the exact fractional turn, including on
    // a reversed drag or a spring crossing from the last story to the first.
    function wrap(i){return (i%n+n)%n;}
    function turn(){
      var levels=dims.map(function(el,k){
        return cards[k].style.opacity==='0'||!el.style.opacity?Infinity:Number(el.style.opacity);
      });
      var front=levels.indexOf(Math.min.apply(null,levels));
      var direction=levels[wrap(front+1)]<levels[wrap(front-1)]?1:-1;
      var sum=levels[front]+levels[wrap(front+direction)];
      return sum?front+direction*levels[front]/sum:front;
    }
    function request(){
      if(!disposed&&active&&!frame)frame=requestAnimationFrame(draw);
    }
    function resize(){
      sizePending=true;
      if(disposed||!active)return;
      var width=stage.clientWidth, height=stage.clientHeight;
      if(!width||!height)return;
      sizePending=false;
      var scale=Math.min(devicePixelRatio||1,2,1800/width);
      var w=surface.width=Math.round(width*scale), h=surface.height=Math.round(height*scale);
      lastPos=null;
      // Match the central film to the 4:3 view on narrow screens.
      radius=w*.85;
      limit=Math.asin(w*.5/radius);
      shade=ctx.createLinearGradient(0,0,w,0);
      shade.addColorStop(0,'rgba(0,23,34,.54)');
      shade.addColorStop(.29,'rgba(0,23,34,0)');
      shade.addColorStop(.71,'rgba(0,23,34,0)');
      shade.addColorStop(1,'rgba(0,23,34,.54)');
      shadow=ctx.createLinearGradient(0,h*.61,0,h);
      shadow.addColorStop(0,'rgba(0,15,24,0)');
      shadow.addColorStop(1,'rgba(0,15,24,.82)');
      // Setting a canvas size clears its pixels. ResizeObserver runs just
      // before paint, so finish this repaint in the same callback.
      cancelAnimationFrame(frame);draw();
    }
    function draw(){
      frame=0;
      if(!active||disposed||!radius)return;
      var pos=turn(), w=surface.width, h=surface.height;
      var playing=movie&&movie.readyState>=2&&movie.videoWidth&&!movie.error;
      if(playing){
        // Keep the upper view separate from the walkthrough.
        if(buffer.width!==movie.videoWidth||buffer.height!==528){
          buffer.width=movie.videoWidth;buffer.height=528;
        }
        copy.drawImage(movie,0,0,704,528,0,0,buffer.width,528);
      }
      drawDemo(playing?movie:null);
      var middle=wrap(Math.round(pos));
      if(!(middle===current&&playing)&&!posters[middle].naturalWidth){
        ring.removeAttribute('data-projected');
        return;
      }
      var span=sector*.977;
      function xAt(a){return w*.5+radius*Math.sin(a);}
      function heightAt(x){
        var u=(x/w-.5)/.522;
        return h*.49*Math.sqrt(Math.max(0,1-u*u));
      }
      ctx.clearRect(0,0,w,h);
      cards.forEach(function(card,k){
        var d=k-pos-n*Math.round((k-pos)/n);
        var start=d*sector-span/2, end=start+span;
        if(start>=limit||end<=-limit){
          if(pos!==lastPos)card.removeAttribute('data-sector');return;
        }
        var lo=xAt(Math.max(start,-limit)), hi=xAt(Math.min(end,limit));
        // Each link covers exactly its own part of the rotating film.
        if(pos!==lastPos){
          card.dataset.sector=k===middle?'front':'side';
          card.style.setProperty('--story-left',(100*lo/w)+'%');
          card.style.setProperty('--story-right',(100-100*hi/w)+'%');
        }
        var src=k===current&&playing?buffer:posters[k];
        var sw=src===buffer?buffer.width:src.naturalWidth;
        var sh=src===buffer?buffer.height:src.naturalHeight;
        ctx.save();
        ctx.beginPath();
        for(var i=0;i<=64;i++){
          var x=lo+(hi-lo)*i/64;
          ctx.lineTo(x,h/2-heightAt(x));
        }
        for(i=64;i>=0;i--){
          x=lo+(hi-lo)*i/64;
          ctx.lineTo(x,h/2+heightAt(x));
        }
        ctx.closePath();ctx.clip();
        ctx.fillStyle='#10353a';ctx.fillRect(lo,0,hi-lo,h);
        if(sw&&sh){
          // Only the outer rim curves. Preserve natural faces and straight lines
          // across the front instead of stretching each column separately.
          var left=xAt(Math.max(-Math.PI/2,start)),right=xAt(Math.min(Math.PI/2,end));
          var width=Math.max(right-left,h*sw/sh);
          var height=width*sh/sw;
          ctx.drawImage(src,0,0,sw,sh,(left+right-width)/2,(h-height)/2,width,height);
        }
        ctx.fillStyle=shade;ctx.fillRect(lo,0,hi-lo,h);
        ctx.fillStyle=shadow;ctx.fillRect(lo,0,hi-lo,h);
        ctx.lineWidth=Math.max(2,w/430);
        ctx.strokeStyle='rgba(255,226,170,.9)';ctx.stroke();
        ctx.restore();
      });
      lastPos=pos;
      if(!ring.hasAttribute('data-projected'))ring.setAttribute('data-projected','');
      // Older engines lack frame callbacks. Limit just the fallback clock
      // to the movies' 24 fps and keep drag gestures at display speed.
      if(movie&&!movie.paused&&!movie.ended&&!movie.requestVideoFrameCallback){
        clearTimeout(fallback);fallback=setTimeout(request,1000/24);
      }
    }
    function onFrame(){
      callback=0;request();
      if(active&&movie&&movie.requestVideoFrameCallback)callback=movie.requestVideoFrameCallback(onFrame);
    }
    function show(v,index,visible){
      clearTimeout(fallback);
      if(callback)movie.cancelVideoFrameCallback(callback);
      movie=v;current=index;active=visible;
      if(!active){cancelAnimationFrame(frame);frame=0;}
      else if(sizePending)resize();
      onFrame();
    }
    var size=new ResizeObserver(resize), movement=new MutationObserver(request);
    dims.forEach(function(el){movement.observe(el,{attributes:true,attributeFilter:['style']});});
    posters.forEach(function(img){img.addEventListener('load',request);});
    size.observe(stage);resize();
    return {show:show,request:request,destroy:function(){
      disposed=true;show(null,-1,false);size.disconnect();movement.disconnect();
      posters.forEach(function(img){img.removeEventListener('load',request);});
      surface.remove();ring.removeAttribute('data-projected');
    }};
  }
  // Keep the shared ring in charge of gestures, focus, destinations and wrapping.
  var dispose=null, soundKey='sk-home-narration', savedSound=null;
  function rememberSound(value){
    savedSound=value;
    try{localStorage.setItem(soundKey,value);}catch(e){/* Keep this page's choice in memory. */}
  }
  function films(box){
    if(dispose)dispose();
    var ring=box.querySelector('.dd'), cards=Array.from(ring.querySelectorAll('.dd-card'));
    if(cards.length!==KEYS.length)return;
    var projection=projectRing(ring,cards,drawDemo);
    var lines=[["Want to reconnect with a friend?","In People, type their handle, tap Find, then Ask."],["Pull up a seat in the circle.","Open Talanoa and share a story from your day."],["Find your song in Island Mix.","Tap play and watch the colours move with the beat."],["What would you like friends to know?","In My Space, edit your profile and add a short bio."],["Give your room a fresh look.","In Room Studio, try a skin and preview the change."],["Explore your connections in three dimensions.","Drag to turn the view, then select a group."]];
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
    // Volau can insert its own panel after the ring at any point.
    ring.style.order='-4';
    ring.style.width='100%';
    controls.style.order='-2';
    var dots=box.querySelector('.dd-dots');
    if(dots)dots.style.order='-3';
    var music=document.createElement('a');
    music.href='#music';music.textContent='Open Music';
    music.style.cssText='display:inline-flex;align-items:center;min-height:44px;box-sizing:border-box;padding:0 14px;border-radius:24px;background:#e1f8f5;color:#083a46;font:600 14px system-ui';
    controls.appendChild(music);
    caption.style.cssText='flex:1 0 100%;min-height:3em;text-align:center;font:600 15px/1.5 system-ui;color:white;background:#083a46;box-sizing:border-box;padding:7px 14px;border-radius:14px;max-width:550px';
    controls.appendChild(caption);box.appendChild(controls);
    try{savedSound=localStorage.getItem(soundKey)||savedSound;}catch(e){/* Storage is optional. */}

    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    const lowData=()=>document.documentElement.classList.contains('sk-low-data')||!!window.SotaLowData?.isOn();
    let stopped=motion.matches||lowData(), dead=false, timer, attempt=0;
    let visible=false,lowerVisible=false,index=-1,video=null,lower;
    if(window.SK&&window.SK.homeTap){
      document.removeEventListener('click',window.SK.homeTap,true);
      if(!stopped&&!savedSound&&window.SK.tappedHome)rememberSound('on');
      delete window.SK.homeTap;
    }
    let sound=savedSound==='on', waitingForTap=!sound&&savedSound!=='off';
    const player=document.createElement('video');
    player.playsInline=true;
    player.preload='none';
    player.disablePictureInPicture=true;
    player.setAttribute('aria-hidden','true');
    player.className='sk-story-source';
    function drawDemo(movie){if(lower&&lowerVisible)lower.draw(movie);}
    function otherAudio(){
      return Array.from(document.querySelectorAll('audio,video')).some(m=>m!==player&&!m.paused&&!m.muted&&m.volume>0);
    }
    const clips=[];
    let position=null;
    cards.forEach(function(card,k){
      var clip=document.createElement('button'),preview=document.createElement('img'),name=document.createElement('span');
      clip.type="button";clip.className="sk-clip";
      clip.setAttribute('aria-label','Watch '+FALLBACK[KEYS[k]]);
      name.textContent=['People','Talanoa','Music','My space','Studio','3D world'][k];
      card.querySelector('b').style.setProperty('font-size','clamp(13px,4cqw,25px)','important');
      preview.alt='';
      preview.src=cover(KEYS[k],'scene');
      clip.append(preview,name);ring.appendChild(clip);
      clip.onpointerdown=function(e){e.stopPropagation();};
      clip.onclick=function(e){
        e.stopPropagation();
        if(k!==index)controller.go(k);
        else if(video)video.currentTime=0;
      };
      clips.push({button:clip});
    });
    function rotateClips(){
      var start=position;
      position=index;
      clips.forEach(function(clip,k){
        function point(distance){
          var angle=(k-distance)*Math.PI/3;
          return {left:(50+38*Math.cos(angle))+'%',top:(50+37*Math.sin(angle))+'%'};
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
    // Each nine-second H.264 frame contains the 4:3 scene above a 16:9
    // walkthrough. Both are drawn on the same decoded frame and AAC clock.
    function labels(){
      toggle.textContent=stopped?'Play stories':'Pause stories';
      lower.state(!stopped);
      for(const voice of [audio,lower.voice]){
        voice.textContent=sound?'Mute narration':'Hear narration';
        voice.setAttribute('aria-pressed',String(sound));
      }
    }
    function describe(text){
      if(caption.textContent!==text)caption.textContent=text;
      if(lower.subtitles.textContent!==text)lower.subtitles.textContent=text;
    }
    function running(){
      return !dead&&!stopped&&(visible||lowerVisible)&&!document.hidden&&box.isConnected;
    }
    function advance(){
      if(!running())return;
      if(ring.classList.contains('dd-dragging')||lower.dragging()){
        timer=setTimeout(advance,300);return;
      }
      ring.querySelector('.dd-next').click();
    }
    function clear(){
      attempt++;clearTimeout(timer);
      projection?.show(null,-1,false);
      if(video){
        video.pause();video.remove();video.removeAttribute('src');video.load();video=null;
      }
    }
    function update(){
      if(dead||index<0)return;
      positionHelp();
      if(sound&&otherAudio())sound=false;
      labels();
      if(video)video.muted=!sound;
      if(!running()){
        clearTimeout(timer);
        video?.pause();
        projection?.show(video,index,(visible||lowerVisible)&&!document.hidden);
        return;
      }
      if(!video){
        const v=video=player;
        v.muted=!sound;
        cards[index].querySelector('img').after(v);
        v.onplaying=()=>{clearTimeout(timer);projection?.request();};
        v.ontimeupdate=()=>{
          if(v===video&&!v.error)describe(lines[index][v.currentTime<4.4?0:1]);
        };
        v.onended=()=>{if(v===video)advance();};
        v.onerror=()=>{
          if(v!==video)return;
          lower.draw(null);projection?.request();
          describe(lines[index].join(' '));
          clearTimeout(timer);
          if(running())timer=setTimeout(advance,9000);
        };
        v.onwaiting=()=>{
          if(v===video&&running()){clearTimeout(timer);timer=setTimeout(advance,15000);}
        };
        v.src='/assets/discover/'+KEYS[index]+'.mp4?v=281';
      }
      projection?.show(video,index,true);
      if(video.error){video.onerror();return;}
      if(video.ended)video.currentTime=0;
      if(!video.paused)return;
      clearTimeout(timer);
      timer=setTimeout(advance,15000);
      const id=++attempt;
      video.play().catch(e=>{
        if(id!==attempt||!running()||e.name==='AbortError'||video?.error)return;
        if(sound){waitingForTap=e.name==='NotAllowedError';sound=false;}
        else stopped=true;
        update();
      });
    }
    function select(){
      clear();
      index=cards.findIndex(c=>c.classList.contains('dd-active'));
      if(index<0)return;
      lower.select(index);rotateClips();
      describe(lines[index][0]);
      update();
    }
    function enableVoice(){
      if(otherAudio()){describe('Pause your other audio to hear the story.');return;}
      waitingForTap=false;
      rememberSound('on');sound=true;stopped=false;
      if(video)video.currentTime=0;
      update();
    }
    function firstTap(e){
      if(!e.isTrusted||dead||!waitingForTap||stopped||document.hidden||!box.isConnected||otherAudio())return;
      if([audio,toggle,lower.voice,lower.play].some(b=>b.contains(e.target)))return;
      enableVoice();
    }
    function other(e){
      if(e.target!==player&&e.target instanceof HTMLMediaElement&&!e.target.muted&&sound){
        sound=false;player.muted=true;labels();
      }
    }
    function pause(){stopped=true;update();}
    function preference(){if(motion.matches||lowData())pause();}
    lower=photoRing(box,motion,value=>controller.go(value),pause,inView=>{
      lowerVisible=inView;update();
    });
    toggle.onclick=lower.play.onclick=()=>{
      if(stopped&&waitingForTap&&!otherAudio()){enableVoice();return;}
      stopped=!stopped;update();
    };
    audio.onclick=lower.voice.onclick=e=>{
      if(sound){waitingForTap=false;rememberSound('off');sound=false;update();return;}
      const target=e.currentTarget===audio?ring:lower.stage;
      const frame=target.getBoundingClientRect();
      if(frame.top<50||frame.bottom>innerHeight)target.scrollIntoView({block:'center',behavior:'instant'});
      enableVoice();
    };
    // Offer the assistant beside the walkthrough instead of overlaying the
    // media. Keep the original button and its own dialog/focus behaviour.
    const help=document.createElement('button');
    help.type='button';help.textContent='Ask Volau';help.hidden=true;
    lower.voice.parentElement.appendChild(help);
    const hideFab=document.createElement('style');
    const clearFlight=document.createElement('style');
    clearFlight.textContent='.vbf,.vbf .bfly{display:none!important;opacity:0!important}';
    hideFab.textContent='.fab.volau{visibility:hidden!important}';
    let fab;
    function positionHelp(){
      const active=!dead&&(visible||lowerVisible);
      document.documentElement.classList.toggle('sk-viewing-story',active);
      const butterfly=document.querySelector('[data-dimau-butterfly]')?.shadowRoot;
      if(!active)clearFlight.remove();
      else if(butterfly&&!clearFlight.isConnected)butterfly.appendChild(clearFlight);
      const root=document.querySelector('[data-dimau-super-app]')?.shadowRoot;
      fab=root?.querySelector('button.fab.volau');
      help.hidden=!(active&&fab);
      if(help.hidden)hideFab.remove();
      else if(!hideFab.isConnected)root.appendChild(hideFab);
    }
    help.onclick=()=>fab?.click();
    const widgets=new MutationObserver(positionHelp);
    widgets.observe(document.body,{childList:true});
    const watch=new IntersectionObserver(entries=>{
      visible=entries[entries.length-1].isIntersecting;update();
    });
    let saving=lowData();
    const dataWatch=new MutationObserver(()=>{
      if(saving===lowData())return;
      saving=lowData();
      if(saving){stopped=true;clear();lower.draw(null);update();}
    });
    dataWatch.observe(document.documentElement,{attributes:true,attributeFilter:['class']});
    ring.addEventListener('dd:change',select);
    document.addEventListener('visibilitychange',update);
    document.addEventListener('play',other,true);
    document.addEventListener('click',firstTap,true);
    motion.addEventListener('change',preference);
    watch.observe(ring);select();
    dispose=function(){
      dead=true;widgets.disconnect();positionHelp();watch.disconnect();dataWatch.disconnect();clear();controls.remove();lower.destroy();
      projection?.destroy();
      clips.forEach(clip=>clip.button.remove());
      ring.removeEventListener('dd:change',select);
      document.removeEventListener('visibilitychange',update);
      document.removeEventListener('play',other,true);
      document.removeEventListener('click',firstTap,true);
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
    if(member&&!main.querySelector(':scope > .sx-member-world-heading'))return;
    if(box&&box.parentNode===main&&main.firstElementChild!==box)main.prepend(box);
    if(box&&box.parentNode===main&&box.querySelector('.dd-stage'))return;
    if(!box){
      box=document.createElement('section');box.id='sota-deck';box.className='sota-deck';box.setAttribute('aria-label','Explore Sota Kece');box.setAttribute('data-no-glow','');
      var deck=document.createElement('div');deck.className='dd';deck.setAttribute('data-dd-key','home');box.appendChild(deck);
    }
    box.classList.add('sk-orbit');
    box.style.cssText='display:flex;flex-direction:column;grid-column:1/-1;width:100%;min-width:0;box-sizing:border-box;padding:8px 0 18px';
    if(main.firstElementChild!==box)main.prepend(box);
    if(!box.querySelector('.dd-stage'))controller=window.DimauDeck.mount(box.querySelector('.dd'),items(),{ratio:800/1200,label:'Explore Sota Kece',hoverPeek:false});
    mounted=box;
    if(!box.querySelector("[data-story-controls]") && window.IntersectionObserver)films(box);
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
