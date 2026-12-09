// The page boots in a test window with no uncaught error: the base the other speed tests stand on.
import assert from 'node:assert/strict';
import { setup } from '../app-harness.mjs';
const p = await setup();
assert.deepEqual(p.errors, [], 'uncaught errors');
p.dom.window.close();
console.log('perf/boot: the page boots');
