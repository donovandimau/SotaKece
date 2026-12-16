// Behavioural harness for dimau-support.js: runs the real script in a vm with a tiny DOM stub.
// Usage: const r = runSupport(src, {link, show:'on', search:'', text, thanks}); r.rendered, r.href, r.network, r.unsafeHtml
// network: fetch/XHR/WebSocket/sendBeacon/dynamic import, or any element given a src (img/script/iframe) or a link/stylesheet.
// unsafeHtml: innerHTML/outerHTML/insertAdjacentHTML/document.write (markup injection, reported separately).
import vm from 'node:vm';
export function runSupport(src, { link = '', show = null, name = 'App', host = null, search = '', text: mainText = null, thanks: thanksText = null } = {}) {
  const made = []; let network = false; let unsafeHtml = false;
  const el = (tag) => { const o = { tag, children: [], style: {}, attrs: {}, textContent: '', href: '',
    appendChild(c) { this.children.push(c); return c; }, setAttribute(k, v) { if (/^(src|srcset)$/i.test(k)) network = true; this.attrs[k] = String(v); },
    getAttribute(k) { return this.attrs[k] ?? null; }, addEventListener() {}, insertAdjacentHTML() { unsafeHtml = true; },
    set innerHTML(v) { unsafeHtml = true; this.markup = String(v); }, set outerHTML(v) { unsafeHtml = true; },
    set src(v) { network = true; }, get src() { return ''; } };
    if (/^(script|img|iframe|link|object|embed|audio|video|source)$/i.test(tag)) network = true;
    made.push(o); return o; };
  const slot = el('div');
  const tag = { getAttribute: (k) => ({ 'data-link': link, 'data-show': show, 'data-name': name, 'data-host': host, 'data-text': mainText, 'data-thanks': thanksText })[k] ?? null };
  const document = { currentScript: tag, createElement: el, getElementById: (id) => id === 'dimauSupport' ? slot : null,
    querySelector: () => slot, readyState: 'complete', addEventListener() {}, createTextNode: (t) => ({ textContent: t }),
    write() { unsafeHtml = true; }, writeln() { unsafeHtml = true; } };
  const ctx = { document, location: { hostname: 'example.test', search, pathname: '/', hash: '', href: 'https://example.test/' + search },
    URL,
    history: { replaceState() {} }, URLSearchParams, encodeURIComponent, console,
    fetch: () => { network = true; return new Promise(() => {}); }, XMLHttpRequest: function () { network = true; this.open = () => {}; this.send = () => {}; this.setRequestHeader = () => {}; },
    WebSocket: function () { network = true; this.send = () => {}; this.close = () => {}; this.addEventListener = () => {}; },
    navigator: { sendBeacon: () => { network = true; return true; } }, Image: function () { network = true; } };
  ctx.window = ctx; ctx.self = ctx;
  if (/\bimport\s*\(/.test(src)) network = true; // dynamic import cannot be trapped in vm without a loader
  vm.runInNewContext(src, ctx);
  const anchors = made.filter((m) => m.tag === 'a');
  const text = made.map((m) => m.textContent || '').join(' ');
  const hrefs = anchors.map((a) => a.href || a.attrs.href || '').filter(Boolean);
  return { rendered: slot.children.length > 0 || !!slot.textContent || !!slot.markup, href: hrefs[0] || null, hrefs, network, unsafeHtml, thanks: /Thank you/.test(text), text };
}
