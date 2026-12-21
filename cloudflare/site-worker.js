// Cloudflare Worker entry for sotakece.com, www.sotakece.com and sere.sotakece.com.
// Static files are served from dist/ (the ASSETS binding). The Worker runs first only for the paths
// in wrangler.jsonc "run_worker_first":
//   - /api/*: the same api/*.js handlers Vercel ran, through cloudflare/node-adapter.js, so the
//     API no longer needs Vercel. (While dimau-api-forwarder still has routes for <host>/api/*, those
//     routes win and this code is not reached for /api/*; remove them once the secrets below are set.)
//   - the share links /s/, /t/, /p/, /i/ and the home page "/" (so sere.sotakece.com/ can open the
//     Sere app). That routing lives in cloudflare/site-routes.cjs, where the tests can reach it.
//
// Secrets the API reads (set on this Worker as secrets; the Vercel values are not needed):
//   SOTA_SERVER_SECRET  key for the Supabase edge function sota-server, which holds the service key
//                       (sere, sere-callback, listen /s/, account-delete). No service key on the Worker.
//   SERE_SECRET         signs /s/ share links and the render webhook address (fresh on 18 Nov 2026)
//   REPLICATE_API_TOKEN the render service (Donovan's Replicate account); without it Sere says it is paused
//   optional: CF_TURN_KEY_ID, CF_TURN_API_TOKEN, CALLS_TURN_URLS, CALLS_TURN_SECRET (call relay)
//   optional: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY (call alerts to closed phones, /api/push; make them with
//   node scripts/make-vapid-keys.mjs), VAPID_SUBJECT
// With nodejs_compat and this compatibility date, Worker secrets also appear in process.env, which is
// where the handlers read them, as on Vercel.
import routes from './site-routes.cjs';
import {runNode} from './node-adapter.js';
import accountDelete from '../api/account-delete.js';
import callConfig from '../api/call-config.js';
import guestCallConfig from '../api/guest-call-config.js';
import invite from '../api/invite.js';
import listen from '../api/listen.js';
import push from '../api/push.js';
import sereCallback from '../api/sere-callback.js';
import sere from '../api/sere.js';
import share from '../api/share.js';
import {callerKey, strictTake} from './strict-limit.mjs';
export {StrictLimit} from './strict-limit.mjs';

export const API = {
  '/api/account-delete': accountDelete,
  '/api/call-config': callConfig,
  '/api/guest-call-config': guestCallConfig,
  '/api/invite': invite,
  '/api/listen': listen,
  '/api/push': push,
  '/api/sere-callback': sereCallback,
  '/api/sere': sere,
  '/api/share': share,
};

const notFound = () => new Response(JSON.stringify({error: 'Not found.'}), {status: 404, headers: {
  'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff'}});

// Guest call settings: at most 10 a minute per caller (Cloudflare's own address header, which a
// caller can't fake). Only local tests (no ASSETS binding either) run without the limiter. On the
// deployed Worker a missing or failing limiter refuses the call rather than hand out relay credentials
// with no limit. GUEST_CALL_LIMIT is a rough first check; STRICT_LIMIT keeps the exact count.
export async function guestCallAllowed(request, env) {
  const limit = env && env.GUEST_CALL_LIMIT;
  const deployed = !!(env && env.ASSETS);
  const strict = env && env.STRICT_LIMIT;
  if (deployed && (!strict || !limit)) return false;
  try {
    const who = callerKey(request);
    if (limit && (await limit.limit({key: who})).success === false) return false;
    return strict ? await strictTake(strict, 'guest-call:' + who, 10) : true;
  } catch { return !deployed; }
}
const tooMany = () => new Response(JSON.stringify({error: 'Too many call set-ups. Wait a minute and try again.'}), {status: 429, headers: {
  'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'retry-after': '60'}});

export default {
  async fetch(request, env) {
    const {pathname} = new URL(request.url);
    if (pathname === '/api' || pathname.startsWith('/api/')) {
      const key = pathname.replace(/\/+$/, '');
      const handler = API[key];
      if (handler && key === '/api/guest-call-config' && !(await guestCallAllowed(request, env))) return tooMany();
      return handler ? runNode(handler, request) : notFound();
    }
    return routes.handle(request, env);
  }
};
