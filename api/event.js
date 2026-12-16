'use strict';
// Public page for an event invite link:  GET /e/<token>
// The token is made by bv_event_link for the host of the event (64 hex characters, cannot be guessed).
// Anyone with the link, signed in or not, sees the event, says going / maybe / can't with their name
// (email and phone optional), picks a reminder and can add the event to their own calendar (.ics).
// The page itself carries the preview tags WhatsApp, Messenger and Facebook read; the answer form is
// worked by /event-guest.js in the browser through bv_event_guest_rsvp. Only the publishable key is
// used: the token is the capability. The page never shows who else answered, only how many.
// Sota Kece sends no emails or texts here: the reminder goes into the calendar file.
const listen=require('./listen.js');
const SOTA_URL='https://xnxmumbvgtmlpenutlii.supabase.co';
const SOTA_KEY='sb_publishable_WFJ3jKwImNhGdTdrS9W6mg_3CUSUYIM';
const SITE='https://sotakece.com';
const OG_IMAGE=SITE+'/assets/og-sota-kece-premium-20261111.jpg?v=20261216';
const TOKEN=/^[a-f0-9]{64}$/;
const SCRIPT='/event-guest.js?v=20261206-event-guests-2';
// Only our own script runs on these pages; the answer form talks only to Supabase. Styles are inline in the page.
const CSP="default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self'; connect-src "+SOTA_URL+"; "+
  "base-uri 'none'; form-action 'self'; frame-ancestors 'self' https://*.dimau-fintech.com https://sotakece.com https://*.sotakece.com";
const esc=listen.esc;

function pageUrl(token){return `${SITE}/e/${token}`;}
// The event as the browser script needs it, safe inside <script type="application/json">.
function jsonForPage(o){return JSON.stringify(o).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');}
function fijiTime(iso){
  const d=new Date(iso);if(isNaN(d))return '';
  return d.toLocaleString('en-GB',{timeZone:'Pacific/Fiji',weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})+' Fiji time';
}
function eventPage(ev,token){
  const title=String(ev.title||'An event').slice(0,120),host=String(ev.host_name||ev.host_handle||'A friend').slice(0,40);
  const when=fijiTime(ev.starts_at),place=String(ev.place||'').slice(0,200);
  const data={token,title,about:String(ev.about||'').slice(0,2000),place,starts_at:ev.starts_at,ends_at:ev.ends_at||null,
    host,open:ev.open===true,cancelled:ev.cancelled===true,going:Number(ev.going)||0,maybe:Number(ev.maybe)||0,url:pageUrl(token)};
  const state=ev.cancelled?'<p class="ev-note" role="status">This event has been cancelled.</p>':!ev.open?'<p class="ev-note" role="status">This event has finished.</p>':'';
  return listen.page({title:`${title} · ${host} invited you`,description:`${when}${place?' · '+place:''}. Say if you can come. No account needed.`,url:pageUrl(token),image:OG_IMAGE,
    body:`<style>.ev-top{padding:18px}.evc h1{font-size:22px}.evc .meta{margin:6px 0 0;color:var(--soft)}.evc .about{margin-top:10px;white-space:pre-wrap;color:var(--ink)}
.ev-note{margin:12px 0 0;font-weight:600}.evc form{display:flex;flex-direction:column;gap:10px;padding:0 18px 18px}
.evc fieldset{border:0;margin:0;padding:0;display:flex;gap:8px;flex-wrap:wrap}.evc legend{font-weight:600;margin-bottom:6px}
.evc label.pick{flex:1 1 90px;display:flex;align-items:center;justify-content:center;gap:6px;min-height:44px;border:1px solid var(--line);border-radius:12px;padding:6px 10px;cursor:pointer}
.evc label.pick:has(input:checked){border-color:var(--accent);box-shadow:0 0 0 2px var(--accent) inset}
.evc input[type=text],.evc input[type=email],.evc input[type=tel],.evc select{width:100%;min-height:44px;border:1px solid var(--line);border-radius:12px;padding:8px 12px;font:inherit;background:var(--bg);color:var(--ink)}
.evc .field{display:flex;flex-direction:column;gap:4px}.evc small{color:var(--soft)}
.evc button{min-height:44px;border-radius:12px;border:0;font:inherit;font-weight:700;cursor:pointer}
.evc .go{background:var(--accent);color:#fff}.evc .plain{background:transparent;color:var(--accent);border:1px solid var(--line)}
.evc .done{padding:0 18px 18px;display:flex;flex-direction:column;gap:10px}.evc [hidden]{display:none!important}
.evc .count{margin:10px 0 0;color:var(--soft)}.by{text-align:center;font-size:14px;color:var(--soft);margin:0}</style>
<article class="card evc" id="ev">
<div class="ev-top">
<p class="meta">${esc(host)} invited you</p>
<h1>${esc(title)}</h1>
<p class="meta"><time datetime="${esc(ev.starts_at)}">${esc(when)}</time>${place?` · ${esc(place)}`:''}</p>
${ev.about?`<p class="about">${esc(String(ev.about).slice(0,2000))}</p>`:''}
<p class="count" data-ev-count>${data.going} going${data.maybe?`, ${data.maybe} maybe`:''}</p>
${state}
</div>
${ev.open?`<form data-ev-form novalidate>
<fieldset><legend>Can you come?</legend>
<label class="pick"><input type="radio" name="status" value="going" required> Going</label>
<label class="pick"><input type="radio" name="status" value="maybe"> Maybe</label>
<label class="pick"><input type="radio" name="status" value="no"> Can't</label>
</fieldset>
<div class="field"><label for="ev-name">Your name</label><input id="ev-name" name="who" type="text" maxlength="60" autocomplete="name" required></div>
<div class="field"><label for="ev-email">Email (optional)</label><input id="ev-email" name="email" type="email" maxlength="254" autocomplete="email"></div>
<div class="field"><label for="ev-phone">Phone (optional)</label><input id="ev-phone" name="phone" type="tel" maxlength="24" autocomplete="tel"></div>
<small>Only ${esc(host)} sees your name, email and phone. Other guests don't.</small>
<div class="field"><label for="ev-reminder">Remind me</label><select id="ev-reminder" name="reminder">
<option value="none">No reminder</option><option value="1h">1 hour before</option><option value="1d" selected>1 day before</option><option value="1w">1 week before</option></select>
<small>Your phone's calendar reminds you. Sota Kece does not send emails or texts.</small></div>
<p class="ev-note" data-ev-msg role="status" hidden></p>
<button type="submit" class="go">Send my answer</button>
</form>
<div class="done" data-ev-done hidden>
<p class="ev-note" data-ev-done-msg role="status"></p>
<button type="button" class="go" data-ev-ics>Add to my calendar</button>
<button type="button" class="plain" data-ev-change>Change my answer</button>
<button type="button" class="plain" data-ev-forget>Remove my answer and details</button>
</div>`:''}
</article>
<script type="application/json" id="ev-data">${jsonForPage(data)}</script>
<script src="${SCRIPT}" defer></script>
<a class="cta" href="${SITE}/">What is Sota Kece? ↗</a>
<p class="by">No account needed to answer.</p>`});
}

async function openEvent(token,fetcher=fetch){
  const r=await fetcher(`${SOTA_URL}/rest/v1/rpc/bv_event_guest_open`,{
    method:'POST',headers:{apikey:SOTA_KEY,'Content-Type':'application/json'},
    body:JSON.stringify({p_token:token}),signal:AbortSignal.timeout(5000)
  });
  if(!r.ok)throw Error('db');
  const ev=await r.json();
  return ev&&typeof ev==='object'&&ev.title?ev:null;
}

async function handler(req,res){
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Content-Security-Policy',CSP);
  res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');
  res.setHeader('Content-Type','text/html; charset=utf-8');
  const send=out=>res.status(out.status).send(out.html);
  if(req.method!=='GET'&&req.method!=='HEAD'){res.setHeader('Allow','GET, HEAD');return res.status(405).send('Use GET.');}
  const token=String((req.query||{}).t||'').toLowerCase();
  // A malformed link and an unknown or turned-off link answer the same way.
  if(!TOKEN.test(token)){res.setHeader('Cache-Control','no-store');return send(listen.gone('That event link is not here.'));}
  try{
    const ev=await openEvent(token,fetch);
    if(!ev){res.setHeader('Cache-Control','no-store');return send(listen.gone('That event link is not here.'));}
    res.setHeader('Cache-Control','private, no-store');
    return send(eventPage(ev,token));
  }catch(err){
    console.error('event',err?.message);
    res.setHeader('Cache-Control','no-store');
    return res.status(503).send(listen.page({status:503,title:'Sota Kece',description:'Your people. Your music. Your space.',url:SITE+'/',image:OG_IMAGE,
      body:`<article class="card"><div class="words"><h1>That did not load.</h1><p>Try the link again in a minute.</p></div></article><a class="cta" href="${SITE}/">Open Sota Kece ↗</a>`}).html);
  }
}
module.exports=handler;
Object.assign(module.exports,{CSP,eventPage,openEvent,pageUrl,jsonForPage,fijiTime});
