/* Sota Kece — the answer form on an event invite page (/e/<token>, made by api/event.js).
   A guest with no account says going / maybe / can't, gives a name (email and phone optional), picks a
   reminder and can download the event for their own calendar (.ics). Answers go to
   bv_event_guest_rsvp (supabase/migrations/20261206120000_sota_event_guests.sql) with the publishable
   key only. The private key that lets this phone change or remove its own answer is kept in
   localStorage. Sota Kece sends no emails or texts: the reminder is an alarm inside the calendar file. */
(function (root) {
  'use strict';
  var SOTA_URL = 'https://xnxmumbvgtmlpenutlii.supabase.co';
  var SOTA_KEY = 'sb_publishable_WFJ3jKwImNhGdTdrS9W6mg_3CUSUYIM';
  var TRIGGER = { '1h': '-PT1H', '1d': '-P1D', '1w': '-P1W' };
  var SAY = {
    NAME_NEEDED: 'Please write your name.', BAD_STATUS: 'Choose going, maybe or can\'t.', BAD_EMAIL: 'That email does not look right.',
    BAD_PHONE: 'Phone numbers can only have digits, spaces, brackets, dashes and a + at the start.', BAD_REMINDER: 'Pick a reminder from the list.',
    EVENT_CLOSED: 'This event is closed for answers.', EVENT_FULL: 'This event has as many answers as it can take.', TOO_MANY: 'Lots of people are answering right now. Please try again in a minute.', NOT_FOUND: 'This link has been turned off by the host.'
  };

  /* ---------------------------------------------------------------- calendar file (RFC 5545) */
  function icsText(s) { return String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n'); }
  function icsTime(d) { return new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); }
  function utf8Len(ch) { var c = ch.codePointAt(0); return c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4; }
  // Lines longer than 75 bytes are folded: CRLF then a space.
  function fold(line) {
    var out = '', n = 0;
    Array.from(line).forEach(function (ch) {
      var len = utf8Len(ch);
      if (n + len > 75) { out += '\r\n '; n = 1; }
      out += ch; n += len;
    });
    return out;
  }
  function ics(ev, reminder, now) {
    var start = new Date(ev.starts_at), end = ev.ends_at ? new Date(ev.ends_at) : new Date(start.getTime() + 3 * 3600 * 1000);
    var desc = [ev.about || '', 'Invited by ' + (ev.host || 'a friend') + ' on Sota Kece.', ev.url || ''].filter(Boolean).join('\n\n');
    var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Sota Kece//Event invite//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      'BEGIN:VEVENT', 'UID:' + String(ev.token || '').slice(0, 24) + '@sotakece.com', 'DTSTAMP:' + icsTime(now || Date.now()),
      'DTSTART:' + icsTime(start), 'DTEND:' + icsTime(end), 'SUMMARY:' + icsText(ev.title)];
    if (ev.place) lines.push('LOCATION:' + icsText(ev.place));
    lines.push('DESCRIPTION:' + icsText(desc));
    if (ev.url) lines.push('URL:' + ev.url);
    if (TRIGGER[reminder]) lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsText(ev.title), 'TRIGGER:' + TRIGGER[reminder], 'END:VALARM');
    lines.push('END:VEVENT', 'END:VCALENDAR');
    return lines.map(fold).join('\r\n') + '\r\n';
  }
  function fileName(title) { return (String(title || 'event').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'event') + '.ics'; }

  function say(err) {
    var m = (err && err.message) || '';
    for (var k in SAY) if (m.indexOf(k) !== -1) return SAY[k];
    return 'That did not go through. Check your connection and try again.';
  }

  /* ---------------------------------------------------------------- the page */
  function mount(doc, win, fetcher) {
    var dataEl = doc.getElementById('ev-data'); if (!dataEl) return null;
    var ev; try { ev = JSON.parse(dataEl.textContent); } catch (_) { return null; }
    var form = doc.querySelector('[data-ev-form]'), done = doc.querySelector('[data-ev-done]');
    var msg = doc.querySelector('[data-ev-msg]'), doneMsg = doc.querySelector('[data-ev-done-msg]'), countEl = doc.querySelector('[data-ev-count]');
    function F(n) { return form.elements.namedItem(n); }
    var store = 'sk-event:' + ev.token, last = { reminder: '1d' };
    function getKey() { try { return win.localStorage.getItem(store); } catch (_) { return null; } }
    function setKey(k) { try { if (k) win.localStorage.setItem(store, k); else win.localStorage.removeItem(store); } catch (_) {} }
    async function rpc(name, args) {
      var r = await fetcher(SOTA_URL + '/rest/v1/rpc/' + name, { method: 'POST', headers: { apikey: SOTA_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
      var body = null; try { body = await r.json(); } catch (_) {}
      if (!r.ok) throw new Error((body && body.message) || 'request failed');
      return body;
    }
    function counts(o) { if (countEl && o) countEl.textContent = (Number(o.going) || 0) + ' going' + (Number(o.maybe) ? ', ' + Number(o.maybe) + ' maybe' : ''); }
    function showDone(status, reminder) {
      last = { status: status, reminder: reminder };
      if (!form || !done) return;
      form.hidden = true; done.hidden = false;
      doneMsg.textContent = ({ going: 'Thanks, you are going.', maybe: 'Thanks, you are a maybe.', no: 'Thanks for letting them know you can\'t come.' })[status] || 'Thanks.';
      var icsBtn = done.querySelector('[data-ev-ics]'); if (icsBtn) icsBtn.hidden = status === 'no';
    }
    function fill(mine) {
      if (!form || !mine) return;
      F('who').value = mine.name || ''; F('email').value = mine.email || ''; F('phone').value = mine.phone || '';
      F('reminder').value = mine.reminder || 'none';
      Array.prototype.forEach.call(form.querySelectorAll('input[name=status]'), function (r) { r.checked = r.value === mine.status; });
    }
    function download() {
      var text = ics(ev, last.reminder);
      var blob = new win.Blob([text], { type: 'text/calendar;charset=utf-8' });
      var a = doc.createElement('a'); a.href = win.URL.createObjectURL(blob); a.download = fileName(ev.title);
      doc.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { try { win.URL.revokeObjectURL(a.href); } catch (_) {} }, 1000);
      return text;
    }
    if (form) form.addEventListener('submit', async function (e) {
      e.preventDefault();
      var status = (form.querySelector('input[name=status]:checked') || {}).value, name = F('who').value.trim();
      msg.hidden = true;
      if (!status) { msg.textContent = 'Choose going, maybe or can\'t.'; msg.hidden = false; return; }
      if (!name) { msg.textContent = 'Please write your name.'; msg.hidden = false; F('who').focus(); return; }
      var btn = form.querySelector('button[type=submit]'); btn.disabled = true;
      try {
        var out = await rpc('bv_event_guest_rsvp', { p_token: ev.token, p_name: name, p_status: status, p_reminder: F('reminder').value,
          p_email: F('email').value.trim() || null, p_phone: F('phone').value.trim() || null, p_key: getKey() });
        setKey(out && out.key);
        showDone(status, F('reminder').value);
        try { counts(await rpc('bv_event_guest_open', { p_token: ev.token })); } catch (_) {}
      } catch (err) { msg.textContent = say(err); msg.hidden = false; }
      btn.disabled = false;
    });
    if (done) done.addEventListener('click', async function (e) {
      var t = e.target;
      if (t.closest('[data-ev-ics]')) return download();
      if (t.closest('[data-ev-change]')) { done.hidden = true; form.hidden = false; return; }
      if (t.closest('[data-ev-forget]')) {
        if (!win.confirm('Remove your answer, name, email and phone from this event?')) return;
        try {
          await rpc('bv_event_guest_forget', { p_token: ev.token, p_key: getKey() });
          setKey(null); form.reset(); done.hidden = true; form.hidden = false;
          msg.textContent = 'Removed. Nothing of yours is kept for this event.'; msg.hidden = false;
          try { counts(await rpc('bv_event_guest_open', { p_token: ev.token })); } catch (_) {}
        } catch (err) { doneMsg.textContent = say(err); }
      }
    });
    // Coming back on the same phone: show the answer already given.
    var ready = (async function () {
      var key = getKey(); if (!key || !form) return;
      try {
        var o = await rpc('bv_event_guest_open', { p_token: ev.token, p_key: key });
        if (o && o.mine) { fill(o.mine); showDone(o.mine.status, o.mine.reminder); counts(o); } else setKey(null);
      } catch (_) {}
    })();
    return { ev: ev, ready: ready, download: download };
  }

  var api = { ics: ics, fileName: fileName, fold: fold, mount: mount, say: say };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else {
    root.SotaEventGuest = api;
    if (root.document) mount(root.document, root, root.fetch.bind(root));
  }
})(typeof window !== 'undefined' ? window : this);
