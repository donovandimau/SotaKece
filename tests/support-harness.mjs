// Behavioural harness for dimau-support.js: runs the real script in a vm with a tiny DOM stub.
// Usage: const r = runSupport(src, {link, show:'on', search:''}); r.rendered, r.href, r.network
import vm from 'node:vm';
export function runSupport(src, { link = '', show = null, name = 'App', host = null, search = '' } = {}) {
  const made = []; let network = false;
  const el = (tag) => { const o = { tag, children: [], style: {}, attrs: {}, textContent: '', href: '',
    appendChild(c) { this.children.push(c); return c; }, setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return this.attrs[k] ?? null; }, addEventListener() {}, insertAdjacentHTML() { network = true; },
    set innerHTML(v) { network = true; } }; made.push(o); return o; };
  const slot = el('div');
  const tag = { getAttribute: (k) => ({ 'data-link': link, 'data-show': show, 'data-name': name, 'data-host': host })[k] ?? null };
  const document = { currentScript: tag, createElement: el, getElementById: (id) => id === 'dimauSupport' ? slot : null,
    querySelector: () => slot, readyState: 'complete', addEventListener() {}, createTextNode: (t) => ({ textContent: t }) };
  const ctx = { document, location: { hostname: 'example.test', search, pathname: '/', hash: '' },
    history: { replaceState() {} }, URLSearchParams, encodeURIComponent, console,
    fetch: () => { network = true; }, XMLHttpRequest: function () { network = true; }, WebSocket: function () { network = true; },
    navigator: { sendBeacon: () => { network = true; } } };
  ctx.window = ctx; ctx.self = ctx;
  vm.runInNewContext(src, ctx);
  const anchors = made.filter((m) => m.tag === 'a');
  return { rendered: slot.children.length > 0, href: anchors[0]?.href || anchors[0]?.attrs.href || null, network };
}
