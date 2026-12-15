# Dependency security review

**Reviewed:** 2026-11-25  
**Lockfile:** `bun.lock`  
**Audit tool:** Bun 1.4.5 `bun audit`

## Result

The reviewed dependency updates removed the prior critical/high findings in `proxy-addr`, Vite, and SheetJS. Firebase is locked to 12.19.0, Firebase Admin to 14.5.1, and Express to 5.3.0 with matching Express 5 types. Vite is locked to 6.4.6. SheetJS is pinned to the official SheetJS CE 0.20.3 tarball in `vendor/xlsx-0.20.3.tgz`; its existing `read`, `utils`, and `writeFile` API remains in use.

The latest audit reports **three advisory instances**: one High, one Low, and one Moderate. The High finding is the `@grpc/grpc-js@1.9.16` copy required by `@firebase/firestore@4.17.2` (`~1.9.0`). The lock also contains `@grpc/grpc-js@1.14.5` under `google-gax`, above the advisory's affected range. Bun's fix preview cannot move 1.9.16 to 1.13.6 because that violates Firestore's declared range. Firebase 12.19.0 and published Firestore 4.19.1 metadata retain `~1.9.0`; no override was added. See [Firebase's Firestore package metadata](https://www.npmjs.com/package/@firebase/firestore/v/4.19.1?activeTab=dependencies).

The current Bun audit reports these remaining versions:

| Package | Locked version(s) | Audit status and dependency constraint |
| --- | --- | --- |
| `@grpc/grpc-js` | 1.9.16; 1.14.5 | 1.9.16 is below the advisory's fixed 1.13.6 threshold. `@firebase/firestore@4.17.2` requires `~1.9.0`. 1.14.5 is above the threshold. |
| `minimatch` | 10.2.6 | Moderate advisory affects `>=7.0.0 <11.0.1`; `archiver@8.0.0` uses `readdir-glob@3.0.0`, which requires `^10.2.2`. |

The exact advisory IDs and affected ranges are in `bun audit --json`. `bun audit fix --dry-run --json` finds zero safe in-range fixes; its two blocked package upgrades are constrained by Firestore and `readdir-glob`. Do not add overrides without compatibility review and tests.

## Reviewed changes

- Updated compatible transitive versions, including `@fastify/busboy`, `body-parser`, `brace-expansion`, `fast-xml-parser`, `nanoid`, `proxy-addr`, `re2js`, and `source-map-js`.
- Removed the duplicate Vite dependency declaration and moved Vite to `devDependencies` at `^6.4.6`.
- Updated Firebase from `^12.17.0` to `^12.19.0`, within the 12.x major line. This compatible minor update does not fix the gRPC advisory because the upstream Firestore range is unchanged.
- Updated Firebase Admin from `^14.2.0` to `^14.5.1` within the 14.x line. This moves the server SDK to Google Cloud Firestore 9.4.1 and google-gax 6.17.0, removing the audited `glob` and `uuid` paths.
- Updated Express 4 to Express 5.3.0 and `@types/express` 5.0.6. Updated the SPA fallback to Express 5's `/{*splat}` form, normalized optional JSON bodies, and added a root/nested route test. The existing `urlencoded({ extended: true })` behavior is retained; no `req.query` use was found. See the [official Express 5 migration guide](https://expressjs.com/en/guide/migrating-5/).
- Updated Express's `qs` range to the patched 6.16 line, removing the three `qs` moderate advisories.
- Added `@firebase/rules-unit-testing@5.0.2`, compatible with Firebase 12, and demo-only Firestore Rules tests.
- Replaced npm's unpatched `xlsx@0.18.5` with the pinned official SheetJS CE 0.20.3 archive. The archive is stored locally, so builds do not fetch parser code at runtime. The importer dynamically loads it only when reading an Excel workbook or creating an Excel template; CSV parsing stays independent.
- Kept XLSX file-size and row caps, first-sheet parsing, and disabled formula/HTML parsing.

## Repeatable checks

Run the audit against the Bun lockfile:

```powershell
bun audit --json
bun audit --audit-level=high
bun audit fix --dry-run --json
```

`npm audit` is not authoritative here because the project has no npm lockfile. Use Bun for dependency installation and auditing. Review every proposed update before applying it; avoid `--latest` as an automatic remediation.

## Remaining dependency risk

The Firestore-compatible `@grpc/grpc-js` 1.9.16 transitive copy remains affected by the High/Low advisories. Track an upstream Firestore release that relaxes its `~1.9.0` constraint. The remaining Moderate `minimatch` finding is pinned by `archiver@8`'s `readdir-glob@3` range; `bun audit fix --dry-run` cannot move it to 11.0.1. Re-evaluate when Archiver allows a patched minimatch, or review a separately tested archive-tool migration. No dependency override was added. The previously reported `glob`, `uuid`, and `qs` advisories were removed through tested parent upgrades.

Official SheetJS installation guidance: [Node.js](https://docs.sheetjs.com/docs/getting-started/installation/nodejs/) and [Bun](https://docs.sheetjs.com/docs/getting-started/installation/bun/).
