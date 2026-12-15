/* 15 Dec 2026 (owner: "the first row of swipable cards should be all about what and how all my products help Fijians").
   The all-Dimau-apps picture row, first on Home under the header, above the first-impression room and this app's own
   Discover deck. The row is drawn by https://dimaugroup.com/apps-row.js (generated in dimau-group; not copied here).
   That script fills the boxes it finds when it runs, and the app redraws Home, so a new box gets the script added again
   (the browser keeps it cached; the script skips boxes it has already filled). Home only, like the deck. */
(function(){
  'use strict';
  var SRC='https://dimaugroup.com/apps-row.js';
  function fill(){var s=document.createElement('script');s.src=SRC;s.async=true;document.head.appendChild(s);}
  function place(){
    var app=document.getElementById('app');
    if(!app)return;
    var home=app.getAttribute('data-world-page')==='home'&&app.getAttribute('data-front-page')==='home';
    var box=document.getElementById('sota-apps-row');
    if(!home){if(box)box.remove();return;}
    var main=app.querySelector('main.sx-content')||app.querySelector('main');
    if(!main)return;
    if(box&&box.parentNode===main&&main.firstElementChild===box)return;
    var fresh=!box;
    if(fresh){
      box=document.createElement('div');box.id='sota-apps-row';box.className='sota-apps-row';box.setAttribute('data-no-glow','');
      box.setAttribute('data-dimau-apps-row','');box.setAttribute('data-current','sota-kece');
    }
    main.prepend(box);
    if(fresh)fill();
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
