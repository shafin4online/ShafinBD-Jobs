import assert from 'node:assert/strict';
import test from 'node:test';
import { Timestamp } from 'firebase-admin/firestore';
import { documentMatchesBackupState, documentMatchesExpected } from './migrationBackup.ts';

test('rollback comparison normalizes Dates to Firestore Timestamps and ignores object key order', () => {
  const date = new Date('2025-01-02T03:04:05.006Z');
  const timestamp = Timestamp.fromDate(date);
  assert.equal(documentMatchesExpected(
    { updatedAt: timestamp, nested: { a: 1, b: [true, 'x'] } },
    { nested: { b: [true, 'x'], a: 1 }, updatedAt: date },
  ), true);
});

test('rollback comparison detects later document edits and missing documents', () => {
  assert.equal(documentMatchesExpected({ status: 'changed' }, { status: 'migrated' }), false);
  assert.equal(documentMatchesExpected(undefined, { status: 'migrated' }), false);
});

test('rollback comparison normalizes Firestore document references by path', () => {
  const currentRef = { path: 'questions/q1', get: async () => ({}) };
  const expectedRef = { path: 'questions/q1', get: async () => ({}) };
  assert.equal(documentMatchesExpected({ ref: currentRef }, { ref: expectedRef }), true);
});

test('rollback accepts either an untouched pre-migration document or the migrated document', () => {
  const backup = {
    beforeExists: true,
    beforeData: { question: 'Q', correctAnswer: 'A' },
    afterData: { question: 'Q' },
  };
  assert.equal(documentMatchesBackupState(true, backup.beforeData, backup), true);
  assert.equal(documentMatchesBackupState(true, backup.afterData, backup), true);
  assert.equal(documentMatchesBackupState(true, { question: 'edited later' }, backup), false);
  assert.equal(documentMatchesBackupState(false, undefined, { beforeExists: false, afterData: { questionId: 'q1' } }), true);
});
