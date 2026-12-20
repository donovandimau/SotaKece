/* Dimau Super App shell v1 — app switcher, Volau button and Sign in with Dimau.
 * Master copy: dimau-platform-standard/super-app/dimau-shell.js. Copy byte for byte; never fork an app copy.
 *
 *   <script src="/dimau-shell.js?v=1" data-app="fiji-history" data-client-id="<oauth client id>" defer></script>
 *
 * data-app        this app's id (marked as current in the switcher; required)
 * data-client-id  this app's Sign in with Dimau client id (public PKCE client). Without it, no sign-in is offered.
 * data-redirect   the exact redirect URI registered for that client. Default: this origin + "/dimau-sso-callback.html"
 *                 (copy super-app/dimau-sso-callback.html beside this file; it loads only this script with
 *                 data-page="callback", so no other script can consume the returned code first)
 * data-scope      default "openid email profile"
 * data-launcher   "float" (default when the page has no [data-dimau-shell-open]) or "none"
 * data-volau      "on" (default) or "off" (use "off" on credit, identity and payment surfaces)
 *
 * Opens from any [data-dimau-shell-open] element (e.g. a Premium Shell nav tab) or the floating button.
 * Global: window.DimauSuperApp (window.DimauShell belongs to the Premium Shell and is left alone).
 *   DimauSuperApp.open() / close()
 *   DimauSuperApp.auth.getSession()   -> null | { access_token, refresh_token, expires_at, user:{ id, email, name, is_anonymous:false } }
 *   DimauSuperApp.auth.signIn() / signOut() / user() / onChange(fn)
 * getSession() has the same shape as DimauAccount.getSession() (identity/ACCOUNT_SESSION.md), so widgets that take
 * opts.getSession can use it. Await it right before each protected request; never store or log the token.
 * Host CSP needs: connect-src https://xnxmumbvgtmlpenutlii.supabase.co; frame-src https://volau.dimau-fintech.com
 */
(function (root) {
  'use strict';
  if (root.DimauSuperApp) return;

  var AUTH = 'https://xnxmumbvgtmlpenutlii.supabase.co/auth/v1';
  var ACCOUNT = 'https://account.dimau-fintech.com/';
  var VOLAU = 'https://volau.dimau-fintech.com/';

  // flag: 'live' shown normally, 'sandbox' shown with a "Test only" label, 'hidden' not shown.
  // Every public Dimau app (owner, 20 Dec 2026: "add all the apps to the shared panel"), in the five pillars of the order.
  var PILLARS = Object.freeze([
    { id: 'home', name: 'Home', apps: [
      { id: 'sota-kece', name: 'Sota Kece', purpose: 'Your people, your feed', url: 'https://sotakece.com/', flag: 'live' },
      { id: 'mataka', name: 'Mataka', purpose: 'Your morning brief', url: 'https://mataka.dimau-fintech.com/', flag: 'live' },
      { id: 'volau', name: 'Volau', purpose: 'Your Fijian helper', url: 'https://volau.dimau-fintech.com/', flag: 'live' },
      { id: 'myfiji', name: 'MyFiji', purpose: 'Your Fiji, connected', url: 'https://myfiji.dimau-fintech.com/', flag: 'live' },
      { id: 'raica', name: 'Raica', purpose: 'Cuts, prices and medicines near you', url: 'https://raica.dimau-fintech.com/', flag: 'live' },
      { id: 'pacific-pulse', name: 'Pacific Pulse', purpose: 'Weather, cyclones and rates', url: 'https://pulse.dimau-fintech.com/', flag: 'live' }] },
    { id: 'money', name: 'Money', apps: [
      { id: 'lavo', name: 'Lavo', purpose: 'Budget every dollar', url: 'https://lavo.dimau-fintech.com/', flag: 'live' },
      { id: 'debt-calculator', name: 'My Debt Calculator', purpose: 'Plan your way out of debt', url: 'https://mydebtcalculator.app/', flag: 'live' },
      { id: 'sema', name: 'SEMA', purpose: 'Simple accounts for small business', url: 'https://sema.dimau-fintech.com/', flag: 'sandbox' },
      { id: 'fiji-tap', name: 'Fiji Tap', purpose: 'Tap your phone to pay', url: 'https://tap.dimau-fintech.com/', flag: 'sandbox' },
      { id: 'galala', name: 'Galala', purpose: 'Your money, your record', url: 'https://galala.dimau-fintech.com/', flag: 'live' },
      { id: 'soli-fiji', name: 'Soli Fiji', purpose: 'Crowdfunding for Fiji', url: 'https://solifiji.com/', flag: 'live' },
      { id: 'fhtb-calculator', name: 'FHTB Calculator', purpose: 'Forces Help to Buy sums', url: 'https://fhtbcalculator.co.uk/', flag: 'live' },
      { id: 'fiji-transport', name: 'Fiji Transport Services', purpose: 'Jobs and takings for operators', url: 'https://transport.dimau-fintech.com/', flag: 'live' },
      { id: 'vanua-grow', name: 'Vanua Grow', purpose: 'From vanua to market', url: 'https://grow.dimau-fintech.com/', flag: 'live' },
      { id: 'teitei', name: 'Teitei', purpose: 'Farm machine fleet', url: 'https://teitei.dimau-fintech.com/', flag: 'live' },
      { id: 'tender-brief', name: 'Forces Tender Brief', purpose: 'Defence contracts to bid for', url: 'https://tenders.dimau-fintech.com/', flag: 'live' }] },
    { id: 'explore', name: 'Explore', apps: [
      { id: 'fiji-navigate', name: 'Fiji Navigate', purpose: 'Directions across Fiji', url: 'https://nav.fijimap.com/', flag: 'live' },
      { id: 'fiji-3d-maps', name: 'Fiji 3D Maps', purpose: 'See Fiji in 3D', url: 'https://3d.fijimap.com/', flag: 'live' },
      { id: 'fiji-homes', name: 'Fiji Homes', purpose: 'Homes and land', url: 'https://homes.fijiinvestment.com/', flag: 'live' },
      { id: 'vitiauto', name: 'VitiAuto', purpose: 'Cars for sale', url: 'https://vitiauto.com/', flag: 'live' },
      { id: 'viti-market', name: 'Viti Market', purpose: 'Shop independent sellers', url: 'https://market.dimau-fintech.com/', flag: 'live' },
      { id: 'viti-dispatch', name: 'Viti Dispatch', purpose: 'Book a taxi or drive one', url: 'https://vitidispatch.app/', flag: 'live' },
      { id: 'fiji-planner', name: 'Fiji Planner', purpose: 'Plan and track your trip', url: 'https://planner.dimau-fintech.com/', flag: 'live' },
      { id: 'culture-corner', name: 'Fiji Culture Corner', purpose: 'Fiji-inspired designs', url: 'https://fijiculturecorner.com/', flag: 'live' }] },
    { id: 'knowledge', name: 'Knowledge', apps: [
      { id: 'fiji-history', name: 'Fiji: A Living History', purpose: 'Walk through Fiji’s past', url: 'https://fijihistory.com/', flag: 'live' },
      { id: 'ai-vola-tabu', name: 'Ai Vola Tabu', purpose: 'Read and hear the Bible', url: 'https://fijianbible.com/', flag: 'live' },
      { id: 'fijilearn', name: 'FijiLearn', purpose: 'Lessons for every class', url: 'https://fijilearn.com/', flag: 'live' },
      { id: 'na-volavola', name: 'Na Volavola', purpose: 'Old books about Fiji, free', url: 'https://navolavola.dimau-fintech.com/', flag: 'live' },
      { id: 'lawa', name: 'Lawa', purpose: 'Fiji’s laws, free to read', url: 'https://lawa.dimau-fintech.com/', flag: 'live' },
      { id: 'ika-ni-viti', name: 'Ika ni Viti', purpose: 'Fish of Fiji', url: 'https://ika.dimau-fintech.com/', flag: 'live' },
      { id: 'apps-guide', name: 'Fiji Apps Guide', purpose: 'How to use every app', url: 'https://guide.dimau-fintech.com/', flag: 'live' },
      { id: 'dimau-studios', name: 'Dimau Studios', purpose: '3D scenes, films and reels', url: 'https://studio.dimau-fintech.com/', flag: 'live' },
      { id: 'music-studio', name: 'Dimau Music Studio', purpose: 'Lyric videos and song sheets', url: 'https://lyrics.dimau-fintech.com/', flag: 'live' },
      { id: 'sere', name: 'Sere', purpose: 'Fijian song lyrics', url: 'https://sere.dimau-fintech.com/', flag: 'live' },
      { id: 'dimau-visuals', name: 'Dimau Visuals', purpose: 'Charts and visual stories', url: 'https://visuals.dimau-fintech.com/', flag: 'live' },
      { id: 'lesson-maker', name: 'Video Lesson Maker', purpose: 'Turn a video into a lesson', url: 'https://lessons.dimau-fintech.com/', flag: 'live' }] },
    { id: 'trust', name: 'Trust', apps: [
      { id: 'bula-score', name: 'Bula Score', purpose: 'Your credit story', url: 'https://bulascore.dimau-fintech.com/', flag: 'sandbox' },
      { id: 'vanua-vault', name: 'Vanua Vault', purpose: 'Proof of what you own', url: 'https://qele.fijiinvestment.com/', flag: 'live' },
      { id: 'rating-hub', name: 'Rating Hub', purpose: 'Reviews you can trust', url: 'https://ratings.dimau-fintech.com/', flag: 'live' },
      { id: 'vanua-os', name: 'Vanua OS', purpose: 'Village and land records', url: 'https://vanua.dimau-fintech.com/', flag: 'live' },
      { id: 'sala', name: 'Sala', purpose: 'Check any vehicle', url: 'https://sala.dimau-fintech.com/', flag: 'sandbox' }] }
  ]);

  /* ---------------- Sign in with Dimau (OAuth 2.1 authorization code + PKCE, public client) ---------------- */
  function b64u(bytes) {
    var s = ''; for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return root.btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function claims(jwt) {
    try {
      var p = String(jwt).split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      var json = decodeURIComponent(root.atob(p).split('').map(function (c) { return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2); }).join(''));
      return JSON.parse(json);
    } catch (e) { return null; }
  }

  function createAuth(o) {
    var clientId = o.clientId, redirect = o.redirectUri, scope = o.scope || 'openid email profile';
    var f = o.fetch, ls = o.localStorage, ss = o.sessionStorage, loc = o.location, crypto = o.crypto, now = o.now || Date.now;
    var KEY = 'dimau.sso.session.v1:' + clientId, PENDING = 'dimau.sso.pending.v1';
    var listeners = [], refreshing = null;

    function read(store, k) { try { return JSON.parse(store.getItem(k) || 'null'); } catch (e) { return null; } }
    function write(store, k, v) { try { v == null ? store.removeItem(k) : store.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } }
    function emit() { var u = user(); listeners.slice().forEach(function (fn) { try { fn(u); } catch (e) { /* listener error */ } }); }

    function toSession(t, prev) {
      var c = claims(t.access_token) || {}, meta = c.user_metadata || {};
      return {
        access_token: t.access_token,
        refresh_token: t.refresh_token || (prev && prev.refresh_token) || null,
        expires_at: Math.floor(now() / 1000) + (Number(t.expires_in) || 3600),
        user: { id: c.sub || (prev && prev.user && prev.user.id) || null, email: c.email || (prev && prev.user && prev.user.email) || null,
          name: meta.full_name || meta.name || (prev && prev.user && prev.user.name) || null, is_anonymous: false }
      };
    }
    function token(body) {
      return f(AUTH + '/oauth/token', { method: 'POST', cache: 'no-store',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(body).toString() })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || !j.access_token) { var e = new Error('token'); e.status = r.status; throw e; } return j; }); });
    }

    function signIn(returnTo) {
      if (!clientId) return Promise.reject(new Error('Sign in with Dimau is not set up for this app.'));
      var verifier = b64u(crypto.getRandomValues(new Uint8Array(32)));
      var state = b64u(crypto.getRandomValues(new Uint8Array(16)));
      return crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)).then(function (h) {
        write(ss, PENDING, { clientId: clientId, redirect: redirect, verifier: verifier, state: state, returnTo: sameOrigin(returnTo || loc.href), at: now() });
        if (!read(ss, PENDING)) throw new Error('Allow storage in this tab to sign in.');
        var u = new URL(AUTH + '/oauth/authorize');
        u.searchParams.set('response_type', 'code'); u.searchParams.set('client_id', clientId);
        u.searchParams.set('redirect_uri', redirect); u.searchParams.set('scope', scope); u.searchParams.set('state', state);
        u.searchParams.set('code_challenge', b64u(new Uint8Array(h))); u.searchParams.set('code_challenge_method', 'S256');
        loc.assign(u.toString());
      });
    }
    function sameOrigin(href) {
      try { var u = new URL(href, loc.href); return u.origin === loc.origin ? u.pathname + u.search + u.hash : '/'; } catch (e) { return '/'; }
    }

    // Finishes a sign-in when this page is the redirect target. Only acts on a state this tab created.
    function handleCallback(href) {
      var u = new URL(href || loc.href), state = u.searchParams.get('state'), pending = read(ss, PENDING);
      if (!clientId || !state || !pending || pending.state !== state || pending.clientId !== clientId) return Promise.resolve({ handled: false });
      write(ss, PENDING, null);
      var back = pending.returnTo || '/', code = u.searchParams.get('code'), error = u.searchParams.get('error');
      // Same page: just drop code/state from the address. Different page: go there for real.
      function finish(result) {
        result.navigated = false;
        try {
          var here = new URL(href || loc.href); here.searchParams.delete('code'); here.searchParams.delete('state');
          here.searchParams.delete('error'); here.searchParams.delete('error_description');
          var target = new URL(back, loc.href);
          if (target.pathname === here.pathname) o.history.replaceState(null, '', target.pathname + target.search + target.hash);
          else { result.navigated = true; loc.replace(target.pathname + target.search + target.hash); }
        } catch (e) { /* ignore */ }
        return result;
      }
      if (error) return Promise.resolve(finish({ handled: true, ok: false, error: error === 'access_denied' ? 'denied' : 'failed' }));
      if (!code || now() - pending.at > 10 * 60 * 1000) return Promise.resolve(finish({ handled: true, ok: false, error: 'expired' }));
      return token({ grant_type: 'authorization_code', code: code, client_id: clientId, redirect_uri: redirect, code_verifier: pending.verifier })
        .then(function (t) { write(ls, KEY, toSession(t)); emit(); return finish({ handled: true, ok: true }); },
              function () { return finish({ handled: true, ok: false, error: 'failed' }); });
    }

    function doRefresh() {
      var s = read(ls, KEY);                        // another tab may already have refreshed
      if (!s || !s.refresh_token) return Promise.resolve(null);
      if (s.expires_at - 60 > Math.floor(now() / 1000)) return Promise.resolve(s);
      return token({ grant_type: 'refresh_token', refresh_token: s.refresh_token, client_id: clientId })
        .then(function (t) { var n = toSession(t, s); write(ls, KEY, n); return n; },
              function (e) { if (e.status >= 400 && e.status < 500) { write(ls, KEY, null); emit(); } return null; });
    }
    function getSession() {
      var s = read(ls, KEY);
      if (!s || !s.access_token) return Promise.resolve(null);
      if (s.expires_at - 60 > Math.floor(now() / 1000)) return Promise.resolve(s);
      if (!refreshing) {
        var run = function () { return doRefresh(); };
        var p = o.locks ? o.locks.request('dimau-sso-refresh:' + clientId, run) : run();
        refreshing = Promise.resolve(p).then(function (r) { refreshing = null; return r; }, function () { refreshing = null; return null; });
      }
      return refreshing;
    }
    function user() { var s = read(ls, KEY); return s && s.user ? s.user : null; }
    function signOut() { write(ls, KEY, null); emit(); }
    function onChange(fn) { listeners.push(fn); return function () { listeners = listeners.filter(function (x) { return x !== fn; }); }; }

    return { enabled: !!clientId, signIn: signIn, handleCallback: handleCallback, getSession: getSession, user: user,
      signOut: signOut, onChange: onChange, storageKey: KEY, _emit: emit };
  }

  /* ---------------- UI (only in a browser page) ---------------- */
  var doc = root.document;
  var me = doc && (doc.currentScript || doc.querySelector('script[src*="dimau-shell.js"]'));
  var ds = (me && me.dataset) || {};
  var APP = /^[a-z0-9][a-z0-9-]{0,63}$/.test(ds.app || '') ? ds.app : '';
  var START = root.location && root.location.href;   // read before any other script rewrites the address
  var CALLBACK_PAGE = ds.page === 'callback';
  var NOTICE = 'dimau.sso.notice.v1';
  // The return page carries no client id: it takes the one this tab saved when sign-in started.
  var started = null;
  if (CALLBACK_PAGE) { try { started = JSON.parse(root.sessionStorage.getItem('dimau.sso.pending.v1') || 'null'); } catch (e) { started = null; } }
  var cid = CALLBACK_PAGE ? (started && started.clientId) : ds.clientId;
  var auth = createAuth({
    clientId: /^[A-Za-z0-9-]{8,64}$/.test(cid || '') ? cid : '',
    redirectUri: (CALLBACK_PAGE && started && started.redirect) || ds.redirect || (root.location && root.location.origin + '/dimau-sso-callback.html'), scope: ds.scope,
    fetch: root.fetch && root.fetch.bind(root), localStorage: safe('localStorage'), sessionStorage: safe('sessionStorage'),
    location: root.location, history: root.history, crypto: root.crypto, locks: root.navigator && root.navigator.locks
  });
  function safe(name) { try { return root[name]; } catch (e) { return { getItem: function () { return null; }, setItem: function () {}, removeItem: function () {} }; } }

  var api = { version: '1.0.0', pillars: PILLARS, auth: { getSession: auth.getSession, signIn: auth.signIn, signOut: auth.signOut, user: auth.user, onChange: auth.onChange },
    open: function () { open(); }, close: function () { close(); }, _createAuth: createAuth };
  root.DimauSuperApp = api;
  if (!doc || !root.location) return;

  root.addEventListener('storage', function (e) { if (e.key === auth.storageKey) { auth._emit(); } });
  auth.onChange(function (u) {
    render();
    try { root.dispatchEvent(new CustomEvent('dimau:auth', { detail: { signedIn: !!u } })); } catch (e) { /* old browser */ }
  });

  var notice = '';
  var host, sheet, volauSheet, lastFocus;
  var CSS = ':host{all:initial}[hidden]{display:none!important}*{box-sizing:border-box;font-family:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}'
    + '.scrim{position:fixed;inset:0;background:rgba(8,20,36,.55);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);z-index:2147483000;display:flex;align-items:flex-end;justify-content:center}'
    + '@media(min-width:720px){.scrim{align-items:center;padding:24px}}'
    + '.panel{position:relative;background:#fff;color:#0f2238;width:100%;max-width:34rem;max-height:90vh;overflow:auto;overscroll-behavior:contain;border-radius:22px 22px 0 0;padding:0 18px calc(18px + env(safe-area-inset-bottom));box-shadow:0 -12px 48px rgba(8,20,36,.28)}'
    + '.panel::before{content:"";display:block;width:40px;height:4px;border-radius:4px;background:#d5dde6;margin:8px auto 0}'
    + '@media(min-width:720px){.panel{border-radius:22px;box-shadow:0 24px 64px rgba(8,20,36,.32)}.panel::before{display:none}}'
    + '.top{position:sticky;top:0;z-index:1;background:#fff;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px 0 10px;margin:0}'
    + '.top>div{min-width:0}h2{font-size:1.2rem;font-weight:800;letter-spacing:-.01em;margin:0;outline:none}.top p{margin:2px 0 0;font-size:.82rem;color:#5b6b7d}'
    + 'h3{font-size:.72rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#7a8898;margin:18px 2px 8px;display:flex;align-items:center;gap:10px}h3::after{content:"";flex:1;height:1px;background:#e8edf2}'
    + 'button,a{font:inherit;color:inherit}button{cursor:pointer}'
    + '.x{flex:none;width:40px;height:40px;border:0;background:#f1f4f7;color:#334155;font-size:1.3rem;line-height:1;border-radius:50%;display:grid;place-items:center}.x:hover{background:#e4e9ee}'
    + '.acct{display:flex;align-items:center;gap:12px;background:#f5f8fb;border:1px solid #e8edf2;border-radius:16px;padding:12px 14px}'
    + '.acct .who{flex:1;min-width:0;font-size:.88rem;display:grid;gap:2px}.acct .who strong{display:block;overflow-wrap:anywhere;font-size:.92rem}'
    + '.acct a.small{color:#1565c0;text-decoration:none;font-weight:600}.acct a.small:hover{text-decoration:underline}'
    + '.go{flex:none;min-height:44px;border:0;border-radius:999px;padding:0 18px;font-weight:700;color:#fff;background:#1565c0;box-shadow:0 2px 8px rgba(21,101,192,.3)}.go:hover{background:#0d4f9e}'
    + '.quiet{flex:none;min-height:44px;border:1px solid #cfd8e3;border-radius:999px;padding:0 16px;font-weight:700;background:#fff}.quiet:hover{background:#f1f4f7}'
    + '.small{font-size:.8rem;color:#5b6b7d}p.small{margin:0 2px}.msg{font-size:.85rem;margin:8px 0 0;padding:8px 10px;border-radius:10px;background:#fdecec;color:#8c1c1c}'
    + 'ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px}@media(min-width:480px){ul{grid-template-columns:repeat(4,minmax(0,1fr))}}@media(min-width:720px){ul{grid-template-columns:repeat(5,minmax(0,1fr))}}'
    + 'li a{position:relative;display:flex;flex-direction:column;align-items:center;gap:8px;min-height:104px;padding:12px 4px 10px;border-radius:16px;text-decoration:none;text-align:center;transition:background-color .15s}'
    + 'li a:hover{background:#f1f5f9}li a[aria-current]{background:#eaf2fd;box-shadow:inset 0 0 0 1.5px #9cc3f0}'
    + '.ico{flex:none;display:grid;place-items:center;width:52px;height:52px;border-radius:15px;color:#fff;background:linear-gradient(145deg,var(--a),var(--b));box-shadow:0 4px 12px -4px var(--b),inset 0 1px 0 rgba(255,255,255,.25)}'
    + '.ico svg{width:26px;height:26px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}'
    + 'li a:hover .ico{transform:translateY(-1px)}@media(prefers-reduced-motion:no-preference){.ico{transition:transform .15s}}'
    + '.p-home{--a:#fb7185;--b:#e11d48}.p-money{--a:#34d399;--b:#047857}.p-explore{--a:#38bdf8;--b:#1d4ed8}.p-knowledge{--a:#a78bfa;--b:#6d28d9}.p-trust{--a:#fbbf24;--b:#c2410c}'
    + '.n{font-size:.8rem;font-weight:650;line-height:1.2;color:#0f2238;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;max-width:100%;padding:0 2px}'
    + '.tag{position:absolute;top:6px;right:6px;font-size:.62rem;font-weight:800;letter-spacing:.02em;color:#92400e;background:#fef3c7;border:1px solid #fde68a;border-radius:999px;padding:1px 6px}'
    + '.here{position:absolute;top:8px;left:50%;margin-left:16px;width:10px;height:10px;border-radius:50%;background:#1565c0;border:2px solid #fff}'
    + ':focus-visible{outline:2px solid #1565c0;outline-offset:2px}'
    + '.vpanel{background:#fff;width:100%;max-width:30rem;height:min(88vh,640px);border-radius:22px 22px 0 0;display:flex;flex-direction:column;overflow:hidden}'
    + '@media(min-width:720px){.vpanel{border-radius:22px}}.vpanel .top{padding:6px 8px 6px 16px;margin:0}iframe{flex:1;border:0;width:100%}'
    + '.fab{position:fixed;z-index:2147482000;width:56px;height:56px;border-radius:4px 20px;border:0;box-shadow:0 6px 20px rgba(11,42,74,.3);display:grid;place-items:center}'
    + '.launch{left:16px;background:#0b2a4a;color:#fff}.volau{right:16px;background:linear-gradient(135deg,#1E90FF,#00a3d9);color:#fff;font-weight:800}'
    + '@media(prefers-reduced-motion:no-preference){.panel,.vpanel{animation:up .2s cubic-bezier(.2,.8,.2,1)}@keyframes up{from{transform:translateY(16px);opacity:.5}}}';

  // One line-icon per app on a 24-unit grid: "c x y r" circle, "r x y w h" rounded box, anything else a path.
  var ICONS = {
    'sota-kece': 'c 9 8 3.2|M3 19a6 6 0 0 1 12 0|c 17 9 2.6|M15.5 14.2A5 5 0 0 1 21 19',
    'lavo': 'M4 7.5A2.5 2.5 0 0 1 6.5 5H18v3|r 4 8 16 11|c 16 13.5 1.2',
    'debt-calculator': 'r 5 3 14 18|M8 7h8M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16h.01M12 16h.01M15.5 16h.01',
    'sema': 'M4 20V10M10 20V4M16 20v-7M22 20H2',
    'fiji-navigate': 'M12 2.5 19.5 20 12 16l-7.5 4z',
    'fiji-3d-maps': 'm2.5 19 6.5-11 4 6.5 2.5-4 6 8.5z|c 17 5.5 1.6',
    'fiji-homes': 'M3.5 11 12 4l8.5 7|M6 9.5V20h12V9.5|M10 20v-5.5h4V20',
    'vitiauto': 'M4 12l2-5h12l2 5|r 3 12 18 5|c 7.5 17.5 1.6|c 16.5 17.5 1.6',
    'viti-market': 'M5 8h14l-1.2 12H6.2z|M9 10V6.5a3 3 0 0 1 6 0V10',
    'fiji-history': 'M3 9.5 12 4l9 5.5M5 10v8M9.7 10v8M14.3 10v8M19 10v8M3 20.5h18',
    'ai-vola-tabu': 'M3 5.5h6a3 3 0 0 1 3 3V20a2.5 2.5 0 0 0-2.5-2.5H3zM21 5.5h-6a3 3 0 0 0-3 3V20a2.5 2.5 0 0 1 2.5-2.5H21z',
    'fijilearn': 'm2 9 10-5 10 5-10 5z|M6 11v5c3.5 2.7 8.5 2.7 12 0v-5M22 9v6',
    'bula-score': 'M4 17a8 8 0 1 1 16 0|m12 17 4-5|c 12 17 1.2',
    'vanua-vault': 'M12 3 4.5 6v5.5c0 4.6 3.2 8.1 7.5 9.5 4.3-1.4 7.5-4.9 7.5-9.5V6z|m8.8 12 2.2 2.2 4.2-4.4',
    'rating-hub': 'm12 3.5 2.6 5.3 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.7 1-5.8-4.3-4.1 5.9-.8z',
    'mataka': 'c 12 13 4|M12 3v2.5M4.2 6.2l1.8 1.8M19.8 6.2 18 8M2.5 13H5M19 13h2.5M3 19h18',
    'volau': 'M4 5h16v11H9l-5 4z|M8 10h.01M12 10h.01M16 10h.01',
    'myfiji': 'c 12 12 9|M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18',
    'raica': 'M12 3c3.5 4.5 6 7.6 6 10.5a6 6 0 0 1-12 0C6 10.6 8.5 7.5 12 3z',
    'pacific-pulse': 'M2 12h4l2.5-6 4 12 2.5-6H22',
    'fiji-tap': 'r 7 2.5 10 19|M12 18h.01|M18.5 8a5 5 0 0 1 0 6M21 6a8.5 8.5 0 0 1 0 10',
    'galala': 'r 5 3 14 18|M8 8h8M8 12h8M8 16h5',
    'soli-fiji': 'M12 20s-8-4.8-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.2 12 20 12 20z',
    'fhtb-calculator': 'M3.5 11 12 4l8.5 7|M6 9.5V20h12V9.5|M9.5 15h5M12 12.5v5',
    'fiji-transport': 'r 4 4 16 12|M4 10h16|c 8 18.5 1.5|c 16 18.5 1.5',
    'vanua-grow': 'M12 21V10|M12 13c-4 0-6-2.5-6-6 4 0 6 2.5 6 6z|M12 11c0-3.5 2-6 6-6 0 3.5-2 6-6 6z',
    'teitei': 'r 3 10 10 6|c 7 18 2.5|c 17 17 3.5|M13 10V6h4l2 5',
    'tender-brief': 'r 5 3 14 18|M9 3v3h6V3|M8.5 11h7M8.5 15h5',
    'viti-dispatch': 'M5 11l1.5-4.5h11L19 11|r 3 11 18 6|c 7.5 17.5 1.6|c 16.5 17.5 1.6|M10 4h4',
    'fiji-planner': 'r 3.5 5 17 15|M3.5 10h17M8 3v4M16 3v4',
    'culture-corner': 'M4 20h16|M6 20V9l6-5 6 5v11|M10 20v-5h4v5',
    'na-volavola': 'r 5 3 14 18|M9 3v18',
    'lawa': 'M12 3v18M5 7h14|M5 7l-2.5 6a2.5 2.5 0 0 0 5 0z|M19 7l-2.5 6a2.5 2.5 0 0 0 5 0z',
    'ika-ni-viti': 'M3 12c3-4.5 8-5.5 13-3l5-3v12l-5-3c-5 2.5-10 1.5-13-3z|c 7.5 11.5 .8',
    'apps-guide': 'c 12 12 9|M9.6 9.5a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .9-1 1.6v.6|M12 17h.01',
    'dimau-studios': 'r 3 6 13 12|m16 10.5 5-3v9l-5-3',
    'music-studio': 'M9 18V5l11-2v13|c 6.5 18 2.5|c 17.5 16 2.5',
    'sere': 'M9 18V6l10-2v12|c 6.5 18 2.5|c 16.5 16 2.5|M3 4h4M3 8h4',
    'dimau-visuals': 'M4 20V10M10 20V4M16 20v-7M22 20H2|M4 6l6-3 6 7 5-4',
    'lesson-maker': 'r 3 5 18 12|m10 8.5 5 2.5-5 2.5z|M8 21h8',
    'vanua-os': 'M3 7l6-3 6 3 6-3v13l-6 3-6-3-6 3z|M9 4v13M15 7v13',
    'sala': 'r 3 7 18 10|M7 12h4M15 10.5h2M15 13.5h2'
  };
  var GRID = 'c 6 6 1.6|c 12 6 1.6|c 18 6 1.6|c 6 12 1.6|c 12 12 1.6|c 18 12 1.6|c 6 18 1.6|c 12 18 1.6|c 18 18 1.6';
  function icon(id) {
    var NS = 'http://www.w3.org/2000/svg', svg = doc.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
    (ICONS[id] || GRID).split('|').forEach(function (d) {
      var v = d.split(' '), n;
      if (v[0] === 'c') { n = doc.createElementNS(NS, 'circle'); n.setAttribute('cx', v[1]); n.setAttribute('cy', v[2]); n.setAttribute('r', v[3]); }
      else if (v[0] === 'r') { n = doc.createElementNS(NS, 'rect'); n.setAttribute('x', v[1]); n.setAttribute('y', v[2]); n.setAttribute('width', v[3]); n.setAttribute('height', v[4]); n.setAttribute('rx', '2.5'); }
      else { n = doc.createElementNS(NS, 'path'); n.setAttribute('d', d); }
      svg.appendChild(n);
    });
    return svg;
  }

  function el(tag, attrs, kids) {
    var n = doc.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k]; if (v == null || v === false) return;
      if (k === 'text') n.textContent = v; else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), v); else n.setAttribute(k, v === true ? '' : v);
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }
  function link(app) {
    var u = new URL(app.url);
    if (APP) u.searchParams.set('utm_source', APP);
    u.searchParams.set('utm_medium', 'dimau-shell');
    return u.toString();
  }
  function count(app) { try { if (root.dimau && typeof root.dimau.track === 'function') root.dimau.track('click', { kind: 'shell_switch', from: APP || null, to: app.id }); } catch (e) { /* never block */ } }

let departureIndex = 0;
function nextExitFarewell() {
  const messages = [
      'Logged out. Off to pretend that you did some hard work and need a break. 🌿',
      'Session closed. Your excuses are getting better. 🚶',
      'Signed out. The server is going to lie down and recover for a bit. 🛌',
      'Logging off. Whatever you just did, we all saw it. 🤐',
      'Session ended. Go forth and ignore important things elsewhere. 👀',
      "Out for now. Don't worry, we didn't complain while we did all the work for you. 🔋",
      "Logged out. You're free—until you start getting bored and nosey again. 🔔",
      'Session closed. Go drink some water. I never said grog or beer. 💧'
    ];
  const hour = new Date().getHours();
  if (hour < 5) messages.push('It’s past midnight. Are we going to pretend to do some real work now? 🌙');
  if (hour < 5 || hour >= 22) messages.push('Logging out late. Go to sleep before your eyes start looking like you drank grog all night. 🛌');
  const key = 'dimau.farewell.' + location.pathname;
  try {
    const saved = localStorage.getItem(key);
    if (saved !== null && /^\d+$/.test(saved)) departureIndex = Number(saved);
  } catch (_err) {}
  const index = departureIndex % messages.length;
  departureIndex = (index + 1) % messages.length;
  try { localStorage.setItem(key, String(departureIndex)); } catch (_err) {}
  return messages[index];
}

  // Sota's member session belongs to its Supabase client, including when
  // the optional cross-app SSO client is not configured.
  var memberSessionWatch;
  var sotaMember;
  function watchSotaMember() {
    if (APP !== 'sota-kece' || memberSessionWatch || !root.sb || !root.sb.auth) return;
    memberSessionWatch = root.sb.auth.onAuthStateChange(function (_, session) {
      sotaMember = session && session.user;
      if (sheet && !sheet.hidden) render();
    }).data.subscription;
  }
  function accountRow() {
    if (sotaMember) {
      var member = sotaMember;
      var name = member.user_metadata && (member.user_metadata.display_name || member.user_metadata.full_name);
      return el('div', { class: 'acct' }, [
        el('strong', { text: name || member.email || 'Signed in' }),
        el('button', { class: 'quiet', type: 'button', text: 'Sign out', onclick: async function () {
          if (!root.confirm('Sign out of Sota Kece?')) return;
          this.disabled = true;
          var previousNote = doc.getElementById('dm-greeting-note');
          try {
            var result = await root.sb.auth.signOut();
            if (result.error) throw result.error;
          } catch (error) {
            notice = 'Could not sign out. Please try again.';
            render();
            return;
          }
          close();
          if (root.DimauMemberWelcome && doc.getElementById('dm-greeting-note') === previousNote) {
            root.DimauMemberWelcome.left(member);
          }
        } }),
        notice ? el('p', { role: 'alert', text: notice }) : null
      ]);
    }
    if (!auth.enabled) return null;
    var u = auth.user();
    if (!u) {
      return el('div', {}, [el('div', { class: 'acct' }, [
        el('div', { class: 'who' }, [el('strong', { text: 'One account for every Dimau app' }), el('span', { class: 'small', text: 'Nothing is shared until you choose Allow.' })]),
        el('button', { class: 'go', type: 'button', text: 'Sign in with Dimau', onclick: function () {
          auth.signIn().catch(function (e) { notice = e.message; render(); });
        } })
      ]), notice ? el('p', { class: 'msg', role: 'alert', text: notice }) : null]);
    }
    return el('div', { class: 'acct' }, [
      el('div', { class: 'who' }, [el('strong', { text: u.name || u.email || 'Signed in' }), el('a', { class: 'small', href: ACCOUNT, text: 'Manage your Dimau account' })]),
      el('button', { class: 'quiet', type: 'button', text: 'Sign out', onclick: function () {
          var name = u.name ? ', ' + u.name : '';
          if (!window.confirm('Sign out' + name + '?')) return;
          auth.signOut();
          notice = 'Moce mada' + name + '. ' + nextExitFarewell();
          render();
        } })
    ]);
  }

  function render() {
    if (!sheet || sheet.hidden) return;
    var panel = sheet.querySelector('.panel');
    panel.textContent = '';
    panel.appendChild(el('div', { class: 'top' }, [el('div', {}, [el('h2', { id: 'dsa-title', text: 'Dimau apps', tabindex: '-1' }),
        el('p', { text: 'Every Dimau app, one account' })]),
      el('button', { class: 'x', type: 'button', 'aria-label': 'Close', text: '×', onclick: close })]));
    var acct = accountRow(); if (acct) panel.appendChild(acct);
    PILLARS.forEach(function (p) {
      var apps = p.apps.filter(function (a) { return a.flag !== 'hidden'; });
      if (!apps.length) return;
      panel.appendChild(el('h3', { text: p.name }));
      panel.appendChild(el('ul', {}, apps.map(function (a) {
        var here = a.id === APP;
        return el('li', {}, [el('a', { href: link(a), title: a.name + ' · ' + a.purpose + (here ? ' (this app)' : ''), 'aria-current': here ? 'page' : null,
          'aria-label': a.name + ', ' + a.purpose + (a.flag === 'sandbox' ? ', test only' : '') + (here ? ', this app' : ''), onclick: function () { count(a); } }, [
          el('span', { class: 'ico p-' + p.id }, [icon(a.id)]),
          el('span', { class: 'n', text: a.name }),
          a.flag === 'sandbox' ? el('span', { class: 'tag', text: 'Test' }) : null,
          here ? el('span', { class: 'here', 'aria-hidden': 'true' }) : null
        ])]);
      })));
    });
  }

  function trap(e, box) {
    if (e.key === 'Escape') { e.preventDefault(); closeAll(); return; }
    if (e.key !== 'Tab') return;
    var f = [].slice.call(box.querySelectorAll('a[href],button,iframe,[tabindex]:not([tabindex="-1"])'));
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1], active = host.shadowRoot.activeElement;
    if (e.shiftKey && (active === first || !active)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
  }

  function ensureHost() {
    if (host) return;
    host = el('div', { 'data-dimau-super-app': '' });
    var sr = host.attachShadow({ mode: 'open' });
    sr.appendChild(el('style', { text: CSS }));
    sheet = el('div', { class: 'scrim', hidden: true, onclick: function (e) { if (e.target === sheet) close(); } },
      [el('div', { class: 'panel dsa', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'dsa-title' })]);
    sheet.addEventListener('keydown', function (e) { trap(e, sheet); });
    sr.appendChild(sheet);
    doc.body.appendChild(host);
  }

  function open() {
    ensureHost(); watchSotaMember(); lastFocus = doc.activeElement; sheet.hidden = false; render();
    setExpanded(true);
    var t = sheet.querySelector('#dsa-title'); if (t) t.focus();
  }
  function close() {
    if (!sheet || sheet.hidden) return;
    sheet.hidden = true; notice = ''; setExpanded(false);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function setExpanded(v) { [].forEach.call(doc.querySelectorAll('[data-dimau-shell-open]'), function (b) { b.setAttribute('aria-expanded', v ? 'true' : 'false'); }); }

  function openVolau() {
    ensureHost(); watchSotaMember(); lastFocus = doc.activeElement;
    if (!volauSheet) {
      var src = new URL(VOLAU); src.searchParams.set('from', APP || 'dimau');
      volauSheet = el('div', { class: 'scrim', onclick: function (e) { if (e.target === volauSheet) closeVolau(); } }, [
        el('div', { class: 'vpanel', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Volau assistant' }, [
          el('div', { class: 'top' }, [el('h2', { text: 'Volau' }), el('button', { class: 'x', type: 'button', 'aria-label': 'Close Volau', text: '×', onclick: closeVolau })]),
          el('iframe', { title: 'Volau assistant', src: src.toString(), loading: 'lazy', referrerpolicy: 'strict-origin-when-cross-origin', allow: '' })])]);
      volauSheet.addEventListener('keydown', function (e) { trap(e, volauSheet); });
      host.shadowRoot.appendChild(volauSheet);
    }
    volauSheet.hidden = false;
    var x = volauSheet.querySelector('.x'); if (x) x.focus();
  }
  function closeVolau() { if (volauSheet && !volauSheet.hidden) { volauSheet.hidden = true; if (lastFocus && lastFocus.focus) lastFocus.focus(); } }
  function closeAll() { close(); closeVolau(); }

  function fabs() {
    var hasTrigger = !!doc.querySelector('[data-dimau-shell-open]');
    var wantLauncher = ds.launcher ? ds.launcher === 'float' : !hasTrigger;
    var wantVolau = ds.volau !== 'off';
    if (!wantLauncher && !wantVolau) return;
    ensureHost();
    var bottom = doc.body.classList.contains('dps-has-nav') ? 'calc(64px + env(safe-area-inset-bottom) + 16px)' : 'calc(16px + env(safe-area-inset-bottom))';
    if (wantLauncher) host.shadowRoot.appendChild(el('button', { class: 'fab launch', type: 'button', 'aria-label': 'Dimau apps', 'aria-haspopup': 'dialog', style: 'bottom:' + bottom, onclick: open },
      [el('span', { 'aria-hidden': 'true', text: '⋮⋮⋮' })]));
    if (wantVolau) host.shadowRoot.appendChild(el('button', { class: 'fab volau', type: 'button', 'aria-label': 'Ask Volau', 'aria-haspopup': 'dialog', style: 'bottom:' + bottom, onclick: openVolau, text: 'V' }));
  }

  function message(err) { return err === 'denied' ? 'Sign-in was cancelled. Nothing was shared.' : 'Sign-in did not finish. Please try again.'; }
  function start() {
    if (CALLBACK_PAGE) {
      // dimau-sso-callback.html: finish the sign-in, then always leave for the page the person started on.
      auth.handleCallback(START).then(function (r) {
        if (r.handled && !r.ok) { try { root.sessionStorage.setItem(NOTICE, r.error); } catch (e) { /* storage blocked */ } }
        if (!r.handled || !r.navigated) root.location.replace('/');
      });
      return;
    }
    doc.addEventListener('click', function (e) {
      var t = e.target && e.target.closest && e.target.closest('[data-dimau-shell-open]');
      if (t) { e.preventDefault(); open(); }
    });
    fabs();
    var pendingNotice = null;
    try { pendingNotice = root.sessionStorage.getItem(NOTICE); root.sessionStorage.removeItem(NOTICE); } catch (e) { /* storage blocked */ }
    if (pendingNotice) { notice = message(pendingNotice); open(); }
    // Pages that are themselves the registered redirect URI also finish sign-in here.
    auth.handleCallback(START).then(function (r) { if (r.handled && !r.ok) { notice = message(r.error); open(); } });
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start); else start();
})(typeof window !== 'undefined' ? window : globalThis);
