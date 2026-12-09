// Opening a row, picking a stage or a filter redraws the register; each redraw read every tender's whole thread again for the
// «the mails say» line and compared every pair of tenders for the «tidy the register» line, though nothing had changed.
// A tender's reading is now kept until the tender changes. Failed before the change (every redraw read all of them again).
import assert from 'node:assert/strict';
import { setup } from '../app-harness.mjs';
const p = await setup({ spy: ['tenderSignal', 'tenderCleanup'] });
const day = (n) => `2026-11-${String(n).padStart(2, '0')}`;
const items = Array.from({ length: 40 }, (_, k) => ({ id: `sample:${k}`, subject: `sample: tender number ${k} for cameras`, date: day(1 + (k % 28)), stage: 'received', status: 'open', att: [],
  thread: [{ at: `${day(1 + (k % 28))}T09:00`, addr: 'someone@example.test', name: 'Someone', text: 'Please find the booklet attached.' }] }));
await p.qa.tdCommit({ items, to: null, pulledAt: '' });
p.qa.renderTenders();
const s0 = p.counts.calls.tenderSignal, c0 = p.counts.calls.tenderCleanup;
for (let n = 0; n < 5; n++) p.qa.renderTenders();
assert.equal(p.counts.calls.tenderSignal - s0, 0, `5 redraws with nothing changed read ${p.counts.calls.tenderSignal - s0} threads again`);
assert.equal(p.counts.calls.tenderCleanup - c0, 0, 'the tidy-up comparison is not run again either');
// a changed tender is read again, and only that one
await p.qa.tdUpdate('sample:3', { thread: [...items[3].thread, { at: `${day(20)}T10:00`, addr: 'someone@example.test', name: 'Someone', text: 'We decided not to bid.' }] });
const s1 = p.counts.calls.tenderSignal; p.qa.renderTenders();
assert.ok(p.counts.calls.tenderSignal - s1 <= 1, 'after one tender changed, only it is read again');
assert.deepEqual(p.errors, [], 'uncaught errors');
p.dom.window.close();
console.log('perf/register-memo: a redraw with nothing changed reads no thread again');
