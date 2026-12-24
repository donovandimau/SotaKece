/* 13 Dec 2026: the owner's approved "Discover" deck (shared /dimau-deck.js, byte-identical in every app; do not edit it here).
   On Home, after the first-impression room, one big photo sits in front with smaller ones overlapping behind it:
   swipe, arrows, dots or arrow keys. The six public pages' own photos (assets/page-scenes-dec01b/*-1200.webp, all 1200x800),
   so the card shape is the photo shape and nothing is cropped. Words from sota-worlds.js. The app redraws Home, so the deck
   is put back whenever Home is drawn again; it never shows on other pages. */
(function(){
  'use strict';
  var KEYS=['people','talanoa','music','profile','skins','world'];
  var FALLBACK={people:['People','Good people. Great connections.'],talanoa:['Talanoa','Pull up a seat. Stay a while.'],music:['Music','Your music. In full colour.'],profile:['My space','A world with your name on it.'],skins:['Skins & Room Studio','Your space. Your choice.'],world:['3D world','Every connection has a story.']};
  var ALT={people:'Two friends hug at an airport welcome, with flower garlands and smiling family around them',talanoa:'Friends sit together on mats at night, sharing a kava bowl by lamplight',music:'Friends play guitars and a drum on the beach at dusk under palm trees',profile:'A young woman with headphones smiles in her bright room, with art and fairy lights on the wall',skins:'A waterfall in a green rainforest pool',world:'A small island in a turquoise lagoon from above'};
  function items(){
    var w=(window.SotaWorlds&&window.SotaWorlds.worlds)||{};
    return KEYS.map(function(k){var x=w[k]||{},f=FALLBACK[k];return {title:x.label||f[0],sub:x.title||f[1],src:'/assets/page-scenes-dec01b/'+k+'-1200.webp',alt:ALT[k],href:'#'+k,track:'home-deck-'+k};});
  }
  function place(){
    var app=document.getElementById('app');
    if(!app||!window.DimauDeck)return;
    var home=app.getAttribute('data-world-page')==='home'&&app.getAttribute('data-front-page')==='home';
    var box=document.getElementById('sota-deck'),first=window.SotaDeckBox;
    // First paint still showing: the app has not said which page this is yet, so leave the held box alone. Taking it out
    // here made the page jump up and down again when a script was late. The observer below calls back once it is known (no SotaWorlds: its script failed, so its mark never comes).
    if(first&&!(app.hasAttribute('data-front-page')&&(app.hasAttribute('data-world-page')||!window.SotaWorlds)))return;
    if(first){first.stop();window.SotaDeckBox=null;if(!box)box=first.box;} // the box the first paint already drew (index.html)
    if(!home){if(box)box.remove();return;}
    var main=app.querySelector('main.sx-content')||app.querySelector('main');
    if(!main)return;
    var after=main.querySelector(':scope > .sx-room-track')||main.querySelector(':scope > .sx-hero-room')||main.querySelector(':scope > .sx-hero');
    if(box&&box.parentNode===main&&box.querySelector('.dd-stage')&&(!after||box.previousElementSibling===after))return;
    if(!box){
      box=document.createElement('section');box.id='sota-deck';box.className='sota-deck';box.setAttribute('aria-label','Explore Sota Kece');box.setAttribute('data-no-glow','');
      var deck=document.createElement('div');deck.className='dd';deck.setAttribute('data-dd-key','home');box.appendChild(deck);
    }
    if(!box.querySelector('.dd-stage'))window.DimauDeck.mount(box.querySelector('.dd'),items(),{ratio:800/1200,label:'Explore Sota Kece'});
    if(after)after.after(box);else main.prepend(box);
  }
  var queued=false;
  function soon(){if(queued)return;queued=true;requestAnimationFrame(function(){queued=false;place();});}
  function start(){
    place();
    var app=document.getElementById('app');
    if(app)new MutationObserver(soon).observe(app,{childList:true,subtree:true,attributes:true,attributeFilter:['data-world-page','data-front-page']});
    addEventListener('hashchange',soon);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
