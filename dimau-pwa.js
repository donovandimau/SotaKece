/* Dimau PWA kit (2026-12-14) — one script, the same bytes in every Dimau app.
   CANONICAL COPY: donovandimau/dimau-account tools/pwa-kit/dimau-pwa.js. Never edit an app's copy: change this
   file, run its tests, then copy it byte for byte into every app (tools/pwa-kit/README.md). A nightly check
   (pwa-kit-drift workflow) compares the copy every live app serves with this file.
   Gives an app: (1) install-to-home-screen prompt (Android + iPhone), via khmyznikov/pwa-install
                 (2) service-worker registration + "new version, reload" bar (pair with sw.js / Workbox)
                 (3) a phone-style slide-up bottom sheet:  DimauSheet.open({title, html, actions})
                 (4) a date picker on any input:            DimauPwa.datePicker(inputEl, onPick)  (vanilla-calendar-pro)
   Usage: <script src="/dimau-pwa.js" data-sw="/sw.js" defer></script>
   Options (attributes on that script tag; leave one off for the default):
     data-sw="/sw.js"        register this service worker. Off by default: apps with their own worker leave it off.
     data-vendor=""          where pwa-install-0.6.3.js and vanilla-calendar-pro-3.4.0.js/.css are served:
                             default beside this script; "/vendor/" (or any folder ending in /); "cdn" for jsDelivr.
     data-install="auto"     install offer: "auto" (once, after 25 s, first-time visitors), "manual" (only on
                             DimauPwa.install()) or "off" (the app has its own). data-prompt="manual" also works.
     data-update="auto"      when a new version takes over: "auto" reloads the page unless something was typed
                             (then a bar asks to save first); "tap" reloads only after the Reload button;
                             "quiet" shows no bar and switches over while the app is hidden (next visit is new).
   Brand: sky-blue glass. Override with CSS vars --dp-primary, --dp-glass, --dp-ink. */
(function () {
  'use strict';
  const me = document.currentScript || {};
  const opt = (name, fallback) => { const v = me.dataset && me.dataset[name]; return v === undefined || v === null ? fallback : v; };
  const KIT = '2026-12-14';
  const SW = opt('sw', '');
  const VENDOR = opt('vendor', '');
  const INSTALL = opt('install', opt('prompt', 'auto'));
  const UPDATE = opt('update', 'auto');
  const FILES = { install: 'pwa-install-0.6.3.js', calJs: 'vanilla-calendar-pro-3.4.0.js', calCss: 'vanilla-calendar-pro-3.4.0.css' };
  const CDN = {
    install: 'https://cdn.jsdelivr.net/npm/@khmyznikov/pwa-install@0.6.3/dist/pwa-install.bundle.js',
    calJs: 'https://cdn.jsdelivr.net/npm/vanilla-calendar-pro@3/index.js',
    calCss: 'https://cdn.jsdelivr.net/npm/vanilla-calendar-pro@3/styles/index.css'
  };
  const asset = key => {
    if (VENDOR === 'cdn') return CDN[key];
    try { return new URL(VENDOR + FILES[key], VENDOR ? location.href : (me.src || location.href)).href; } catch (e) { return '/' + FILES[key]; }
  };

  /* ---------- styles (bottom sheet + update bar + calendar tint) ---------- */
  const css = `
  :root{--dp-primary:#075b94;--dp-ink:#0b2540;--dp-sub:#284b68;--dp-glass:rgba(238,248,255,.94);--dp-line:rgba(7,91,148,.22)}
  .dp-scrim{position:fixed;inset:0;background:rgba(11,37,64,.35);backdrop-filter:blur(3px);opacity:0;transition:opacity .22s;z-index:9000}
  .dp-scrim.on{opacity:1}
  .dp-sheet{position:fixed;left:0;right:0;bottom:0;margin:0 auto;max-width:560px;background:var(--dp-glass);backdrop-filter:blur(16px);
    border:1px solid var(--dp-line);border-bottom:0;border-radius:20px 20px 0 0;box-shadow:0 -10px 40px rgba(7,91,148,.18);
    transform:translateY(100%);transition:transform .28s cubic-bezier(.32,.72,0,1);z-index:9001;padding:8px 18px calc(18px + env(safe-area-inset-bottom));
    color:var(--dp-ink);font:16px/1.5 inherit;max-height:85vh;display:flex;flex-direction:column;touch-action:none}
  .dp-sheet.on{transform:translateY(0)}
  .dp-grab{width:42px;height:5px;border-radius:3px;background:rgba(7,91,148,.3);margin:4px auto 10px;flex:none}
  .dp-title{font-weight:800;font-size:18px;margin:0 0 6px;flex:none}
  .dp-body{overflow:auto;-webkit-overflow-scrolling:touch;touch-action:pan-y;color:var(--dp-sub);font-size:15px}
  .dp-actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:14px;flex:none}
  .dp-btn{appearance:none;border:0;border-radius:12px;padding:12px 18px;font-size:15px;font-weight:700;min-height:44px;cursor:pointer;
    background:var(--dp-primary);color:#fff;flex:1 1 auto}
  .dp-btn.sec{background:#fff;color:var(--dp-primary);border:1px solid var(--dp-line)}
  .dp-btn.warn{background:#fff;color:#b4690e;border:1px solid rgba(180,105,14,.35)}
  .dp-update{position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));margin:0 auto;max-width:480px;
    background:var(--dp-glass);backdrop-filter:blur(14px);border:1px solid var(--dp-line);border-radius:14px;padding:10px 14px;
    display:flex;gap:10px;align-items:center;box-shadow:0 8px 30px rgba(7,91,148,.18);z-index:8999;font-size:14px;color:var(--dp-ink)}
  .dp-update .dp-btn{flex:none;padding:8px 14px;min-height:36px;font-size:14px}
  .vc{--vc-color-primary:var(--dp-primary)!important;border-radius:14px!important;box-shadow:0 8px 30px rgba(7,91,148,.18)!important}
  `;
  // A constructed stylesheet where the browser has them: a strict security policy (no inline <style>) allows it.
  try { const sh = new CSSStyleSheet(); sh.replaceSync(css); document.adoptedStyleSheets = [...document.adoptedStyleSheets, sh]; }
  catch (e) { const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st); }

  /* ---------- helpers ---------- */
  const loadScript = (src, type) => new Promise((ok, no) => {
    if (document.querySelector('script[src="' + src + '"]')) return ok();
    const s = document.createElement('script'); s.src = src; if (type) s.type = type; s.onload = ok; s.onerror = no; document.head.appendChild(s);
  });
  const loadCss = (href) => { if (!document.querySelector('link[href="' + href + '"]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; document.head.appendChild(l); } };
  let framed; try { framed = window.top !== window.self; } catch (e) { framed = true; }

  /* ---------- 1. install prompt ---------- */
  function installPrompt() {
    if (INSTALL === 'off') return; // the app has its own install offer
    // One install offer per page: when the Dimau Install kit (dimau-install.js) is also loaded, it owns the offer.
    const hasKit = () => !!(window.DimauInstall || document.querySelector('script[src*=dimau-install]'));
    // Embedded in another page (an Ops Room preview, a partner site): the host page owns the screen, so never
    // float an install prompt over it — it would cover the host's controls and swallow clicks.
    if (framed) return;
    if (window.matchMedia('(display-mode: standalone)').matches || navigator.standalone) return; // already installed
    if (!document.querySelector('link[rel="manifest"]')) return; // no manifest = not installable; skip quietly
    // Capture Chrome's native event before the component loads, so it is never lost.
    window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); window._dimauPromptEvent = e; });
    // The install component is only fetched and created when it is about to be shown: once after 25 seconds for a
    // first-time visitor, or on DimauPwa.install(). Nothing is loaded on the many visits where it never appears, and
    // automated browsers (navigator.webdriver: Playwright, Lighthouse, screenshot bots) never auto-open it.
    let ready = null;
    const component = () => ready || (ready = loadScript(asset('install')).then(() => {
      let el = document.querySelector('pwa-install');
      if (!el) {
        el = document.createElement('pwa-install'); el.setAttribute('manual-apple', 'true'); el.setAttribute('manual-chrome', 'true');
        // Point it at this site's real manifest, name and icon. Left alone, it looks for /manifest.json and,
        // when that is missing, shows the placeholder name "PWA" with a broken picture.
        const mf = document.querySelector('link[rel="manifest"]');
        const ico = document.querySelector('link[rel="apple-touch-icon"]') || document.querySelector('link[rel~="icon"][type="image/png"]') || document.querySelector('link[rel~="icon"]');
        const appName = (document.querySelector('meta[name="application-name"]') || document.querySelector('meta[name="apple-mobile-web-app-title"]') || {}).content || document.title.split(/[·|–—-]/)[0].trim();
        if (mf) el.setAttribute('manifest-url', mf.href);
        if (ico) el.setAttribute('icon', ico.href);
        if (appName) el.setAttribute('name', appName);
        document.body.appendChild(el);
      }
      if (window._dimauPromptEvent) el.externalPromptEvent = window._dimauPromptEvent;
      return el;
    }));
    const show = () => component().then(el => setTimeout(() => { try { el.showDialog(true); } catch (e) { void e; } }, 50)).catch(() => {});
    const seen = (() => { try { return navigator.webdriver ? '1' : localStorage.getItem('dimau-install-seen'); } catch (e) { return '1'; } })();
    if (!seen && INSTALL !== 'manual') setTimeout(() => { if (hasKit()) return; /* dimau-install step-aside */ try { localStorage.setItem('dimau-install-seen', '1'); } catch (e) { void e; } show(); }, 25000);
    window.DimauPwa.install = () => (hasKit() && window.DimauInstall ? window.DimauInstall.install() : show());
  }

  /* ---------- 2. service worker + update bar ---------- */
  function serviceWorker() {
    if (!('serviceWorker' in navigator) || !SW) return;
    // Embedded in another page (an Ops Room preview): no offline worker. The frame gets its own browser storage,
    // so a worker there is never seen updating and kept serving an old page. Remove this kit's own worker
    // (SW) if one was left from before; any other worker on the site is not ours to touch.
    if (framed) {
      const ours = new URL(SW, location.href).href;
      const isOurs = r => [r.active, r.waiting, r.installing].some(w => w && w.scriptURL === ours);
      navigator.serviceWorker.getRegistrations().then(rs => Promise.all(rs.filter(isOurs).map(r => r.unregister()))).then(done => {
        if (done.length && navigator.serviceWorker.controller) location.reload();
      }).catch(() => {});
      return;
    }
    // Count typing from the very start, not only once the page has finished loading.
    let typed = false;
    document.addEventListener('input', () => { typed = true; }, true);
    // Was this page served through a worker? On a first visit it was not: it came straight from the network,
    // so the worker taking charge right after (clientsClaim) changes nothing on screen. Reloading then only
    // loaded the whole page twice, wasting data on slow connections and breaking automated checks.
    let hadController = !!navigator.serviceWorker.controller;
    window.addEventListener('load', () => {
      navigator.serviceWorker.register(SW).then(reg => {
        let quietSet = false;
        const bar = () => {
          if (UPDATE === 'quiet') {
            // No "new version" bar: a waiting update is switched on quietly while the visitor is on another
            // tab or app, so they get it next time with nothing to tap.
            if (quietSet) return; quietSet = true;
            document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && reg.waiting) reg.waiting.postMessage({ type: 'SKIP_WAITING' }); });
            return;
          }
          if (document.querySelector('.dp-update')) return;
          const d = document.createElement('div'); d.className = 'dp-update';
          d.innerHTML = '<span style="flex:1">A new version is ready.</span><button class="dp-btn">Reload</button>';
          d.querySelector('button').onclick = () => { window.__dimauWantReload = true; if (reg.waiting) reg.waiting.postMessage({ type: 'SKIP_WAITING' }); else location.reload(); };
          document.body.appendChild(d);
        };
        if (reg.waiting) bar();
        // Phones bring an installed app back without reloading it, so also look for a new
        // version whenever it returns to the screen (online, at most every 15 minutes).
        let lastCheck = Date.now();
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState !== 'visible' || !navigator.onLine || Date.now() - lastCheck < 9e5) return;
          lastCheck = Date.now(); reg.update().catch(() => {});
        });
        // Once a day per phone: report which version this installed copy is running. The cache names hold
        // the service worker's VERSION, so the Ops Room can count installs on the latest one (app_version).
        try {
          const day = new Date().toISOString().slice(0, 10);
          const t = window.dimau && window.dimau.track;
          if (t && navigator.serviceWorker.controller && 'caches' in window && localStorage.getItem('dimau.versionSent') !== day) {
            localStorage.setItem('dimau.versionSent', day);
            caches.keys().then(keys => {
              const sw = keys.map(k => k.replace(/https?:\/\/[^/]+\/?/g, '')).sort().join(' ').slice(0, 200);
              // Ask the running service worker for its own version (answered by its GET_VERSION handler);
              // older service workers don't answer, so send what we have after 2 seconds.
              let sent = false;
              const send = v => { if (sent) return; sent = true; t('app_version', { sw: sw, v: v || '', installed: matchMedia('(display-mode: standalone)').matches ? 1 : 0, kit: KIT }); };
              try {
                const ch = new MessageChannel();
                // Long names (Fijian Bible's is ~870 characters) become start~checksum~end, so any change still shows.
                const short = s => { if (s.length <= 80) return s; let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return s.slice(0, 40) + '~' + h.toString(36) + '~' + s.slice(-30); };
                ch.port1.onmessage = e => send(e.data && e.data.version ? short(String(e.data.version)) : '');
                navigator.serviceWorker.controller.postMessage({ type: 'GET_VERSION' }, [ch.port2]);
                setTimeout(() => send(''), 2000);
              } catch (e) { send(''); }
            }).catch(() => {});
          }
        } catch (e) { void e; }
        reg.addEventListener('updatefound', () => {
          const w = reg.installing; if (!w) return;
          w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) bar(); });
        });
      }).catch(() => {});
      // When a new version takes over: the first worker to take charge of a page that no worker served is not a
      // new version, so no reload. After the Reload button, reload once. Otherwise (data-update="auto") reload
      // straight away only if nothing has been typed on this page; never throw away a half-written form: show a
      // bar and let the person reload when they are ready. "tap" and "quiet" wait for the button or the next visit.
      let refreshed = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!hadController) { hadController = true; return; }
        if (refreshed) return;
        if (window.__dimauWantReload) { refreshed = true; location.reload(); return; }
        if (UPDATE !== 'auto') return;
        if (!typed) { refreshed = true; location.reload(); return; }
        if (document.querySelector('.dp-update')) document.querySelector('.dp-update').remove();
        const d = document.createElement('div'); d.className = 'dp-update';
        d.innerHTML = '<span style="flex:1">A new version is ready. Save your work, then reload.</span><button class="dp-btn">Reload</button>';
        d.querySelector('button').onclick = () => { refreshed = true; location.reload(); };
        document.body.appendChild(d);
      });
    });
  }

  /* ---------- 3. bottom sheet ---------- */
  const Sheet = {
    _els: null,
    open(o) {
      o = o || {};
      this.close(true);
      const scrim = document.createElement('div'); scrim.className = 'dp-scrim';
      const sh = document.createElement('div'); sh.className = 'dp-sheet'; sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true');
      sh.innerHTML = '<div class="dp-grab"></div>' + (o.title ? '<h3 class="dp-title"></h3>' : '') + '<div class="dp-body"></div><div class="dp-actions"></div>';
      if (o.title) sh.querySelector('.dp-title').textContent = o.title;
      const body = sh.querySelector('.dp-body');
      if (o.node) body.appendChild(o.node); else body.innerHTML = o.html || '';
      const acts = sh.querySelector('.dp-actions');
      (o.actions || []).forEach(a => {
        const b = document.createElement('button'); b.className = 'dp-btn' + (a.kind ? ' ' + a.kind : ''); b.textContent = a.label;
        b.onclick = () => { const r = a.onClick && a.onClick(); if (r !== false) Sheet.close(); }; acts.appendChild(b);
      });
      if (!o.actions || !o.actions.length) acts.remove();
      scrim.onclick = () => Sheet.close();
      // swipe down to dismiss
      let y0 = null, dy = 0;
      sh.addEventListener('touchstart', e => { y0 = e.touches[0].clientY; dy = 0; sh.style.transition = 'none'; }, { passive: true });
      sh.addEventListener('touchmove', e => { if (y0 === null) return; dy = Math.max(0, e.touches[0].clientY - y0); sh.style.transform = 'translateY(' + dy + 'px)'; }, { passive: true });
      sh.addEventListener('touchend', () => { sh.style.transition = ''; if (dy > 90) Sheet.close(); else sh.style.transform = ''; y0 = null; });
      document.body.append(scrim, sh);
      document.body.style.overflow = 'hidden';
      requestAnimationFrame(() => { scrim.classList.add('on'); sh.classList.add('on'); });
      this._els = { scrim, sh };
      const esc = e => { if (e.key === 'Escape') Sheet.close(); }; document.addEventListener('keydown', esc); this._esc = esc;
      return sh;
    },
    close(now) {
      const e = this._els; if (!e) return; this._els = null;
      document.body.style.overflow = ''; document.removeEventListener('keydown', this._esc);
      e.scrim.classList.remove('on'); e.sh.classList.remove('on'); e.sh.style.transform = '';
      setTimeout(() => { e.scrim.remove(); e.sh.remove(); }, now ? 0 : 300);
    }
  };

  /* ---------- 4. date picker ---------- */
  let calReady = null;
  function datePicker(input, onPick, opts) {
    if (!input) return;
    if (!calReady) { loadCss(asset('calCss')); calReady = loadScript(asset('calJs')); }
    input.setAttribute('readonly', 'readonly'); input.setAttribute('inputmode', 'none'); input.placeholder = input.placeholder || 'Pick a date';
    calReady.then(() => {
      const C = window.VanillaCalendarPro && window.VanillaCalendarPro.Calendar; if (!C) return;
      const cal = new C(input, Object.assign({
        inputMode: true, positionToInput: 'auto', selectionDatesMode: 'single', firstWeekday: 1, locale: 'en-GB',
        onClickDate(self) {
          const d = (self.context && self.context.selectedDates || [])[0]; if (!d) return;
          input.value = d; input.dataset.iso = d; input.dispatchEvent(new Event('change', { bubbles: true }));
          if (onPick) onPick(d); self.hide();
        }
      }, opts || {}));
      cal.init(); input._dimauCal = cal;
    }).catch(() => { input.removeAttribute('readonly'); input.type = 'date'; }); // fall back to the browser's own picker
  }

  window.DimauSheet = Sheet;
  window.DimauPwa = { datePicker, sheet: Sheet, install: () => {}, kit: KIT };
  installPrompt(); serviceWorker();
})();
