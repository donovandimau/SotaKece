/* v3, 24 Dec 2026. Holds the room of the photo deck, and of Volau's guide under it, until they arrive, so nothing below them jumps.
   Same file in every app. Put it straight after the deck, without defer or async, so it runs before the first paint:
     <div class="dd" id="..."></div>
     <script src="/deck-hold.js?v=1" data-guide="0:592,768:501" data-photo="/first-photo.webp"></script>
   data-guide: the guide's height in px from each screen width up, measured on the live page (leave out: no guide held).
   data-photo: the deck's first photo, shown where its card will be, in the card's own 4:3 shape.
   data-photo-small: a lighter copy and the widest screen that gets it, as "700 /small.jpg" (when the deck has one too).
   data-dots:  height of the dots with their gap (default 20).
   data-deck:  where the deck is in the same box, when it is not the element just before this one. The guide's room
               always goes right here.
   data-at:    for a page that draws its deck later: the element holding these settings, instead of this script.
   data-wait:  ms after load before the room is given back if nothing came (default 4000).
   data-else-hide: hide the whole box if the deck never comes.
   The deck's height uses the same sums as sizeDeck() in dimau-deck.js. If those change, change them here. */
(function () {
  'use strict';
  var me = document.currentScript;
  if (me && me.hasAttribute('data-at')) me = document.querySelector(me.getAttribute('data-at'));
  var box = me && me.parentElement;
  var deck = box && (me.hasAttribute('data-deck') ? box.querySelector(me.getAttribute('data-deck')) : me.previousElementSibling);
  if (!deck || !window.MutationObserver) return;
  var get = function (n) { return me.getAttribute('data-' + n) || ''; };
  var pairs = function (s) { return s.split(',').map(function (p) { return p.split(':').map(Number); }); };
  var steps = pairs(get('guide')), dots = Number(get('dots') || 20), photo = get('photo');
  var small = get('photo-small').split(' ');
  if (small[1] && matchMedia('(max-width:' + small[0] + 'px)').matches) photo = small[1];
  var root = document.documentElement, watch, sizes;

  var guide = document.createElement('div'); // no id or class, like the real guide, so the app's own layout rules fit it
  guide.setAttribute('aria-hidden', 'true');
  guide.setAttribute('data-deck-hold', '');
  guide.style.cssText = 'box-sizing:border-box;flex:none;grid-column:1/-1;width:min(100%,720px);margin:6px auto 14px;' +
    'border:1px solid rgb(18 43 67 / .12);border-radius:19px;background:rgb(18 43 67 / .05);pointer-events:none';

  // Someone coming back to a later photo should not see the first one flash by.
  try { if (+sessionStorage.getItem('dd:' + location.pathname + ':' + deck.getAttribute('data-dd-key'))) photo = ''; } catch (e) {}

  // A browser that blocks Volau (its script fails to load; a slow one does not count): let go at once and remember,
  // so later visits do not jump at all. Forgotten again once its panel has come.
  var blocked = 'deck-hold:' + location.pathname + ':no-guide', noGuide = '', failed = false, over = false, held = [];
  try { noGuide = localStorage.getItem(blocked); } catch (e) {}

  function clamp(n, a, b) { return Math.min(b, Math.max(a, n)); }
  function deckWidth() {
    var vw = innerWidth || root.clientWidth || 1024, vh = root.clientHeight || innerHeight || 768;
    var zoom = deck.currentCSSZoom || 1, ph = matchMedia('(max-width:640px)').matches;
    var col = (deck.clientWidth || box.clientWidth || vw) * zoom;
    var top = deck.getBoundingClientRect().top + (window.scrollY || 0);
    var above = top > vh * 0.5 ? 110 : clamp(top, 64, 280);
    var tall = (vh - (above || 110) - 80) * 4 / 3;
    return Math.round(Math.min(ph ? Math.max(240, tall) : Math.max(320, tall),
      vw * (ph ? 0.84 : vw < 900 ? 0.8 : 0.62), col * (vw < 900 ? 0.9 : 0.76)) / zoom);
  }
  function guideHeight() {
    var h = 0;
    steps.forEach(function (s) { if (innerWidth >= s[0]) h = s[1] || 0; });
    return h;
  }
  function letGo() { // only what this file set
    held.forEach(function (p) { deck.style.removeProperty(p); });
    held = [];
  }
  function stop() {
    over = true;
    if (watch) watch.disconnect();
    if (sizes) sizes.disconnect();
    letGo(); guide.remove();
  }
  function draw() {
    if (over) return; // a Volau script that fails after the room was given back must not take it again
    var hasDeck = !!box.querySelector('.dd-stage'), hasGuide = !!box.querySelector('[data-dimau-topic-panel]');
    var split = getComputedStyle(deck).gridColumnStart === '2'; // the deck in the right-hand column, its dots in the left
    if (hasDeck) letGo();
    else {
      var w = deckWidth(), h = Math.round(w * 0.75), room = h + 16 + (split ? 0 : dots);
      var put = function (n, v) { deck.style.setProperty(n, v, 'important'); if (held.indexOf(n) < 0) held.push(n); };
      put('min-height', room + 'px');
      if (photo) { // padding leaves exactly the front card's place, and the photo fills only that
        put('box-sizing', 'border-box');
        put('padding', '8px ' + Math.max(0, (deck.clientWidth - w) / 2) + 'px ' + (room - 8 - h) + 'px');
        put('background', 'url("' + photo + '") center / cover no-repeat content-box');
      }
    }
    var g = guideHeight();
    if (split) { guide.style.gridColumn = '2'; guide.style.gridRow = '5'; guide.style.margin = '4px auto 0'; }
    else { guide.style.gridColumn = '1/-1'; guide.style.gridRow = ''; guide.style.margin = '6px auto 14px'; }
    if (hasGuide || !g) guide.remove();
    else { guide.style.height = g + 'px'; if (!guide.parentNode) me.after(guide); }
    if (hasDeck && (hasGuide || !g)) stop();
  }

  if (noGuide || navigator.onLine === false) steps = []; // The guide comes from Volau, so it cannot arrive. The deck is the app's own.
  watch = new MutationObserver(draw); // runs before the next paint, so the room goes in the same frame the real thing comes
  watch.observe(box, { childList: true, subtree: true });
  if (window.ResizeObserver) { sizes = new ResizeObserver(draw); sizes.observe(box); }
  draw();
  addEventListener('error', function (e) { // capture: scripts that fail to load do not bubble
    if (!/\/\/volau\.dimau-fintech\.com\/.*(dimau-consistency|topic-panels)/.test((e.target && e.target.src) || '')) return;
    failed = true; steps = []; draw();
    if (navigator.onLine !== false) try { localStorage.setItem(blocked, 1); } catch (x) {}
  }, true);
  addEventListener('load', function () {
    setTimeout(function () { // never came: give the room back
      if (noGuide && !failed && box.querySelector('[data-dimau-topic-panel]')) try { localStorage.removeItem(blocked); } catch (e) {}
      if (me.hasAttribute('data-else-hide') && !box.querySelector('.dd-stage')) box.hidden = true;
      stop();
    }, Number(get('wait') || 4000));
  });
})();
