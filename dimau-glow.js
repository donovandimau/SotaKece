/* Dimau glow kit, 1 Dec 2026 (Donovan: "Every image is to animate and expand, and all content is to light up when you hover over them").
   Shared file: the same bytes go into every Dimau app, with /dimau-glow.css.
   - Content photos (at least 120 x 90 on screen) drift slowly, grow and brighten on hover, and open full size in a glass box on click/tap.
     A photo inside a link or button still follows the link; it only animates.
   - Photo cards (.pc with a --pc-img picture) get a moving copy of their picture behind the words.
   - Cards, panels, tiles, figures and articles light up on hover or keyboard focus.
   Opt out on any element (and everything inside it) with data-no-glow. Logos, icons, the header, nav and maps are left alone. */
(function () {
  if (window.__dimauGlow) return;
  window.__dimauGlow = 1;
  var SKIP = "[data-no-glow],header,nav,footer nav,dialog,.dg-box,svg,canvas,[class*=logo],[class*=icon],[class*=avatar],[class*=orb],[class*=globe],#products,.maplibregl-map,.leaflet-container,.cesium-viewer";
  var CARD = ".pc,figure,article,[class*=card],[class*=panel],[class*=tile],[class*=story],.ag-cell,.fact,.ms-fact";
  function skip(el) { return !!(el.closest && el.closest(SKIP)); }

  function tagImg(img) {
    if (img.hasAttribute("data-dg") || skip(img)) return;
    var r = img.getBoundingClientRect();
    if (r.width < 120 || r.height < 90) { if (!img.complete) img.addEventListener("load", function () { tagImg(img); }, { once: true }); return; }
    img.setAttribute("data-dg", img.closest("a,button,[role=button],label") ? "link" : "img");
    var p = img.parentElement;
    if (p) {
      var pr = p.getBoundingClientRect();
      // Clip the growth only when the parent is the photo's own box, so nothing else gets cut off.
      if (Math.abs(pr.width - r.width) < 6 && Math.abs(pr.height - r.height) < 6) p.setAttribute("data-dg-frame", "");
      else if (getComputedStyle(p).overflow === "visible" && p.children.length === 1) p.setAttribute("data-dg-frame", "");
    }
  }

  function tagCard(el) {
    if (el.hasAttribute("data-dgc") || skip(el)) return;
    var r = el.getBoundingClientRect();
    if (!r.height) return; // hidden for now (closed tab); tagged when it shows or is hovered
    el.setAttribute("data-dgc", "");
    var up = el.parentElement && el.parentElement.closest("[data-dg-glow]"), ur = up && up.getBoundingClientRect();
    var twin = ur && Math.abs(ur.width - r.width) < 8 && Math.abs(ur.height - r.height) < 8; // same box as a glowing parent: one glow is enough
    if (!twin && r.height < 1100 && r.width < window.innerWidth * 0.98 + 1) el.setAttribute("data-dg-glow", "");
    if (el.classList.contains("pc") && !el.querySelector(":scope > .dg-bg") && getComputedStyle(el).getPropertyValue("--pc-img").trim()) {
      var bg = document.createElement("i");
      bg.className = "dg-bg";
      bg.setAttribute("aria-hidden", "true");
      el.insertBefore(bg, el.firstChild);
      el.setAttribute("data-dg-bg", "");
    }
  }

  function scan(root) {
    if (!root || !root.querySelectorAll) return;
    if (root.matches && root.matches("img")) tagImg(root);
    root.querySelectorAll("img").forEach(tagImg);
    if (root.matches && root.matches(CARD)) tagCard(root);
    root.querySelectorAll(CARD).forEach(tagCard);
  }

  var box, boxImg, boxCap, lastFocus;
  function open(img) {
    if (!box) {
      box = document.createElement("div");
      box.className = "dg-box";
      box.setAttribute("role", "dialog");
      box.setAttribute("aria-modal", "true");
      box.setAttribute("aria-label", "Photo");
      box.innerHTML = '<figure><img alt=""><figcaption></figcaption></figure><button type="button" class="dg-x" aria-label="Close">×</button>';
      // Inline so an app's own site-wide button style cannot square it off.
      box.querySelector("button").style.cssText = "border-radius:50%!important;width:44px!important;height:44px!important;min-width:0!important;padding:0!important;font-size:26px!important;color:#fff!important;-webkit-text-fill-color:#fff!important;background:rgba(4,20,46,.45)!important;border:1px solid rgba(255,255,255,.6)!important";
      boxImg = box.querySelector("img");
      boxCap = box.querySelector("figcaption");
      box.addEventListener("click", function (e) { if (e.target === box || e.target.closest("button")) close(); });
      document.addEventListener("keydown", function (e) { if (e.key === "Escape" && box.isConnected && box.classList.contains("dg-open")) close(); });
    }
    lastFocus = document.activeElement;
    boxImg.src = img.currentSrc || img.src;
    boxImg.alt = img.alt || "";
    boxCap.textContent = img.alt || "";
    boxCap.hidden = !img.alt;
    document.body.appendChild(box);
    void box.offsetWidth; // start from the closed look so the zoom-in plays
    box.classList.add("dg-open");
    box.querySelector("button").focus({ preventScroll: true });
    if (window.dimau && window.dimau.track) try { window.dimau.track("photo_expand", { src: (img.getAttribute("src") || "").slice(0, 120) }); } catch { /* tracking is optional */ }
  }
  function close() {
    box.classList.remove("dg-open");
    setTimeout(function () { if (box.parentNode && !box.classList.contains("dg-open")) box.remove(); }, 300);
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  document.addEventListener("click", function (e) {
    if (!e.target.closest) return;
    var img = e.target.closest("img[data-dg=img]");
    // Some photos sit under a see-through layer of their own frame; a click on that frame means the photo.
    if (!img) { var fr = e.target.closest("[data-dg-frame]"); img = fr && !e.target.closest("a,button,input,select,textarea,label,[role=button]") && fr.querySelector(":scope > img[data-dg=img]"); }
    if (!img || e.defaultPrevented) return;
    e.preventDefault();
    open(img);
  });

  function start() {
    scan(document.body);
    new MutationObserver(function (list) {
      list.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n.nodeType === 1 && !(n.classList && (n.classList.contains("dg-bg") || n.classList.contains("dg-box")))) scan(n); }); });
    }).observe(document.body, { childList: true, subtree: true });
  }
  // Hovering something not tagged yet (it was hidden when the page loaded) tags it on the spot.
  document.addEventListener("pointerover", function (e) { var t = e.target; if (!t.closest) return; if (t.matches("img")) tagImg(t); var c = t.closest(CARD); if (c) tagCard(c); }, { passive: true });
  // Start after the page's own scripts have built it (React must finish first, or it would undo our changes).
  function later() { setTimeout(start, 600); }
  if (document.readyState === "complete") later(); else window.addEventListener("load", later, { once: true });
})();
