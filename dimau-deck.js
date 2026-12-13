/* Dimau Discover deck v1 (13 Dec 2026, Donovan's approved design): one big centre photo with smaller photos overlapping behind it on each side.
   Swipe, drag, arrow keys or tap a side card to bring it forward; tap the centre card to open it.
   Usage: <div class="dd" data-dd-key="home"></div>  DimauDeck.mount(el, items, {onChange})
   items: [{title, src, alt, href}]. The position survives going back (sessionStorage per page and key). */
(function () {
  const css = `
.dd{position:relative;user-select:none;-webkit-user-select:none;touch-action:pan-y;outline:none;
  --w:min(470px,62vw);height:calc(var(--w) * var(--ar,0.75) + 64px);margin:0 auto;overflow:hidden}
.dd-card{position:absolute;left:50%;top:50%;width:var(--w);aspect-ratio:1/var(--ar,0.75);border-radius:8px;overflow:hidden;
  transform:translate(-50%,-50%);transition:transform .45s cubic-bezier(.2,.7,.2,1),filter .45s,opacity .45s;
  box-shadow:0 10px 30px rgba(0,0,0,.22);background:#ddd;cursor:pointer;-webkit-tap-highlight-color:transparent}
.dd-card img{width:100%;height:100%;object-fit:cover;display:block;pointer-events:none}
.dd-card::after{content:"";position:absolute;inset:45% 0 0 0;background:linear-gradient(transparent,rgba(0,0,0,.72))}
.dd-card .dd-t{position:absolute;left:20px;right:16px;bottom:16px;z-index:1;color:#fff;font-family:inherit;text-shadow:0 1px 3px rgba(0,0,0,.5)}
.dd-card .dd-t b{display:block;font-weight:700;font-size:clamp(16px,2.2vw,22px);line-height:1.2}
.dd-card .dd-t small{display:block;font-size:clamp(12px,1.4vw,14px);opacity:.92;margin-top:2px}
.dd-card:focus-visible{outline:3px solid #1a73e8;outline-offset:3px}
.dd:focus{outline:none}.dd:focus-visible{outline:2px solid #1a73e8;outline-offset:4px;border-radius:10px}
.dd-nav{position:absolute;top:50%;transform:translateY(-50%);z-index:50;width:44px;height:44px;border-radius:50%;border:0;
  background:rgba(255,255,255,.92);box-shadow:0 2px 8px rgba(0,0,0,.25);font-size:22px;cursor:pointer}
.dd-prev{left:8px}.dd-next{right:8px}
.dd-dots{display:flex;gap:8px;justify-content:center;margin-top:12px}
.dd-dots button{width:9px;height:9px;padding:0;border-radius:50%;border:0;background:#c4c4c4;cursor:pointer}
.dd-dots button[aria-current=true]{background:#1a73e8;width:22px;border-radius:5px}
@media (max-width:640px){.dd{--w:64vw}.dd-nav{display:none}}
@media (prefers-reduced-motion:reduce){.dd-card{transition:none}}`;
  if (!document.getElementById('dd-style')) { const s = document.createElement('style'); s.id = 'dd-style'; s.textContent = css; document.head.appendChild(s); }

  function force(n, props) { Object.keys(props).forEach(k => n.style.setProperty(k, props[k], 'important')); return n; }
  const BTN = { 'min-height': '0', 'min-width': '0', margin: '0', 'box-sizing': 'border-box', 'line-height': '1', 'text-transform': 'none', 'letter-spacing': '0' };
  function mount(root, items, opt = {}) {
    const key = 'dd:' + location.pathname + ':' + (root.dataset.ddKey || '');
    let i = Math.min(+sessionStorage.getItem(key) || 0, items.length - 1);
    if (opt.ratio) root.style.setProperty('--ar', opt.ratio);
    root.setAttribute('role', 'region'); root.setAttribute('aria-roledescription', 'carousel'); root.tabIndex = 0;
    root.setAttribute('aria-label', opt.label || 'Discover');
    const cards = items.map((it, k) => {
      const a = document.createElement('a'); a.className = 'dd-card'; a.href = it.href || '#';
      a.setAttribute('aria-label', it.title + ' (' + (k + 1) + ' of ' + items.length + ')');
      a.innerHTML = '<img alt="" loading="' + (k < 3 ? 'eager' : 'lazy') + '" decoding="async" draggable="false"><span class="dd-t"><b></b><small></small></span>';
      a.querySelector('img').src = it.src; a.querySelector('img').alt = it.alt || ''; a.querySelector('b').textContent = it.title; if (it.sub) a.querySelector('small').textContent = it.sub; else a.querySelector('small').remove(); if (it.track) a.dataset.track = it.track;
      a.addEventListener('click', e => { if (moved || k !== i) { e.preventDefault(); if (!moved) go(k); } });
      root.appendChild(a); return a;
    });
    const live = document.createElement('div'); live.setAttribute('aria-live', 'polite'); live.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)';
    root.appendChild(live);
    const mk = (c, t, f) => { const b = document.createElement('button'); b.className = 'dd-nav ' + c; b.type = 'button'; b.setAttribute('aria-label', t); b.textContent = c === 'dd-prev' ? '‹' : '›'; b.onclick = f; force(b, Object.assign({}, BTN, { position: 'absolute', top: '50%', transform: 'translateY(-50%)', width: '44px', height: '44px', padding: '0', 'border-radius': '50%', border: '0', background: 'rgba(255,255,255,.94)', color: '#202124', 'box-shadow': '0 2px 8px rgba(0,0,0,.25)', 'font-size': '24px', 'z-index': '50' }, c === 'dd-prev' ? { left: '8px' } : { right: '8px' })); root.appendChild(b); };
    mk('dd-prev', 'Previous', () => go(i - 1)); mk('dd-next', 'Next', () => go(i + 1));
    const dots = document.createElement('div'); dots.className = 'dd-dots';
    items.forEach((it, k) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', 'Show ' + it.title); b.onclick = () => go(k); force(b, Object.assign({}, BTN, { width: '9px', height: '9px', padding: '0', border: '0', 'border-radius': '5px', background: '#c4c4c4', 'box-shadow': 'none', transition: 'width .3s' })); dots.appendChild(b); });
    root.after(dots);

    function layout() {
      const narrow = innerWidth <= 640;
      cards.forEach((c, k) => {
        const n = cards.length; let d = ((k - i) % n + n) % n; if (d > n / 2) d -= n; const a = Math.abs(d);
        const scale = a === 0 ? 1 : a === 1 ? 0.8 : 0.66;
        const shift = d === 0 ? 0 : Math.sign(d) * (a === 1 ? (narrow ? 40 : 62) : (narrow ? 70 : 100));
        c.style.transform = `translate(calc(-50% + ${shift}%), -50%) scale(${scale})`;
        c.style.zIndex = 30 - a; c.style.opacity = a > 2 || (narrow && a > 1) ? 0 : 1; c.style.pointerEvents = a > 2 ? 'none' : '';
        c.style.filter = a === 0 ? 'none' : 'brightness(.82)';
        c.tabIndex = a === 0 ? 0 : -1; c.setAttribute('aria-hidden', a > 2 ? 'true' : 'false');
      });
      [...dots.children].forEach((b, k) => { b.setAttribute('aria-current', k === i); force(b, { width: k === i ? '22px' : '9px', background: k === i ? '#1a73e8' : '#c4c4c4' }); });
      if (narrow) root.querySelectorAll('.dd-nav').forEach(n => n.style.setProperty('display', 'none', 'important')); else root.querySelectorAll('.dd-nav').forEach(n => n.style.setProperty('display', 'block', 'important'));
    }
    function go(n) {
      n = ((n % items.length) + items.length) % items.length; if (n === i) return layout();
      i = n; sessionStorage.setItem(key, i); layout(); live.textContent = items[i].title + ', ' + (i + 1) + ' of ' + items.length;
      opt.onChange && opt.onChange(i, items[i]); root.dispatchEvent(new CustomEvent('dd:change', { detail: { index: i, item: items[i] } }));
    }
    // swipe / drag
    let x0 = null, y0 = 0, moved = false;
    root.addEventListener('dragstart', e => e.preventDefault());
    root.addEventListener('pointerdown', e => { if (e.target.closest('.dd-nav') || e.button > 0) return; x0 = e.clientX; y0 = e.clientY; moved = false; });
    root.addEventListener('pointermove', e => { if (x0 !== null && !moved && Math.abs(e.clientX - x0) > 10 && Math.abs(e.clientX - x0) > Math.abs(e.clientY - y0)) { moved = true; try { root.setPointerCapture(e.pointerId); } catch (_) {} } });
    root.addEventListener('pointerup', e => { if (x0 === null) return; const dx = e.clientX - x0; x0 = null; if (moved && Math.abs(dx) > 40) go(i + (dx < 0 ? 1 : -1)); setTimeout(() => moved = false, 0); });
    root.addEventListener('pointercancel', () => { x0 = null; });
    root.addEventListener('keydown', e => { if (e.key === 'ArrowRight') { go(i + 1); e.preventDefault(); } if (e.key === 'ArrowLeft') { go(i - 1); e.preventDefault(); } });
    addEventListener('resize', layout);
    layout(); opt.onChange && opt.onChange(i, items[i]);
    return { go, get index() { return i; } };
  }
  window.DimauDeck = { mount };
})();
