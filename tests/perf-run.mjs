// Runs every speed test in tests/perf/ in its own process, so one page's timers never hold up another.
import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const dir = new URL('./perf/', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.test.mjs')).sort();
let failed = 0;
for (const f of files) {
  const r = spawnSync(process.execPath, [new URL(f, dir).pathname], { stdio: 'inherit' });
  if (r.status !== 0) failed++;
}
console.log(`perf: ${files.length - failed}/${files.length} files passed`);
process.exit(failed ? 1 : 0);
