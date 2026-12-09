// scripts/vendor-key.mjs — the name of the service worker's cache for the big libraries in assets/vendor/: it changes only
// when one of those files changes, so a release keeps them and a new library is fetched afresh (ADR-0157).
// Built from the files git tracks there, so a stray local file never changes it.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const root = new URL('../', import.meta.url);
export function vendorKey() {
  const files = execFileSync('git', ['ls-files', 'assets/vendor'], { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean).sort();
  const h = createHash('sha256');
  for (const f of files) { h.update(f + '\0'); h.update(readFileSync(new URL(f, root))); h.update('\0'); }
  return 'afaqy-vendor-' + h.digest('hex').slice(0, 12);
}
if (import.meta.url === `file://${process.argv[1]}`) console.log(vendorKey());
