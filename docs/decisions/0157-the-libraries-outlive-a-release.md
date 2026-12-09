# ADR-0157 — The big libraries outlive a release

| | |
|---|---|
| **Status** | Proposed (performance review of 2026-12-10, requested by the technical manager) |
| **Date** | 2026-12-10 |
| **Version** | next release |

## What was found
ADR-0106 keeps the libraries in `assets/vendor/` (PDF reader and its worker, Excel, the PST and mail readers, fflate: about 4.3 MB
raw, more with the PDF character maps) after their first use instead of at install. They were kept in the cache of the version,
`afaqy-portal-<version>`, and `activate` deletes every other `afaqy-portal-` cache. So each release threw them away, and the next
document read, Excel export or mail import downloaded them again. In late November there were releases most days.

## Decision
- The libraries go to their own cache, `afaqy-vendor-<12 hex>`, named after the content of the files git tracks in `assets/vendor/`
  (`scripts/vendor-key.mjs`). A release keeps it; a changed library changes the name, so the new file is fetched and the old cache
  is cleared in `activate`.
- `scripts/bump.mjs` stamps the name into `sw.js` with the version. The guard refuses a name that does not match the files, so a
  library updated without a bump can never be served stale.
- Our own two readers next to them (`assets/pst-worker.js`, `assets/tender-documents.js`) change with the portal and stay in the
  version's cache.
- Old `afaqy-portal-` caches are still cleared by that prefix (the guard's rule is unchanged).

## Test
`tests/perf/sw-vendor.test.mjs` runs `sw.js` twice in a mock worker, a release apart: the library fetched under the first version
is served from the cache under the second. It failed before this change.
