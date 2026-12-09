// A project's files window shows photos from the device. Each picture and each download link made its own object URL and none
// was ever released, so every opening pinned the photos (up to 25 MB each) in memory until the page closed. Failed before.
import assert from 'node:assert/strict';
import { setup, wait } from '../app-harness.mjs';
const p = await setup({ expose: 'projFiles' }), w = p.w, d = p.d;
const live = new Set(); let n = 0;
w.URL.createObjectURL = () => { const u = `blob:qa/${++n}`; live.add(u); return u; }; w.URL.revokeObjectURL = (u) => { live.delete(u); };
const photo = (k) => ({ name: `site-${k}.jpg`, type: 'image/jpeg', size: 1000, kind: 'photo', at: '2026-12-01', blob: new w.Blob(['x'.repeat(1000)], { type: 'image/jpeg' }) });
await p.qa.store.kvPut('pf:P1', [photo(1), photo(2), photo(3)]);
for (let k = 0; k < 4; k++) {
  await p.qa.projFiles({ item: { id: 'P1', name: 'sample: project' } });
  await wait(() => d.querySelector('dialog.proj-edit[open]'), 'files window');
  assert.equal(d.querySelectorAll('dialog.proj-edit .pf-item').length, 3);
  d.querySelector('dialog.proj-edit').close();
}
assert.equal(live.size, 0, `${live.size} object URLs still held after the window closed four times`);
assert.deepEqual(p.errors, [], 'uncaught errors');
p.dom.window.close();
console.log('perf/object-urls: a closed files window releases its pictures');
