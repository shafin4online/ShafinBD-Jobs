# ShafinBD Jobs Question Bank — Production Readiness Status

**Review date:** 2026-11-25  
**Scope:** Local source, Firestore rules/index definitions, tests, and local production build. No Firebase production data was read or modified; no rules or application code were deployed.

## Verified source findings

### Student question and quiz answer-key paths

- `api/question-bank/questions.ts` serves a public projection without `correctAnswer` or `explanation`. Admin question reads use the answer-key resolver separately.
- `api/question-bank/archive.ts` removes answer fields from archive listings. The public archive review API returns answer keys only when the archive UI requests review. These archive exams are static, published content; this endpoint is not an attempt-secured live-test API. If archive questions must be treated as unreleased exam material, it needs a persisted server-side attempt/reveal design.
- `api/question-bank/practice-check.ts` verifies Firebase ID tokens, blocks review when the requested question belongs to an active quiz or model-test attempt, and reads answer keys on the server.
- `api/quiz-submit.ts` calculates results on the server and adds answer/explanation review data after completing an attempt. Direct student writes to answer snapshots are denied by Firestore Rules.
- `api/model-tests.ts` projects answer-free test data and owns attempt start/answer/submit/review operations. Test review is gated by submission and the configured result publication time.
- `questionAnswerKeys/{questionId}` and `modelTests/{testId}/answerKeys/{questionId}` are protected from Firestore client reads and writes by the local rules. The migration remains necessary for legacy answer fields and snapshots.

These are source-level findings. They do not confirm what rules or server code are currently deployed.

### Admin CSV/XLSX import

- The import route verifies a Firebase ID token and server-side admin claim/allowlist before import writes. A client passcode field does not satisfy authorization.
- The handler validates each row server-side, uses idempotency keys and chunk records, reports duplicate warnings, writes answer keys separately, and records failed chunks/rows.
- Unit coverage currently exercises authorization claims, answer-free question projection, row validation, duplicate fingerprinting, parser cases, and counter reconciliation. It does not exercise Firestore transactions or actual write failures.
- Express 5.3.0 is used by the local API server. The SPA fallback uses its named wildcard syntax; an automated HTTP test verifies both root and nested SPA routes and that the health API route wins before the fallback.
- The Excel importer limits files to 20 MB and rows to 100,000, reads only the first worksheet, and disables formula/HTML parsing. SheetJS CE 0.20.3 is pinned as a local official tarball; it now loads only when parsing XLSX or generating an XLSX template. CSV import does not load SheetJS.

### Firestore rules and indexes

- `firestore.rules` denies direct client reads of question documents and answer-key documents, direct reads of model-test data, and client writes to server-owned model-test submissions/markers.
- `firestore.indexes.json` parses successfully and contains 18 composite indexes, no duplicate definitions, and no field overrides. Exact coverage of dynamically composed `where`/`orderBy` combinations remains unverified; the emulator suite tests rule behavior, not every application query/index combination.
- Added `firebase.json` with a Firestore-only emulator on localhost port 8085. `test:firestore-rules` explicitly uses `demo-shafinbdjobs`; Firebase CLI 15.37 and portable Temurin Java 21 were used from temporary folders for local tests. No `.firebaserc` points to a real project. Rules and production index changes were not deployed.
- Seven emulator rule tests pass. They cover public taxonomy reads, question/answer-key denial, scheduled-test and active-test server-only paths, sanitized active quiz snapshots, completed review owner access, attempt ownership, and admin-only import logs.

### Credentials and dependencies

- A sanitized scan found no private-key block, AWS key pattern, Cloudinary secret value, or credential URL in the source tree. Firebase browser API-key configuration exists in the frontend and messaging worker; it is client-visible configuration, not an Admin credential.
- Cloudinary signing uses server environment variables. `.env.example` now has blank Cloudinary/Firebase Admin fields. Rotation guidance is in `docs/CREDENTIAL_ROTATION.md`.
- `npm audit --json` is not authoritative because the project has no npm lockfile. Bun 1.4.5 audited `bun.lock`: it reports zero Critical, one High and one Low advisory for `@grpc/grpc-js@1.9.16`, plus one Moderate advisory for `minimatch@10.2.6`. Firebase is 12.19.0 and Firestore 4.17.2; Firestore's `~1.9.0` constraint blocks the fixed gRPC version. Firebase Admin 14.5.1 removes the audited `glob` and `uuid` paths; Express 5.3.0 moves `qs` onto the fixed 6.16 line. Bun's dry-run says the remaining gRPC and minimatch updates are blocked by parent package ranges. No override was forced.
- The prior Vite and SheetJS findings are resolved in the lockfile. Details, advisory links, blocked ranges, and reviewed changes are in `docs/DEPENDENCY_SECURITY.md`.

## Verification results

### TypeScript / lint

`npm run lint` (`tsc --noEmit`): **passed**.

### Tests

`npm test`: **20 passed, 0 failed**. Coverage includes authorization claims, import row validation/counter logic, answer-free projections, CSV parsing, migration rollback-state matching, and Express 5 root/nested route behavior. The import test module had failed previously because native Node TypeScript resolution could not resolve extensionless relative imports. The affected local imports now include `.ts` extensions.

`npm run test:firestore-rules`: **7 passed, 0 failed** against the Firestore emulator and demo project ID. No real Firebase project was contacted.

Migration report smoke check: **passed against an empty demo emulator**, returning zero scanned documents and zero planned writes. This validates report mode only; it is not a report of production data.

### Production build

Vite 6.4.6 frontend build and esbuild server bundle: **passed**. Artifacts were written to a temporary directory and removed after measurement; the repository's existing `dist` output was not overwritten.

Largest frontend chunks from the final build:

| Chunk | Minified size | Gzip size |
| --- | ---: | ---: |
| Application entry | 1,255,376 bytes | 306.65 KB |
| Excel parser (SheetJS CE 0.20.3, loaded on XLSX/template use) | 500,059 bytes | 163.12 KB |
| Excel importer UI | 41,734 bytes | 12.04 KB |
| Admin panel | 490,952 bytes | 87.52 KB |
| Question Bank main view | 184,949 bytes | 40.47 KB |

Vite reports a large initial app chunk and the XLSX parser chunk is just over the 500 KB warning threshold. Admin and Question Bank views are lazy-loaded. Moving SheetJS behind a dynamic import reduced the importer UI chunk from 534,247 bytes (172.52 KB gzip) to 41,734 bytes (12.04 KB gzip); the 500,059-byte parser (163.12 KB gzip) is fetched only when reading an Excel file or generating the Excel template. CSV import does not fetch it. The initial app chunk remains 1,255,376 bytes (306.65 KB gzip); further splitting should follow a module-level bundle profile and route-load measurements.

## Required next steps before production readiness

1. Keep the remaining gRPC High/Low advisories and `minimatch` Moderate advisory open until upstream parent ranges allow patched versions or a compatibility-reviewed remediation is available. The audit fix preview reports these two package paths blocked; do not force an override without compatibility evidence.
2. Extend emulator integration coverage to actual import API writes and composed application queries/index requirements. Current import tests cover row validation, duplicate detection, retries, and counter reconciliation at the logic layer; Firestore transaction write failures were not injected.
3. The approval to proceed is recorded, but this environment has no Firebase project/admin credential or ADC. Run `scripts/migrate-question-answer-keys.ts --report` on the authorized credentialed machine after confirming the exact target project and window. The demo-emulator report above does not represent production data. Migration, backup, and rollback instructions are in `docs/QUESTION_BANK_ANSWER_KEY_MIGRATION.md`.
4. Before any production apply, use a restricted Firebase backup and the script's project/time guards. It writes the rollback backup first, checks document update times, and supports guarded partial-run restore. No real project was read or modified, and no rules deployment or production action occurred.
5. Configure and rotate server credentials in the platform secret store and follow `docs/CREDENTIAL_ROTATION.md`. Do not send service-account keys in chat.

## Workspace note

The project directory appears as an untracked folder in its parent Git repository, so parent-level `git diff` does not enumerate the existing 19-file implementation changes. None of those changes were reverted. This review made focused import-loader, Express 5 route-compatibility, emulator-test, test-resolution, parser-hardening, dependency, environment-example, and audit-documentation changes. Use the changed-file list in the completion report to review these against the intended repository baseline.
