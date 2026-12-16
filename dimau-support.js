/* Dimau "Support this calculator" box (Dec 2026).
   A voluntary one-off contribution through a Stripe Payment Link. Nothing is
   unlocked or withheld: the app stays free for everyone (owner rule "All apps
   free until 7 Nov 2027"; support links were his choice on 13 Dec 2026).
   No network call is made here: the box is drawn from the script tag's data.

   <div id="dimauSupport"></div>
   <script src="/dimau-support.js" data-link="https://buy.stripe.com/..." data-show="on"
     data-name="My Debt Calculator" data-host="mydebtcalculator.app" defer></script>

   Optional: data-text and data-thanks replace the main sentence and the
   thank-you sentence for an app the standard wording does not suit. Plain text
   only; without them the standard wording shows.

   Stripe sends the visitor back with ?support=1; the box then says thank you
   and the parameter is removed from the address bar. Anyone can type that
   address, so the wording never claims a payment was made. */
(function () {
  'use strict';
  var tag = document.currentScript;
  if (!tag) return;
  /* Hidden until switched on (owner, 13 Dec 2026: "set it up but keep it all hidden, for now").
     To show the box, add data-show="on" to the script tag. */
  if (tag.getAttribute('data-show') !== 'on') return;
  var link = tag.getAttribute('data-link') || '';
  var name = tag.getAttribute('data-name') || 'this calculator';
  var text = (tag.getAttribute('data-text') || '').trim();
  var thanksText = (tag.getAttribute('data-thanks') || '').trim();
  var host = tag.getAttribute('data-host') || location.hostname;
  /* Only a Stripe Payment Link: keep just its id and rebuild the address from a
     fixed prefix, so nothing from the page can become a javascript: or other link. */
  var m = /^https:\/\/buy\.stripe\.com\/([A-Za-z0-9_-]{6,64})$/.exec(link);
  if (!m) return;
  var linkId = m[1];

  function el(t, css, text) {
    var n = document.createElement(t);
    if (css) n.style.cssText = css;
    if (text != null) n.textContent = text;
    return n;
  }

  function thanked() {
    try {
      var u = new URL(location.href);
      if (u.searchParams.get('support') !== '1') return false;
      u.searchParams.delete('support');
      history.replaceState(history.state, '', u.pathname + u.search + u.hash);
      return true;
    } catch (e) { return false; }
  }

  function draw() {
    var mount = document.getElementById('dimauSupport');
    if (!mount || mount.getAttribute('data-drawn')) return;
    mount.setAttribute('data-drawn', '1');
    var thanks = thanked();

    var sec = el('section',
      'max-width:900px;margin:28px auto;padding:20px 22px;box-sizing:border-box;' +
      'border:1px solid var(--line,#cbd5e1);border-radius:14px;' +
      'background:var(--card,#fff);color:var(--ink,#0f172a);font-family:inherit');
    sec.className = 'dimau-support';
    sec.setAttribute('aria-labelledby', 'dimauSupportTitle');
    sec.setAttribute('data-no-feature', '');

    var h = el('h2', 'margin:0 0 6px;font-size:19px;line-height:1.3;color:inherit',
      thanks ? 'Thank you' : 'Support ' + name);
    h.id = 'dimauSupportTitle';
    var p = el('p', 'margin:0 0 14px;font-size:14.5px;line-height:1.55;color:inherit',
      thanks
        ? thanksText || 'If you have just chipped in, thank you: it helps keep ' + name + ' free for everyone.'
        : text || name.charAt(0).toUpperCase() + name.slice(1) + ' is free, with nothing locked away. If it helped you, you can chip in to keep it free and improving. Entirely optional.');
    sec.appendChild(h);
    sec.appendChild(p);

    if (!thanks) {
      var a = el('a',
        'display:inline-flex;align-items:center;justify-content:center;min-height:48px;' +
        'padding:12px 22px;border-radius:10px;font-weight:700;font-size:15.5px;text-decoration:none;' +
        'background:var(--teal,var(--accent,#0f766e));color:var(--btn-primary-ink,#fff)',
        'Support with a one-off amount');
      a.href = 'https://buy.stripe.com/' + encodeURIComponent(linkId);
      a.rel = 'noopener';
      a.setAttribute('data-support-kind', 'once');
      sec.appendChild(a);
      sec.appendChild(el('p', 'margin:8px 0 0;font-size:13px;line-height:1.5;opacity:.85;color:inherit',
        'You choose the amount on the next page (from £2).'));
    }

    sec.appendChild(el('p', 'margin:12px 0 0;font-size:12.5px;line-height:1.5;opacity:.8;color:inherit',
      'Payments go to Dimau Ventures Ltd, the UK company that builds and runs ' + host +
      '. This is not a charity donation and is not tax-deductible. Secure checkout by Stripe.'));

    mount.appendChild(sec);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', draw);
  else draw();
})();
