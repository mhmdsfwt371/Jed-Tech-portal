// A window that closes takes its page-turner listeners with it. Each window used to leave two listeners on the document
// (pointerup, pointercancel) that held the closed window, so every card opened in a day stayed in memory. Failed before the change.
import assert from 'node:assert/strict';
import { setup } from '../app-harness.mjs';
const p = await setup(), w = p.w, d = p.d;
Object.defineProperty(w, 'ResizeObserver', { value: class { observe() {} disconnect() {} }, configurable: true });
if (typeof w.requestAnimationFrame !== 'function') Object.defineProperty(w, 'requestAnimationFrame', { value: (f) => setTimeout(f, 0), configurable: true });
const live = new Map(), add = d.addEventListener.bind(d), remove = d.removeEventListener.bind(d);
d.addEventListener = (type, fn, opt) => { if (type === 'pointerup' || type === 'pointercancel') live.set(fn, (live.get(fn) || 0) + 1); return add(type, fn, opt); };
d.removeEventListener = (type, fn, opt) => { if ((type === 'pointerup' || type === 'pointercancel') && live.has(fn)) { const n = live.get(fn) - 1; n ? live.set(fn, n) : live.delete(fn); } return remove(type, fn, opt); };
const count = () => [...live.values()].reduce((a, b) => a + b, 0);
const open = () => { const dlg = d.createElement('dialog'); dlg.append(d.createElement('p')); d.body.append(dlg); dlg.showModal(); return dlg; };
for (let n = 0; n < 30; n++) { const dlg = open(); dlg.close(); dlg.remove(); }
assert.equal(count(), 0, `${count()} document listeners left behind by 30 closed windows`);
// a window that is closed and opened again still turns pages: its listeners come back while it is open
const again = open(); assert.equal(count(), 2, 'an open window listens for the release of a press');
again.close(); assert.equal(count(), 0); again.showModal(); assert.equal(count(), 2, 'reopened, it listens again'); again.close();
assert.deepEqual(p.errors, [], 'uncaught errors');
p.dom.window.close();
console.log('perf/dialog-listeners: closed windows leave nothing on the document');
