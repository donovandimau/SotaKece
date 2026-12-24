/* Dimau Discover deck v3.3 (23 Dec 2026: arrow keys keep working after the first press; keyboard focus follows the front card).
   v3.2 (22 Dec 2026: owner - "roll the big top deck out to all the other apps").
   The front photo fills most of the first screen, by ONE shared rule (sizeDeck): up to 62% of the window width on desktop,
   84% on phones, never taller than the room under the header, never wider than its own column. Titles grow with the photo.
   v3.1 (21 Dec 2026: owner rule - every app's top deck follows the SAME size rule and swipes at the SAME slower speed.
   Size is set here and apps can no longer change it; the spring is
   slowed (about 2 seconds to settle, twice as slow as before) and one swipe moves one photo. Change speed/size ONLY in this master copy:
   dimau-platform-standard/shell/dimau-deck.js, then copy it byte-for-byte into every app.)
   v3.0 (15 Dec 2026; v2 14 Dec 2026; v1 13 Dec 2026, the owner's approved design):
   Google Arts & Culture "Today's top picks" overlapping depth-fanned photo stack with 60/120fps physics.
   v3.0 (15 Dec 2026):
   - Silky 1:1 touch/mouse/trackpad swipe driven by a single requestAnimationFrame critically-damped spring
     (velocity-preserving flick momentum, multi-card glide, instant mid-flight catch, zero CSS-transition kick).
   - Pure GPU compositor rendering (translate3d, scale3d, opacity only): zero CSS filter animations and zero per-card
     box-shadows, using Google's #202124 depth-dimming veil and geometric scale curve (1.0 -> 0.861 -> 0.780 -> 0.723).
   - Symmetric 5-card overlapping fan on desktop and mobile (auto-fitted to container width, no edge-fade clipping),
     subtle desktop hover-to-promote on peeking cards and gentle 1s expo-out zoom on the active card.
   - Zero layout thrash during drag (dimensions cached via ResizeObserver; dots/ARIA/storage sync only on index change).
   v2.3 (14 Dec 2026): arrow keys left alone inside sideways-scrolling areas and pop-ups, with modifiers, and during drag;
     focus on dots gets keys; one-photo deck hides arrows/dots and takes no keys; detached decks drop from pageKeys.
   Swipe, drag, trackpad, hover, arrow keys or dots to browse; tap any card to open its own page.
   Usage: <div class="dd" data-dd-key="home"></div>  DimauDeck.mount(el, items, {onChange, label, pageKeys, hoverPeek, sideTapOpens}) (v3.1: `ratio` is accepted but ignored - every deck is 4:3)
   items: [{title, sub, src, alt, href, track, badge, cta}]. Position survives going back (sessionStorage per page and key). */
(function () {
  'use strict';

  const css = `
.dd{position:relative;user-select:none;-webkit-user-select:none;touch-action:pan-y;outline:none;margin:0 auto;overflow:hidden}
html body .dd.dd{--ar:0.75!important;--w:max(320px,min(62vw,calc((100vh - 190px) * 1.3333)))!important;height:calc(var(--w) * var(--ar) + 16px)!important;max-height:none!important;min-height:0!important}
html body .dd.dd .dd-card{width:var(--w)!important;aspect-ratio:4/3!important;height:auto!important}
.dd-stage{position:absolute;inset:0;overflow:visible;contain:layout style}
.dd-card{position:absolute;left:50%;top:50%;width:var(--w);aspect-ratio:1/var(--ar,0.75);border-radius:10px;overflow:hidden;
  background:#dadce0;cursor:pointer;-webkit-tap-highlight-color:transparent;box-shadow:none;text-decoration:none;
  will-change:transform,opacity;transform-origin:50% 50%;contain:layout paint style;transform:translate3d(-50%,-50%,0)}
.dd.dd-dragging,.dd.dd-dragging .dd-card{cursor:grabbing}
.dd-card img{width:100%;height:100%;object-fit:cover;display:block;pointer-events:none;-webkit-user-drag:none;
  transform:scale3d(1,1,1);transition:transform 1s cubic-bezier(0.19,1,0.22,1);will-change:transform}
@media (hover:hover) and (pointer:fine){
  .dd:not(.dd-dragging) .dd-card.dd-active:hover img{transform:scale3d(1.07,1.07,1)}
}
.dd-card .dd-scrim{position:absolute;inset:0;pointer-events:none;z-index:1;will-change:opacity;
  background:linear-gradient(to top,rgba(6,11,24,.62) 0%,rgba(6,11,24,.3) 20%,transparent 46%)}
.dd-card .dd-dim{position:absolute;inset:0;pointer-events:none;z-index:2;background:#202124;opacity:0;will-change:opacity}
.dd-card .dd-t{position:absolute;left:clamp(18px,calc(var(--w) * .042),40px);right:clamp(16px,calc(var(--w) * .042),40px);bottom:clamp(14px,calc(var(--w) * .036),34px);z-index:3;color:#fff;font-family:inherit;
  display:flex;align-items:flex-end;gap:12px;pointer-events:none;will-change:transform,opacity}
.dd-card .dd-tx{flex:1;min-width:0}
.dd-card .dd-t b{display:block;font-weight:700;font-size:clamp(22px,calc(var(--w) * .047),42px);line-height:1.15;letter-spacing:-.01em;
  padding-bottom:.18em;margin-bottom:-.18em;text-shadow:0 1px 3px rgba(0,0,0,.75),0 2px 18px rgba(0,0,0,.6);display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}
.dd-card .dd-t small{display:block;font-weight:400;font-size:clamp(14px,calc(var(--w) * .021),18px);line-height:1.42;opacity:1;margin-top:6px;
  text-shadow:0 1px 3px rgba(0,0,0,.8),0 1px 12px rgba(0,0,0,.65);display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
.dd-card .dd-cta{flex:none;display:inline-flex;align-items:center;gap:4px;padding:7px 14px;border-radius:999px;
  background:rgba(255,255,255,.95);color:#1f1f1f;font-size:13px;font-weight:600;line-height:1.1;text-shadow:none;white-space:nowrap}
.dd-card .dd-badge{position:absolute;left:16px;top:16px;z-index:3;padding:5px 11px;border-radius:999px;font-size:12px;font-weight:600;
  line-height:1.2;color:#fff;background:rgba(15,23,42,.62);border:1px solid rgba(255,255,255,.28);pointer-events:none;
  will-change:opacity;max-width:calc(100% - 32px);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dd-card:focus-visible{outline:3px solid #0b57d0;outline-offset:3px}
.dd:focus{outline:none}.dd:focus-visible{outline:2px solid #0b57d0;outline-offset:4px;border-radius:10px}
.dd-nav{position:absolute;top:50%;transform:translateY(-50%);z-index:120;width:44px;height:44px;border-radius:50%;border:0;
  background:rgba(32,33,36,.52);color:#fff;border:1px solid rgba(255,255,255,.22);box-shadow:0 2px 10px rgba(0,0,0,.22);
  font-size:24px;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:background-color .16s ease,opacity .2s ease}
.dd-prev{left:10px}.dd-next{right:10px}
.dd-dots{display:flex;gap:8px;justify-content:center;align-items:center;margin-top:12px}
.dd-dots button{width:8px;height:8px;padding:0;border-radius:999px;border:0;background:#c4c7c5;cursor:pointer;
  transition:width .28s cubic-bezier(0.19,1,0.22,1),background-color .22s ease}
.dd-dots button[aria-current=true]{background:#0b57d0;width:24px}
@media (max-width:640px){
  html body .dd.dd{--w:min(84vw,max(240px,calc((100vh - 230px) * 1.3333)))!important;height:calc(var(--w) * var(--ar) + 16px)!important}
  .dd-nav{display:none!important}
  .dd-card .dd-cta{padding:6px 11px;font-size:12px}
  .dd-card .dd-t{gap:8px}
  .dd-card .dd-t small{margin-top:4px}
  .dd-card .dd-badge{left:12px;top:12px;font-size:11px;padding:4px 9px}
}
@media (prefers-reduced-motion:reduce){
  .dd-card img,.dd-dots button{transition:none!important}
}`;

  if (typeof document !== 'undefined' && !document.getElementById('dd-style')) {
    const s = document.createElement('style');
    s.id = 'dd-style';
    s.textContent = css;
    document.head.appendChild(s);
  }

  function force(n, props) {
    const keys = Object.keys(props);
    for (let j = 0; j < keys.length; j++) n.style.setProperty(keys[j], props[keys[j]], 'important');
    return n;
  }

  const BTN = {
    'min-height': '0', 'min-width': '0', margin: '0', 'box-sizing': 'border-box',
    'line-height': '1', 'text-transform': 'none', 'letter-spacing': '0'
  };

  // Exact Google Arts & Culture ("Today's top picks") geometric scale and depth-dimming curves.
  // v3.1 shared swipe speed (spring natural frequency; lower = slower). Same in every app.
  const SPEED = { glide: 4.6, fast: 5.2, step: 4.6, release: 5.0, cancel: 6.5 };
  const SCALES = [1, 0.8614, 0.7803, 0.7227, 0.6781];
  const DIMS = [0, 0.14, 0.28, 0.40, 0.48];
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const mod = (v, n) => ((v % n) + n) % n;

  function sampleCurve(arr, a) {
    if (a <= 0) return arr[0];
    const last = arr.length - 1;
    if (a >= last) return arr[last];
    const idx = Math.floor(a);
    return lerp(arr[idx], arr[idx + 1], a - idx);
  }

  // Shortest signed circular distance from current floating pos to target card index k.
  function shortestDelta(fromPos, targetIdx, n) {
    const cur = mod(fromPos, n);
    let d = mod(targetIdx - cur, n);
    if (d > n / 2) d -= n;
    return d;
  }

  // Compute pixel X shift for a card at fractional step distance `a` from center,
  // auto-fitted cleanly to the visible container width so all 5 cards peek symmetrically on desktop and phone.
  function shiftFor(a, cardW, stageW, n) {
    const availSide = Math.max(12, (stageW - cardW) * 0.5 - 4);
    const hasTwoSides = n >= 5;
    let p1, p2;
    if (hasTwoSides) {
      const ideal1 = cardW * 0.40;
      const ideal2 = cardW * 0.34;
      const totalIdeal = ideal1 + ideal2;
      const fit = totalIdeal > availSide ? availSide / totalIdeal : 1;
      p1 = ideal1 * fit;
      p2 = ideal2 * fit;
    } else {
      p1 = Math.min(cardW * 0.42, availSide);
      p2 = Math.min(cardW * 0.24, Math.max(12, availSide - p1));
    }
    // Convert visible peek past center card edge into card-center X offset.
    const s1 = cardW * (0.5 - SCALES[1] * 0.5) + p1;
    const s2 = cardW * (0.5 - SCALES[2] * 0.5) + p1 + p2;
    const s3 = s2 + Math.max(14, p2 * 0.55);
    if (a <= 1) return lerp(0, s1, a);
    if (a <= 2) return lerp(s1, s2, a - 1);
    if (a <= 3) return lerp(s2, s3, a - 2);
    return s3 + (a - 3) * 16;
  }

  // One page-wide arrow-key listener for every deck that asked for pageKeys: moves the deck nearest screen center.
  const keyDecks = [];
  function sideScroller(t) {
    for (let el = t; el && el.nodeType === 1 && el !== document.body && el !== document.documentElement; el = el.parentElement) {
      const ox = getComputedStyle(el).overflowX;
      if ((ox === 'auto' || ox === 'scroll') && el.scrollWidth > el.clientWidth + 1) return true;
    }
    return false;
  }
  function popupOpen() {
    for (const el of document.querySelectorAll('dialog[open],[aria-modal="true"],[role=dialog],[role=alertdialog]')) {
      if (el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden') return true;
    }
    try { if (document.querySelector(':popover-open')) return true; } catch (_) {}
    return false;
  }
  function onPageKey(e) {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return;
    for (let k = keyDecks.length - 1; k >= 0; k--) if (!keyDecks[k].root.isConnected) keyDecks.splice(k, 1);
    if (!keyDecks.length) { document.removeEventListener('keydown', onPageKey); return; }
    const t = e.target;
    if (t && t.nodeType === 1 && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT|VIDEO|AUDIO|IFRAME)$/.test(t.tagName) ||
      t.closest('[role=slider],[role=tablist],[role=listbox],[role=menu],[role=menubar],[role=radiogroup],[role=radio],[role=combobox],[role=grid],[role=treegrid],[role=tree],[role=spinbutton]'))) return;
    if (popupOpen() || (t && t.nodeType === 1 && (sideScroller(t) || t.closest('.dd')))) return;
    let best = t && t.nodeType === 1 ? keyDecks.find(d => d.dots.contains(t)) : null;
    let bestGap = Infinity;
    if (!best) {
      keyDecks.forEach(d => {
        if (!d.root.isConnected || !d.root.offsetParent) return;
        const r = d.root.getBoundingClientRect();
        if (r.bottom < 80 || r.top > innerHeight - 80) return;
        const gap = Math.abs((r.top + r.bottom) * 0.5 - innerHeight * 0.5);
        if (gap < bestGap) { bestGap = gap; best = d; }
      });
    }
    if (!best) return;
    best.step(e.key === 'ArrowRight' ? 1 : -1);
    e.preventDefault();
  }

  function mount(root, items, opt = {}) {
    if (!root || !items || !items.length) return { go() {}, destroy() {}, get index() { return 0; } };

    const key = 'dd:' + location.pathname + ':' + (root.dataset.ddKey || '');
    const n = items.length;
    const hoverPeek = opt.hoverPeek !== false;
    const sideTapOpens = opt.sideTapOpens !== false;
    let i = 0;
    try { i = clamp(Math.floor(+sessionStorage.getItem(key) || 0), 0, n - 1); } catch (_) {}

    // v3.1: one size for every app - opt.ratio is ignored on purpose (owner rule 21 Dec 2026).
    root.style.setProperty('--ar', '0.75', 'important');
    // v3.1: the size is also set inline (inline !important beats any app stylesheet), so every app's deck is identical.
    const phoneMq = typeof matchMedia === 'function' ? matchMedia('(max-width:640px)') : null;
    // v3.2: room above the deck (header, headings). Read once per window width, so scrolling can never resize the photos.
    let above = 0, aboveFor = -1;
    function sizeDeck() {
      const doc = document.documentElement;
      const vw = innerWidth || doc.clientWidth || 1024; // same measure as the CSS vw units and the phone media query
      // The layout height stays put while a phone's address bar slides away; innerHeight does not.
      const vh = (document.compatMode === 'CSS1Compat' && doc.clientHeight) || innerHeight || 768;
      const zoom = root.currentCSSZoom || 1;
      const ph = !!(phoneMq && phoneMq.matches);
      const col = (root.clientWidth || (root.parentElement && root.parentElement.clientWidth) || vw) * zoom;
      if (aboveFor !== vw && root.getClientRects().length) {
        const top = root.getBoundingClientRect().top + (window.scrollY || 0);
        above = top > vh * 0.5 ? 110 : clamp(top, 64, 280); // a deck further down the page gets a full screen of its own
        aboveFor = vw;
      }
      const tall = (vh - (above || 110) - 80) * 4 / 3; // 80: the dots, and a glimpse of what follows
      const w = Math.min(ph ? Math.max(240, tall) : Math.max(320, tall),
        vw * (ph ? 0.84 : vw < 900 ? 0.8 : 0.62), col * (vw < 900 ? 0.9 : 0.76)) / zoom;
      root.style.setProperty('--w', Math.round(w) + 'px', 'important');
      root.style.setProperty('height', Math.round(w * 0.75 + 16) + 'px', 'important');
    }
    sizeDeck();
    root.setAttribute('role', 'region');
    root.setAttribute('aria-roledescription', 'carousel');
    root.tabIndex = 0;
    root.setAttribute('aria-label', opt.label || 'Discover');

    const reducedMq = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
    const reduced = () => !!(reducedMq && reducedMq.matches);

    const stage = document.createElement('div');
    stage.className = 'dd-stage';
    root.appendChild(stage);

    // Pre-cache child element references per card so rAF frames do zero DOM queries.
    const cardEls = [];
    const cards = items.map((it, k) => {
      const a = document.createElement('a');
      a.className = 'dd-card';
      // v3.1: one card size in every app (inline !important beats app stylesheets).
      a.style.setProperty('width', 'var(--w)', 'important');
      a.style.setProperty('height', 'auto', 'important');
      a.style.setProperty('aspect-ratio', '4 / 3', 'important');
      a.href = it.href || '#';
      a.setAttribute('aria-label', it.title + (it.badge ? ', ' + it.badge : '') + ' (' + (k + 1) + ' of ' + n + ')');
      a.innerHTML =
        '<img alt="" decoding="async" draggable="false">' +
        '<span class="dd-scrim" aria-hidden="true"></span>' +
        '<span class="dd-dim" aria-hidden="true"></span>' +
        '<span class="dd-t"><span class="dd-tx"><b></b><small></small></span></span>';
      const img = a.querySelector('img');
      const dist = Math.min(Math.abs(k - i), n - Math.abs(k - i));
      img.loading = dist <= 2 ? 'eager' : 'lazy';
      if (k === i) img.setAttribute('fetchpriority', 'high');
      img.src = it.src;
      img.alt = it.alt || '';
      a.querySelector('b').textContent = it.title;
      const small = a.querySelector('small');
      if (it.sub) small.textContent = it.sub; else small.remove();
      // v3.2: words grow with the photo, the same in every app (inline, so an app's old title sizes cannot shrink them).
      a.querySelector('b').style.setProperty('font-size', 'clamp(22px,calc(var(--w) * .047),42px)', 'important');
      small.style.setProperty('font-size', 'clamp(14px,calc(var(--w) * .021),18px)', 'important');
      if (it.cta) {
        const c = document.createElement('span');
        c.className = 'dd-cta';
        c.setAttribute('aria-hidden', 'true');
        c.textContent = it.cta;
        a.querySelector('.dd-t').appendChild(c);
      }
      let badge = null;
      if (it.badge) {
        badge = document.createElement('span');
        badge.className = 'dd-badge';
        badge.setAttribute('aria-hidden', 'true');
        badge.textContent = it.badge;
        a.appendChild(badge);
      }
      if (it.track) a.dataset.track = it.track;

      const meta = {
        el: a,
        scrim: a.querySelector('.dd-scrim'),
        dim: a.querySelector('.dd-dim'),
        text: a.querySelector('.dd-t'),
        badge: badge,
        hidden: false,
        lastZ: -1,
        lastPe: ''
      };
      cardEls.push(meta);

      a.addEventListener('click', e => {
        if (destroyed) return;
        // 21 Dec 2026 (Donovan): every photo in the deck opens its own page, not only the front one.
        // A drag or swipe still never opens anything; opt.sideTapOpens:false restores bring-forward.
        if (suppressClick) { e.preventDefault(); return; }
        // A card with no link of its own (or just '#') still comes forward instead of jumping.
        if (k !== i && (!sideTapOpens || !it.href || it.href === '#')) { e.preventDefault(); goTo(k, true); }
        // A side card that opens its link also becomes the front card first, so anything that follows
        // the deck (detail panels, onChange) shows that card, and Back returns to it.
        // A Ctrl/Cmd/Shift-click opens the link elsewhere, so this page's deck stays put.
        // Saved on every plain click, so a photo hover already slid forward is remembered too.
        else if (!(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button)) { try { sessionStorage.setItem(key, k); } catch (_) {} if (k !== i) goTo(k, true); }
      });

      if (hoverPeek && n > 1) {
        a.addEventListener('pointerenter', e => {
          if (destroyed || e.pointerType !== 'mouse' || isDragging() || performance.now() < hoverBlockedUntil) return;
          if (k === i || meta.hidden) return;
          clearTimeout(hoverTimer);
          hoverTimer = setTimeout(() => {
            if (!destroyed && !isDragging() && performance.now() >= hoverBlockedUntil && k !== i && !meta.hidden) {
              goTo(k, false);
            }
          }, 85);
        });
        a.addEventListener('pointerleave', () => { clearTimeout(hoverTimer); });
      }

      stage.appendChild(a);
      return a;
    });

    const live = document.createElement('div');
    live.setAttribute('aria-live', 'polite');
    live.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)';
    root.appendChild(live);

    const navBtns = [];
    const mkNav = (cls, label, stepDir) => {
      const b = document.createElement('button');
      b.className = 'dd-nav ' + cls;
      b.type = 'button';
      b.setAttribute('aria-label', label);
      b.textContent = cls === 'dd-prev' ? '\u2039' : '\u203a';
      b.onclick = () => { blockHover(420); stepBy(stepDir); };
      force(b, Object.assign({}, BTN, {
        position: 'absolute', top: '50%', transform: 'translateY(-50%)',
        width: '44px', height: '44px', padding: '0', 'border-radius': '50%',
        border: '1px solid rgba(255,255,255,.22)', background: 'rgba(32,33,36,.52)', color: '#fff',
        'box-shadow': '0 2px 10px rgba(0,0,0,.22)', transition: 'background-color .16s ease',
        'font-size': '24px', 'z-index': '120', display: 'flex', 'align-items': 'center', 'justify-content': 'center'
      }, cls === 'dd-prev' ? { left: '10px' } : { right: '10px' }));
      const tone = on => b.style.setProperty('background', on ? 'rgba(32,33,36,.82)' : 'rgba(32,33,36,.52)', 'important');
      b.addEventListener('pointerenter', () => { clearTimeout(hoverTimer); tone(true); });
      b.addEventListener('pointerleave', () => tone(b === document.activeElement));
      b.addEventListener('focus', () => tone(true));
      b.addEventListener('blur', () => tone(false));
      root.appendChild(b);
      navBtns.push(b);
    };
    mkNav('dd-prev', 'Previous', -1);
    mkNav('dd-next', 'Next', 1);

    const dots = document.createElement('div');
    dots.className = 'dd-dots';
    const dotBtns = items.map((it, k) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-label', 'Show ' + it.title);
      b.onclick = () => { blockHover(420); goTo(k, true); };
      force(b, Object.assign({}, BTN, {
        width: '8px', height: '8px', padding: '0', border: '0',
        'border-radius': '999px', background: '#c4c7c5', 'box-shadow': 'none',
        transition: 'width .28s cubic-bezier(0.19,1,0.22,1), background-color .22s ease'
      }));
      dots.appendChild(b);
      return b;
    });
    root.after(dots);
    if (n < 2) {
      navBtns.forEach(b => b.remove());
      dots.style.setProperty('display', 'none', 'important');
    }

    // Cached layout metrics (never read during pointermove / rAF!)
    let stageW = 900, cardW = 360, narrow = false;
    function measure() {
      stageW = root.clientWidth || innerWidth || 900;
      cardW = (cards[0] && cards[0].offsetWidth) || Math.min(420, stageW * 0.66);
      narrow = innerWidth <= 640;
      if (n > 1) {
        for (let j = 0; j < navBtns.length; j++) {
          navBtns[j].style.setProperty('display', narrow ? 'none' : 'flex', 'important');
        }
      }
    }

    // Continuous physics state
    let pos = i;            // unwrapped floating-point card position
    let wheelTimer = 0;
    let wheelStart = null;  // v3.1: card the current trackpad gesture began on (reset by arrows, dots and taps)
    let targetPos = i;      // spring destination (integer)
    let vel = 0;            // velocity in cards/second
    let spring = null;      // { x0, v0, target, w, t0 }
    let rafId = 0;
    let lastSyncedIdx = -1;
    let committedIdx = i;
    let hoverTimer = 0;
    let hoverBlockedUntil = 0;
    let suppressClick = false;

    function blockHover(ms) {
      clearTimeout(hoverTimer);
      hoverBlockedUntil = Math.max(hoverBlockedUntil, performance.now() + ms);
    }

    // Pure GPU compositor frame render — ZERO layout reads, ZERO dot/ARIA mutations.
    function renderFrame(p) {
      const halfCard = cardW * 0.5;
      const visibleLimit = n >= 5 ? 2.48 : Math.max(1.15, n * 0.5);
      for (let k = 0; k < n; k++) {
        const m = cardEls[k];
        let d = mod(k - p, n);
        if (d > n * 0.5) d -= n;
        const a = Math.abs(d);

        // Compute visibility opacity (keeps all 5 fan cards solid; fades cleanly before wrap seam).
        let op = 1;
        if (n >= 5) {
          if (a > 2.05) op = clamp(1 - (a - 2.05) / 0.42, 0, 1);
          if (n === 5 && a > 2.15) op = Math.min(op, clamp((2.5 - a) / 0.35, 0, 1));
        } else if (n === 4) {
          if (a > 1.55) op = clamp(1 - (a - 1.55) / 0.40, 0, 1);
        } else if (n === 3) {
          if (a > 1.08) op = clamp(1 - (a - 1.08) / 0.38, 0, 1);
        } else if (n === 2) {
          op = 1;
        }

        if (op <= 0.004 || a > visibleLimit + 0.1) {
          if (!m.hidden) {
            m.el.style.opacity = '0';
            m.el.style.pointerEvents = 'none';
            m.el.style.zIndex = '1';
            m.lastZ = 1;
            m.lastPe = 'none';
            m.hidden = true;
          }
          continue;
        }

        m.hidden = false;
        const scale = sampleCurve(SCALES, a);
        const shift = shiftFor(a, cardW, stageW, n);
        const tx = (d < 0 ? -shift : shift) - halfCard;
        const z = Math.round(100 - a * 18);
        const dimOp = sampleCurve(DIMS, a);
        const front = clamp(1 - a * 1.45, 0, 1);

        // Single GPU-composited transform (pixel-based translate3d + scale3d, zero calc()).
        m.el.style.transform =
          'translate3d(' + tx.toFixed(2) + 'px, -50%, 0) scale3d(' + scale.toFixed(4) + ',' + scale.toFixed(4) + ',1)';
        m.el.style.opacity = op.toFixed(3);
        if (m.lastZ !== z) { m.el.style.zIndex = String(z); m.lastZ = z; }
        const pe = op < 0.45 ? 'none' : '';
        if (m.lastPe !== pe) { m.el.style.pointerEvents = pe; m.lastPe = pe; }

        m.dim.style.opacity = dimOp.toFixed(3);
        m.scrim.style.opacity = (0.20 + front * 0.80).toFixed(3);
        m.text.style.opacity = front.toFixed(3);
        m.text.style.transform = 'translate3d(0,' + ((1 - front) * 10).toFixed(2) + 'px,0)';
        if (m.badge) m.badge.style.opacity = front.toFixed(3);
      }
    }

    // Update ARIA, dots, active class, storage and callbacks ONLY when active index changes.
    function syncMeta(idx, commit) {
      if (idx !== lastSyncedIdx) {
        lastSyncedIdx = idx;
        // Keyboard focus follows the front card. Dropping it (blur) sent the next arrow key to the page, so keys worked once.
        const hadFocus = cards.indexOf(document.activeElement) > -1;
        for (let k = 0; k < n; k++) {
          const isAct = k === idx;
          cards[k].classList.toggle('dd-active', isAct);
          cards[k].tabIndex = isAct ? 0 : -1;
          let d = mod(k - idx, n);
          if (d > n * 0.5) d -= n;
          cards[k].setAttribute('aria-hidden', Math.abs(d) > 2.05 ? 'true' : 'false');
          if (n > 1) {
            dotBtns[k].setAttribute('aria-current', isAct ? 'true' : 'false');
            force(dotBtns[k], {
              width: isAct ? '24px' : '8px',
              background: isAct ? '#0b57d0' : '#c4c7c5'
            });
          }
        }
        if (hadFocus && document.activeElement !== cards[idx]) cards[idx].focus({ preventScroll: true });
      }
      if (commit && idx !== committedIdx) {
        committedIdx = idx;
        try { sessionStorage.setItem(key, idx); } catch (_) {}
        live.textContent = items[idx].title + ', ' + (idx + 1) + ' of ' + n;
        if (opt.onChange) opt.onChange(idx, items[idx]);
        root.dispatchEvent(new CustomEvent('dd:change', { detail: { index: idx, item: items[idx] } }));
      }
    }

    function scheduleTick() {
      if (!rafId) rafId = requestAnimationFrame(tick);
    }

    function tick(now) {
      rafId = 0;
      if (dragState && dragState.moved) {
        pos = dragState.pos;
        renderFrame(pos);
        const nearest = mod(Math.round(pos), n);
        if (nearest !== i) { i = nearest; syncMeta(i, false); }
        return;
      }
      if (!spring) return;
      const t = Math.max(0, (now - spring.t0) * 0.001);
      const w = spring.w;
      const e = Math.exp(-w * t);
      const x = (spring.x0 + (spring.v0 + w * spring.x0) * t) * e;
      const v = (spring.v0 - w * (spring.v0 + w * spring.x0) * t) * e;
      pos = spring.target + x;
      vel = v;
      if (Math.abs(x) < 0.0007 && Math.abs(v) < 0.008) {
        pos = mod(Math.round(spring.target), n);
        targetPos = pos;
        vel = 0;
        spring = null;
        renderFrame(pos);
        if (i !== pos) i = pos;
        syncMeta(i, false);
        return;
      }
      renderFrame(pos);
      scheduleTick();
    }

    function launchSpring(destPos, initVel, omega) {
      targetPos = Math.round(destPos);
      const destIdx = mod(targetPos, n);
      i = destIdx;
      if (reduced()) {
        spring = null;
        pos = destIdx;
        targetPos = destIdx;
        vel = 0;
        renderFrame(pos);
        syncMeta(i, true);
        return;
      }
      spring = {
        x0: pos - targetPos,
        v0: clamp(initVel, -18, 18),
        target: targetPos,
        w: omega || 9.0,
        t0: performance.now()
      };
      syncMeta(i, true);
      scheduleTick();
    }

    function goTo(m, fast) {
      if (n < 2) return;
      clearTimeout(wheelTimer); wheelStart = null;
      const destIdx = mod(Math.round(m), n);
      const delta = shortestDelta(pos, destIdx, n);
      if (Math.abs(delta) < 0.001 && !spring) {
        pos = destIdx;
        renderFrame(pos);
        return;
      }
      // Keep current glide velocity for seamless mid-flight retargeting.
      launchSpring(pos + delta, vel, fast ? SPEED.fast : SPEED.glide);
    }

    function stepBy(deltaStep) {
      if (n < 2) return;
      clearTimeout(wheelTimer); wheelStart = null;
      const base = spring ? targetPos : Math.round(pos);
      launchSpring(base + deltaStep, vel, SPEED.step);
    }

    // Pointer swipe / drag (touch + mouse) with rolling velocity estimator and zero-jank rAF coalescing.
    let destroyed = false;
    let dragState = null;
    const isDragging = () => !!(dragState && dragState.moved);
    // v3.1: when a press interrupts a trackpad swipe and no drag follows, still settle on a photo.
    const settleIfBetween = () => { if (!destroyed && !spring && Math.abs(pos - Math.round(pos)) > 0.001) launchSpring(Math.round(pos), 0, SPEED.release); };

    const onDragStart = e => e.preventDefault();
    const onPointerDown = e => {
      if (destroyed || n < 2 || !e.isPrimary || e.target.closest('.dd-nav') || e.button > 0) return;
      clearTimeout(wheelTimer); wheelStart = null; // v3.1: a touch/mouse swipe ends any trackpad gesture
      clearTimeout(hoverTimer);
      const dragStep = Math.max(115, cardW * (narrow ? 0.56 : 0.50));
      dragState = {
        id: e.pointerId,
        type: e.pointerType,
        x0: e.clientX,
        y0: e.clientY,
        startPos: pos,
        pos: pos,
        step: dragStep,
        moved: false,
        samples: [{ x: e.clientX, t: e.timeStamp }]
      };
    };
    const onPointerMove = e => {
      if (destroyed || !dragState || !e.isPrimary || e.pointerId !== dragState.id) return;
      if (e.pointerType === 'mouse' && !e.buttons) { finishDrag(null, true); return; }
      const dx = e.clientX - dragState.x0;
      const dy = e.clientY - dragState.y0;
      if (!dragState.moved) {
        if (Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy) * 1.05) {
          dragState.moved = true;
          dragState.startPos = pos;
          dragState.x0 = e.clientX;
          spring = null;
          vel = 0;
          root.classList.add('dd-dragging');
          try { root.setPointerCapture(e.pointerId); } catch (_) {}
        } else if (Math.abs(dy) > 10) {
          dragState = null;
          settleIfBetween();
          return;
        } else {
          return;
        }
      }
      const now = e.timeStamp;
      const moveDx = e.clientX - dragState.x0;
      // v3.1: a drag can travel at most one photo either way, so release never springs backward.
      dragState.pos = clamp(dragState.startPos - moveDx / dragState.step, dragState.startPos - 1, dragState.startPos + 1);
      dragState.samples.push({ x: e.clientX, t: now });
      while (dragState.samples.length > 6 || (dragState.samples.length > 2 && now - dragState.samples[0].t > 100)) {
        dragState.samples.shift();
      }
      scheduleTick();
    };

    root.addEventListener('dragstart', onDragStart);
    root.addEventListener('pointerdown', onPointerDown);
    root.addEventListener('pointermove', onPointerMove);

    function finishDrag(e, cancel) {
      if (!dragState) return;
      const ds = dragState;
      dragState = null;
      root.classList.remove('dd-dragging');
      if (destroyed) return;
      if (!ds.moved) { // v3.1: a tap that cut short a trackpad swipe still settles on a photo
        settleIfBetween();
        return;
      }

      pos = ds.pos;
      suppressClick = true;
      blockHover(420);
      setTimeout(() => { suppressClick = false; }, 60);

      // Compute release velocity in cards/sec from recent samples.
      const s = ds.samples;
      const lastS = s[s.length - 1];
      const firstS = s[0];
      const endTime = e ? e.timeStamp : lastS.t;
      const heldStill = (endTime - lastS.t) > 95;
      let releaseVel = 0;
      if (!cancel && !heldStill && lastS.t > firstS.t) {
        const pxPerSec = ((lastS.x - firstS.x) / (lastS.t - firstS.t)) * 1000;
        releaseVel = -pxPerSec / ds.step; // negative dx (swipe left) = positive card velocity
      }

      if (cancel) {
        launchSpring(Math.round(ds.startPos), 0, SPEED.cancel);
        return;
      }

      // Momentum projection: smooth 1-card glide on normal swipes, up to 2-3 cards on an aggressive flick.
      const dist = pos - ds.startPos;
      const startRounded = Math.round(ds.startPos);
      const maxJump = 1; // v3.1: one swipe moves one photo
      const momentum = clamp(releaseVel * 0.06, -0.6, 0.6);
      let dest = clamp(Math.round(pos + momentum), startRounded - maxJump, startRounded + maxJump);
      const enough = Math.min(0.28, 70 / ds.step); // v3.2: about 70px is a swipe, however big the photo
      if (dest === startRounded && (Math.abs(releaseVel) > 0.65 || Math.abs(dist) > enough)) {
        dest = startRounded + ((Math.abs(dist) > enough ? dist : releaseVel) > 0 ? 1 : -1);
      }
      launchSpring(dest, clamp(releaseVel, -2.5, 2.5), SPEED.release);
    }

    const onPointerUp = e => { if (e.isPrimary) finishDrag(e, false); };
    const onPointerCancel = e => { if (e.isPrimary) finishDrag(null, true); };
    root.addEventListener('pointerup', onPointerUp);
    root.addEventListener('pointercancel', onPointerCancel);

    // Laptop trackpad horizontal two-finger swipe support.
    let wheelVel = 0;
    let lastWheelT = 0;
    const onWheel = e => {
      if (destroyed || dragState || n < 2 || Math.abs(e.deltaX) <= Math.abs(e.deltaY) * 1.15 || Math.abs(e.deltaX) < 1.5) return;
      e.preventDefault();
      blockHover(450);
      if (wheelStart === null) wheelStart = Math.round(pos);
      spring = null;
      const step = Math.max(260, Math.min(460, cardW * 1.1)); // v3.2: a bigger photo needs no longer trackpad swipe
      const deltaCards = clamp(e.deltaX / step, -0.22, 0.22);
      pos = clamp(pos + deltaCards, wheelStart - 1, wheelStart + 1);
      const now = performance.now();
      const dt = Math.max(8, now - lastWheelT);
      wheelVel = clamp((deltaCards / dt) * 1000, -10, 10);
      lastWheelT = now;
      renderFrame(pos);
      const nearest = mod(Math.round(pos), n);
      if (nearest !== i) { i = nearest; syncMeta(i, false); }
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => {
        if (destroyed) return;
        const dest = clamp(Math.round(pos + clamp(wheelVel * 0.05, -0.6, 0.6)), wheelStart - 1, wheelStart + 1);
        wheelStart = null;
        launchSpring(dest, clamp(wheelVel * 0.3, -2.5, 2.5), SPEED.release);
        wheelVel = 0;
      }, 85);
    };
    root.addEventListener('wheel', onWheel, { passive: false });

    // Keyboard navigation (preserves all v2.3 guardrails).
    const onKeyDown = e => {
      if (destroyed || n < 2 || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return;
      e.preventDefault();
      if (!isDragging()) { blockHover(420); stepBy(e.key === 'ArrowRight' ? 1 : -1); }
    };
    root.addEventListener('keydown', onKeyDown);

    const keyEntry = { root, dots, step: d => { if (!destroyed && !isDragging()) { blockHover(420); stepBy(d); } } };
    if (opt.pageKeys && n > 1) {
      for (let k = keyDecks.length - 1; k >= 0; k--) {
        if (keyDecks[k].root === root || !keyDecks[k].root.isConnected) keyDecks.splice(k, 1);
      }
      if (!keyDecks.length) document.addEventListener('keydown', onPageKey);
      keyDecks.push(keyEntry);
    }

    const onResize = () => { if (!destroyed) { sizeDeck(); measure(); renderFrame(pos); } };
    let ro = null;
    if (typeof ResizeObserver === 'function') {
      ro = new ResizeObserver(onResize);
      ro.observe(root);
    }
    addEventListener('resize', onResize, { passive: true });

    measure();
    renderFrame(pos);
    syncMeta(i, false);
    if (opt.onChange) opt.onChange(i, items[i]);

    return {
      go(m) { if (destroyed) return; blockHover(350); goTo(m, true); },
      destroy() {
        if (destroyed) return;
        destroyed = true;
        spring = null;
        dragState = null;
        cancelAnimationFrame(rafId);
        rafId = 0;
        clearTimeout(hoverTimer);
        clearTimeout(wheelTimer);
        root.classList.remove('dd-dragging');
        root.removeEventListener('dragstart', onDragStart);
        root.removeEventListener('pointerdown', onPointerDown);
        root.removeEventListener('pointermove', onPointerMove);
        root.removeEventListener('pointerup', onPointerUp);
        root.removeEventListener('pointercancel', onPointerCancel);
        root.removeEventListener('wheel', onWheel);
        root.removeEventListener('keydown', onKeyDown);
        if (ro) ro.disconnect();
        removeEventListener('resize', onResize);
        const idx = keyDecks.indexOf(keyEntry);
        if (idx >= 0) keyDecks.splice(idx, 1);
        if (!keyDecks.length) document.removeEventListener('keydown', onPageKey);
        stage.remove();
        live.remove();
        navBtns.forEach(b => b.remove());
        dots.remove();
      },
      get index() { return i; }
    };
  }

  window.DimauDeck = { mount };
})();
