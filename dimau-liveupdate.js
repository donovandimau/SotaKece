/* Dimau Live Update — deliver shell bundles to the Capacitor store apps without a store release.
 *
 * Only meant for the store shells (mobile/): in a normal browser it does nothing, because there is
 * no native updater to talk to and the browser already gets site deploys instantly. Inside the shell
 * the loaded page is the live site, so this script rides on it:
 *
 *   1. notifyAppReady() — keeps the running bundle active. A bundle that never confirms
 *      (broken update) is rolled back by the plugin to the last working one.
 *   2. It checks /live-updates/manifest.json once per page load (8 s after load, so start-up
 *      work is never delayed). If the manifest carries a newer bundle than the one this
 *      shell last applied, it downloads the zip, remembers it, and applies it — the app
 *      reloads into the delivered bundle.
 *
 * There is no Capgo cloud and no build step: the zip and manifest are plain files on this site
 * (live-updates/), served by the same Cloudflare Worker. Manual mode means we decide when to
 * download; the manifest is fetched with cache: 'no-store' so it always revalidates. The manifest
 * carries the zip's sha256 checksum — the plugin requires it and verifies the download before use.
 *
 * The shell only re-applies what its own storage has not seen, so manifest versions must be unique
 * (use dates or build numbers, e.g. 20261130-1). A native store update starts fresh (resetWhenUpdate
 * clears delivered bundles), and the store build then contains the newer site itself.
 *
 * Use:  <script src="/dimau-liveupdate.js" defer></script>   (only in pages the shell opens)
 */
(function () {
  'use strict';
  if (window.DimauLiveUpdate) return;
  var native = false;
  try {
    native = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform() &&
                window.Capacitor.Plugins && window.Capacitor.Plugins.CapacitorUpdater);
  } catch (e) {}
  if (!native) return;
  var plugin = window.Capacitor.Plugins.CapacitorUpdater;
  var KEY = 'dimau.liveupdate';
  function log(a, b) { try { console.log('[liveupdate]', a, b === undefined ? '' : b); } catch (e) {} }
  // Confirm the shell is running so the current bundle (built-in or delivered) is kept.
  try { if (plugin.notifyAppReady) Promise.resolve(plugin.notifyAppReady()).then(function (r) { log('ready', r); }); } catch (e) {}
  function applied() {
    try { return (JSON.parse(localStorage.getItem(KEY) || '{}').version) || ''; } catch (e) { return ''; }
  }
  function check() {
    var BASE = 'https://raw.githubusercontent.com/donovandimau/SotaKece/agent/claude/capacitor-updater-live-update-poc/1/'; // TEST BUILD ONLY — reverted after the emulator run
    fetch(BASE + 'live-updates/manifest.json', { cache: 'no-store' }).then(function (r) {
      return r.ok ? r.json() : null;
    }).then(function (m) {
      if (!m || !m.version || !m.url || !m.checksum) return log('no manifest');
      if (m.version === applied()) return log('up to date', m.version);
      log('downloading', m.version);
      return plugin.download({ url: new URL(m.url, BASE).href, version: String(m.version), checksum: String(m.checksum) }).then(function (bundle) {
        try { localStorage.setItem(KEY, JSON.stringify({ version: String(m.version), at: Date.now() })); } catch (e) {}
        log('applying', m.version);
        return plugin.set(bundle); // reloads the app into the delivered bundle
      }).catch(function (e) { log('apply failed', e && (e.message || e)); });
    }, function (e) { log('manifest fetch failed', e && (e.message || e)); }).catch(function (e) { log('check failed', e && (e.message || e)); });
  }
  var start = function () { setTimeout(check, 8000); };
  if (document.readyState === 'complete') start(); else window.addEventListener('load', start);
  window.DimauLiveUpdate = { applied: applied, check: check };
})();
