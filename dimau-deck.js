/* Dimau Discover deck v2 (14 Dec 2026; v1 13 Dec 2026, the owner's approved design): one big centre photo with smaller photos overlapping behind it on each side.
   v2: the photos follow your finger (or mouse) while you drag and settle on the nearest one, a quick flick moves one on;
   words show on the front photo only (they fade in as it reaches the middle) over a stronger dark shade; optional pills on
   the front photo (item.badge top left, item.cta bottom right); the left and right edges fade out; optional page-wide
   arrow keys (opt.pageKeys) while the deck is on screen and nobody is typing (with two such decks, the one nearest the middle moves).
   v2.1 (14 Dec 2026): an empty list leaves the box alone; reduced motion also stops the shade fade.
   v2.2 (14 Dec 2026): the side arrows are dark glass instead of white circles, so they sit quietly over the side photos (a little darker on hover or focus).
   v2.3 (14 Dec 2026): arrow keys are left alone inside sideways-scrolling areas and while a pop-up is open, with Alt/Ctrl/Cmd held
   (Alt+Left is the browser's Back), and during a drag; a deck whose dots have focus gets the keys; a one-photo deck hides its
   arrows and dots and takes no keys; decks taken off the page drop out of the page-key list.
   Swipe, drag, arrow keys, dots or tap a side card to bring it forward; tap the centre card to open it.
   Usage: <div class="dd" data-dd-key="home"></div>  DimauDeck.mount(el, items, {onChange, ratio, label, pageKeys})
   items: [{title, sub, src, alt, href, track, badge, cta}]. The position survives going back (sessionStorage per page and key). */
(function () {
  const css = `
.dd{position:relative;user-select:none;-webkit-user-select:none;touch-action:pan-y;outline:none;
  --w:min(470px,62vw);height:calc(var(--w) * var(--ar,0.75) + 64px);margin:0 auto;overflow:hidden}
.dd-stage{position:absolute;inset:0;
  -webkit-mask-image:linear-gradient(90deg,transparent 0,#000 9%,#000 91%,transparent 100%);mask-image:linear-gradient(90deg,transparent 0,#000 9%,#000 91%,transparent 100%)}
.dd-card{position:absolute;left:50%;top:50%;width:var(--w);aspect-ratio:1/var(--ar,0.75);border-radius:16px;overflow:hidden;--front:0;
  transform:translate(-50%,-50%);transition:transform .45s cubic-bezier(.2,.7,.2,1),filter .45s,opacity .45s;
  box-shadow:0 10px 30px rgba(0,0,0,.22);background:#ddd;cursor:pointer;-webkit-tap-highlight-color:transparent;will-change:transform}
.dd.dd-dragging .dd-card,.dd.dd-dragging .dd-card .dd-t,.dd.dd-dragging .dd-card .dd-badge,.dd.dd-dragging .dd-card::after{transition:none}
.dd.dd-dragging{cursor:grabbing}
.dd-card img{width:100%;height:100%;object-fit:cover;display:block;pointer-events:none;-webkit-user-drag:none}
.dd-card::after{content:"";position:absolute;inset:0;pointer-events:none;opacity:calc(.25 + var(--front) * .75);transition:opacity .3s;
  background:linear-gradient(to top,rgba(0,0,0,.82) 0%,rgba(0,0,0,.25) 45%,transparent 70%)}
.dd-card .dd-t{position:absolute;left:20px;right:16px;bottom:16px;z-index:1;color:#fff;font-family:inherit;text-shadow:0 1px 3px rgba(0,0,0,.5);
  display:flex;align-items:flex-end;gap:12px;opacity:var(--front);transform:translateY(calc((1 - var(--front)) * 8px));transition:opacity .3s,transform .3s}
.dd-card .dd-tx{flex:1;min-width:0}
.dd-card .dd-t b{display:block;font-weight:700;font-size:clamp(16px,2.2vw,22px);line-height:1.2}
.dd-card .dd-t small{display:block;font-size:clamp(12px,1.4vw,14px);opacity:.92;margin-top:2px}
.dd-card .dd-cta{flex:none;display:inline-flex;align-items:center;gap:4px;padding:7px 14px;border-radius:999px;background:rgba(255,255,255,.94);color:#111;
  font-size:13px;font-weight:700;line-height:1.1;text-shadow:none;white-space:nowrap}
.dd-card .dd-badge{position:absolute;left:14px;top:14px;z-index:1;padding:5px 11px;border-radius:999px;font-size:12px;font-weight:700;line-height:1.2;color:#fff;
  background:rgba(15,23,42,.55);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,.35);
  opacity:var(--front);transition:opacity .3s;max-width:calc(100% - 28px);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dd-card:focus-visible{outline:3px solid #1a73e8;outline-offset:3px}
.dd:focus{outline:none}.dd:focus-visible{outline:2px solid #1a73e8;outline-offset:4px;border-radius:10px}
.dd-nav{position:absolute;top:50%;transform:translateY(-50%);z-index:50;width:44px;height:44px;border-radius:50%;border:0;
  background:rgba(12,16,22,.55);color:#fff;border:1px solid rgba(255,255,255,.22);box-shadow:0 4px 16px rgba(0,0,0,.28);
  -webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);font-size:22px;cursor:pointer}
.dd-prev{left:8px}.dd-next{right:8px}
.dd-dots{display:flex;gap:8px;justify-content:center;margin-top:12px}
.dd-dots button{width:9px;height:9px;padding:0;border-radius:50%;border:0;background:#c4c4c4;cursor:pointer}
.dd-dots button[aria-current=true]{background:#1a73e8;width:22px;border-radius:5px}
@media (max-width:640px){.dd{--w:78vw}.dd-nav{display:none}.dd-card .dd-cta{padding:6px 11px;font-size:12px}
  .dd-card .dd-t{left:14px;right:12px;bottom:12px;gap:8px}.dd-card .dd-badge{left:10px;top:10px;font-size:11px;padding:4px 9px}
  .dd-card .dd-t small{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
  .dd-stage{-webkit-mask-image:linear-gradient(90deg,transparent 0,#000 6%,#000 94%,transparent 100%);mask-image:linear-gradient(90deg,transparent 0,#000 6%,#000 94%,transparent 100%)}}
@media (prefers-reduced-motion:reduce){.dd-card,.dd-card .dd-t,.dd-card .dd-badge,.dd-card::after{transition:none}}`;
  if (!document.getElementById('dd-style')) { const s = document.createElement('style'); s.id = 'dd-style'; s.textContent = css; document.head.appendChild(s); }

  function force(n, props) { Object.keys(props).forEach(k => n.style.setProperty(k, props[k], 'important')); return n; }
  const BTN = { 'min-height': '0', 'min-width': '0', margin: '0', 'box-sizing': 'border-box', 'line-height': '1', 'text-transform': 'none', 'letter-spacing': '0' };
  const lerp = (a, b, t) => a + (b - a) * t;
  // Size, shift and fade for a card that is `a` places from the front (a may be fractional while dragging).
  function pose(a, narrow) {
    const s1 = narrow ? 36 : 62, s2 = narrow ? 62 : 100;
    const scale = a <= 1 ? lerp(1, 0.8, a) : a <= 2 ? lerp(0.8, 0.66, a - 1) : 0.66;
    const shift = a <= 1 ? lerp(0, s1, a) : a <= 2 ? lerp(s1, s2, a - 1) : s2 + (a - 2) * 30;
    const last = narrow ? 1 : 2, opacity = a <= last ? 1 : Math.max(0, 1 - (a - last));
    return { scale, shift, opacity };
  }
  // One page-wide arrow-key listener for every deck that asked for pageKeys: the key moves the deck nearest the middle of the screen.
  const keyDecks = [];
  // A key the page or browser may want: modifiers held, or focus in something that scrolls sideways.
  function sideScroller(t) {
    for (let el = t; el && el.nodeType === 1 && el !== document.body && el !== document.documentElement; el = el.parentElement) {
      const ox = getComputedStyle(el).overflowX; if ((ox === 'auto' || ox === 'scroll') && el.scrollWidth > el.clientWidth + 1) return true;
    }
    return false;
  }
  function popupOpen() {
    for (const el of document.querySelectorAll('dialog[open],[aria-modal="true"],[role=dialog],[role=alertdialog]'))
      if (el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden') return true;
    try { if (document.querySelector(':popover-open')) return true; } catch (_) {}
    return false;
  }
  function onPageKey(e) {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return;
    for (let k = keyDecks.length - 1; k >= 0; k--) if (!keyDecks[k].root.isConnected) keyDecks.splice(k, 1); // deck taken off the page
    if (!keyDecks.length) { document.removeEventListener('keydown', onPageKey); return; }
    const t = e.target; if (t && t.nodeType === 1 && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT|VIDEO|AUDIO|IFRAME)$/.test(t.tagName) || t.closest('[role=slider],[role=tablist],[role=listbox],[role=menu],[role=menubar],[role=radiogroup],[role=radio],[role=combobox],[role=grid],[role=treegrid],[role=tree],[role=spinbutton]'))) return;
    if (popupOpen() || (t && t.nodeType === 1 && (sideScroller(t) || t.closest('.dd')))) return; // keys pressed inside a deck belong to that deck
    let best = t && t.nodeType === 1 ? keyDecks.find(d => d.dots.contains(t)) : null, bestGap = Infinity; // focus on a deck's dots: that deck
    if (!best) keyDecks.forEach(d => {
      if (!d.root.isConnected || !d.root.offsetParent) return;
      const r = d.root.getBoundingClientRect(); if (r.bottom < 80 || r.top > innerHeight - 80) return; // only while the deck is on screen
      const gap = Math.abs((r.top + r.bottom) / 2 - innerHeight / 2); if (gap < bestGap) { bestGap = gap; best = d; }
    });
    if (!best) return;
    best.step(e.key === 'ArrowRight' ? 1 : -1); e.preventDefault();
  }
  function mount(root, items, opt = {}) {
    if (!items || !items.length) return { go() {}, get index() { return 0; } }; // nothing to show: leave the box as it is
    const key = 'dd:' + location.pathname + ':' + (root.dataset.ddKey || '');
    const n = items.length;
    let i = 0; try { i = Math.min(Math.max(0, Math.floor(+sessionStorage.getItem(key) || 0)), n - 1); } catch (_) {}
    if (opt.ratio) root.style.setProperty('--ar', opt.ratio);
    root.setAttribute('role', 'region'); root.setAttribute('aria-roledescription', 'carousel'); root.tabIndex = 0;
    root.setAttribute('aria-label', opt.label || 'Discover');
    const stage = document.createElement('div'); stage.className = 'dd-stage'; root.appendChild(stage);
    const cards = items.map((it, k) => {
      const a = document.createElement('a'); a.className = 'dd-card'; a.href = it.href || '#';
      a.setAttribute('aria-label', it.title + (it.badge ? ', ' + it.badge : '') + ' (' + (k + 1) + ' of ' + n + ')');
      a.innerHTML = '<img alt="" decoding="async" draggable="false"><span class="dd-t"><span class="dd-tx"><b></b><small></small></span></span>';
      const img = a.querySelector('img'), dist = Math.min(Math.abs(k - i), n - Math.abs(k - i));
      img.loading = dist <= 1 ? 'eager' : 'lazy';
      if (k === i) img.setAttribute('fetchpriority', 'high');
      img.src = it.src; img.alt = it.alt || ''; a.querySelector('b').textContent = it.title;
      if (it.sub) a.querySelector('small').textContent = it.sub; else a.querySelector('small').remove();
      if (it.cta) { const c = document.createElement('span'); c.className = 'dd-cta'; c.setAttribute('aria-hidden', 'true'); c.textContent = it.cta; a.querySelector('.dd-t').appendChild(c); }
      if (it.badge) { const b = document.createElement('span'); b.className = 'dd-badge'; b.setAttribute('aria-hidden', 'true'); b.textContent = it.badge; a.appendChild(b); }
      if (it.track) a.dataset.track = it.track;
      a.addEventListener('click', e => { if (moved || k !== i) { e.preventDefault(); if (!moved) go(k); } });
      stage.appendChild(a); return a;
    });
    const live = document.createElement('div'); live.setAttribute('aria-live', 'polite'); live.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)';
    root.appendChild(live);
    const mk = (c, t, f) => { const b = document.createElement('button'); b.className = 'dd-nav ' + c; b.type = 'button'; b.setAttribute('aria-label', t); b.textContent = c === 'dd-prev' ? '‹' : '›'; b.onclick = f; force(b, Object.assign({}, BTN, { position: 'absolute', top: '50%', transform: 'translateY(-50%)', width: '44px', height: '44px', padding: '0', 'border-radius': '50%', border: '1px solid rgba(255,255,255,.22)', background: 'rgba(12,16,22,.55)', color: '#fff', 'box-shadow': '0 4px 16px rgba(0,0,0,.28)', '-webkit-backdrop-filter': 'blur(10px)', 'backdrop-filter': 'blur(10px)', transition: 'background-color .16s', 'font-size': '24px', 'z-index': '50' }, c === 'dd-prev' ? { left: '8px' } : { right: '8px' }));
      const tone = on => b.style.setProperty('background', on ? 'rgba(12,16,22,.8)' : 'rgba(12,16,22,.55)', 'important');
      b.addEventListener('pointerenter', () => tone(true)); b.addEventListener('pointerleave', () => tone(b === document.activeElement)); b.addEventListener('focus', () => tone(true)); b.addEventListener('blur', () => tone(false));
      root.appendChild(b); };
    mk('dd-prev', 'Previous', () => go(i - 1)); mk('dd-next', 'Next', () => go(i + 1));
    const dots = document.createElement('div'); dots.className = 'dd-dots';
    items.forEach((it, k) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', 'Show ' + it.title); b.onclick = () => go(k); force(b, Object.assign({}, BTN, { width: '9px', height: '9px', padding: '0', border: '0', 'border-radius': '5px', background: '#c4c4c4', 'box-shadow': 'none', transition: 'width .3s' })); dots.appendChild(b); });
    root.after(dots);
    if (n < 2) { root.querySelectorAll('.dd-nav').forEach(b => b.remove()); dots.style.setProperty('display', 'none', 'important'); } // one photo: nothing to move to

    // pos = i while resting; i plus a fraction while a finger is dragging.
    function layout(pos = i) {
      const narrow = innerWidth <= 640;
      cards.forEach((c, k) => {
        let d = ((k - pos) % n + n) % n; if (d > n / 2) d -= n; const a = Math.abs(d);
        const p = pose(a, narrow);
        // 3+ photos: fade a photo out as it nears the wrap point, so it never jumps from one side to the other mid-drag.
        if (n >= 3) p.opacity = Math.min(p.opacity, Math.max(0, Math.min(1, (n / 2 - a) * 2)));
        c.style.transform = `translate(calc(-50% + ${(Math.sign(d) * p.shift).toFixed(2)}%), -50%) scale(${p.scale.toFixed(4)})`;
        c.style.zIndex = Math.round(100 - a * 10); c.style.opacity = p.opacity.toFixed(3);
        c.style.pointerEvents = p.opacity < 0.5 ? 'none' : '';
        c.style.filter = 'brightness(' + (1 - Math.min(a, 1) * 0.18).toFixed(3) + ')';
        c.style.setProperty('--front', Math.max(0, 1 - a * 1.6).toFixed(3));
        c.tabIndex = k === i ? 0 : -1; c.setAttribute('aria-hidden', a > 2 ? 'true' : 'false');
      });
      [...dots.children].forEach((b, k) => { b.setAttribute('aria-current', k === i); force(b, { width: k === i ? '22px' : '9px', background: k === i ? '#1a73e8' : '#c4c4c4' }); });
      if (n > 1) root.querySelectorAll('.dd-nav').forEach(nv => nv.style.setProperty('display', narrow ? 'none' : 'block', 'important'));
    }
    function go(m) {
      m = ((m % n) + n) % n; if (m === i) return layout();
      i = m; try { sessionStorage.setItem(key, i); } catch (_) {} layout(); live.textContent = items[i].title + ', ' + (i + 1) + ' of ' + n;
      opt.onChange && opt.onChange(i, items[i]); root.dispatchEvent(new CustomEvent('dd:change', { detail: { index: i, item: items[i] } }));
    }
    // Drag: the photos follow the pointer one-for-one (one step = the gap between the front photo and its neighbour),
    // then settle on the nearest photo. A quick flick (> 0.35 px/ms) moves one on even if the drag was short.
    let x0 = null, y0 = 0, moved = false, step = 1, last = [];
    root.addEventListener('dragstart', e => e.preventDefault());
    root.addEventListener('pointerdown', e => {
      if (cards.length < 2 || !e.isPrimary || e.target.closest('.dd-nav') || e.button > 0) return; // 0-1 photos, or a second finger mid-drag
      x0 = e.clientX; y0 = e.clientY; moved = false; last = [{ x: e.clientX, t: e.timeStamp }];
      step = (cards[0].offsetWidth || 300) * (innerWidth <= 640 ? 0.36 : 0.62);
    });
    root.addEventListener('pointermove', e => {
      if (x0 === null || !e.isPrimary) return;
      if (e.pointerType === 'mouse' && !e.buttons) { release(null, true); return; } // the press ended outside the deck
      const dx = e.clientX - x0;
      if (!moved) {
        if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - y0)) { moved = true; root.classList.add('dd-dragging'); try { root.setPointerCapture(e.pointerId); } catch (_) {} }
        else if (Math.abs(e.clientY - y0) > 12) { x0 = null; return; } // a page scroll, not a swipe
        else return;
      }
      last.push({ x: e.clientX, t: e.timeStamp }); if (last.length > 5) last.shift();
      layout(i - Math.max(-1.4, Math.min(1.4, dx / step)));
    });
    function release(e, cancel) {
      if (x0 === null) return; const dx = (e ? e.clientX : x0) - x0; x0 = null;
      root.classList.remove('dd-dragging');
      if (!moved) return;
      const f = last[0], l = last[last.length - 1], held = e && l && e.timeStamp - l.t > 120; // finger held still before lifting: no flick
      const v = !held && l && f && l.t > f.t ? (l.x - f.x) / (l.t - f.t) : 0;
      let to = i;
      if (!cancel) { const frac = dx / step; if (Math.abs(frac) > 0.35 || Math.abs(v) > 0.35) to = i + ((Math.abs(frac) > 0.35 ? frac : v) < 0 ? 1 : -1); }
      if (to === i) layout(); else go(to);
      setTimeout(() => { moved = false; }, 0);
    }
    root.addEventListener('pointerup', e => { if (e.isPrimary) release(e, false); });
    root.addEventListener('pointercancel', e => { if (e.isPrimary) release(null, true); });
    const dragging = () => x0 !== null && moved;
    root.addEventListener('keydown', e => {
      if (n < 2 || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return;
      e.preventDefault(); if (!dragging()) go(i + (e.key === 'ArrowRight' ? 1 : -1)); // a key mid-drag is ignored: the drag decides
    });
    if (opt.pageKeys && n > 1) {
      for (let k = keyDecks.length - 1; k >= 0; k--) if (keyDecks[k].root === root || !keyDecks[k].root.isConnected) keyDecks.splice(k, 1);
      if (!keyDecks.length) document.addEventListener('keydown', onPageKey);
      keyDecks.push({ root, dots, step: d => { if (!dragging()) go(i + d); } });
    }
    addEventListener('resize', () => layout());
    layout(); opt.onChange && opt.onChange(i, items[i]);
    return { go, get index() { return i; } };
  }
  window.DimauDeck = { mount };
})();
