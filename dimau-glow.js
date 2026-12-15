/* Dimau glow kit, 1 Dec 2026 (the owner: "Every image is to animate and expand, and all content is to light up when you hover over them").
   Shared file: the same bytes go into every Dimau app, with /dimau-glow.css.
   - Content photos (at least 120 x 90 on screen) drift slowly, grow and brighten on hover, and open full size in a glass box on click/tap.
     A photo inside a link or button still follows the link; it only animates.
   - Photo cards (.pc with a --pc-img picture) get a moving copy of their picture behind the words.
   - Cards, panels, tiles, figures and articles light up on hover or keyboard focus.
   - Pop-up boxes (dialogs, modals, popovers, tooltips, menus, drawers) become frosted glass in their own colour (data-no-glass opts out).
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

  // Glass pop-ups (2 Dec 2026, the owner: "glassmorphism to popup boxes"): any floating box (dialog, modal, popover, tooltip,
  // menu, drawer, sheet, toast) with a solid background keeps its own colour but turns see-through, over a blur of the page.
  // Boxes an app already made see-through, and full-screen overlays, are left as they are. Opt out with data-no-glass.
  var POP = "dialog,[popover],[role=dialog],[role=alertdialog],[role=tooltip],[role=menu],[role=listbox],[aria-modal=true],[class*=modal i],[class*=popup i],[class*=popover i],[class*=tooltip i],[class*=dropdown i],[class*=sheet i],[class*=drawer i],[class*=toast i],[class*=lightbox i]";
  var noGlass = window.matchMedia && matchMedia("(prefers-reduced-transparency: reduce)").matches;
  function glass(el) {
    if (noGlass || el.hasAttribute("data-dg-glass")) return;
    var cs = getComputedStyle(el);
    if (el.tagName !== "DIALOG" && !el.hasAttribute("popover") && cs.position !== "fixed" && cs.position !== "absolute") return;
    glassBox(el);
  }
  function glassBox(el) {
    if (noGlass || el.hasAttribute("data-dg-glass") || (el.closest && el.closest("[data-no-glass],.dg-box,html.dg-off"))) return;
    var cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden") return;
    var r = el.getBoundingClientRect();
    if (!r.width || !r.height || (r.width > innerWidth * 0.96 && r.height > innerHeight * 0.9)) return; // an overlay, not the box
    if (cs.backgroundImage && cs.backgroundImage !== "none") return;
    var m = cs.backgroundColor.match(/rgba?\(([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:[ ,/]+([\d.]+%?))?/);
    if (!m) return;
    var a = m[4] == null ? 1 : (m[4].slice(-1) === "%" ? parseFloat(m[4]) / 100 : +m[4]);
    if (a < 0.95) return; // already see-through (or no box at all)
    var light = (0.299 * m[1] + 0.587 * m[2] + 0.114 * m[3]) > 140;
    el.setAttribute("data-dg-glass", light ? "light" : "dark");
    el.style.setProperty("background-color", "rgba(" + m[1] + "," + m[2] + "," + m[3] + "," + (light ? 0.72 : 0.66) + ")", "important");
    // Inner sections painted in the same solid colour (a header and body inside the box) would hide the glass: clear them.
    var same = "rgb(" + m[1] + ", " + m[2] + ", " + m[3] + ")";
    (function clear(p, d) {
      [].forEach.call(p.children, function (c) {
        if (c.matches("input,textarea,select,button,img,video,canvas,svg")) return;
        if (getComputedStyle(c).backgroundColor === same && c.getBoundingClientRect().width >= r.width * 0.85) c.style.setProperty("background-color", "transparent", "important");
        if (d < 2) clear(c, d + 1);
      });
    })(el, 0);
  }
  // A full-screen layer near the top of the page (the shared sign-in box, many app modals): the box inside it is the pop-up.
  function overlays() {
    document.querySelectorAll("body>*,body>*>*").forEach(function (ov) {
      if (ov.hasAttribute("data-dg-ov") || ov.matches("script,style,link,main,header,footer,nav,.dg-box")) return;
      var cs = getComputedStyle(ov);
      if (cs.position !== "fixed" || cs.display === "none" || cs.visibility === "hidden" || +cs.opacity < 0.05) return;
      var r = ov.getBoundingClientRect();
      if (r.width < innerWidth * 0.96 || r.height < innerHeight * 0.9) return;
      // Only a see-through dimming layer (a scrim), never a full-screen app shell such as a map.
      var sa = cs.backgroundColor.match(/rgba\([^)]*[ ,/]([\d.]+)\)$/);
      if (!(sa && +sa[1] > 0.05 && +sa[1] < 0.95) && (!cs.backdropFilter || cs.backdropFilter === "none")) return;
      var q = [].slice.call(ov.children), d = 0;
      while (q.length && d < 4) {
        var next = [];
        for (var i = 0; i < q.length; i++) {
          var c = q[i], cr = c.getBoundingClientRect();
          if (cr.width > 160 && cr.height > 60 && cr.width < innerWidth * 0.96) {
            var before = c.hasAttribute("data-dg-glass");
            glassBox(c);
            if (before || c.hasAttribute("data-dg-glass") || getComputedStyle(c).backgroundColor !== "rgba(0, 0, 0, 0)") { ov.setAttribute("data-dg-ov", ""); return; }
          }
          next = next.concat([].slice.call(c.children));
        }
        q = next; d++;
      }
    });
  }
  var popTimer;
  function popAll() { document.querySelectorAll(POP).forEach(glass); overlays(); }
  function popScan() {
    clearTimeout(popTimer);
    popTimer = setTimeout(popAll, 60);
    setTimeout(popAll, 450); // after opening animations
  }

  function scan(root) {
    if (!root || !root.querySelectorAll) return;
    if (root.matches && root.matches(POP)) glass(root);
    root.querySelectorAll(POP).forEach(glass);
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
    window.__dimauGlowStarted = 1;
    scan(document.body);
    new MutationObserver(function (list) {
      list.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n.nodeType === 1 && !(n.classList && (n.classList.contains("dg-bg") || n.classList.contains("dg-box")))) scan(n); }); });
    }).observe(document.body, { childList: true, subtree: true });
    // Pop-ups that were already in the page and only get shown: look again after anything that might open one.
    ["click", "keyup", "focusin", "touchend"].forEach(function (t) { document.addEventListener(t, popScan, { passive: true, capture: true }); });
  }
  // Hovering something not tagged yet (it was hidden when the page loaded) tags it on the spot.
  var hoverPop = 0;
  document.addEventListener("pointerover", function (e) {
    var t = e.target; if (!t.closest) return; if (t.matches("img")) tagImg(t); var c = t.closest(CARD); if (c) tagCard(c);
    if (window.__dimauGlowStarted && Date.now() - hoverPop > 250) { hoverPop = Date.now(); popScan(); } // hover tooltips
  }, { passive: true });
  // Start after the page's own scripts have built it (React must finish first, or it would undo our changes).
  function later() { setTimeout(start, 600); }
  if (document.readyState === "complete") later(); else window.addEventListener("load", later, { once: true });
})();
