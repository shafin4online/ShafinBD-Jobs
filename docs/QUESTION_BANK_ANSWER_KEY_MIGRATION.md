# Question answer-key migration

## Status

This document and `scripts/migrate-question-answer-keys.ts` define the migration. The read-only report was smoke-tested against an empty `demo-shafinbdjobs` Firestore emulator; it reported zero scanned documents and zero planned writes. No real Firebase project or production data was inspected or modified. Approval to proceed has since been given, but production access is unavailable in this environment because no Firebase Admin credentials or ADC are configured. Do not use `--apply` until the exact production project and migration window are confirmed and a restricted backup is verified.

## Target layout

- Public question text, options, hierarchy IDs, metadata, and activation state remain in `questions/{questionId}`.
- `correctAnswer` and `explanation` move to `questionAnswerKeys/{questionId}`.
- Scheduled-test answer snapshots move to `modelTests/{testId}/answerKeys/{questionId}`. The parent model-test document keeps only answer-free question snapshots.
- Active user quiz snapshots have answer fields removed. Completed personal quiz snapshots retain their answer review, since submission is the reveal stage and Firestore access is limited to the attempt owner.
- Model-test submission answer keys are returned only by the authenticated review action after completion and the configured `resultPublishAt` time.

The Admin SDK endpoints read the private collections. Firestore client rules deny direct client reads and writes to them.

## Read-only report / dry run

The script defaults to a read-only report. It scans question documents, model tests, and in-progress quiz attempts; counts legacy keys, private keys, conflicts, missing keys, documents to sanitize, and planned writes. It does not print question text or answer values.

Run with the intended project's service identity or Application Default Credentials, and set `FIREBASE_PROJECT_ID` so the target is explicit:

```powershell
$env:FIREBASE_PROJECT_ID = '<firebase-project-id>'
npx tsx scripts/migrate-question-answer-keys.ts --report
```

The report is only a preview. Stop if it reports conflicts or unresolved legacy keys. Resolve those records manually and rerun the report until the unresolved counts are zero. The script uses the active Firebase project ID in its output; verify it before any apply step. The empty demo-emulator smoke test validates only command behavior and is not a production inventory.

## Backup and apply

Before applying:

1. Obtain explicit approval for the named Firebase project and migration window.
2. Take a Firebase-managed backup or export and verify that it can be restored.
3. Create an access-restricted backup directory with enough space. The script also writes a JSONL rollback backup of every document it will change, including each document's pre-migration data, planned post-migration data, and a marker for any private answer-key document that did not exist before migration.
4. Rerun `--report` immediately before applying and compare the counts with the reviewed report.
5. Deploy the server code that supports both private answer-key documents and legacy fallback. Verify the sanitized APIs before changing rules.

Example only; do not run without approval:

```powershell
$env:FIREBASE_PROJECT_ID = '<firebase-project-id>'
npx tsx scripts/migrate-question-answer-keys.ts --apply `
  --confirm-project '<firebase-project-id>' `
  --backup-dir 'D:\restricted-backups\shafinbd-answer-keys' `
  --i-understand-migration
```

The script refuses an apply if the confirmation project does not match the initialized Firebase project, a backup directory is not supplied, or unresolved key conflicts exist. It writes the backup before data changes and checks each document's `updateTime` against the dry-run snapshot to detect concurrent edits. A conflict aborts rather than overwriting newer data.

## Verification after an approved apply

- Compare the apply write count with the preview and inspect the returned backup path.
- Rerun `--report`; expected remaining legacy key counts and planned writes should be zero, except for clearly reported missing-key data-quality cases.
- Verify public question and model-test API responses omit `correctAnswer` and `explanation`.
- Verify an authorized admin can read keys through the admin API.
- Verify direct student Firestore reads of `questions`, `questionAnswerKeys`, `modelTests`, model-test `answerKeys`, and active attempt markers are denied.
- Verify a completed quiz still returns its result review, and a live quiz/model test cannot retrieve answer keys through practice/review endpoints.
- Deploy the reviewed Firestore rules and indexes only through the normal human-reviewed release process. Do not deploy them as part of this script.

## Rollback

The script can restore its JSONL backup. Use the exact backup emitted by the apply step, set the exact same project ID, and require a second explicit command marker:

```powershell
$env:FIREBASE_PROJECT_ID = '<firebase-project-id>'
npx tsx scripts/migrate-question-answer-keys.ts `
  --restore 'D:\restricted-backups\shafinbd-answer-keys\answer-key-migration-<project>-<timestamp>.jsonl' `
  --confirm-project '<firebase-project-id>' `
  --i-understand-restore
```

Rollback restores the pre-migration versions of every touched document and deletes private answer-key documents that the migration created. Before writing, it accepts only documents still matching either the pre-migration state (not yet applied) or the planned post-migration state. It checks again inside each restore transaction so unrelated later edits are not silently overwritten. If a concurrent write happens after preflight, restore stops at that chunk and may have restored earlier chunks, so coordinate a quiet maintenance window and inspect the restore output before retrying. If rollback is needed after rules have changed, coordinate the rules rollback with the application version; restoring legacy document fields while rules still deny direct reads does not make legacy clients compatible.

Keep both the Firebase-managed backup and JSONL backup restricted because they contain question-answer material. Do not paste backup contents into tickets or logs.
