/* A shared, responsive front door to Sota Kece's existing features. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.SotaExperience=api;})(typeof globalThis==='object'?globalThis:this,function(root){
  'use strict';
  // Analytics scripts patch history.pushState and can throw after the URL has changed (seen live 4 Dec 2026:
  // Cloudflare Insights sendBeacon SecurityError). Navigation must carry on regardless.
  function safePush(url,state=null){try{root.history.pushState(state,'',url);}catch(_){}}
  const routes=[['home','Home','pulse'],['people','People','friends'],['talanoa','Talanoa','wall'],['music','Music','music'],['profile','My space','room']];
  const paths={home:'M3 10 12 3l9 7v11h-6v-7H9v7H3Z',people:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',talanoa:'M21 11a8 8 0 0 1-8 8H7l-5 3 2-6a8 8 0 1 1 17-5ZM7 10h10M7 14h6',music:'M9 18V5l12-2v13M9 8l12-2M9 18a3 2 0 1 1-6 0 3 2 0 0 1 6 0M21 16a3 2 0 1 1-6 0 3 2 0 0 1 6 0',profile:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 22v-2a8 8 0 0 1 16 0v2'};
  const aliases={'':'home',welcome:'home',connect:'people','bv-music':'music','sota-music-home':'music','bv-circle':'talanoa','bv-your-room':'skins','sota-connections':'world'};
  const validPages=new Set([...routes.map(r=>r[0]),'skins','world']);
  const titles={home:['YOUR DAILY CONNECTION','Bula. Make yourself at home.'],people:['GOOD PEOPLE. CLOSE CONNECTIONS.','Your people, closer.'],talanoa:['A LITTLE TIME TOGETHER','Pull up a seat.'],music:['YOUR ISLAND SOUNDTRACK','Find your rhythm.'],profile:['A LITTLE MORE YOU','Your space. Your rules.'],skins:['COLOUR. CULTURE. PERSONALITY.','Make it feel like you.'],world:['A DIFFERENT PERSPECTIVE','Your world, connected.']};
  let config={},session=null;
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const icon=key=>`<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[key]||paths.home}"/></svg>`;
  const brand=()=>`<a class="sx-brand" href="#home"><img src="/assets/sota-kece-logo-20261020.svg" width="44" height="44" alt="" loading="lazy" decoding="async"><span>Sota Kece<small>alive together</small></span></a>`;
  const designEntry=()=>`<button class="sx-button sx-design-entry" type="button" data-sx-design aria-label="Design this page" aria-haspopup="dialog" aria-controls="ssd-editor"><span aria-hidden="true">✦</span><span class="sx-design-label">Design this page</span><span class="sx-design-short" aria-hidden="true">Design</span></button>`;
  const headerBrand=()=>`<a class="sx-mobile-brand" data-dimau-brand href="#home" aria-label="Sota Kece home"><span data-dimau-logo-frame><img data-dimau-logo src="/icons/sota-icon-192-20261027g.png" alt="" width="36" height="36"></span><span data-dimau-title>Sota Kece</span></a>`;
  const endorsement=()=>`<span data-dimau-endorsement style="display:inline-flex;align-items:center;gap:8px;min-height:32px;font-size:12px;line-height:1.4;color:inherit"><img src="/assets/dimau-owner-logo-20260920.png" alt="" width="20" height="20" style="width:20px;height:20px;object-fit:contain">Part of Dimau</span>`;
  function headerBar(member=false,example=false,greeting=''){
    const music=member?'<button type="button" data-sx-member="music" aria-label="Open your music">':'<a href="#music" aria-label="Open your music">';
    const musicEnd=member?'</button>':'</a>';
    const account=member||example?'':'<div class="sx-account-actions" data-dimau-account-slot></div>';
    const accountMenu=member||example?'':'<button type="button" data-dimau-mobile-only data-dimau-proxy-target="#sk-sign-in">Sign in</button><div class="sx-signup-menu"></div>';
    const native=member?`<p class="sx-top-note">Bula, ${esc(greeting)}.</p><button type="button" data-sx-member="moments">My moments</button><button type="button" data-sx-member="circles">Talanoa Circle</button><button type="button" data-sx-member="connections">3D connections</button><div class="sx-utilities"></div><button type="button" class="sx-menu-signout" data-sx-signout onclick="confirmSotaSignOut(window.sb, &quot;Sota Kece&quot;)">Sign out</button>`:example?'<a href="#talanoa" data-sx-route="talanoa">Back to Talanoa</a>':'';
    return `<div data-dimau-header-bar>${headerBrand()}<div data-dimau-header-actions><button type="button" class="sx-header-share" data-sota-share aria-label="Share Sota Kece" title="Share Sota Kece"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg><span class="sx-share-label">Share</span></button>${account}<span data-dimau-music-slot>${music}<span class="sx-music-badge" aria-hidden="true"><img class="sx-music-ring" src="/assets/music-badge-ring.svg" width="48" height="48" alt=""><img class="sx-music-note" src="/assets/music-badge-note.svg" width="48" height="48" alt=""></span>${musicEnd}</span><button type="button" class="sx-header-search" data-dps-search-open aria-expanded="false" aria-label="Search Sota Kece" title="Search (press /)"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><span class="dimau-header-sr-only">Search</span></button><dimau-app-switcher></dimau-app-switcher><div data-dimau-menu-host><button type="button" data-dimau-menu-toggle aria-label="Menu" aria-controls="sota-header-menu" aria-expanded="false"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg><span class="dimau-header-sr-only">Menu</span></button><div id="sota-header-menu" data-dimau-menu-panel class="" hidden>${accountMenu}${designEntry()}<button type="button" data-sota-share><span aria-hidden="true">${root.SotaShare?.icon||'↗'}</span> Share Sota Kece</button><button type="button" class="sx-menu-pulse" data-dimau-pulse><span aria-hidden="true">●</span> Pulse alerts</button>${native}<a class="sx-menu-dimau sx-menu-tools" href="https://myfiji.dimau-fintech.com/tools/" target="_blank" rel="noopener">Everyday tools <span aria-hidden="true">↗</span></a><a class="sx-menu-dimau" href="https://dimau-fintech.com/" target="_blank" rel="noopener">Dimau Group <span aria-hidden="true">↗</span></a>${member||example?endorsement():''}<button type="button" class="sx-menu-apps" data-dimau-shell-open aria-haspopup="dialog" aria-expanded="false"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><circle cx="5" cy="5" r="1.9"></circle><circle cx="12" cy="5" r="1.9"></circle><circle cx="19" cy="5" r="1.9"></circle><circle cx="5" cy="12" r="1.9"></circle><circle cx="12" cy="12" r="1.9"></circle><circle cx="19" cy="12" r="1.9"></circle><circle cx="5" cy="19" r="1.9"></circle><circle cx="12" cy="19" r="1.9"></circle><circle cx="19" cy="19" r="1.9"></circle></svg><span>Dimau apps</span></button></div></div></div></div>`;
  }
  function creativeTools(member=false){return `<section class="sx-create-tools" aria-labelledby="sx-create-title"><header><span class="sx-eyebrow">MAKE IT YOURS</span><h2 id="sx-create-title">Your creative corner.</h2><p>${member?'Shape your space, find your look and build your soundtrack.':'Try the example, find your look and make a playlist. Page designs stay on this device.'}</p></header><div class="sx-create-actions"><button type="button" class="sx-create-tool" data-sx-design="profile" aria-haspopup="dialog" aria-controls="ssd-editor"><span aria-hidden="true">✦</span><strong>${member?'Edit my page':'Try page design'}</strong><small>Colours, type, buttons and backgrounds.</small></button><details class="sx-create-more" open><summary>Room skins and music</summary><div class="sx-create-secondary"><button type="button" class="sx-create-tool" data-sx-customise aria-haspopup="dialog"><span aria-hidden="true">▧</span><strong>Room Studio</strong><small>Choose a skin, cover and soundtrack.</small></button><${member?'button type="button" data-sx-member="music"':'a href="#music"'} class="sx-create-tool"><span aria-hidden="true">♫</span><strong>Your music</strong><small>Make playlists or bring music from your device.</small></${member?'button':'a'}></div></details></div></section>`;}
  function volcanicPhoneLinks(tab){
    return '<button type="button" class="sk-volcanic-link sk-create-moment" data-sx-member="moments" aria-label="Share a moment" aria-current="'+(tab==='moments'?'page':'false')+'"><span aria-hidden="true">+</span><small>Share</small></button>'+
      '<button type="button" class="sk-volcanic-link sk-open-koro" data-sx-member="crews" aria-current="'+(tab==='crews'?'page':'false')+'">'+icon('people')+'<span>Village</span></button>';
  }
  // A mobile skin can collapse the member header while the feed is mounted.
  // Keep the same sharing action accessible until the normal control has a usable box.
  function watchHomeShare(session, header) {
    const primary = header?.querySelector('.sx-header-share');
    const phone = root.matchMedia?.('(max-width:767px)');
    if (!phone || !root.ResizeObserver) return;
    const button = root.document.createElement('button');
    button.type = 'button';
    button.setAttribute('data-sota-share', '');
    button.setAttribute('aria-label', 'Share Sota Kece');
    button.innerHTML = primary?.innerHTML || 'Share';
    button.className = 'sx-home-share-recovery';
    function update() {
      const box = primary?.getBoundingClientRect();
      const missing = !box || box.width < 32 || box.height < 32;
      if (phone.matches && missing) {
        if (!button.isConnected) root.document.body.append(button);
      } else {
        button.remove();
      }
    }
    const observer = new root.ResizeObserver(update);
    if (primary) observer.observe(primary);
    if (header) observer.observe(header);
    phone.addEventListener('change', update);
    session.listeners.push(() => {
      observer.disconnect();
      phone.removeEventListener('change', update);
      button.remove();
    });
    update();
  }
  function watchPhoneNavigation(s,tab){
    const {app}=s,nav=app.querySelector('.sx-nav'),menu=app.querySelector('.sx-utilities');
    const phone=root.matchMedia?.('(max-width:760px)');
    if(!nav||!menu||!phone)return;
    const original=nav.querySelector('[aria-current="page"]');
    function sync(){
      const active=phone.matches&&app.dataset.spacePalette==='volcanic';
      if(active===!!nav.querySelector('.sk-volcanic-link'))return;
      if(active){
        nav.insertAdjacentHTML('beforeend',volcanicPhoneLinks(tab));
        if(tab==='moments'||tab==='crews')original?.setAttribute('aria-current','false');
        menu.insertAdjacentHTML('beforebegin','<button type="button" class="sk-volcanic-link" data-sx-member="friends">People</button><button type="button" class="sk-volcanic-link" data-sx-member="room">My space</button>');
      }else{
        app.querySelectorAll('.sk-volcanic-link').forEach(node=>node.remove());
        original?.setAttribute('aria-current','page');
      }
    }
    const observer=new root.MutationObserver(sync);
    observer.observe(app,{attributes:true,attributeFilter:['data-space-palette']});
    phone.addEventListener?.('change',sync);
    s.listeners.push(()=>{observer.disconnect();phone.removeEventListener?.('change',sync);});
    sync();
  }
  function nav(member=false,tab='home',pending=0){if(member)tab=({moments:'pulse',crews:'wall',circles:'wall',connections:'friends'})[tab]||tab;return `<nav class="sx-nav" data-dps-nav aria-label="Main navigation">${routes.map(([key,label,target])=>`<${member?'button type="button"':'a'} ${member?`data-sx-member="${target}"`:`href="#${key}" data-sx-route="${key}"`} data-dps-tab="${key}" aria-current="${tab===(member?target:key)?'page':'false'}">${icon(key)}<span>${label}</span>${key==='people'&&pending?`<b class="sx-count" aria-label="${pending} pending requests">${pending}</b>`:''}</${member?'button':'a'}>`).join('')}</nav>`;}
  function stop(){root.SotaWorlds?.stop();if(session){session.app.classList.remove('sx-has-mini');session.listeners.forEach(remove=>remove());session=null;}root.document?.body.classList.remove('sx-enabled','sx-guest','sx-member');}
  function start(app,member){stop();root.SotaIconControls?.stop();root.document.body.classList.add('sx-enabled',member?'sx-member':'sx-guest');app.classList.add('sx-app');session={app,listeners:[],member};return session;}
  function listen(s,node,event,fn){node.addEventListener(event,fn);s.listeners.push(()=>node.removeEventListener(event,fn));}
  function fromHash(hash){const key=String(hash||'').replace(/^#/,'');return validPages.has(key)?key:aliases[key]||null;}
  function init(options={}){config=options;root.SotaIconControls?.stop();}
  function musicDetails(){
    if(root.SotaWorlds){root.SotaWorlds.enhanceMusic();return;}
    const player=root.document.querySelector('#sk-music-playlist'),visual=player?.querySelector(':scope > dimau-music-visualiser');
    if(visual){const details=root.document.createElement('details');details.className='sx-music-visuals';const summary=root.document.createElement('summary');summary.textContent='Show music visuals';details.append(summary);visual.before(details);details.append(visual);}
  }
  // The soundtrack follows the member around the app: title and credit, previous / play / next,
  // a progress line and the page-lights switch, all driving the one existing player.
  function miniPlayer(s){
    const glyph={prev:'M6 5v14M19 5 9 12l10 7Z',next:'M18 5v14M5 5l10 7-10 7Z',play:'M7 4l13 8-13 8Z',pause:'M7 4v16M17 4v16',lights:'M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z'};
    const draw=name=>`<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${glyph[name]}"/></svg>`;
    const bar=root.document.createElement('section');bar.className='sx-mini-player';bar.hidden=true;bar.setAttribute('aria-label','Now playing');
    bar.innerHTML=`<span class="sx-mini-progress" aria-hidden="true"><i></i></span><span class="sx-mini-icon">${icon('music')}</span><button class="sx-mini-open" type="button" title="Open Music"><small>YOUR SOUNDTRACK</small><b></b><em></em></button><div class="sx-mini-controls" role="group" aria-label="Playback"><button class="sx-mini-skip" type="button" data-mini="prev" aria-label="Previous song">${draw('prev')}</button><button class="sx-mini-toggle" type="button" aria-label="Pause music">${draw('pause')}</button><button class="sx-mini-skip" type="button" data-mini="next" aria-label="Next song">${draw('next')}</button><button class="sx-mini-lights" type="button" data-sota-lights-toggle="icon" aria-pressed="true" aria-label="Page lights" title="Page lights">${draw('lights')}</button></div>`;
    s.app.append(bar);
    const doc=root.document,current=()=>doc.querySelector('#sota-playlist-audio'),player=()=>doc.querySelector('#sk-music-playlist');
    const fill=bar.querySelector('.sx-mini-progress i'),toggle=bar.querySelector('.sx-mini-toggle'),state=bar.querySelector('small'),credit=bar.querySelector('em');
    const now=()=>root.SotaNowPlaying?.active?.()||null,skips=[...bar.querySelectorAll('.sx-mini-skip')];
    function progress(){const audio=now()?.audio||current(),d=audio?.duration;fill.style.width=(Number.isFinite(d)&&d>0?Math.min(100,audio.currentTime/d*100):0)+'%';}
    // A wall song, a voice note or room music (SotaNowPlaying) shows here on every page; the
    // playlist shows everywhere but Music, where its own full player is on screen.
    function update(){
      const np=now(),audio=np?np.audio:current();
      bar.hidden=!audio?.getAttribute('src')||(!np&&s.page==='music');s.app.classList.toggle('sx-has-mini',!bar.hidden);if(bar.hidden)return;
      const paused=audio.paused||audio.ended;
      bar.dataset.kind=np?np.kind:'playlist';skips.forEach(b=>{b.hidden=!!np;});
      bar.querySelector('.sx-mini-open').title=np&&np.kind==='voice'?'Open Talanoa':'Open Music';
      bar.querySelector('b').textContent=np?np.title:doc.querySelector('.sk-playlist-title')?.textContent||'Your soundtrack';
      const line=np?(np.credit||(np.kind==='voice'?'Talanoa':np.kind==='room'?'Room music':'')):doc.querySelector('.sk-playlist-subtitle')?.textContent||'';credit.textContent=line;credit.hidden=!line;
      state.textContent=paused?'PAUSED':'NOW PLAYING';bar.classList.toggle('is-playing',!paused);
      toggle.innerHTML=draw(paused?'play':'pause');toggle.setAttribute('aria-label',paused?'Resume music':'Pause music');
      progress();root.SotaMusicBadge?.updateControls?.();
    }
    for(const event of ['play','pause','ended','loadedmetadata','emptied']){doc.addEventListener(event,update,true);s.listeners.push(()=>doc.removeEventListener(event,update,true));}
    doc.addEventListener('timeupdate',progress,true);s.listeners.push(()=>doc.removeEventListener('timeupdate',progress,true));
    listen(s,root,'sota-front-page-change',update);listen(s,root,'sota-now-playing',update);
    listen(s,toggle,'click',()=>{if(now())return root.SotaNowPlaying.toggle();player()?.querySelector('.sk-deck-play,.sk-playlist-play')?.click();});
    listen(s,bar.querySelector('.sx-mini-controls'),'click',event=>{
      const skip=event.target.closest('[data-mini]');if(!skip)return;
      const next=skip.dataset.mini==='next',deck=[...(player()?.querySelectorAll('.sk-deck-skip')||[])],basic=[...(player()?.querySelectorAll('.sk-playlist-transport button')||[])];
      (deck.length>1?deck[next?deck.length-1:0]:basic.length>2?basic[next?basic.length-1:0]:null)?.click();root.setTimeout(update,0);
    });
    listen(s,bar.querySelector('.sx-mini-open'),'click',()=>{if(now()?.kind==='voice'&&s.member){config.go?.('pulse');return;}if(s.member){config.go?.('music');}else{safePush('#music');s.show?.('music');}});update();
  }
  function welcome(){return `<section class="sx-hero" aria-labelledby="sx-welcome-title"><div class="sx-hero-copy"><span class="sx-eyebrow">SEMA’S EXAMPLE ROOM</span><h1 id="sx-welcome-title" tabindex="-1">Pick a song for Sema’s room</h1><p>Listen to the clip. What should play next?</p><div class="sx-actions"><button type="button" class="sx-button sx-primary" data-sx-try>Try it now, no sign-up <span aria-hidden="true">↓</span></button><button type="button" class="sx-try-join" data-sx-auth="up">or create your space</button></div><picture class="sx-hero-social"><img src="/assets/music.jpg" width="720" height="480" alt="A singer rehearses at the microphone with a guitarist" fetchpriority="high" decoding="async"></picture></div><section class="sx-hero-room" aria-label="Sema’s example room"><header><span>SEMA’S SPACE</span><small>EXAMPLE ROOM</small></header><div data-sx-room-home></div></section><div class="sx-hero-caption">SOTA KECE <span>Example room</span></div></section><nav class="sx-home-paths" aria-label="Explore Sota Kece"><a href="#people">${icon('people')} Find your people</a><a href="#talanoa">${icon('talanoa')} Pull up a seat</a><a href="#music">${icon('music')} Build your soundtrack</a><a href="#skins">${icon('profile')} Find your look</a><a href="#world">${icon('home')} Your 3D world</a></nav><section class="sx-intro"><div><h2>What else can I do here?</h2></div><p>Catch up with your people, share a favourite song and build a space that tells your story.</p></section><div class="sx-discover sx-scene-grid">
    <a class="sx-discover-card sx-photo-card sx-discover-people" href="#people">
      <img class="sx-card-photo" src="/assets/feature-scenes-dec01/courtside-friends-20261105-880.webp" alt="" width="880" height="587" loading="lazy" decoding="async">
      ${icon('people')}<small>YOUR PEOPLE</small><h3>Good company.<br>Wherever you are.</h3><span>Find your people ↗</span>
    </a>
    <a class="sx-discover-card sx-photo-card sx-discover-space" href="#skins">
      <img class="sx-card-photo" src="/assets/feature-scenes-dec01/design-together-20261105-880.webp" alt="" width="880" height="495" loading="lazy" decoding="async">
      ${icon('profile')}<small>YOUR OWN SPACE</small><h3>A whole lot<br>of personality.</h3><span>Find your look ↗</span>
    </a>
    <section class="sx-home-soundtrack sx-band-panel" aria-labelledby="sx-soundtrack-title">
      <a href="#music" class="sx-discover-card sx-photo-card sx-photo-wide sx-discover-music sx-band-link">
        <img class="sx-card-photo" src="/assets/feature-scenes-dec01/courtyard-guitars-20261105-1400.webp" srcset="/assets/feature-scenes-dec01/courtyard-guitars-20261105-720.webp 720w, /assets/feature-scenes-dec01/courtyard-guitars-20261105-1400.webp 1400w" sizes="auto, (max-width:760px) calc(100vw - 32px), (max-width:1450px) 80vw, 1280px" alt="" width="1400" height="788" loading="lazy" decoding="async">
        <small>YOUR ROOM. YOUR SOUNDTRACK.</small><h3 id="sx-soundtrack-title">Viti roots.<br>Volume up.</h3><span>Explore the music ↗</span>
      </a>
      <div class="sx-home-visuals" data-world-home-visual aria-label="Music visualiser"></div>
    </section>
    <a class="sx-discover-card sx-photo-card sx-photo-wide sx-discover-talanoa" href="#talanoa">
      <img class="sx-card-photo" src="/assets/feature-scenes-dec01/talanoa-kava-jam-20261105-1400.webp" srcset="/assets/feature-scenes-dec01/talanoa-kava-jam-20261105-720.webp 720w, /assets/feature-scenes-dec01/talanoa-kava-jam-20261105-1400.webp 1400w" sizes="auto, (max-width:760px) calc(100vw - 32px), (max-width:1450px) 80vw, 1280px" alt="" width="1400" height="788" loading="lazy" decoding="async">
      <small>SIT DOWN. CATCH UP.</small><h3>There’s a place for you<br>in the circle.</h3><span>Explore Talanoa ↗</span>
    </a>
  </div>`;}
  function mountGuest(app,{roomMarkup=''}={}){
    root.SotaFrontPages?.stop();
    const s=start(app,false),take=selector=>app.querySelector(selector);
    const kept={music:take('#sota-music-home'),people:take('.bv-connect-header'),talanoa:take('#bv-circle'),world:take('#sota-connections'),skins:take('#bv-your-room'),account:take('#bv-entry'),footer:take('.bv-classic-footer')};
    const accountActions=take('.bv-entry-account-actions');
    Object.values(kept).forEach(node=>node?.remove());accountActions?.remove();
    root.SotaProfilePhotos?.stop();root.SotaRoomSocial?.stop();root.SotaRoomSocialLayout?.stop();
    app.innerHTML=`<a class="sx-skip" href="#sx-content">Skip to content</a><header class="sx-guest-bar"><a href="#home" aria-label="Sota Kece home"><img src="/icons/sota-icon-192-20261027g.png" alt="" width="36" height="36">Sota Kece</a><div class="sx-guest-actions"><button type="button" class="sx-header-share" data-sota-share aria-label="Share Sota Kece" title="Share Sota Kece"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg><span class="sx-share-label">Share</span></button><button type="button" class="sx-header-share sx-guest-pulse" data-dimau-pulse aria-label="Pulse alerts" title="Pulse alerts"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12h4l3-8 4 16 3-8h4"/></svg><span class="sx-share-label">Pulse</span></button><button type="button" data-sx-auth="in">Sign in</button><dimau-app-switcher></dimau-app-switcher><div class="sx-guest-menu" data-dimau-header><div data-dimau-menu-host><button type="button" data-dimau-menu-toggle aria-label="Menu" aria-controls="sota-guest-menu" aria-expanded="false"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg><span class="dimau-header-sr-only">Menu</span></button><div id="sota-guest-menu" data-dimau-menu-panel hidden><a class="sx-menu-dimau sx-menu-tools" href="https://myfiji.dimau-fintech.com/tools/" target="_blank" rel="noopener">Everyday tools <span aria-hidden="true">↗</span></a><a class="sx-menu-dimau" href="https://dimau-fintech.com/" target="_blank" rel="noopener">Dimau Group <span aria-hidden="true">↗</span></a><button type="button" class="sx-menu-apps" data-dimau-shell-open aria-haspopup="dialog" aria-expanded="false">Dimau apps</button></div></div></div></div></header><div hidden class="sx-guest-tools"><aside class="sx-rail">${brand()}<p class="sx-rail-caption">A little closer to home.</p>${nav()}<div class="sx-rail-bottom"><span class="sx-masi-mark" aria-hidden="true">✦</span><p>Your people.<br>Your place in the world.</p><small>Made for connection.</small></div></aside><header class="sx-top" data-dimau-header>${headerBar()}</header></div><a href="#music" class="sx-music-shortcut"><span aria-hidden="true">♫</span> Music <small>Find and play songs</small><span aria-hidden="true">→</span></a><main id="sx-content" class="sx-content" tabindex="-1"><div class="sx-page-heading" hidden><a href="#home" class="sx-back">← Back home</a><span class="sx-eyebrow"></span><h1 tabindex="-1"></h1></div><div class="sx-panel" data-sx-page="home">${welcome()}</div><section class="sx-panel" data-sx-page="people" hidden><p class="sx-lead">Find a familiar face, invite your friends and keep the people who matter close.</p><div class="sx-people-layout"><div data-sx-slot="people"></div><aside class="sx-side-card"><span class="sx-eyebrow">A NEW WAY TO SEE YOUR WORLD</span><h2>Every connection<br>has a story.</h2><p>Explore an interactive map of the people, pets and places in your life.</p><a class="sx-button" href="#world">Explore the 3D map ↗</a></aside></div></section><section class="sx-panel" data-sx-page="talanoa" hidden><p class="sx-lead">A space for your conversations and your circles. Make time for the people who make you feel at home.</p><div class="sx-talanoa-layout"><div data-sx-slot="talanoa"></div><aside class="sx-side-card"><span class="sx-eyebrow">KEEP THE CONVERSATION GOING</span><h2>Your circles.<br>Your conversations.</h2><p>Sign in to find your circles, accept invitations and catch up with your people.</p><button class="sx-button sx-primary" data-sx-auth="in">Open my circles ↗</button><a class="sx-text-link" href="/communications.html?app=sota-kece">Open chats & calls ↗</a></aside></div></section><section class="sx-panel" data-sx-page="music" hidden><p class="sx-lead">Pick something you love. Explore the playlist, bring your own music or watch your sound come alive.</p><div data-sx-slot="music"></div></section><section class="sx-panel" data-sx-page="profile" hidden><div class="sx-profile-toolbar"><p><b>Meet Sema’s example space.</b> Your own profile, people and memories appear when you sign in.</p><div class="sx-actions"><a class="sx-button" href="#skins">Explore skins</a><button class="sx-button sx-primary" data-sx-auth="up">Make my space ↗</button></div></div>${creativeTools()}<div data-sx-room-profile><div class="sx-room-example">${roomMarkup}</div></div><div class="sx-profile-foot"><span>Change the colours. Choose a cover. Add your soundtrack.</span><button class="sx-button" data-sx-customise>Customise this example ↗</button></div></section><section class="sx-panel" data-sx-page="skins" hidden><p class="sx-lead">Browse a look, try a colour, or make something entirely your own.</p><div data-sx-slot="skins"></div><a class="sx-text-link" href="#profile">← See the example space</a></section><section class="sx-panel" data-sx-page="world" hidden><p class="sx-lead">Explore the example map, or sign in to open your own connections.</p><div data-sx-slot="world"></div><a class="sx-text-link" href="#people">← Back to People</a></section></main><footer class="sx-footer"><a href="#home">Sota Kece <span>· alive together</span></a><div data-sx-slot="footer"></div><nav class="sx-legal" aria-label="Privacy and terms"><a href="/privacy.html">Privacy</a><a href="/terms.html">Terms</a><a href="/data-deletion.html">Delete my data</a></nav>${endorsement()}</footer>`;
    root.SotaDeckBox?.put?.(); // the photo deck from the first paint goes back at once, before anything measures the page
    for(const [key,node] of Object.entries(kept)){if(!node)continue;if(key==='account')app.append(node);else app.querySelector(`[data-sx-slot="${key}"]`)?.append(node);}
    if(accountActions){app.querySelector('.sx-account-actions').append(accountActions);const signin=accountActions.querySelector('#sk-sign-in');if(signin)signin.setAttribute('data-dimau-account-trigger','');const signup=accountActions.querySelector('#sk-sign-up');if(signup)app.querySelector('.sx-signup-menu').append(signup);}
    // Keep the original account buttons and their listeners; only the wording changes.
    const signup=app.querySelector('#sk-sign-up');if(signup)signup.textContent='Join the circle';
    const people=kept.people;
    people?.querySelector('.bv-entry-copy')?.remove();people?.querySelector('.bv-wordmark')?.remove();
    if(people){const search=people.querySelector('#bv-home-search');if(search)people.prepend(search);}
    kept.skins?.querySelector('h1')?.setAttribute('aria-label','Skin collections');
    const profile=app.querySelector('.sx-room-example');config.wireRoom?.(profile);
    let musicOpened=false;
    function show(page,{focus=true}={}){
      if(session!==s||!validPages.has(page))return;
      const clip=app.querySelector('.sx-room-track audio');
      if(clip && !clip.paused && page!==s.page)clip.pause();
      s.page=page;app.dataset.frontPage=page;app.dataset.sxPage=page;
      // The example room and audio controls each keep one DOM owner across destinations.
      const roomHost=app.querySelector(page==='home'?'[data-sx-room-home]':'[data-sx-room-profile]');
      if(profile&&roomHost&&!roomHost.contains(profile))roomHost.append(profile);
      const musicHost=app.querySelector('[data-sx-slot="music"]');
      if(kept.music&&musicHost&&!musicHost.contains(kept.music))musicHost.append(kept.music);
      app.querySelectorAll('[data-sx-page]').forEach(panel=>panel.hidden=panel.dataset.sxPage!==page);
      app.querySelectorAll('[data-sx-route]').forEach(link=>link.setAttribute('aria-current',String(link.dataset.sxRoute===(page==='skins'?'profile':page==='world'?'people':page)?'page':'false')));
      const heading=app.querySelector('.sx-page-heading');heading.hidden=page==='home';heading.querySelector('.sx-eyebrow').textContent=titles[page][0];heading.querySelector('h1').textContent=titles[page][1];
      if(page==='music'&&!musicOpened){root.SotaMusicHome?.choose('playlist');musicDetails();musicOpened=true;}
      // Switching pages hides existing panels without recreating the player or its draft state.
      root.dispatchEvent(new root.CustomEvent('sota-front-page-change',{detail:{view:page}}));root.dispatchEvent(new root.Event('resize'));
      if(focus){(page==='home'?app.querySelector('#sx-welcome-title'):heading.querySelector('h1')).focus({preventScroll:true});root.scrollTo?.({top:0,behavior:'instant'});}
    }
    s.show=show;
    // First visit (Ops task 2465, 8 Dec 2026): "opened" vs "used" for the guest example room. Fixed words only, never typed text.
    // try_it_open fires once per page (via button | scroll | tap); try_it_use fires once per page on the first real interaction.
    const tryRoom=app.querySelector('.sx-hero-room');
    const tried={open:false,use:false};
    function tryEvent(name,props){try{root.SKEvent?.(name,props);}catch(_){}}
    function tryOpen(via){if(tried.open)return;tried.open=true;tryEvent('try_it_open',{item:'guest_room',via});}
    function tryUse(event){
      if(tried.use)return;const t=event.target;if(!t||typeof t.closest!=='function')return;
      if(event.type==='click'&&t.closest('a[href]'))return;
      const what=t.closest('[data-guest-theme-search]')?'search':t.closest('[data-guest-theme-pick],[data-guest-theme-group],[data-guest-theme]')?'theme':t.closest('[data-guest-mate]')?'wave':t.closest('[data-guest-uro]')?'uro':t.closest('[data-sx-auth]')?'join':(event.type==='play'||t.closest('audio,.sx-room-track'))?'song':(event.type==='click'&&t.closest('button'))?'other':'';
      if(!what)return;tried.use=true;tryOpen('tap');tryEvent('try_it_use',{item:'guest_room',what});
    }
    if(tryRoom){
      for(const type of ['click','input','change','play']){tryRoom.addEventListener(type,tryUse,true);s.listeners.push(()=>tryRoom.removeEventListener(type,tryUse,true));}
      // Opened = a deliberate step towards the room: the button, a scroll that brings it up, or a first tap in it.
      const onScroll=()=>{if(tried.open){root.removeEventListener('scroll',onScroll);return;}if((root.scrollY||0)>40&&tryRoom.getBoundingClientRect().top<(root.innerHeight||800)*.5)tryOpen('scroll');};
      root.addEventListener('scroll',onScroll,{passive:true});s.listeners.push(()=>root.removeEventListener('scroll',onScroll));
    }
    function tryNow(){
      tryOpen('button');
      const target=app.querySelector('.sx-hero-room');if(!target)return;
      const still=root.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
      target.querySelector('[data-demo-title]')?.focus?.({preventScroll:true});
      target.scrollIntoView?.({behavior:still?'auto':'smooth',block:'start'});
    }
    listen(s,app,'click',event=>{
      if(event.target.closest('[data-sx-try]')){tryNow();return;}
      const auth=event.target.closest('[data-sx-auth]');if(auth){app.querySelector(auth.dataset.sxAuth==='up'?'#sk-sign-up':'#sk-sign-in')?.click();return;}
      if(event.target.closest('[data-sx-design]')){root.SotaSpaceDesign?.open(event.target.closest('[data-sx-design]').dataset.sxDesign||s.page);return;}

      if(event.target.closest('[data-sx-customise]')){root.BulaSkinStudio?.open();return;}
      const link=event.target.closest('a[href^="#"]');if(!link||event.defaultPrevented||event.button||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
      const page=fromHash(link.getAttribute('href'));if(!page)return;
      event.preventDefault();if(root.location.hash!=='#'+page)safePush('#'+page);show(page);
    });
    listen(s,root,'hashchange',()=>{const page=fromHash(root.location.hash);if(page)show(page);});
    listen(s,root,'popstate',()=>{const page=fromHash(root.location.hash);if(page)show(page);});
    show(fromHash(root.location.hash)||'home');
    // Opening the playlist from an existing control must also reveal its page.
    const host=app.querySelector('[data-music-playlist-host]');if(host)listen(s,host,'sota-playlist-inline-open',()=>{if(s.page!=='music'){safePush('#music');show('music');}});
    miniPlayer(s);root.SotaWorlds?.mount(app);
    return ()=>{if(session===s)stop();};
  }
  function mountMember(app,state={}){
    if(!app.querySelector('#view'))return;
    const s=start(app,true);s.page=state.tab;const member=!!state.user,oldNav=app.querySelector('nav.bottom'),wasNav=!!root.document.activeElement?.closest('nav.bottom');oldNav?.remove();
    const top=app.querySelector('header.top');
    const utilities=[...(top?.querySelectorAll('button,.luvchip')||[])].filter(node=>!node.matches('[data-sx-design],[data-sx-member],[data-sx-customise],[data-sota-share]')).filter((node,index,all)=>!all.some(other=>other!==node&&other.contains(node)));
    if(top){top.classList.add('sx-top');top.setAttribute('data-dimau-header','');top.innerHTML=headerBar(member,!member,state.me?.display_name||state.me?.handle||'friend');if(member)utilities.forEach(node=>top.querySelector('.sx-utilities').append(node));}
    const aside=root.document.createElement('aside');aside.className='sx-rail';aside.innerHTML=`${brand()}<p class="sx-rail-caption">A little closer to home.</p>${nav(member,member?state.tab:'talanoa',state.pending?.length||0)}<div class="sx-rail-bottom"><p>${esc(state.me?.display_name||state.me?.handle||'Your space')}</p><small>${state.me?.handle?'@'+esc(state.me.handle):'alive together'}</small></div>`;app.prepend(aside);
    if(member)watchPhoneNavigation(s,state.tab);
    if(member && state.tab === 'pulse') watchHomeShare(s,top);
    const selected=routes.find(r=>r[2]===state.tab),view=app.querySelector('#view');view.classList.add('sx-member-content');

    const designPage=state.tab==='room'?'profile':state.tab||'profile';app.dataset.frontPage=designPage;

    view.querySelector('.sx-create-tools')?.remove();
    if(member&&state.tab==='room')view.insertAdjacentHTML('afterbegin',creativeTools(true));
    if(selected&&state.tab!=='room'){const heading=root.document.createElement('header');heading.className='sx-member-heading';heading.innerHTML=`<span class="sx-eyebrow">${titles[selected[0]][0]}</span><h1>${titles[selected[0]][1]}</h1>`;view.prepend(heading);}
    if(state.tab==='friends'){const link=root.document.createElement('button');link.type='button';link.className='sx-button sx-map-entry';link.dataset.sxMember='connections';link.textContent='Explore my 3D connections ↗';view.append(link);}
    listen(s,app,'click',event=>{const publicLink=event.target.closest('[data-sx-route],.sx-brand,.sx-mobile-brand');if(!member&&publicLink){event.preventDefault();safePush(publicLink.getAttribute('href'));config.welcome?.();return;}const button=event.target.closest('[data-sx-member]');if(button){const target=button.dataset.sxMember;if(target==='wall'){config.go?.('pulse');let tries=0;const seek=()=>{const wall=root.document.querySelector('.tw-wrap')||root.document.getElementById('tw-list');if(wall)wall.scrollIntoView({behavior:'smooth',block:'start'});else if(++tries<40)setTimeout(seek,150);};setTimeout(seek,250);return;}config.go?.(target);return;}const design=event.target.closest('[data-sx-design]');if(design){root.SotaSpaceDesign?.open(design.dataset.sxDesign||designPage);return;}if(event.target.closest('[data-sx-customise]')){root.BulaSkinStudio?.open();return;}if(event.target.closest('.sx-brand,.sx-mobile-brand')){event.preventDefault();config.go?.('pulse');}});
    if(wasNav)app.querySelector(`[data-sx-member="${state.tab}"]`)?.focus({preventScroll:true});
    if(member)miniPlayer(s);
    root.SotaWorlds?.mount(app,{member,state,go:config.go});
  }
  function mountMusic(app){root.SotaLocalMusic?.mount(app);root.SotaHeroVisualiser?.mount(app);root.SotaPlaylist?.mount(app);root.SotaMusicHome?.mount(app);root.SotaMusicHome?.choose('playlist');musicDetails();}
  return {init,stop,mountGuest,mountMember,mountMusic,fromHash,nav};
});

