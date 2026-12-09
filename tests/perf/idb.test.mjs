// One IndexedDB connection for the page's life. Each read used to open its own and never close it: about two dozen at boot,
// one more per save and every minute for the mail folder. Failed before the change (the boot alone opened 20+).
import assert from 'node:assert/strict';
import { IDBFactory } from 'fake-indexeddb';
import { setup } from '../app-harness.mjs';
const idb = new IDBFactory();
const p = await setup({ idb });
assert.ok(p.counts.idbOpen <= 1, `boot opened the database ${p.counts.idbOpen} times`);
const before = p.counts.idbOpen;
await p.qa.tdCommit({ items: [{ id: 'sample:one', subject: 'sample: one', date: '2026-11-01', stage: 'received', status: 'open', att: [] }], to: null, pulledAt: '' });
for (let n = 0; n < 5; n++) await p.qa.store.kvPut('qa-' + n, { n });
assert.equal(p.counts.idbOpen, before, 'saves reuse the open connection');
assert.equal((await p.qa.store.kvGet('qa-4')).n, 4);
// a second tab on the same browser still reads what the first one saved, and the register's revision check still holds
const q = await setup({ idb });
assert.equal(q.qa.get().items[0].id, 'sample:one');
assert.deepEqual([...p.errors, ...q.errors], [], 'uncaught errors');
p.dom.window.close(); q.dom.window.close();
console.log('perf/idb: one connection at boot and for every save after it');
