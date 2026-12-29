/* The Dimau Group logo at the bottom of a page: 28px mark, "Dimau Group", centred. Nothing else goes in it.
   Same look as the shared https://volau.dimau-fintech.com/dimau-consistency.js, for pages that do not load that
   file (it also changes headers and headings) or whose security rules allow only this site's own scripts.
   A page that cannot scroll (a full-screen map or tool) gets the same logo as a small floating badge, centred and
   kept clear of bars fixed to the bottom. The same file is used in every Dimau app: change them all together. */
(function () {
  if (window.__dimauGroupFooter || window.top !== window) return; // never inside another page's frame
  window.__dimauGroupFooter = 1;
  var me = document.currentScript;
  var MARK = 28, LOGO = new URL('dimau-group-logo.png', (me && me.src) || location.href).href, // the logo sits beside this file
      LINK = 'https://dimau-fintech.com/';

  // Set with .style, never style="": strict security policies allow the first and block the second.
  function pin(el, props) { for (var k in props) el.style.setProperty(k, props[k], 'important'); }

  function scrollBox() {
    var vh = window.innerHeight, best = null, area = 0;
    var c = document.querySelectorAll('body > *, body > * > *, body > * > * > *');
    for (var i = 0; i < c.length; i++) {
      var e = c[i]; if (e.tagName === 'SCRIPT' || e.tagName === 'STYLE') continue;
      if (e.scrollHeight <= e.clientHeight + 4 || e.clientHeight < vh * 0.6) continue;
      var oy = getComputedStyle(e).overflowY; if (oy !== 'auto' && oy !== 'scroll') continue;
      var a = e.clientHeight * e.clientWidth; if (a > area) { area = a; best = e; }
    }
    return best;
  }
  function canScroll() {
    var hs = getComputedStyle(document.documentElement).overflowY, bs = getComputedStyle(document.body).overflowY;
    if (hs === 'hidden' || bs === 'hidden') return false;
    return Math.max(document.documentElement.scrollHeight, document.body.scrollHeight) > window.innerHeight + 4;
  }

  // Only a page that cannot scroll at all (a full-screen app) gets the small floating badge; a short
  // ordinary page (privacy, 404) gets the centred footer after its content, as the shared script does.
  function locked() {
    return getComputedStyle(document.documentElement).overflowY === 'hidden' ||
      getComputedStyle(document.body).overflowY === 'hidden';
  }

  function addFooter() {
    var had = document.querySelector('[data-dimau-group-footer], .dimau-group-foot');
    // A page that only became long after loading swaps the floating badge for the footer at the bottom.
    if (had && had.hasAttribute('data-dimau-group-footer') && had.style.position === 'fixed' && (canScroll() || scrollBox() || !locked())) had.remove();
    else if (had) return;
    var f = document.createElement('footer');
    f.className = 'dimau-group-foot dm-keep';
    f.setAttribute('data-dimau-group-footer', '');
    var box = canScroll() ? null : scrollBox();
    var fixed = locked() && !box;
    f.style.cssText = fixed
      ? 'position:fixed;left:0;right:0;margin:0 auto;width:max-content;max-width:calc(100vw - 24px);bottom:12px;z-index:9000;display:inline-flex;align-items:center;min-height:40px;box-sizing:border-box;padding:4px 14px 4px 5px;border-radius:999px;background:rgba(238,248,255,.94);border:1px solid #cfe3f2;box-shadow:0 2px 10px rgba(11,37,64,.12)'
      : 'display:flex;padding:20px 16px 24px;position:sticky;top:100vh;z-index:5;clear:both;grid-column:1/-1;flex:0 0 auto;align-self:stretch;order:9999';
    // A page shorter than the window still ends at the bottom of it.
    if (!fixed && !box && !document.body.style.minHeight) {
      var bs = getComputedStyle(document.body), extra = (parseFloat(bs.marginTop) || 0) + (parseFloat(bs.marginBottom) || 0);
      if (bs.boxSizing !== 'border-box') extra += (parseFloat(bs.paddingTop) || 0) + (parseFloat(bs.paddingBottom) || 0) + (parseFloat(bs.borderTopWidth) || 0) + (parseFloat(bs.borderBottomWidth) || 0);
      document.body.style.minHeight = 'calc(' + ((window.CSS && CSS.supports && CSS.supports('height', '100dvh')) ? '100dvh' : '100vh') + ' - ' + extra + 'px)';
    }
    var a = document.createElement('a');
    a.href = LINK; a.target = '_blank'; a.rel = 'noopener'; a.setAttribute('aria-label', 'Dimau Group');
    pin(a, { display: 'inline-flex', 'align-items': 'center', gap: '8px', 'min-height': fixed ? '32px' : '40px', 'box-sizing': 'border-box', margin: '0',
      width: 'auto', color: '#0b2540', 'text-decoration': 'none', 'text-shadow': 'none', font: '600 14px/1.2 Manrope,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif',
      'letter-spacing': '0', 'text-transform': 'none', 'white-space': 'nowrap' });
    pin(a, fixed ? { padding: '0', background: 'none', border: '0', 'box-shadow': 'none' }
      : { padding: '4px 14px 4px 5px', 'border-radius': '999px', background: 'rgba(238,248,255,.94)', border: '1px solid #cfe3f2', 'box-shadow': '0 2px 10px rgba(11,37,64,.10)' });
    var im = document.createElement('img');
    im.src = LOGO; im.alt = ''; im.width = MARK; im.height = MARK;
    pin(im, { width: MARK + 'px', height: MARK + 'px', 'min-width': MARK + 'px', 'max-width': MARK + 'px', margin: '0', display: 'block', 'object-fit': 'contain',
      background: '#fff', border: '1px solid #cfe3f2', 'border-radius': '8px', padding: '2px', 'box-sizing': 'border-box', 'box-shadow': 'none', outline: '0', filter: 'none', flex: '0 0 ' + MARK + 'px' });
    a.appendChild(im); a.appendChild(document.createTextNode('Dimau Group'));
    f.appendChild(a);
    (box || document.body).appendChild(f);
    lockFooter();
  }

  /* The footer is a <footer>: pin the few properties that decide where it sits, as inline !important,
     so no site stylesheet rule for footers can shrink, hide or shift it (same as the shared script). */
  function lockFooter() {
    var f = document.querySelector('[data-dimau-group-footer]');
    if (!f || f.style.position === 'fixed') return;
    var p = { display: 'flex', opacity: '1', float: 'none', 'max-width': 'none', 'min-width': '0',
      width: '100%', 'box-sizing': 'border-box', margin: '0', 'justify-content': 'center',
      'align-items': 'center', 'text-align': 'center', background: 'transparent', border: '0',
      'border-radius': '0', 'box-shadow': 'none' };
    pin(f, p);
  }

  /* Leave room under the footer for anything fixed to the bottom of the screen, so the logo always shows. */
  var lastClear = 0;
  function clearFloaters(force) {
    var now = Date.now();
    if (!force && now - lastClear < 1500) return;
    lastClear = now;
    var f = document.querySelector('[data-dimau-group-footer]');
    if (!f) return;
    var vh = window.innerHeight, vw = window.innerWidth, cover = 0, seen = [], bars = [];
    var prev = f.style.visibility; f.style.visibility = 'hidden';
    var lr = f.firstChild.getBoundingClientRect(), lx = lr.left, rx = lr.right;
    var xs = [16, 48, vw / 2, vw - 48, vw - 16];
    for (var y = vh - 4; y > vh * 0.55; y -= 10) {
      for (var xi = 0; xi < xs.length; xi++) {
        var stack = document.elementsFromPoint ? document.elementsFromPoint(xs[xi], y) : [];
        for (var k = 0; k < stack.length && k < 6; k++) {
          var n = stack[k];
          while (n && n !== document.body && n !== document.documentElement) {
            if (seen.indexOf(n) < 0) {
              seen.push(n);
              var cs = getComputedStyle(n);
              if (n !== f && (cs.position === 'fixed' || cs.position === 'sticky') && !(parseFloat(cs.opacity) < 0.05)) {
                var r = n.getBoundingClientRect();
                if (r.height >= 4 && r.height < vh * 0.45 && r.right > lx - 8 && r.left < rx + 8) bars.push(r);
              }
            }
            n = n.parentElement;
          }
        }
      }
    }
    f.style.visibility = prev;
    for (var grew = true; grew;) { grew = false; for (var bi = 0; bi < bars.length; bi++) { var br = bars[bi];
      if (br.bottom > vh - cover - 60 && vh - br.top > cover) { cover = vh - br.top; grew = true; } } }
    if (f.style.position === 'fixed') f.style.bottom = (cover ? Math.round(cover + 8) : 12) + 'px';
    else {
      f.style.setProperty('padding-bottom', Math.max(24, Math.round(cover + 16)) + 'px', 'important');
      // Many apps also pad the page for their bottom bar. The footer already leaves that room, so take it back.
      var last = f.parentElement === document.body;
      for (var e = f.nextElementSibling; e && last; e = e.nextElementSibling) {
        var es = getComputedStyle(e);
        if (es.display !== 'none' && es.position !== 'fixed' && es.position !== 'absolute' && e.offsetHeight > 2) last = false;
      }
      f.style.setProperty('margin-bottom', last ? -(parseFloat(getComputedStyle(document.body).paddingBottom) || 0) + 'px' : '0', 'important');
    }
  }

  function run() {
    try { addFooter(); } catch (e) { void e; }
    try { clearFloaters(); } catch (e) { void e; }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
  var n = 0, t = setInterval(function () { run(); if (++n >= 10) clearInterval(t); }, 800);
  // Parts of the page are drawn after loading: re-check shortly after the page changes.
  var pending = 0;
  try {
    new MutationObserver(function () {
      if (pending) return;
      pending = setTimeout(function () { pending = 0; run(); }, 400);
    }).observe(document.body || document.documentElement, { childList: true, subtree: true });
  } catch (e) { void e; }
  // Turning a phone can change a page that scrolls into one that does not: look again once it settles.
  var turning = 0;
  window.addEventListener('resize', function () {
    clearTimeout(turning);
    turning = setTimeout(function () { lastClear = 0; run(); }, 200);
  });
})();
