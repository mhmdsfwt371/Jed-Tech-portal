// The page's three files from the site (team.json, weights.json, systems.json) are asked for together at the start of boot,
// not one after another between two dozen database reads: the page stays hidden until boot ends, so every wait was the
// reader's. Here team.json answers slowly; weights.json and systems.json must not wait for it. Failed before the change.
import assert from 'node:assert/strict';
import { setup } from '../app-harness.mjs';
const p = await setup({ delay: { 'team.json': 400 } });
const at = (name) => p.counts.timeline.find((e) => e.url.includes(name));
const team = at('team.json'), weights = at('weights.json'), systems = at('systems.json');
assert.ok(team && weights && systems, 'all three are asked for');
assert.ok(weights.asked < team.answered, `weights.json waited for team.json (${Math.round(weights.asked - team.answered)} ms after it)`);
assert.ok(systems.asked < team.answered, 'systems.json waited for team.json');
assert.ok(p.d.querySelector('#tenders-body').childElementCount, 'the register is drawn');
assert.deepEqual(p.errors, [], 'uncaught errors');
p.dom.window.close();
console.log('perf/boot-parallel: the three site files are asked for together');
