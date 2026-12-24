/* Sota Kece — the Talanoa Wall.
   One feed for every member: short posts (280), quote, reply, like, repost, share.
   New posts arrive live through Supabase Realtime and wait behind a "N new" pill, so the
   list never jumps under a thumb. Pages load ahead of the scroll; Latest is pure recency,
   Hot is a velocity ranking frozen at the moment the wall opened so pages stay stable.
   Every read and write goes through bv_talanoa_* in
   supabase/migrations/20261109000000_sota_talanoa_wall.sql; the rules live in the database. */
(function () {
  'use strict';
  /* v4 id; crypto.randomUUID is missing before Safari 15.4 / Chrome 92 */
  function uuid4() { var c = window.crypto; if (c && typeof c.randomUUID === 'function') return c.randomUUID(); if (!c || !c.getRandomValues) return ''; return '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, function (d) { return (d ^ c.getRandomValues(new Uint8Array(1))[0] & 15 >> d / 4).toString(16); }); }

  var MAX = 280, PAGE = 20, PREFETCH_PX = 900, DEFAULT_MODE = 'latest', CHANNEL = 'talanoa-wall', SITE = 'https://sotakece.com';
  var SAY = {
    NOT_SIGNED_IN: 'Sign in first.', EMPTY: 'Write something first.', TOO_LONG: 'Keep it under 280 characters.',
    GONE: 'That post is gone.', NOT_YOURS: 'That is not yours to remove.',
    VOICE_BAD: 'That recording could not be used. Record it again.', VOICE_LIMIT: 'That is plenty of voice notes for today. Try again tomorrow.'
  };
  var VOICE_BUCKET = 'talanoa-voice', VOICE_MAX = 60, VOICE_PATH = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:webm|m4a|ogg)$/;
  var VOICE_TYPES = [['audio/webm;codecs=opus', 'audio/webm', 'webm'], ['audio/webm', 'audio/webm', 'webm'], ['audio/mp4', 'audio/mp4', 'm4a'], ['audio/ogg;codecs=opus', 'audio/ogg', 'ogg']];
  var rec = null, voiceOff = false;

  var client, S, toast, esc, ago, openRoom, shell, spark;
  var st = fresh(), wired = false, player = null, goTo = null;
  var AUDIO_BASE = 'https://xnxmumbvgtmlpenutlii.supabase.co/storage/v1/object/public/fiji-audio/';
  var CAUGHT_UP = 'You\'re caught up with your mates — here\'s what\'s happening across Viti &amp; the diaspora.';

  function fresh() {
    return { mode: DEFAULT_MODE, asOf: null, posts: [], offset: 0, done: false, loading: false,
             pending: 0, newest: null, thread: null, quote: null, channel: null, io: null, seq: 0, sparkHtml: null, share: null, tracks: null, catalogue: null, moments: null, picking: false };
  }
  function say(err, fallback) {
    var m = (err && err.message) || '';
    for (var k in SAY) if (m.indexOf(k) !== -1) return SAY[k];
    return fallback || 'That did not go through. Try again in a moment.';
  }
  async function rpc(name, args) {
    var r = await client.rpc(name, args || {});
    if (r.error) throw r.error;
    return r.data;
  }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function num(v) { var n = Number(v); return Number.isSafeInteger(n) && n >= 0 ? n : 0; }
  function rich(text) {
    return esc(text || '')
      .replace(/(^|[\s(])@([a-z0-9_]{2,32})/gi, function (_, pre, h) {
        return pre + '<button type="button" class="tw-mention" data-tw="room" data-handle="' + esc(h) + '">@' + esc(h) + '</button>';
      })
      .replace(/https:\/\/sotakece\.com\/t\/([a-z0-9-]{1,80})(?![a-z0-9-])/g, function (_, id) {
        var known = trackById(id);
        return known ? trackRow(known) : '<a class="tw-track-link" data-track-link="' + id + '" href="/t/' + id + '" target="_blank" rel="noopener"><span aria-hidden="true">🎵</span> Listen on Sota Kece</a>';
      })
      .replace(/\n/g, '<br>');
  }
  function trackById(id) { var list = st.catalogue || []; for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }
  /** Once the Island Mix is known, a shared song link becomes a card that plays right in the post. */
  function hydrateTracks() {
    $$('a.tw-track-link[data-track-link]').forEach(function (a) { var t = trackById(a.dataset.trackLink); if (t) a.outerHTML = trackRow(t); });
  }
  function newest(posts) {
    var m = null;
    posts.forEach(function (p) { if (!m || new Date(p.created_at) > new Date(m)) m = p.created_at; });
    return m;
  }
  /** Prepend fresh posts, never duplicating one that is already on the wall. */
  function merge(fresh, current) {
    var seen = {}, out = [];
    current.forEach(function (p) { seen[p.id] = true; });
    fresh.forEach(function (p) { if (!seen[p.id]) { seen[p.id] = true; out.push(p); } });
    return out.concat(current);
  }
  function pillText(n) { return n === 1 ? '1 new post' : n + ' new posts'; }
  function shareUrl(id) { return location.origin + location.pathname + '#talanoa=' + id; }

  /* ---------------------------------------------------------------- shared-in posts */
  /* Another Dimau site (the Fijian Bible's "Post this verse") opens sotakece.com/#talanoa-share=<text>.
     The words are kept for this tab only, the link is cleaned, and the next time the wall opens they
     are placed in the composer for the member to read, change and post themselves. Nothing is ever
     posted from a link, and the words are only ever set as plain text. */
  var SHARE_HASH = /^#talanoa-share=(.*)$/, SHARE_KEY = 'sota-talanoa-share', SHARE_TTL = 30 * 60 * 1000;
  function cleanShare(raw) {
    var text;
    try { text = decodeURIComponent(String(raw || '')); } catch (_) { return ''; }
    text = text.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000B-\u001F\u007F​-‏‪-‮⁦-⁩]/g, '')
      .replace(/\n{3,}/g, '\n\n').trim();
    return text.length > MAX ? text.slice(0, MAX - 1).trimEnd() + '…' : text;
  }
  function captureShare() {
    var m = SHARE_HASH.exec(location.hash || ''); if (!m) return false;
    var text = cleanShare(m[1]);
    try { history.replaceState(null, '', location.pathname + location.search); } catch (_) {}
    if (!text) return false;
    try { sessionStorage.setItem(SHARE_KEY, JSON.stringify({ text: text, at: Date.now() })); } catch (_) { st.share = text; }
    return true;
  }
  function pendingShare() {
    if (st.share) return st.share;
    try {
      var saved = JSON.parse(sessionStorage.getItem(SHARE_KEY) || 'null');
      if (saved && typeof saved.text === 'string' && Date.now() - saved.at < SHARE_TTL) return cleanShare(encodeURIComponent(saved.text));
      if (saved) sessionStorage.removeItem(SHARE_KEY);
    } catch (_) {}
    return '';
  }
  function applyShare() {
    var text = pendingShare(); if (!text || !S || !S.user) return false;
    var ta = document.querySelector('[data-tw-form="post"] textarea'); if (!ta || ta.value.trim()) return false;
    ta.value = text;
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    st.share = null; try { sessionStorage.removeItem(SHARE_KEY); } catch (_) {}
    try { ta.focus({ preventScroll: false }); ta.setSelectionRange(text.length, text.length); } catch (_) {}
    if (toast) toast('Your post is ready. Read it, then tap Post.');
    return true;
  }

  /* ---------------------------------------------------------------- markup */
  function avatar(p) {
    return '<button type="button" class="av tw-av" data-tw="room" data-handle="' + esc(p.handle) + '" style="background:' + esc(p.accent || '#4FA8D8') + '18" aria-label="Visit ' + esc(p.display_name || p.handle) + '\'s room">' + esc(p.avatar_emoji || '🌺') + '</button>';
  }
  function quoteBox(q) {
    if (!q) return '';
    return '<div class="tw-quote" data-tw="open" data-id="' + q.id + '" role="link" tabindex="0">' +
      '<div class="tw-head"><span>' + esc(q.avatar_emoji || '🌺') + '</span><span class="name">' + esc(q.display_name || q.handle) + '</span><span class="tw-handle">@' + esc(q.handle) + '</span><span class="spacer"></span><span class="ago">' + ago(q.created_at) + '</span></div>' +
      '<div class="tw-quote-body">' + rich(q.body) + '</div></div>';
  }
  /** The singing photo on a post (see sere-maker.js). Poster first; the video only loads on tap. */
  function sereBox(sr) {
    if (!sr || !sr.video) return '';
    return '<div class="tw-sere" data-scene="' + esc(sr.scene || 'none') + '">' +
      '<div class="tw-sere-meta"><span>🎤 Photo Sing</span>' + (sr.seconds ? '<span>' + num(sr.seconds) + 's</span>' : '') + (sr.remix_of ? '<span>🔁 remix</span>' : '') + '</div>' +
      '<video data-sere="' + esc(sr.id) + '" controls playsinline preload="none"' + (sr.poster ? ' poster="' + esc(sr.poster) + '"' : '') + ' src="' + esc(sr.video) + '"></video></div>';
  }
  /* ---------------------------------------------------------------- voice notes */
  function voiceUrl(path) {
    if (!VOICE_PATH.test(String(path || ''))) return '';
    try { var r = client.storage.from(VOICE_BUCKET).getPublicUrl(path); return (r && r.data && r.data.publicUrl) || ''; } catch (_) { return ''; }
  }
  function clock(sec) { sec = Math.max(0, Math.round(sec)); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); }
  /** A voice note on a post. Nothing downloads until the member presses play. */
  function voiceBox(v, who) {
    var url = v && voiceUrl(v.path);
    if (!url) return '';
    /* data-now-* let the note carry on in the mini-player if the page changes mid-play (sota-now-playing.js). */
    var now = ' data-now-kind="voice" data-now-title="' + esc(who ? 'Voice note from ' + who : 'Voice note') + '" data-now-id="voice:' + esc(v.path) + '"';
    return '<div class="tw-voice-note"><span class="tw-voice-meta"><span aria-hidden="true">🎙️</span> Voice note' + (num(v.seconds) ? ' · ' + clock(num(v.seconds)) : '') + '</span>' +
      '<audio controls preload="none" src="' + esc(url) + '" aria-label="Voice note"' + now + '></audio></div>';
  }
  function canRecord() {
    return !voiceOff && typeof window.MediaRecorder === 'function' && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && !!(client && client.storage);
  }
  function voiceType() {
    for (var i = 0; i < VOICE_TYPES.length; i++) { try { if (window.MediaRecorder.isTypeSupported(VOICE_TYPES[i][0])) return VOICE_TYPES[i]; } catch (_) {} }
    return null;
  }
  function voiceButton(reply) {
    return canRecord() ? '<button type="button" class="' + (reply ? 'tw-btn tw-voice-open' : 'tw-quick-act tw-voice-open') + '" data-tw="voice" aria-label="Record a voice note"><span aria-hidden="true">🎙️</span>' + (reply ? '' : ' Voice note') + '</button>' : '';
  }
  function voicePanel(form) { return form && form.querySelector('.tw-voice'); }
  function dropRec() {
    if (!rec) return;
    if (rec.timer) clearInterval(rec.timer);
    try { if (rec.recorder && rec.recorder.state !== 'inactive') { rec.recorder.onstop = null; rec.recorder.stop(); } } catch (_) {}
    if (rec.stream) rec.stream.getTracks().forEach(function (t) { try { t.stop(); } catch (_) {} });
    if (rec.url) { try { URL.revokeObjectURL(rec.url); } catch (_) {} }
    var panel = voicePanel(rec.form); if (panel) { panel.hidden = true; panel.innerHTML = ''; }
    rec = null;
  }
  function paintRec() {
    var panel = rec && voicePanel(rec.form); if (!panel) return;
    panel.hidden = false;
    if (rec.blob) {
      panel.innerHTML = '<audio controls src="' + esc(rec.url) + '" aria-label="Your recording"></audio>' +
        '<div class="tw-voice-row"><span class="tw-voice-time">' + clock(rec.seconds) + '</span><span class="spacer"></span>' +
        '<button type="button" class="tw-btn" data-tw="voice-drop">Discard</button>' +
        '<button type="button" class="btn sm" data-tw="voice-send"' + (rec.sending ? ' disabled' : '') + '>' + (rec.sending ? 'Sending…' : rec.form.dataset.replyTo ? 'Reply with voice' : 'Post voice note') + '</button></div>';
    } else {
      panel.innerHTML = '<div class="tw-voice-row" role="status"><span class="tw-voice-dot" aria-hidden="true"></span><span class="tw-voice-time">Recording ' + clock(rec.seconds) + ' / ' + clock(VOICE_MAX) + '</span><span class="spacer"></span>' +
        '<button type="button" class="tw-btn" data-tw="voice-drop">Cancel</button><button type="button" class="btn sm" data-tw="voice-stop">Stop</button></div>';
    }
  }
  /** Asked once, before the microphone: is the voice-note database change in place? A deliberately
      empty request is refused with VOICE_BAD when it is, and "no such function" when it is not. */
  var voiceCheck = null;
  function voiceReady() {
    if (voiceOff) return Promise.resolve(false);
    if (!voiceCheck) voiceCheck = client.rpc('bv_talanoa_post_voice', { p_path: '', p_seconds: 0, p_body: null, p_reply_to: null }).then(function (r) {
      if (r && r.error && voiceMissing(r.error)) { voiceOff = true; return false; }
      return true;
    }, function () { voiceCheck = null; return true; });
    return voiceCheck;
  }
  async function startVoice(form) {
    if (!S.user) return toast(SAY.NOT_SIGNED_IN);
    if (!canRecord()) return toast('This browser cannot record a voice note.');
    var kind = voiceType(); if (!kind) return toast('This browser cannot record a voice note.');
    dropRec();
    if (!(await voiceReady())) { $$('.tw-voice-open').forEach(function (b) { b.remove(); }); return toast('Voice notes are not switched on yet.'); }
    if (!form.isConnected) return;
    var stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch (_) { return toast('The microphone is blocked. Allow it for Sota Kece in your browser settings, then try again.'); }
    if (!form.isConnected) { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
    var recorder;
    try { recorder = new window.MediaRecorder(stream, { mimeType: kind[0], audioBitsPerSecond: 32000 }); }
    catch (_) { stream.getTracks().forEach(function (t) { t.stop(); }); return toast('This browser cannot record a voice note.'); }
    var mine = rec = { form: form, stream: stream, recorder: recorder, chunks: [], seconds: 0, started: Date.now(), kind: kind, blob: null, url: '', timer: 0, sending: false };
    recorder.ondataavailable = function (ev) { if (ev.data && ev.data.size) mine.chunks.push(ev.data); };
    recorder.onstop = function () {
      if (rec !== mine) return;
      clearInterval(mine.timer); mine.timer = 0;
      stream.getTracks().forEach(function (t) { try { t.stop(); } catch (_) {} });
      mine.seconds = Math.min(VOICE_MAX, Math.max(1, Math.round((Date.now() - mine.started) / 1000)));
      mine.blob = new Blob(mine.chunks, { type: kind[1] }); mine.chunks = [];
      if (!mine.blob.size) { dropRec(); return toast(SAY.VOICE_BAD); }
      mine.url = URL.createObjectURL(mine.blob); paintRec();
    };
    mine.timer = setInterval(function () {
      if (rec !== mine) return;
      mine.seconds = Math.floor((Date.now() - mine.started) / 1000);
      if (mine.seconds >= VOICE_MAX) { try { recorder.stop(); } catch (_) {} return; }
      var t = voicePanel(form) && voicePanel(form).querySelector('.tw-voice-time'); if (t) t.textContent = 'Recording ' + clock(mine.seconds) + ' / ' + clock(VOICE_MAX);
    }, 500);
    recorder.start(); paintRec();
  }
  function voiceMissing(e) {
    var m = String((e && (e.message || e.error || e.code)) || '');
    return /PGRST202|Could not find the function|Bucket not found|bucket.*not.*found|42883/i.test(m + ' ' + String((e && e.code) || ''));
  }
  async function sendVoice() {
    var mine = rec; if (!mine || !mine.blob || mine.sending) return;
    if (!S.user) return toast(SAY.NOT_SIGNED_IN);
    var form = mine.form, ta = form.querySelector('textarea'), words = (ta.value || '').trim();
    if (words.length > MAX) return toast(SAY.TOO_LONG);
    var replyTo = form.dataset.replyTo ? Number(form.dataset.replyTo) : null;
    var path = S.user.id + '/' + uuid4() + '.' + mine.kind[2];
    if (!VOICE_PATH.test(path)) return toast('This browser cannot send a voice note.');
    mine.sending = true; paintRec();
    var uploaded = false;
    try {
      var up = await client.storage.from(VOICE_BUCKET).upload(path, mine.blob, { contentType: mine.kind[1], cacheControl: '31536000', upsert: false });
      if (up && up.error) throw up.error;
      uploaded = true;
      var post = await rpc('bv_talanoa_post_voice', { p_path: path, p_seconds: mine.seconds, p_body: words || null, p_reply_to: replyTo });
      if (rec === mine) dropRec();
      ta.value = '';
      landed(post, replyTo, form);
      if (window.SKTrack) window.SKTrack('first_action', { kind: replyTo ? 'wall_reply' : 'wall_post' }, 'sk-first-action');
      toast(replyTo ? 'Replied.' : 'Posted.');
    } catch (e) {
      if (uploaded) { try { await client.storage.from(VOICE_BUCKET).remove([path]); } catch (_) {} }
      if (voiceMissing(e)) { voiceOff = true; if (rec === mine) dropRec(); $$('.tw-voice-open').forEach(function (b) { b.remove(); }); return toast('Voice notes are not switched on yet.'); }
      mine.sending = false; if (rec === mine) paintRec(); toast(say(e, 'That voice note could not be sent. Check your signal and try again.'));
    }
  }
  function card(p, opts) {
    opts = opts || {};
    if (window.SotaSafety && window.SotaSafety.isBlocked(p.author)) return '';
    var likes = num(p.like_count), reposts = num(p.repost_count), replies = num(p.reply_count), sr = p.sere || null;
    return '<article class="tw-post' + (opts.expanded ? ' tw-expanded' : '') + (opts.reply ? ' tw-reply' : '') + '" data-id="' + p.id + '" data-author="' + esc(p.author) + '">' +
      avatar(p) +
      '<div class="tw-main">' +
        '<div class="tw-head"><span class="name">' + esc(p.display_name || p.handle) + '</span><span class="tw-handle">@' + esc(p.handle) + '</span><span class="spacer"></span>' +
          '<time class="ago" datetime="' + esc(p.created_at) + '">' + ago(p.created_at) + '</time></div>' +
        (p.sere && String(p.body || '').trim() === '🎤 Sere' ? '' : '<div class="tw-body"' + (opts.expanded ? '' : ' data-tw="open" data-id="' + p.id + '"') + '>' + rich(p.body) + '</div>') +
        quoteBox(p.quote) +
        sereBox(sr) +
        voiceBox(p.voice, p.display_name || p.handle) +
        '<div class="tw-bar">' +
          '<button type="button" class="tw-btn" data-tw="reply" data-id="' + p.id + '" aria-label="Reply, ' + replies + '">💬<b data-count="reply">' + (replies || '') + '</b></button>' +
          '<button type="button" class="tw-btn tw-repost tw-sec' + (p.i_reposted ? ' on' : '') + '" data-tw="repost" data-id="' + p.id + '" aria-pressed="' + (p.i_reposted ? 'true' : 'false') + '" aria-label="Repost, ' + reposts + '">🔁<b data-count="repost">' + (reposts || '') + '</b></button>' +
          '<button type="button" class="tw-btn tw-like' + (p.i_liked ? ' on' : '') + '" data-tw="like" data-id="' + p.id + '" aria-pressed="' + (p.i_liked ? 'true' : 'false') + '" aria-label="Like, ' + likes + '">' + (p.i_liked ? '♥' : '♡') + '<b data-count="like">' + (likes || '') + '</b></button>' +
          '<button type="button" class="tw-btn tw-sec" data-tw="quote" data-id="' + p.id + '" aria-label="Quote">❝</button>' +
          (sr ? '<button type="button" class="tw-btn tw-remix" data-tw="remix" data-id="' + esc(sr.id) + '" aria-label="Sing it: remix this sound with your photo">🎤</button>' : '') +
          '<button type="button" class="tw-btn" data-tw="share" data-id="' + p.id + '" aria-label="Share">↗</button>' +
          (sr && !p.mine ? '<button type="button" class="tw-btn tw-sec" data-tw="tip" data-id="' + esc(sr.id) + '" aria-label="Tip the maker, ' + num(sr.tips) + '">🎁<b>' + (num(sr.tips) || '') + '</b></button>' : '') +
          coinButton(p) +
          (p.mine ? '<button type="button" class="tw-btn tw-del tw-sec" data-tw="del" data-id="' + p.id + '" aria-label="Remove your post">✕</button>'
                  : '<button type="button" class="tw-btn tw-more tw-sec" data-tw="more" data-id="' + p.id + '" data-author="' + esc(p.author) + '" data-handle="' + esc(p.handle) + '" aria-label="Report or block">⋯</button>') +
          // Phones show four actions; this opens a sheet holding the rest (repost, quote, tips, remove or report).
          '<button type="button" class="tw-btn tw-phone-more tw-phone-only" data-tw="post-menu" data-id="' + p.id + '" aria-haspopup="dialog" aria-label="More for this post">⋯</button>' +
        '</div>' +
      '</div></article>';
  }
  /* Coins: shown only while the wallet is switched on (window.SOTA_WALLET_ON). Others can tip a
     post; the author sees the total their post has earned. */
  function coinButton(p) {
    if (typeof window === 'undefined' || !window.SOTA_WALLET_ON) return '';
    var coins = num(p.tip_coins);
    if (p.mine) return coins ? '<span class="tw-btn tw-coin on" aria-label="Tipped ' + coins + ' coins">🪙<b data-count="coin">' + coins + '</b></span>' : '';
    return '<button type="button" class="tw-btn tw-coin tw-sec' + (coins ? ' on' : '') + '" data-tw="coin" data-id="' + p.id + '" aria-label="Tip coins, ' + coins + '">🪙<b data-count="coin">' + (coins || '') + '</b></button>';
  }
  function composer(opts) {
    opts = opts || {};
    var me = S.me || {};
    return '<form class="tw-compose glass card" data-tw-form="' + (opts.replyTo ? 'reply' : 'post') + '"' + (opts.replyTo ? ' data-reply-to="' + opts.replyTo + '"' : '') + '>' +
      (opts.replyTo ? '' : makeRow() + quickRow()) +
      '<div class="tw-compose-row">' +
        '<div class="av" style="background:' + esc(me.room_accent || '#4FA8D8') + '18" aria-hidden="true">' + esc(me.avatar_emoji || '🌺') + '</div>' +
        '<textarea name="body" maxlength="' + MAX + '" rows="' + (opts.replyTo || !window.SotaSere ? 2 : 1) + '" aria-label="' + (opts.replyTo ? 'Your reply' : 'Say it to everyone') + '" placeholder="' + (opts.replyTo ? 'Reply…' : !window.SotaSere ? 'What\'s happening, ' + esc(me.display_name || me.handle || 'you') + '?' : 'Write a few words…') + '"></textarea>' +
        (opts.replyTo ? '' : createButtons()) +
      '</div>' +
      (st.quote && !opts.replyTo ? '<div class="tw-quoting">' + quoteBox(st.quote) + '<button type="button" class="tw-btn tw-unquote" data-tw="unquote" aria-label="Remove the quote">✕</button></div>' : '') +
      '<div class="tw-voice" hidden></div>' +
      '<div class="tw-compose-bar">' +
        '<span class="tw-count" aria-live="polite">' + MAX + ' letters left</span><span class="spacer"></span>' +
        (opts.replyTo ? voiceButton(true) : '') +
        '<button type="submit" class="btn sm" disabled>' + (opts.replyTo ? 'Reply' : 'Post') + '</button></div>' +
    '</form>';
  }
  /* ---------------------------------------------------------------- phone sheets
     On a phone the composer is one line and each post shows four actions. Everything else waits in a
     bottom sheet within thumb reach. Sheet buttons press the original (hidden) buttons, so every action
     keeps its own behaviour, checks and counts. Wider screens never see these controls. */
  function createButtons() {
    return (window.SotaSere ? '<button type="button" class="tw-create-sere tw-phone-only" data-tw="sere" aria-label="Make a photo sing">🎤</button>' : '') +
      '<button type="button" class="tw-create-open tw-phone-only" data-tw="create" aria-haspopup="dialog" aria-label="More ways to share">＋</button>';
  }
  var MENU = { repost: ['🔁', 'Repost'], quote: ['❝', 'Quote in your own post'], tip: ['🎁', 'Tip the maker'], coin: ['🪙', 'Tip coins'], del: ['✕', 'Remove your post'], more: ['⚑', 'Report or block'] };
  function postMenuItems(post) {
    var out = [];
    if (!post) return out;
    Array.prototype.forEach.call(post.querySelectorAll('.tw-bar .tw-sec'), function (b) {
      var m = MENU[b.dataset.tw]; if (!m) return;
      var label = b.dataset.tw === 'repost' && b.classList.contains('on') ? 'Undo repost' : m[1];
      out.push({ icon: m[0], label: label, el: b, danger: b.dataset.tw === 'del' });
    });
    return out;
  }
  function createItems(form) {
    var out = [], pick = function (sel, root, icon, label, sub, hero) { var el = (root || document).querySelector(sel); if (el) out.push({ icon: icon, label: label, sub: sub, el: el, hero: !!hero }); };
    if (form) {
      pick('.tw-make-main', form, '🎤', 'Make a photo sing', 'Pick a photo, add a song or your voice', true);
      pick('.tw-make-say', form, '💬', 'Say my words', 'A photo that speaks what you write');
      pick('.tw-quick .tw-voice-open', form, '🎙️', 'Voice note', 'Record up to a minute');
      pick('.tw-quick [data-tw="moment"]', form, '📷', 'Drop a moment', 'A photo for your friends');
      pick('.tw-quick [data-tw="track"]', form, '🎵', 'Share a track', 'A song from the Island Mix');
    }
    pick('.sx-world-toolbar [data-world-tool="explore"]', null, '✦', 'Explore Sota Kece', '');
    pick('.sx-world-toolbar [data-world-tool="design"]', null, '✎', 'Studio', 'Design this page');
    return out;
  }
  var sheet = null;
  function openSheet(title, items, opener) {
    closeSheet(true);
    if (!items.length || typeof document === 'undefined') return;
    var host = document.getElementById('app') || document.body, layer = document.createElement('div');
    layer.className = 'tw-sheet-layer';
    layer.innerHTML = '<button type="button" class="tw-sheet-scrim" data-tw="sheet-close" tabindex="-1" aria-label="Close"></button>' +
      '<div class="tw-sheet" role="dialog" aria-modal="true" aria-labelledby="tw-sheet-title"><span class="tw-sheet-grip" aria-hidden="true"></span>' +
        '<div class="tw-sheet-head"><h2 id="tw-sheet-title">' + esc(title) + '</h2><button type="button" class="tw-btn" data-tw="sheet-close">Done</button></div>' +
        '<div class="tw-sheet-list">' + items.map(function (it, i) {
          return '<button type="button" class="tw-sheet-item' + (it.hero ? ' hero' : '') + (it.danger ? ' danger' : '') + '" data-tw="sheet-go" data-i="' + i + '">' +
            '<span class="tw-sheet-icon" aria-hidden="true">' + esc(it.icon) + '</span><span class="tw-sheet-words"><b>' + esc(it.label) + '</b>' + (it.sub ? '<small>' + esc(it.sub) + '</small>' : '') + '</span></button>';
        }).join('') + '</div></div>';
    host.appendChild(layer);
    sheet = { layer: layer, items: items, opener: opener || null };
    var first = layer.querySelector('.tw-sheet-item'); if (first) first.focus({ preventScroll: true });
  }
  function closeSheet(quiet) {
    if (!sheet) return;
    var s = sheet; sheet = null;
    if (s.layer.parentNode) s.layer.parentNode.removeChild(s.layer);
    if (!quiet && s.opener && s.opener.isConnected) s.opener.focus({ preventScroll: true });
  }
  function sheetGo(i) {
    var it = sheet && sheet.items[Number(i)];
    closeSheet(true);
    if (it && it.el && it.el.isConnected) it.el.click();
  }
  /** Voice and music come first: one big button to make a photo sing, one to make it speak. */
  function makeRow() {
    if (!window.SotaSere) return '';
    return '<div class="tw-make" role="group" aria-label="Make a singing photo">' +
      '<button type="button" class="tw-make-main tw-sere-open" data-tw="sere" aria-label="Make a photo sing"><span class="tw-make-icon" aria-hidden="true">🎤</span><span><b>Make a photo sing</b><small>Pick a photo, add a song or your voice</small></span></button>' +
      '<button type="button" class="tw-make-say" data-tw="say" aria-label="Make a photo say my words"><span aria-hidden="true">💬</span> Say my words</button></div>';
  }
  /** Everything a member can start from Home, in one place: words, a singing photo, a moment or a song. */
  function clean(title) { var d = window.SotaPlaylist && window.SotaPlaylist.describe ? window.SotaPlaylist.describe(title) : null; return d && d.title ? d : { title: String(title || ''), artist: '' }; }
  function quickRow() {
    return '<div class="tw-quick" role="group" aria-label="More to share">' +
      voiceButton(false) +
      '<button type="button" class="tw-quick-act" data-tw="moment"><span aria-hidden="true">📷</span> Drop a moment</button>' +
      '<button type="button" class="tw-quick-act" data-tw="track" aria-expanded="' + (st.picking ? 'true' : 'false') + '" aria-controls="tw-track-pick"><span aria-hidden="true">🎵</span> Share a track</button></div>' +
      '<div class="tw-track-pick" id="tw-track-pick"' + (st.picking ? '' : ' hidden') + '>' + trackPicker() + '</div>';
  }
  function trackPicker() {
    var list = st.catalogue || [];
    if (!list.length) return '<span class="tw-track-pick-note" role="status">' + (st.catalogue ? 'The Island Mix could not load. Try again in a moment.' : 'Loading the Island Mix…') + '</span>';
    return '<label><span>Pick a song from the Island Mix</span><select data-tw-track><option value="">Choose a song…</option>' +
      list.map(function (t) { var d = clean(t.title); return '<option value="' + esc(t.id) + '">' + esc(d.title + (d.artist ? ' — ' + d.artist : '')) + '</option>'; }).join('') + '</select></label>';
  }
  function trackWords(t) { var d = clean(t.title); return '🎶 ' + d.title + (d.artist ? ' — ' + d.artist : '') + ' ' + trackUrl(t.id); }
  function addTrack(id) {
    var t = (st.catalogue || []).filter(function (x) { return x.id === id; })[0], ta = $('[data-tw-form="post"] textarea');
    if (!t || !ta) return;
    var words = trackWords(t), next = ta.value.trim() ? ta.value.replace(/\s+$/, '') + '\n' + words : words;
    if (next.length > MAX) { toast('That song will not fit with what you have written. Shorten your words first.', true); return; }
    ta.value = next; ta.dispatchEvent(new Event('input', { bubbles: true }));
    st.picking = false; var box = $('#tw-track-pick'), btn = $('[data-tw="track"]');
    if (box) { box.hidden = true; box.innerHTML = trackPicker(); } if (btn) btn.setAttribute('aria-expanded', 'false');
    ta.focus();
  }
  /* A few of the newest moments from friends, so Home shows what people are doing, not what the app is. */
  function momentsStrip() {
    var list = st.moments || [];
    if (!list.length) return '';
    return '<section class="tw-moments" aria-labelledby="tw-moments-title"><header><h2 id="tw-moments-title">Latest moments</h2><button type="button" class="tw-viti-more" data-tw="moment">See all moments ↗</button></header><div class="tw-moments-row">' +
      list.map(function (m) {
        // Missing captions on nested reposts are not permission to quote the original.
        var text = window.SotaPlus && window.SotaPlus.feedText
          ? window.SotaPlus.feedText(m) : (m.caption ? '' : String(m.body || ''));
        text = text.trim();
        return '<button type="button" class="tw-moment" data-tw="moment"><span class="av sm" style="background:' + esc(m.accent || '#4FA8D8') + '18" aria-hidden="true">' + esc(m.avatar_emoji || '🌺') + '</span>' +
          '<span class="tw-moment-copy"><b>' + esc(m.display_name || m.handle || 'A friend') + '</b><small>' + esc(ago(m.created_at)) + '</small>' +
          '<span>' + esc(text ? (text.length > 110 ? text.slice(0, 107) + '…' : text) : m.media_url ? 'Shared a photo' : 'Shared a moment') + '</span></span></button>';
      }).join('') + '</div></section>';
  }
  async function loadMoments() {
    var requestState = st, seq = st.seq, viewer = S.user && S.user.id;
    try {
      var r = window.SotaPlus && window.SotaPlus.feedCompat ? await window.SotaPlus.feedCompat(client) : await client.rpc('bv_moments_feed2', { lim: 60 });
      if (requestState !== st || seq !== st.seq || !S.user || S.user.id !== viewer || !r || r.error) return;
      st.moments = Array.isArray(r.data) ? r.data.filter(function (m) { return m && m.visible !== false; }).slice(0, 3) : [];
      var el = $('#tw-moments'); if (el) el.innerHTML = momentsStrip();
    } catch (_) {}
  }
  function tabs() {
    return '<div class="tw-tabs" role="tablist" aria-label="Order">' +
      '<button type="button" role="tab" data-tw="mode" data-mode="latest" aria-selected="' + (st.mode === 'latest') + '">Latest</button>' +
      '<button type="button" role="tab" data-tw="mode" data-mode="hot" aria-selected="' + (st.mode === 'hot') + '">Hot</button></div>';
  }
  function pill() {
    return '<button type="button" class="tw-pill" data-tw="new" hidden aria-live="polite">' + pillText(st.pending) + '</button>';
  }
  function list(posts) {
    if (!posts.length) return '<div class="tw-empty"><img src="/assets/feature-scenes-dec01/pulse-cafe-20261105-880.webp" alt="" loading="lazy" decoding="async"><p>Start the Talanoa: say bula, share a song or answer today\'s Spark. Today\'s island songs are just below.</p></div>';
    return posts.map(function (p) { return card(p); }).join('');
  }
  function endMark() {
    return st.done
      ? (st.posts.length ? '<div class="tw-end">' + CAUGHT_UP + '</div>' : '') + vitiPulse()
      : '<div class="tw-sentinel" aria-hidden="true"></div><div class="tw-loading" role="status">' + (st.loading ? 'Loading…' : '') + '</div>';
  }
  /* ---------------------------------------------------------------- Viti Pulse */
  /* Shown where the wall ends, so a short wall is never a dead end. Nothing here is invented:
     the songs are today's three from the Island Mix that already ships with the app, and the
     buttons open things the member can do now. No member's post is ever faked. */
  function dayNumber(d) { return Math.floor((d || new Date()).getTime() / 86400000); }
  /** Three songs for the day; the pick moves on each day and wraps round the list. */
  function featured(tracks, day, count) {
    var list = (Array.isArray(tracks) ? tracks : []).filter(function (t) { return t && /^[a-z0-9-]{1,80}$/.test(String(t.id || '')) && typeof t.title === 'string' && t.title.trim() && /^[a-z0-9-]{1,80}\.mp3$/.test(String(t.path || '')); });
    var n = Math.min(count || 3, list.length), out = [];
    for (var i = 0; i < n; i++) out.push(list[((day * n + i) % list.length + list.length) % list.length]);
    return out;
  }
  function trackUrl(id) { return 'https://sotakece.com/t/' + encodeURIComponent(id); }
  function trackRow(t) {
    return '<div class="tw-track" data-track="' + esc(t.id) + '">' +
      '<button type="button" class="tw-track-play" data-tw="play" data-id="' + esc(t.id) + '" data-src="' + esc(AUDIO_BASE + t.path) + '" data-title="' + esc(clean(t.title).title) + '" data-credit="' + esc(clean(t.title).artist || '') + '" aria-pressed="' + nowOn(t.id) + '" aria-label="Play ' + esc(clean(t.title).title) + '">' + (nowOn(t.id) ? '❚❚' : '▶') + '</button>' +
      '<span class="tw-track-title"><b>' + esc(clean(t.title).title) + '</b>' + (clean(t.title).artist ? '<small>' + esc(clean(t.title).artist) + '</small>' : '') + '</span>' +
      '<button type="button" class="tw-btn" data-sota-share data-share-url="' + esc(trackUrl(t.id)) + '" data-share-title="' + esc(t.title + ' · Sota Kece') + '" data-share-text="' + esc('Listen to ' + t.title + ' on Sota Kece 🎶') + '" aria-label="Share ' + esc(t.title) + '">↗</button></div>';
  }
  function tracksBlock() {
    if (!st.tracks || !st.tracks.length) return '';
    return '<div class="tw-viti-block"><h3>🎶 Playing across the islands today</h3>' + st.tracks.map(trackRow).join('') +
      '<button type="button" class="tw-viti-more" data-tw="music">Open the Island Mix ↗</button></div>';
  }
  function vitiPulse() {
    return '<section class="tw-viti" aria-labelledby="tw-viti-title">' +
      '<header><span class="tw-viti-kicker">VITI PULSE</span><h2 id="tw-viti-title">Across Viti & the diaspora</h2></header>' +
      '<div id="tw-viti-tracks">' + tracksBlock() + '</div>' +
      '<div class="tw-viti-block tw-viti-start"><h3>Start something</h3><div class="tw-viti-actions">' +
        (window.SotaSere ? '<button type="button" class="tw-viti-act" data-tw="sere"><span aria-hidden="true">🎤</span> Make a photo sing</button>' : '') +
        (st.sparkHtml ? '<button type="button" class="tw-viti-act" data-tw="spark"><span aria-hidden="true">✨</span> Answer today\'s Spark</button>' : '') +
        '<button type="button" class="tw-viti-act" data-tw="people"><span aria-hidden="true">🤝</span> Find your people</button>' +
        '<button type="button" class="tw-viti-act" data-iv-quick="Home: Start something" data-sota-share data-share-text="Come and join me on Sota Kece. Make your space, share music and catch up over Talanoa."><span aria-hidden="true">↗</span> Invite someone</button>' +
      '</div></div></section>';
  }
  async function loadTracks() {
    if ((st.tracks && st.catalogue) || typeof fetch !== 'function') return;
    var seq = st.seq;
    try {
      var r = await fetch('/music-playlist.json', { credentials: 'omit' });
      var all = r.ok ? await r.json() : [], picked = featured(all, dayNumber(), 3);
      if (seq !== st.seq) return;
      st.tracks = picked; st.catalogue = featured(all, 0, Array.isArray(all) ? all.length : 0);
      var pick = $('#tw-track-pick'); if (pick) pick.innerHTML = trackPicker();
      hydrateTracks();
      var el = $('#tw-viti-tracks'); if (el) el.innerHTML = tracksBlock();
    } catch (_) { st.tracks = []; st.catalogue = []; var failed = $('#tw-track-pick'); if (failed) failed.innerHTML = trackPicker(); }
  }
  /* With SotaNowPlaying the song plays on the page-wide player, so it keeps going on other pages
     and shows in the mini-player; the buttons follow its state. Without it, the small player below. */
  function nowOn(id) { return !!(window.SotaNowPlaying && window.SotaNowPlaying.isPlaying('track:' + id)); }
  function syncTracks() {
    $$('.tw-track-play').forEach(function (b) { var on = nowOn(b.dataset.id); b.textContent = on ? '❚❚' : '▶'; b.setAttribute('aria-pressed', String(on)); });
  }
  if (typeof window.addEventListener === 'function') window.addEventListener('sota-now-playing', function () { if (window.SotaNowPlaying) syncTracks(); });
  /** One small player for the three songs: tap to play, tap again to stop, one at a time. */
  function playTrack(btn) {
    if (window.SotaNowPlaying) {
      window.SotaNowPlaying.play(btn.dataset.src, { id: 'track:' + btn.dataset.id, title: btn.dataset.title, credit: btn.dataset.credit, kind: 'track', analyse: true })
        .then(function (r) { if (r === false) toast('That song could not start. Check your signal.'); syncTracks(); });
      syncTracks();
      return;
    }
    var same = player && player.dataset.id === btn.dataset.id && !player.paused;
    if (player) { player.pause(); }
    $$('.tw-track-play').forEach(function (b) { b.textContent = '▶'; b.setAttribute('aria-pressed', 'false'); });
    if (same) return;
    if (!player) { player = new Audio(); player.preload = 'none'; player.addEventListener('ended', function () { $$('.tw-track-play').forEach(function (b) { b.textContent = '▶'; b.setAttribute('aria-pressed', 'false'); }); }); }
    if (player.dataset.id !== btn.dataset.id) { player.src = btn.dataset.src; player.dataset.id = btn.dataset.id; }
    btn.textContent = '❚❚'; btn.setAttribute('aria-pressed', 'true');
    var started = player.play();
    if (started && started.catch) started.catch(function () { btn.textContent = '▶'; btn.setAttribute('aria-pressed', 'false'); toast('That song could not start. Check your signal.'); });
  }
  function stopTrack() { if (player) { try { player.pause(); } catch (_) {} } }

  function wall() {
    return '<section class="tw-wrap" aria-label="The Talanoa Wall">' +
      '<div class="tw-top"><h1 class="tw-title">Talanoa</h1>' + tabs() + '</div>' +
      composer() +
      '<div id="tw-moments">' + momentsStrip() + '</div>' +
      '<div id="tw-spark">' + (st.sparkHtml || '') + '</div>' +
      pill() +
      '<div class="tw-list" id="tw-list">' + list(st.posts) + '</div>' +
      '<div id="tw-foot">' + endMark() + '</div>' +
    '</section>';
  }
  function threadView(root, replies) {
    return '<section class="tw-wrap tw-thread" aria-label="Post">' +
      '<div class="tw-top"><button type="button" class="tw-back" data-tw="back" aria-label="Back to the wall">←</button><h1 class="tw-title">Post</h1></div>' +
      '<div class="tw-list">' + card(root, { expanded: true }) + '</div>' +
      composer({ replyTo: root.id }) +
      '<div class="tw-list tw-replies" id="tw-replies">' + replies.map(function (r) { return card(r, { reply: true }); }).join('') + '</div>' +
      (replies.length ? '' : '<div class="tw-end">No replies yet.</div>') +
    '</section>';
  }
  function skeleton() {
    var rows = '';
    for (var i = 0; i < 4; i++) rows += '<div class="tw-skel"><i></i><div><b></b><b></b></div></div>';
    return '<section class="tw-wrap" aria-busy="true"><div class="tw-top"><h1 class="tw-title">Talanoa</h1>' + tabs() + '</div>' + composer() + '<div class="tw-list">' + rows + '</div></section>';
  }
  function errorBox() {
    return '<section class="glass card view-error" role="alert"><h3>Connection interrupted.</h3><p>We could not load the wall. Try again when your signal returns.</p><button type="button" class="btn" data-tw="retry">Try again</button></section>';
  }

  /* ---------------------------------------------------------------- data */
  async function page(args) {
    return rpc('bv_talanoa_feed', Object.assign({ p_mode: st.mode, p_as_of: st.asOf, p_limit: PAGE }, args || {}));
  }
  async function loadFirst() {
    st.asOf = new Date().toISOString();
    var posts = await page({ p_offset: 0 });
    st.posts = posts; st.offset = posts.length; st.done = posts.length < PAGE; st.newest = newest(posts); st.pending = 0;
  }
  async function loadMore() {
    if (st.loading || st.done || st.thread) return;
    st.loading = true; paintFoot();
    var seq = st.seq;
    try {
      var last = st.posts[st.posts.length - 1];
      var more = await page(st.mode === 'hot'
        ? { p_offset: st.offset }
        : { p_cursor_created: last ? last.created_at : null, p_cursor_id: last ? last.id : null });
      if (seq !== st.seq) return;
      st.posts = st.posts.concat(more); st.offset += more.length; st.done = more.length < PAGE;
      var listEl = $('#tw-list');
      if (listEl && more.length) listEl.insertAdjacentHTML('beforeend', more.map(function (p) { return card(p); }).join(''));
    } catch (e) {
      if (seq === st.seq) toast(say(e));
    } finally {
      if (seq === st.seq) { st.loading = false; paintFoot(); }
    }
  }
  async function showNew() {
    var seq = st.seq;
    try {
      var fresh = await rpc('bv_talanoa_feed', { p_mode: 'latest', p_as_of: new Date().toISOString(), p_limit: 50, p_since: st.newest });
      if (seq !== st.seq) return;
      st.posts = merge(fresh, st.posts); st.newest = newest(st.posts) || st.newest; st.pending = 0;
      if (st.mode === 'hot') st.offset += fresh.length;
      var listEl = $('#tw-list');
      if (listEl) {
        if (!st.posts.length) listEl.innerHTML = list([]);
        else if (listEl.querySelector('.tw-empty')) listEl.innerHTML = list(st.posts);
        else listEl.insertAdjacentHTML('afterbegin', fresh.map(function (p) { return card(p); }).join(''));
      }
      paintPill();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) { if (seq === st.seq) toast(say(e)); }
  }
  function paintPill() {
    var el = $('.tw-pill'); if (!el) return;
    el.hidden = !st.pending || !!st.thread; el.textContent = pillText(st.pending);
  }
  function paintFoot() { var el = $('#tw-foot'); if (el) { el.innerHTML = endMark(); watchSentinel(); } }
  function watchSentinel() {
    if (st.io) { st.io.disconnect(); st.io = null; }
    var s = $('.tw-sentinel'); if (!s || typeof IntersectionObserver === 'undefined') return;
    st.io = new IntersectionObserver(function (entries) { if (entries.some(function (e) { return e.isIntersecting; })) loadMore(); }, { rootMargin: PREFETCH_PX + 'px 0px' });
    st.io.observe(s);
  }

  /* ---------------------------------------------------------------- realtime */
  function subscribe() {
    if (st.channel || !client || typeof client.channel !== 'function') return;
    st.channel = client.channel(CHANNEL)
      .on('postgres_changes', { event: 'INSERT', schema: 'bulavata', table: 'talanoa_posts' }, onInsert)
      .subscribe();
  }
  function onInsert(payload) {
    var row = payload && payload['new']; if (!row || !row.id) return;
    var mine = S.user && row.author === S.user.id;
    if (row.reply_to) {
      if (st.thread && Number(row.reply_to) === Number(st.thread.id)) { if (!mine) refreshThread(); }
      else bump(row.reply_to, 'reply', 1);
      return;
    }
    if (mine) return;
    st.pending += 1; paintPill();
  }
  function bump(id, kind, delta) {
    $$('.tw-post[data-id="' + id + '"] [data-count="' + kind + '"]').forEach(function (b) {
      var n = Math.max(0, num(b.textContent) + delta); b.textContent = n || '';
      var btn = b.closest('button'); if (btn) btn.setAttribute('aria-label', btn.getAttribute('aria-label').replace(/\d+$/, String(n)));
    });
    st.posts.forEach(function (p) { if (Number(p.id) === Number(id)) p[kind + '_count'] = Math.max(0, num(p[kind + '_count']) + delta); });
  }

  /* ---------------------------------------------------------------- thread */
  async function openThread(id) {
    var seq = ++st.seq;
    id = Number(id);
    st.thread = { id: id }; st.quote = null;
    if (st.io) { st.io.disconnect(); st.io = null; }
    try {
      var both = await Promise.all([
        rpc('bv_talanoa_feed', { p_post_id: id, p_limit: 1 }),
        rpc('bv_talanoa_feed', { p_reply_to: id, p_limit: 50 })
      ]);
      if (seq !== st.seq) return;
      var root = both[0][0];
      if (!root) { toast(SAY.GONE); st.thread = null; return view(); }
      st.thread.root = root; st.thread.replies = both[1];
      shell(threadView(root, both[1]));
      $('.tw-thread .tw-expanded')?.focus?.({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: 'instant' });
    } catch (e) {
      if (seq !== st.seq) return;
      shell(errorBox());
    }
  }
  async function refreshThread() {
    if (!st.thread) return;
    var seq = st.seq, id = st.thread.id;
    try {
      var replies = await rpc('bv_talanoa_feed', { p_reply_to: id, p_limit: 50 });
      if (seq !== st.seq || !st.thread) return;
      st.thread.replies = replies;
      var el = $('#tw-replies'); if (el) el.innerHTML = replies.map(function (r) { return card(r, { reply: true }); }).join('');
      $$('.tw-expanded [data-count="reply"]').forEach(function (b) { b.textContent = replies.length || ''; });
    } catch (_) {}
  }
  function backToWall() {
    st.thread = null;
    return view();
  }

  /* ---------------------------------------------------------------- actions */
  async function toggle(kind, id, btn) {
    if (!S.user) return toast(SAY.NOT_SIGNED_IN);
    var on = btn.classList.toggle('on'), countEl = btn.querySelector('b'), before = num(countEl.textContent);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    countEl.textContent = Math.max(0, before + (on ? 1 : -1)) || '';
    if (kind === 'like') btn.firstChild.textContent = on ? '♥' : '♡';
    try {
      var r = await rpc(kind === 'like' ? 'bv_talanoa_like' : 'bv_talanoa_repost', { p_id: Number(id) });
      var state = kind === 'like' ? r.liked : r.reposted, count = num(kind === 'like' ? r.like_count : r.repost_count);
      $$('.tw-post[data-id="' + id + '"] [data-tw="' + kind + '"]').forEach(function (b) {
        b.classList.toggle('on', !!state); b.setAttribute('aria-pressed', state ? 'true' : 'false');
        b.querySelector('b').textContent = count || '';
        if (kind === 'like') b.firstChild.textContent = state ? '♥' : '♡';
        b.setAttribute('aria-label', (kind === 'like' ? 'Like, ' : 'Repost, ') + count);
      });
      st.posts.forEach(function (p) { if (Number(p.id) === Number(id)) { p['i_' + (kind === 'like' ? 'liked' : 'reposted')] = !!state; p[kind + '_count'] = count; } });
    } catch (e) {
      btn.classList.toggle('on', !on); btn.setAttribute('aria-pressed', !on ? 'true' : 'false');
      countEl.textContent = before || ''; if (kind === 'like') btn.firstChild.textContent = !on ? '♥' : '♡';
      toast(say(e));
    }
  }
  /* The words that travel with a shared post: the first line, then who said it. */
  function shareText(p) {
    var name = (p && (p.display_name || p.handle)) || 'Someone', body = String((p && p.body) || '').replace(/\s+/g, ' ').trim();
    if (body.length > 90) body = body.slice(0, 89).trimEnd() + '…';
    return (body ? '\u201c' + body + '\u201d \u2014 ' : '') + name + ' on Sota Kece';
  }
  async function share(id) {
    var p = findPost(id), url = shareUrl(id), text = p ? p.body : 'On the Talanoa Wall';
    // A singing photo shared by the member who made it goes out as a public page that plays without
    // an account (made for WhatsApp family chats and Facebook groups). Only the maker can get that
    // link; everyone else shares the in-app link as before.
    var publicLink = false;
    if (p && p.mine && p.sere && window.SotaSere && window.SotaSere.shareLink) {
      var pub = await window.SotaSere.shareLink(p.sere.id);
      if (pub) { url = pub; text = (p.body ? p.body + ' ' : '') + '🎤 Tap to watch my singing photo'; publicLink = true; }
    }
    // Every other post leaves the app as a public page, /p/<post>/<token>, that reads without an
    // account. The token is minted for this member, so opens and sign-ups through the link come back
    // to them in Activity. If minting fails the in-app link still works for members.
    if (!publicLink && p && S && S.user) {
      try {
        var mint = await rpc('bv_talanoa_share', { p_id: Number(id) });
        if (mint && mint.path) { url = SITE + mint.path; text = shareText(p); }
      } catch (_) {}
    }
    // The app's own sheet: native share on phones, WhatsApp first everywhere else.
    if (window.SotaShare && typeof window.SotaShare.share === 'function') {
      try { await window.SotaShare.share({ url: url, title: 'Sota Kece', text: text }); } catch (_) {}
      return;
    }
    try {
      if (navigator.share) { await navigator.share({ title: 'Sota Kece', text: text, url: url }); return; }
      await navigator.clipboard.writeText(url); toast('Link copied.');
    } catch (e) { if (!e || e.name !== 'AbortError') toast('Copy this: ' + url); }
  }
  function findPost(id) {
    id = Number(id);
    for (var i = 0; i < st.posts.length; i++) if (Number(st.posts[i].id) === id) return st.posts[i];
    if (st.thread) {
      if (st.thread.root && Number(st.thread.root.id) === id) return st.thread.root;
      for (var j = 0; j < (st.thread.replies || []).length; j++) if (Number(st.thread.replies[j].id) === id) return st.thread.replies[j];
    }
    return null;
  }
  async function remove(id) {
    if (!confirm('Remove this post from the wall?')) return;
    try {
      var gone = st.posts.concat(st.thread ? [st.thread].concat(st.thread.replies || []) : []).filter(function (p) { return Number(p.id) === Number(id); })[0];
      await rpc('bv_talanoa_delete', { p_id: Number(id) });
      if (gone && gone.mine && gone.voice && VOICE_PATH.test(String(gone.voice.path || '')) && client.storage) { try { client.storage.from(VOICE_BUCKET).remove([gone.voice.path]); } catch (_) {} }
      $$('.tw-post[data-id="' + id + '"]').forEach(function (el) { el.remove(); });
      st.posts = st.posts.filter(function (p) { return Number(p.id) !== Number(id); });
      if (st.thread && Number(st.thread.id) === Number(id)) return backToWall();
      if (st.thread) refreshThread();
      toast('Removed.');
    } catch (e) { toast(say(e)); }
  }
  function startQuote(id) {
    var p = findPost(id); if (!p) return;
    if (st.thread) { st.quote = p; st.thread = null; return view(); }
    st.quote = p;
    var form = $('[data-tw-form="post"]'); if (form) form.outerHTML = composer();
    $('[data-tw-form="post"] textarea')?.focus();
  }
  /** Puts a freshly made post or reply on the page. */
  function landed(post, replyTo, form) {
    if (replyTo) {
      if (st.thread && Number(st.thread.id) === Number(replyTo)) {
        st.thread.replies = (st.thread.replies || []).concat([post]);
        var rep = $('#tw-replies'); if (rep) rep.insertAdjacentHTML('beforeend', card(post, { reply: true }));
        $('.tw-thread .tw-end')?.remove();
        $$('.tw-expanded [data-count="reply"]').forEach(function (b) { b.textContent = st.thread.replies.length; });
      }
    } else {
      st.posts = merge([post], st.posts); st.newest = newest(st.posts); if (st.mode === 'hot') st.offset += 1;
      var listEl = $('#tw-list');
      if (listEl) { if (listEl.querySelector('.tw-empty')) listEl.innerHTML = list(st.posts); else listEl.insertAdjacentHTML('afterbegin', card(post)); }
      form.outerHTML = composer();
    }
  }
  async function submit(form) {
    if (!S.user) return toast(SAY.NOT_SIGNED_IN);
    var ta = form.querySelector('textarea'), body = (ta.value || '').trim(), btn = form.querySelector('button[type=submit]');
    if (!body) return toast(SAY.EMPTY);
    if (body.length > MAX) return toast(SAY.TOO_LONG);
    var replyTo = form.dataset.replyTo ? Number(form.dataset.replyTo) : null;
    btn.disabled = true; ta.disabled = true;
    try {
      var post = await rpc('bv_talanoa_post', { p_body: body, p_quote: replyTo ? null : (st.quote ? Number(st.quote.id) : null), p_reply_to: replyTo });
      ta.value = ''; ta.disabled = false; st.quote = null;
      landed(post, replyTo, form);
      if (window.SKTrack) window.SKTrack('first_action', { kind: replyTo ? 'wall_reply' : 'wall_post' }, 'sk-first-action');
      toast(replyTo ? 'Replied.' : 'Posted.');
    } catch (e) {
      ta.disabled = false; btn.disabled = false; toast(say(e));
    }
  }
  function setMode(mode) {
    if (mode === st.mode || (mode !== 'hot' && mode !== 'latest')) return;
    st.mode = mode; st.thread = null;
    return view();
  }

  /* ---------------------------------------------------------------- events (one delegated listener on #app) */
  function wire() {
    if (wired || typeof document === 'undefined') return;
    wired = true;
    var app = document.getElementById('app') || document.body;
    app.addEventListener('click', function (ev) {
      var t = ev.target.closest('[data-tw]'); if (!t || !app.contains(t)) return;
      var act = t.dataset.tw, id = t.dataset.id;
      if (act === 'sheet-close') return closeSheet();
      if (act === 'sheet-go') return sheetGo(t.dataset.i);
      if (act === 'post-menu') return openSheet('This post', postMenuItems(t.closest('.tw-post')), t);
      if (act === 'create') return openSheet('Share something', createItems(t.closest('.tw-compose')), t);
      if (act === 'room') { ev.preventDefault(); ev.stopPropagation(); return openRoom(t.dataset.handle); }
      if (act === 'open') { if (ev.target.closest('a,button')) return; return openThread(id); }
      if (act === 'like' || act === 'repost') return toggle(act, id, t);
      if (act === 'reply') return st.thread && Number(st.thread.id) === Number(id) ? $('[data-tw-form="reply"] textarea')?.focus() : openThread(id);
      if (act === 'quote') return startQuote(id);
      if (act === 'share') return share(id);
      if (act === 'del') return remove(id);
      if (act === 'more') return window.SotaSafety && window.SotaSafety.open({ kind: 'post', id: id, author: t.dataset.author, handle: t.dataset.handle });
      if (act === 'sere') return window.SotaSere && window.SotaSere.open();
      if (act === 'say') return window.SotaSere && window.SotaSere.open({ mode: 'say' });
      if (act === 'voice') return startVoice(t.closest('.tw-compose'));
      if (act === 'voice-stop') { if (rec && rec.recorder && rec.recorder.state !== 'inactive') { try { rec.recorder.stop(); } catch (_) {} } return; }
      if (act === 'voice-drop') return dropRec();
      if (act === 'voice-send') return sendVoice();
      if (act === 'moment') return goTo && goTo('moments');
      if (act === 'track') { st.picking = !st.picking; var box = $('#tw-track-pick'); if (box) { box.hidden = !st.picking; if (st.picking) { loadTracks(); var sel = box.querySelector('select'); if (sel) sel.focus(); } } t.setAttribute('aria-expanded', String(st.picking)); return; }
      if (act === 'play') return playTrack(t);
      if (act === 'music') return goTo && goTo('music');
      if (act === 'people') return goTo && goTo('friends');
      if (act === 'spark') { var sp = $('#tw-spark'); if (sp) { sp.scrollIntoView({ block: 'center', behavior: 'smooth' }); var a = sp.querySelector('textarea'); if (a) a.focus({ preventScroll: true }); } return; }
      if (act === 'tip') return window.SotaSere && window.SotaSere.tip(id, t);
      if (act === 'coin') return window.SotaCoins ? window.SotaCoins.tip(id, t) : toast('Coins open together with the wallet.');
      if (act === 'remix') return window.SotaSere && window.SotaSere.open({ remixOf: id });
      if (act === 'unquote') { st.quote = null; var f = $('[data-tw-form="post"]'); if (f) f.outerHTML = composer(); return; }
      if (act === 'mode') return setMode(t.dataset.mode);
      if (act === 'new') return showNew();
      if (act === 'back') return backToWall();
      if (act === 'retry') return view();
    });
    app.addEventListener('keydown', function (ev) {
      if (sheet && sheet.layer.contains(ev.target)) {
        if (ev.key === 'Escape') { ev.preventDefault(); return closeSheet(); }
        if (ev.key === 'Tab') { // keep focus inside the open sheet
          var f = sheet.layer.querySelectorAll('.tw-sheet button'), a = f[0], z = f[f.length - 1];
          if (ev.shiftKey && ev.target === a) { ev.preventDefault(); z.focus(); } else if (!ev.shiftKey && ev.target === z) { ev.preventDefault(); a.focus(); }
        }
        return;
      }
      var t =ev.target.closest('.tw-quote[data-tw="open"]');
      if (t && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); openThread(t.dataset.id); }
      if (ev.target.matches('.tw-compose textarea') && (ev.metaKey || ev.ctrlKey) && ev.key === 'Enter') { ev.preventDefault(); submit(ev.target.form); }
    });
    app.addEventListener('input', function (ev) {
      var ta = ev.target; if (!ta.matches('.tw-compose textarea')) return;
      var form = ta.form, left = MAX - ta.value.length, c = form.querySelector('.tw-count');
      c.textContent = left + ' letters left'; c.classList.toggle('low', left < 20);
      form.querySelector('button[type=submit]').disabled = !ta.value.trim();
      ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 220) + 'px';
    });
    app.addEventListener('change', function (ev) {
      var pick = ev.target; if (!pick.matches || !pick.matches('[data-tw-track]')) return;
      if (pick.value) addTrack(pick.value);
    });
    app.addEventListener('submit', function (ev) {
      var form = ev.target.closest('.tw-compose'); if (!form) return;
      ev.preventDefault(); submit(form);
    });
  }

  /* ---------------------------------------------------------------- entry points */
  async function view() {
    var seq = ++st.seq;
    st.moments = [];
    st.thread = null;
    closeSheet(true);
    wire(); subscribe();
    shell(skeleton());
    if (spark && st.sparkHtml === null) {
      Promise.resolve().then(spark).then(function (html) { st.sparkHtml = html || ''; var el = $('#tw-spark'); if (el && seq === st.seq) el.innerHTML = st.sparkHtml; }).catch(function () { st.sparkHtml = ''; });
    }
    captureShare();
    var deep = /^#talanoa=(\d+)$/.exec(location.hash || '');
    if (deep) { history.replaceState(null, '', location.pathname + location.search); return openThread(Number(deep[1])); }
    try { await loadFirst(); } catch (e) { if (seq === st.seq) shell(errorBox()); return; }
    if (seq !== st.seq) return;
    shell(wall());
    paintPill(); watchSentinel();
    applyShare();
    loadTracks();
    loadMoments();
  }
  function stop() {
    st.seq += 1;
    closeSheet(true);
    if (st.io) { st.io.disconnect(); st.io = null; }
    if (st.channel && client && typeof client.removeChannel === 'function') { try { client.removeChannel(st.channel); } catch (_) {} }
    stopTrack(); dropRec();
    var keepMode = st.mode, keepShare = st.share, keepTracks = st.tracks, keepCatalogue = st.catalogue; st = fresh(); st.mode = keepMode; st.share = keepShare; st.tracks = keepTracks; st.catalogue = keepCatalogue;
  }
  function init(cfg) {
    client = cfg.client; S = cfg.state; toast = cfg.toast; esc = cfg.esc; ago = cfg.ago;
    openRoom = cfg.openRoom; shell = cfg.shell; spark = cfg.spark || null; goTo = cfg.go || null;
  }

  // Keep the words as soon as the page loads, before sign-in or any tab change can drop the link.
  captureShare();
  if (typeof window.addEventListener === 'function') window.addEventListener('hashchange', function () { if (captureShare() && S && S.tab === 'pulse' && !st.thread) applyShare(); });

  window.SotaPulse = {
    init: init, view: view, stop: stop, openThread: openThread,
    // exposed for tests
    cleanShare: cleanShare, shareText: shareText, coinButton: coinButton, featured: featured, dayNumber: dayNumber, vitiPulse: vitiPulse, makeRow: makeRow, quickRow: quickRow, createButtons: createButtons, postMenuItems: postMenuItems, createItems: createItems, trackWords: trackWords, momentsStrip: momentsStrip, rich: rich, voiceBox: voiceBox, clock: clock, trackUrl: trackUrl, CAUGHT_UP: CAUGHT_UP, card: card, sereBox: sereBox, composer: composer, merge: merge, pillText: pillText, rich: rich, newest: newest, shareUrl: shareUrl,
    onInsert: onInsert, state: function () { return st; }, MAX: MAX, PAGE: PAGE, DEFAULT_MODE: DEFAULT_MODE
  };
})();
