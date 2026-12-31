/* Sota Kece Home uses the shared Dimau deck for gestures, keyboard focus,
   links and navigation. Project the six live-action stories onto a curved
   surface on both guest and member Home. Leave the shared files unchanged. */
(function(){
  'use strict';
  var KEYS=['people','talanoa','music','profile','skins','world'];
  var FALLBACK={people:'People',talanoa:'Talanoa',music:'Music',profile:'My space',skins:'Skins & Room Studio',world:'3D world'};
  var ALT={people:'Two friends hug at an airport welcome, with flower garlands and smiling family around them',talanoa:'Friends sit together on mats at night, sharing a kava bowl by lamplight',music:'Friends play guitars and a drum on the beach at dusk under palm trees',profile:'A young woman with headphones smiles in her bright room, with art and fairy lights on the wall',skins:'A waterfall in a green rainforest pool',world:'A small island in a turquoise lagoon from above'};
  function items(){
    var w=(window.SotaWorlds&&window.SotaWorlds.worlds)||{};
    return KEYS.map(function(k){var x=w[k]||{},f=FALLBACK[k];return {title:x.label||f,src:'/assets/page-scenes-dec01b/'+k+'-1200.webp',alt:ALT[k],href:'#'+k,track:'home-deck-'+k};});
  }
  // Keep the framed carousel independent of the orbit. Only its front
  // card needs the full film. The others reuse the small silent loops.
  function photoRing(box, motion, lines, mix, blocked) {
    const panel = document.createElement('section');
    panel.className = 'sk-photos';
    panel.setAttribute('aria-labelledby', 'sk-photo-title');
    panel.setAttribute('aria-roledescription', 'carousel');
    panel.innerHTML = [
      '<div class="sk-photo-bar">',
        '<h2 id="sk-photo-title">Explore<span> Sota Kece</span></h2>',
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
    const movies = [];
    let current = 0, disposed = false;
    const photos = items();
    const size = photos.length;
    const step = 360 / size;
    let turn = 0, timer, drag = null, suppressClick = false;
    let rotating = !motion.matches, inView = false;
    const details = ['Find friends','Join a conversation','Play songs','Personalise your room','Choose a look','Explore the islands'];
    const faces = photos.map(function(item, index) {
      const face = document.createElement('a');
      const img = document.createElement('img');
      const label = document.createElement('span');
      face.href = item.href;
      face.className = 'sk-photo-face';
      face.draggable = false;
      img.alt = item.alt;
      img.draggable = false;
      img.decoding = 'async';
      img.src = item.src;
      img.onerror = function() {
        img.onerror = function(){ img.hidden = true; };
        img.src = item.src.replace('-1200.webp','-640.webp');
      };
      label.textContent = item.title;
      label.dataset.detail = details[index];
      const movie = document.createElement('video');
      movie.playsInline = true;
      movie.defaultMuted = movie.muted = true;
      movie.preload = 'none';
      movie.poster = item.src;
      movie.setAttribute('aria-hidden','true');
      movie.onplaying = function(){ movie.style.opacity='1'; };
      movie.ontimeupdate = function(){
        if(index===current) subtitles.textContent=lines[index][movie.currentTime<3.8?0:1];
      };
      movie.onended = function(){
        if(index===current && running()) select(turn+1);
      };
      movie.onerror = function(){
        movie.style.opacity='0';
        if(index===current && running()) fallback(8500);
      };
      movies.push(movie);
      face.append(img, movie, label);
      stage.appendChild(face);
      return face;
    });
    // The angle is deliberately continuous, even when going from 6 to 1.
    // Only the active link is reachable. The two exposed edges turn the ring.
    function paint(offset) {
      const position = turn + offset;
      faces.forEach(function(face, i) {
        const delta = i - position;
        const side = delta - size * Math.round(delta / size);
        const depth = Math.abs(side);
        // Pull the back row inward, leaving a gap beside the edge-on cards.
        const back = Math.min(1, Math.max(0, depth - 1));
        face.style.setProperty('--inset', (-14.6 * Math.sign(side) * back) + 'cqw');
        face.style.setProperty('--stretch', String(1 + .16 * back));
        face.style.clipPath = 'inset(0 ' + (side > 0 ? 73 * back : 0) + '% 0 ' + (side < 0 ? 73 * back : 0) + '%)';
        face.style.setProperty('--angle', (step * delta) + 'deg');
        face.style.zIndex = String(100 - Math.round(depth * 10));
        face.style.opacity = String(Math.max(0, 1 - depth * .30) * Math.min(1, Math.max(0, 5 - 2 * depth)));
        face.classList.toggle('sk-rear', depth * step > 90);
      });
    }
    function running(){
      return !disposed && rotating && inView && !document.hidden && panel.isConnected && !drag;
    }
    function fallback(delay){
      clearTimeout(timer);
      timer=setTimeout(function(){ if(running())select(turn+1); },delay);
    }
    function schedule(reason) {
      clearTimeout(timer);
      play.dataset.playing = String(rotating);
      play.setAttribute('aria-label', rotating ? 'Pause film rotation' : 'Start film rotation');
      count.setAttribute('aria-live', rotating ? 'off' : 'polite');
      const active=running();
      movies.forEach(function(movie,i){
        const front=i===current;
        if(!front || !active)movie.muted=true;
        if(!active){movie.pause();return;}
        const path='/assets/discover/'+(front?'':'previews/')+KEYS[i]+(front?'.mp4?v=269':'.mp4?v=275');
        if(movie.getAttribute('src')!==path){
          movie.style.opacity='0';
          movie.loop=!front;
          movie.src=path;
        }
      });
      mix(reason==='scroll'?'scroll':undefined);
      if(!active)return;
      // Ended is the clock. Only skip when the centre cannot load or stalls.
      fallback(movies[current].error?8500:20000);
      movies.forEach(function(movie){
        if(!movie.paused || movie.error)return;
        const src=movie.src;
        movie.play().catch(function(e){
          if(!running()||movie.src!==src||e.name==='AbortError')return;
          if(!movie.muted){
            blocked();
            movie.play().catch(function(){movie.style.opacity='0';});
          }else movie.style.opacity='0';
        });
      });
    }
    function select(value) {
      const restore = stage.contains(document.activeElement);
      turn = value;
      const index = ((turn % size) + size) % size;
      current=index;
      subtitles.textContent=lines[index][0];
      faces.forEach(function(face, i) {
        face.tabIndex = i === index ? 0 : -1;
        face.setAttribute('aria-hidden', String(i !== index));
      });
      paint(0);
      count.textContent = (index + 1) + ' / ' + size;
      count.setAttribute('aria-label', photos[index].title + ', ' + (index + 1) + ' of ' + size);
      if (restore) faces[index].focus({preventScroll:true});
      schedule();
    }
    function move(direction) {
      select(turn + direction);
    }
    prev.onclick = function(){ move(-1); };
    next.onclick = function(){ move(1); };
    play.onclick = function(){ rotating = !rotating; schedule(); };
    panel.onfocusin = function(e) {
      if (stage.contains(e.target) && e.target.matches(':focus-visible') && rotating) { rotating = false; schedule(); }
    };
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
      clearTimeout(timer);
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
      else schedule();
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
    function preference() {
      if (motion.matches) { rotating = false; schedule(); }
    }
    const observer = new IntersectionObserver(function(entries) {
      inView = entries[entries.length - 1].isIntersecting;
      schedule('scroll');
    });
    box.appendChild(panel);
    select(0);
    observer.observe(stage);
    document.addEventListener('visibilitychange', schedule);
    motion.addEventListener('change', preference);
    return {stage,voice,running,front:()=>movies[current],
      resume(){rotating=true;schedule();},
      destroy(){
        disposed=true;
        movies.forEach(function(movie){
          movie.pause();movie.removeAttribute('src');movie.load();
        });
        clearTimeout(timer);
        observer.disconnect();
        document.removeEventListener('visibilitychange', schedule);
        motion.removeEventListener('change', preference);
        panel.remove();
      }
    };
  }

  // Wrap one moving image and its neighbouring posters around the same
  // elliptical surface. Keep the shared links, focus and swipe physics.
  function projectRing(ring,cards){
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
      // Keep the centre close to the original 4:3 film on narrow screens.
      radius=w*Math.min(.76,Math.max(.63,1.31*h/w));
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
        // Decode once per frame, never once per strip.
        if(buffer.width!==movie.videoWidth||buffer.height!==movie.videoHeight){
          buffer.width=movie.videoWidth;buffer.height=movie.videoHeight;
        }
        copy.drawImage(movie,0,0);
      }
      var middle=wrap(Math.round(pos));
      if(!(middle===current&&playing)&&!posters[middle].naturalWidth){
        ring.removeAttribute('data-projected');
        return;
      }
      var step=w>1100?3:2, span=sector*.977;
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
          var ratio=radius*span/(.98*h);
          var cw=Math.min(sw,sh*ratio), ch=Math.min(sh,sw/ratio);
          var sx=(sw-cw)/2, sy=(sh-ch)/2;
          // Map longitude to pixels and taper every column towards both rims.
          for(x=lo;x<hi;x+=step){
            var right=Math.min(x+step,hi);
            var a=Math.asin((x-w/2)/radius), b=Math.asin((right-w/2)/radius);
            var half=heightAt((x+right)/2);
            ctx.drawImage(src,sx+(a-start)*cw/span,sy,(b-a)*cw/span,ch,
              x,h/2-half-1,right-x+.35,2*half+2);
          }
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
    var projection=projectRing(ring,cards);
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
    // Volau can insert its own panel after the ring at any point.
    ring.style.order='-4';
    ring.style.width='100%';
    controls.style.order='-2';
    var dots=box.querySelector('.dd-dots');
    if(dots)dots.style.order='-3';
    var music=document.createElement('a');
    music.href='#music';music.textContent='Open Music ↗';
    music.style.cssText='display:inline-flex;align-items:center;min-height:44px;box-sizing:border-box;padding:0 14px;border-radius:24px;background:#e1f8f5;color:#083a46;font:600 14px system-ui';
    controls.appendChild(music);
    caption.style.cssText='flex:1 0 100%;min-height:3em;text-align:center;font:500 15px/1.5 system-ui;color:white;background:#083a46;box-sizing:border-box;padding:7px 14px;border-radius:14px;max-width:550px';
    controls.appendChild(caption);box.appendChild(controls);
    try{savedSound=localStorage.getItem(soundKey)||savedSound;}catch(e){/* Storage is optional. */}
    var motion=matchMedia('(prefers-reduced-motion: reduce)'), stopped=motion.matches;
    // A tap can precede the deferred Home scripts on a slow first paint.
    if(window.SK&&window.SK.homeTap){
      document.removeEventListener('click',window.SK.homeTap,true);
      if(!stopped&&!savedSound&&window.SK.tappedHome)rememberSound('on');
      delete window.SK.homeTap;
    }
    var sound=savedSound==='on', waitingForTap=!sound&&savedSound!=='off';
    // Keep the same media element across sources so one sound permission covers the ring.
    var player=document.createElement('video'), attempt=0;
    function otherAudio(){
      return Array.from(document.querySelectorAll('audio,video')).some(function(m){
        return m!==player&&!(lower&&lower.stage.contains(m))&&!m.paused&&!m.muted&&m.volume>0;
      });
    }
    var visible=false, video=null, index=-1, timer, dead=false;
    // Small, silent derivatives keep all six moving without downloading six full films.
    var clips=[],position=null;
    cards.forEach(function(card,k){
      var clip=document.createElement('button'),preview=document.createElement('video'),name=document.createElement('span');
      clip.type='button';clip.className='sk-clip';
      clip.setAttribute('aria-label','Watch '+FALLBACK[KEYS[k]]);
      name.textContent=['People','Talanoa','Music','My space','Studio','3D world'][k];
      card.querySelector('b').style.setProperty('font-size','clamp(13px,4cqw,25px)','important');
      preview.muted=true;preview.defaultMuted=true;preview.playsInline=true;preview.loop=true;
      preview.preload='none';preview.poster=card.querySelector('img').src;
      preview.setAttribute('aria-hidden','true');
      preview.src='/assets/discover/previews/'+KEYS[k]+'.mp4?v=275';
      clip.append(preview,name);ring.appendChild(clip);
      clip.onpointerdown=function(e){e.stopPropagation();};
      clip.onclick=function(e){
        e.stopPropagation();
        if(k!==index)controller.go(k);
        else if(video)video.currentTime=0;
      };
      clips.push({button:clip,video:preview});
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
    function labels(){
      toggle.textContent=stopped?'Play stories':'Pause stories';
      audio.textContent=sound?'Mute narration':'Hear narration';
      audio.setAttribute('aria-pressed',String(sound));
    }
    var lower, lowerLeads=false;
    function mix(prefer){
      if(!lower||dead)return;
      const front=lower.front();
      const previous=lowerLeads;
      if(!lower.running())lowerLeads=false;
      else if(!running())lowerLeads=true;
      else if(typeof prefer==='boolean')lowerLeads=prefer;
      else if(prefer==='scroll'){
        const distance=el=>{const r=el.getBoundingClientRect();return Math.abs((r.top+r.bottom-innerHeight)/2);};
        lowerLeads=distance(lower.stage)<distance(ring);
      }
      // Mute the outgoing centre before enabling the incoming one.
      if(video&&(!sound||lowerLeads))video.muted=true;
      if(!sound||!lowerLeads)front.muted=true;
      const lead=lowerLeads?front:video;
      if(sound&&lead){
        if(previous!==lowerLeads)lead.currentTime=0;
        lead.muted=false;
      }
      const audible=sound&&lowerLeads;
      const upper=sound&&!lowerLeads;
      lower.voice.textContent=audible?'Mute narration':'Hear narration';
      lower.voice.setAttribute('aria-pressed',String(audible));
      audio.textContent=upper?'Mute narration':'Hear narration';
      audio.setAttribute('aria-pressed',String(upper));
    }
    function followView(){if(lower.running()||lowerLeads)mix('scroll');}
    function mute(){sound=false;if(video)video.muted=true;labels();mix();}
    function blocked(){waitingForTap=true;mute();}
    function other(e){if(e.target!==video && !(lower&&lower.stage.contains(e.target)) && e.target instanceof HTMLMediaElement && !e.target.muted)mute();}
    function advance(){
      if(!running())return;
      if(ring.classList.contains('dd-dragging')){timer=setTimeout(advance,500);return;}
      ring.querySelector('.dd-next').click();
    }
    function running(){return !dead && visible && !document.hidden && !stopped && box.isConnected;}
    function clear(){
      attempt++;clearTimeout(timer);
      if(projection)projection.show(null,-1,false);
      if(video){
        var old=video;video=null;
        old.pause();old.remove();old.removeAttribute('src');old.load();
      }
    }
    function update(){
      if(sound&&otherAudio())mute();
      clearTimeout(timer);labels();mix();
      clips.forEach(function(clip){
        if(!running())clip.video.pause();
        else if(clip.video.paused)clip.video.play().catch(function(){/* Retain the poster when autoplay is unavailable. */});
      });
      if(!running()){
        if(video)video.pause();
        if(projection)projection.show(video,index,visible&&!document.hidden);
        return;
      }
      if(!video){
        var v=player;video=v;
        v.playsInline=true;v.muted=!sound||lowerLeads;v.setAttribute('aria-hidden','true');
        v.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none;opacity:0;transition:opacity .35s';
        cards[index].querySelector('img').after(v);
        v.onplaying=function(){if(v===video){v.style.opacity='1';clearTimeout(timer);if(projection)projection.request();}};
        v.ontimeupdate=function(){if(v===video)caption.textContent=lines[index][v.currentTime<3.8?0:1];};
        v.onended=function(){if(v===video)advance();};
        v.onerror=function(){
          if(v!==video)return;
          if(projection)projection.request();
          v.style.opacity='0';caption.textContent=lines[index].join(' ');
          clearTimeout(timer);if(running())timer=setTimeout(advance,8500);
        };
        v.onwaiting=function(){if(v===video && running()){clearTimeout(timer);timer=setTimeout(advance,15000);}};
        v.src='/assets/discover/'+KEYS[index]+'.mp4?v=269';
      }
      if(projection)projection.show(video,index,true);
      var current=video;
      if(current.error){current.onerror();return;}
      if(current.ended)current.currentTime=0;
      if(!current.paused)return;
      timer=setTimeout(advance,15000);
      var id=++attempt;
      current.play().catch(function(e){
        if(id!==attempt||current!==video||!running()||e.name==='AbortError'||current.error)return;
        if(sound){waitingForTap=e.name==='NotAllowedError';mute();update();}else{stopped=true;update();}
      });
    }
    function select(){
      clear();index=cards.findIndex(function(c){return c.classList.contains('dd-active');});
      if(index<0)return;
      rotateClips();
      caption.textContent=lines[index][0];update();
    }
    function startNarration(second){
      waitingForTap=false;
      rememberSound('on');
      sound=true;
      if(second){
        lower.resume();
        lower.front().currentTime=0;
      }else{
        stopped=false;
        if(video)video.currentTime=0;
      }
      mix(!!second);
      update();
    }
    function firstTap(e){
      // Ignore automatic next clicks. Never consume navigation or toggle a control twice.
      if(!e.isTrusted||!waitingForTap||dead||document.hidden||!box.isConnected||audio.contains(e.target)||toggle.contains(e.target)||lower.voice.contains(e.target)||otherAudio())return;
      const second=lower.stage.parentElement.contains(e.target)||
        (lowerLeads&&!controls.contains(e.target)&&!ring.contains(e.target));
      if(second&&!lower.running()||!second&&stopped)return;
      startNarration(second||(!visible&&lower.running()));
    }
    toggle.onclick=function(){
      if(stopped&&waitingForTap&&!otherAudio()){startNarration();return;}
      stopped=!stopped;update();
    };
    audio.onclick=function(){
      if(sound&&!lowerLeads){waitingForTap=false;rememberSound('off');mute();return;}
      if(otherAudio()){
        caption.textContent='Pause your other audio to hear the story.';return;
      }
      {
        var frame=ring.getBoundingClientRect();
        if(frame.top<50||frame.bottom>innerHeight)ring.scrollIntoView({block:'center',behavior:'instant'});
      }
      startNarration();
    };
    function preference(){stopped=motion.matches;update();}
    lower=photoRing(box,motion,lines,mix,blocked);
    lower.voice.onclick=function(){
      if(sound&&lowerLeads){waitingForTap=false;rememberSound('off');mute();return;}
      if(otherAudio()){lower.voice.nextElementSibling.textContent='Pause your other audio to hear the story.';return;}
      startNarration(true);
    };
    window.addEventListener('scroll',followView,{passive:true,capture:true});
    window.addEventListener('resize',followView);
    var watch=new IntersectionObserver(function(entries){
      visible=entries[entries.length-1].isIntersecting;update();
    });
    ring.addEventListener('dd:change',select);
    document.addEventListener('visibilitychange',update);
    document.addEventListener('play',other,true);
    document.addEventListener('click',firstTap,true);
    motion.addEventListener('change',preference);
    watch.observe(ring);select();
    dispose=function(){
      dead=true;watch.disconnect();clear();controls.remove();lower.destroy();
      window.removeEventListener('scroll',followView,true);
      window.removeEventListener('resize',followView);
      if(projection)projection.destroy();
      clips.forEach(function(clip){clip.video.pause();clip.video.removeAttribute('src');clip.video.load();clip.button.remove();});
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
