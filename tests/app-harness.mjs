// The page in a test window: index.html with app.js evaluated against the real modules, IndexedDB in memory.
// Shared by the speed tests in tests/perf/; the same arrangement as tender-integration.test.mjs, with counters a test can read.
import { readFileSync } from 'node:fs';
import { webcrypto } from 'node:crypto';
import { JSDOM, VirtualConsole } from 'jsdom';
import { IDBFactory } from 'fake-indexeddb';
import * as core from '../core.js';
import * as config from '../config.js';
import * as systems from '../systems-core.js';
import * as tour from '../tour-demo.js';

export const root = new URL('../', import.meta.url);
export const wait = async (predicate, label) => { for (let n = 0; n < 600; n++) { if (predicate()) return; await new Promise((r) => setTimeout(r, 10)); } throw Error(label); };

/** Opens the page at `hash`. `idb` is shared between calls that share one browser; `counts` records the opens and fetches. */
export async function setup({ hash = '#tenders', idb = new IDBFactory(), expose = '', delay = {} } = {}) {
  const errors = [], counts = { idbOpen: 0, fetches: [], timeline: [] };
  const vc = new VirtualConsole(); vc.on('jsdomError', (error) => errors.push(error));
  const dom = new JSDOM(readFileSync(new URL('index.html', root), 'utf8'), { url: 'https://local.test/' + hash, runScripts: 'outside-only', virtualConsole: vc });
  const w = dom.window;
  const factory = { open: (...a) => { counts.idbOpen++; return idb.open(...a); }, deleteDatabase: (...a) => idb.deleteDatabase(...a), cmp: (...a) => idb.cmp(...a) };
  const globals = { indexedDB: factory, TextEncoder, TextDecoder, Blob, File, Response, Headers, CompressionStream, DecompressionStream, ReadableStream, structuredClone,
    matchMedia: () => ({ matches: false, addEventListener() {} }), confirm: () => true, prompt: () => 'QA reason',
    fetch: async (target) => { counts.fetches.push(String(target)); const entry = { url: String(target), asked: performance.now(), answered: null }; counts.timeline.push(entry);
      const slow = Object.entries(delay).find(([k]) => String(target).includes(k)); if (slow) await new Promise((r) => setTimeout(r, slow[1])); entry.answered = performance.now();
      try { return new Response(readFileSync(new URL(new URL(target, w.location.href).pathname.slice(1), root), 'utf8')); } catch { return new Response(null, { status: 404 }); } },
    imp: (specifier) => import(new URL(specifier, root).href),
    injected: { ...core, ...config, ...systems, ...tour, tr: core.t, DEFAULT_SYSTEMS: config.SYSTEMS, DEFAULT_SYSTEM_CATEGORIES: config.SYSTEM_CATEGORIES } };
  for (const [key, value] of Object.entries(globals)) Object.defineProperty(w, key, { value, configurable: true });
  Object.defineProperty(w, 'crypto', { value: webcrypto });
  w.URL.createObjectURL = () => 'blob:qa'; w.URL.revokeObjectURL = () => {};
  w.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  w.HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); this.dispatchEvent(new w.Event('close')); };
  const source = readFileSync(new URL('app.js', root), 'utf8').replace(/^import[\s\S]*?from\s+'[^']+';\s*$/gm, (match) => {
    const names = match.slice(match.indexOf('{') + 1, match.lastIndexOf('}')).split(',').map((x) => x.trim().replace(/\s+as\s+/, ': ')); return 'const {' + names.join(',') + '}=injected;';
  }).replaceAll("import('./assets/vendor/tender-mail.min.js')", "imp('./assets/vendor/tender-mail.min.js')").replaceAll("import('./assets/tender-documents.js')", "imp('./assets/tender-documents.js')");
  w.eval(source + `\nwindow.qa={store,tdCommit,tdUpdate,renderTenders,route,get:()=>tenders${expose ? ',' + expose : ''}};`);
  // the end of boot: the register is drawn (the page shows itself after 2.5 s whatever happens, so that is no sign)
  await wait(() => w.document.querySelector('#tenders-body')?.childElementCount, 'boot');
  return { dom, w, d: w.document, qa: w.qa, counts, errors, idb };
}
