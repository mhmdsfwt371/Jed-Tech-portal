// A release does not throw away the big libraries. They are kept after their first use (ADR-0106), but in the cache of the
// version, so every release deleted them and the next PDF, Excel or mail import downloaded ~4 MB again. They now sit in a
// cache named after their own content, which a release keeps. Failed before the change (the library came from the network again).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const src = readFileSync(new URL('../../sw.js', import.meta.url), 'utf8');
const store = new Map(), net = [];   // the browser's caches survive the worker being replaced
const cacheOf = (name) => { if (!store.has(name)) store.set(name, new Map()); const m = store.get(name);
  return { addAll: async (reqs) => { for (const r of reqs) m.set(new URL(r.url ?? r, 'https://x.test/p/').href, 'shell'); }, put: async (req, res) => { m.set(new URL(req.url).href.split('?')[0], res); }, match: async (req) => m.get(new URL(req.url ?? req, 'https://x.test/p/').href.split('?')[0]) }; };
const caches = { open: async (n) => cacheOf(n), keys: async () => [...store.keys()], delete: async (n) => store.delete(n),
  match: async (req) => { for (const n of store.keys()) { const hit = await cacheOf(n).match(req); if (hit) return hit; } return undefined; } };
function worker(version) {
  const on = {}, self = { addEventListener: (t, f) => { on[t] = f; }, skipWaiting: () => {}, clients: { claim: () => {} }, registration: { scope: 'https://x.test/p/' } };
  const ctx = { self, caches, location: { origin: 'https://x.test' }, URL, Request: class { constructor(u) { this.url = new URL(u, 'https://x.test/p/').href; } },
    fetch: async (req) => { net.push(req.url); return { ok: true, clone() { return this; }, body: 'from network' }; }, Promise };
  vm.runInNewContext(src.replace(/const VERSION = '[\d.]+'/, `const VERSION = '${version}'`), ctx);
  const run = async (type, extra = {}) => { let p; on[type]({ waitUntil: (x) => { p = x; }, respondWith: (x) => { p = x; }, ...extra }); return p; };
  return { install: () => run('install'), activate: () => run('activate'),
    get: (path) => run('fetch', { request: { method: 'GET', url: 'https://x.test/p/' + path } }) };
}
const lib = 'assets/vendor/pdf.worker.min.mjs';
const a = worker('1.0'); await a.install(); await a.activate();
net.length = 0; await a.get(lib); assert.equal(net.filter((u) => u.endsWith(lib)).length, 1, 'first use downloads it');
net.length = 0; await a.get(lib); assert.equal(net.length, 0, 'second use is from the cache');
const b = worker('1.1'); await b.install(); await b.activate();   // a release
net.length = 0; await b.get(lib);
assert.equal(net.filter((u) => u.endsWith(lib)).length, 0, 'after a release the library is still kept');
assert.ok(!store.has('afaqy-portal-1.0'), 'the old version\'s shell is still cleared');
console.log('perf/sw-vendor: the libraries survive a release; the old shell does not');
