import { mkdir, open, readFile } from 'node:fs/promises';
import path from 'node:path';
import { getFirebaseAdminApp } from '../api/_lib/firebaseAdmin.js';
import { resolveAnswerKey, stripQuestionAnswer } from '../api/_lib/questionBank.js';
import { Timestamp, getFirestore } from 'firebase-admin/firestore';
import { documentMatchesBackupState } from './migrationBackup.js';

type Mutation = {
  ref: FirebaseFirestore.DocumentReference;
  beforeExists: boolean;
  beforeData?: Record<string, any>;
  beforeUpdateTime?: number;
  afterData?: Record<string, any>;
};

const args = process.argv.slice(2);
const argument = (name: string) => {
  const index = args.indexOf(name);
  return index < 0 ? undefined : args[index + 1];
};
const has = (name: string) => args.includes(name);

function isTimestamp(value: any): value is Timestamp {
  return value instanceof Timestamp;
}

function encodeValue(value: any): any {
  if (isTimestamp(value)) return { __firestoreType: 'Timestamp', seconds: value.seconds, nanoseconds: value.nanoseconds };
  if (value instanceof Date) return { __firestoreType: 'Date', value: value.toISOString() };
  if (value && typeof value.path === 'string' && typeof value.get === 'function') {
    return { __firestoreType: 'DocumentReference', path: value.path };
  }
  if (Array.isArray(value)) return value.map(encodeValue);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, encodeValue(item)]));
  }
  return value;
}

function decodeValue(value: any, db: FirebaseFirestore.Firestore): any {
  if (Array.isArray(value)) return value.map((item) => decodeValue(item, db));
  if (!value || typeof value !== 'object') return value;
  if (value.__firestoreType === 'Timestamp') return new Timestamp(value.seconds, value.nanoseconds);
  if (value.__firestoreType === 'Date') return new Date(value.value);
  if (value.__firestoreType === 'DocumentReference') return db.doc(value.path);
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, decodeValue(item, db)]));
}

function hasAnswerFields(value: Record<string, any>) {
  return Object.prototype.hasOwnProperty.call(value, 'correctAnswer') || Object.prototype.hasOwnProperty.call(value, 'explanation');
}

function addMutation(
  mutations: Map<string, Mutation>,
  snapshot: FirebaseFirestore.DocumentSnapshot,
  afterData?: Record<string, any>,
) {
  const ref = snapshot.ref;
  const existing = mutations.get(ref.path);
  if (existing) {
    existing.afterData = afterData;
    return;
  }
  mutations.set(ref.path, {
    ref,
    beforeExists: snapshot.exists,
    beforeData: snapshot.exists ? snapshot.data() as Record<string, any> : undefined,
    beforeUpdateTime: snapshot.updateTime?.toMillis(),
    afterData,
  });
}

async function restoreBackup(db: FirebaseFirestore.Firestore, backupPath: string) {
  const lines = (await readFile(backupPath, 'utf8')).split(/\r?\n/).filter(Boolean);
  const entries = lines.map((line) => JSON.parse(line));

  // Check every current document before restoring any of them. The per-transaction
  // check below closes the race between this preflight and a concurrent write.
  for (let offset = 0; offset < entries.length; offset += 300) {
    const chunk = entries.slice(offset, offset + 300);
    const snapshots = await Promise.all(chunk.map((entry: any) => db.doc(entry.path).get()));
    snapshots.forEach((snapshot, index) => {
      const entry = chunk[index];
      if (!Object.prototype.hasOwnProperty.call(entry, 'afterData')) {
        throw new Error(`Backup has no post-migration comparison data; refusing conflict-blind restore: ${entry.path}`);
      }
      const expectedBefore = entry.beforeExists ? decodeValue(entry.beforeData, db) : undefined;
      const expectedAfter = decodeValue(entry.afterData, db);
      if (!documentMatchesBackupState(snapshot.exists, snapshot.data() as Record<string, any> | undefined, {
        beforeExists: entry.beforeExists,
        beforeData: expectedBefore,
        afterData: expectedAfter,
      })) {
        throw new Error(`Document matches neither the pre-migration nor migrated state; restore stopped before writes: ${entry.path}`);
      }
    });
  }

  for (let offset = 0; offset < entries.length; offset += 300) {
    const chunk = entries.slice(offset, offset + 300);
    await db.runTransaction(async (transaction) => {
      const snapshots = await transaction.getAll(...chunk.map((entry: any) => db.doc(entry.path)));
      snapshots.forEach((snapshot, index) => {
        const entry = chunk[index];
        const expectedBefore = entry.beforeExists ? decodeValue(entry.beforeData, db) : undefined;
        const expectedAfter = decodeValue(entry.afterData, db);
        if (!documentMatchesBackupState(snapshot.exists, snapshot.data() as Record<string, any> | undefined, {
          beforeExists: entry.beforeExists,
          beforeData: expectedBefore,
          afterData: expectedAfter,
        })) {
          throw new Error(`Document changed during restore; restore stopped: ${entry.path}`);
        }
      });
      chunk.forEach((entry: any) => {
        const ref = db.doc(entry.path);
        if (entry.beforeExists) transaction.set(ref, decodeValue(entry.beforeData, db));
        else transaction.delete(ref);
      });
    });
  }
  console.log(JSON.stringify({ restoredDocuments: entries.length, backup: path.resolve(backupPath) }, null, 2));
}

async function main() {
  const app = getFirebaseAdminApp();
  const projectId = String(app.options.projectId || '');
  const confirmProject = argument('--confirm-project');
  const restorePath = argument('--restore');
  const apply = has('--apply');
  if (restorePath) {
    if (!confirmProject || confirmProject !== projectId || !has('--i-understand-restore')) {
      throw new Error('Restore requires --confirm-project <exact-project-id> and --i-understand-restore.');
    }
    await restoreBackup(getFirestore(app), restorePath);
    return;
  }
  if (!apply && !has('--report')) {
    console.log('Read-only report mode is the default. Pass --report to make intent explicit or --apply with the required safeguards.');
  }
  if (apply && (!confirmProject || confirmProject !== projectId || !argument('--backup-dir') || !has('--i-understand-migration'))) {
    throw new Error('Apply requires --confirm-project <exact-project-id>, --backup-dir <directory>, and --i-understand-migration.');
  }

  const db = getFirestore(app);
  const mutations = new Map<string, Mutation>();
  const report = {
    projectId,
    mode: apply ? 'apply' : 'report',
    questionDocumentsScanned: 0,
    questionKeysCreated: 0,
    questionDocumentsSanitized: 0,
    questionDocumentsMissingKeys: 0,
    modelTestsScanned: 0,
    modelTestKeysCreated: 0,
    modelTestDocumentsSanitized: 0,
    modelTestKeysMissing: 0,
    activeAttemptsScanned: 0,
    activeAttemptDocumentsSanitized: 0,
    answerConflicts: 0,
    unresolvedLegacyKeys: 0,
    plannedWrites: 0,
  };
  const now = Timestamp.now();
  const questionKeyCache = new Map<string, Record<string, any> | null>();
  const modelKeyCache = new Map<string, Record<string, any> | null>();
  const modelKeySnapshots = new Map<string, FirebaseFirestore.DocumentSnapshot>();

  const getMasterKey = async (questionId: string) => {
    if (questionKeyCache.has(questionId)) return questionKeyCache.get(questionId) || null;
    const keySnap = await db.collection('questionAnswerKeys').doc(questionId).get();
    const key = keySnap.exists ? keySnap.data() as Record<string, any> : null;
    questionKeyCache.set(questionId, key);
    return key;
  };

  const ensureModelTestKey = async (
    testRef: FirebaseFirestore.DocumentReference,
    questionId: string,
    legacyData: Record<string, any>,
  ) => {
    const keyRef = testRef.collection('answerKeys').doc(questionId);
    const cached = modelKeyCache.get(keyRef.path);
    let keySnap = modelKeySnapshots.get(keyRef.path);
    if (!keySnap) {
      keySnap = await keyRef.get();
      modelKeySnapshots.set(keyRef.path, keySnap);
    }
    const current = cached === undefined
      ? keySnap?.exists ? keySnap.data() as Record<string, any> : undefined
      : cached || undefined;
    if (cached === undefined) modelKeyCache.set(keyRef.path, current || null);
    const legacy = resolveAnswerKey(undefined, legacyData);
    const master = await getMasterKey(questionId);
    const masterAnswer = resolveAnswerKey(master || undefined, undefined);
    const answer = resolveAnswerKey(current, legacyData) || masterAnswer;
    if (current && legacy && current.correctAnswer !== legacy.correctAnswer) {
      report.answerConflicts += 1;
      return false;
    }
    if (!current && (legacy || masterAnswer)) {
      const privateData = { questionId, ...(legacy || masterAnswer), updatedAt: now };
      addMutation(mutations, keySnap, privateData);
      modelKeyCache.set(keyRef.path, privateData);
      report.modelTestKeysCreated += 1;
      return true;
    }
    if (!answer) {
      report.modelTestKeysMissing += 1;
      report.unresolvedLegacyKeys += hasAnswerFields(legacyData) ? 1 : 0;
      return false;
    }
    return true;
  };

  const questions = await db.collection('questions').get();
  for (const snapshot of questions.docs) {
    report.questionDocumentsScanned += 1;
    const data = snapshot.data() as Record<string, any>;
    const keyRef = db.collection('questionAnswerKeys').doc(snapshot.id);
    const keySnap = await keyRef.get();
    const legacy = resolveAnswerKey(undefined, data);
    const current = keySnap.exists ? keySnap.data() as Record<string, any> : undefined;
    if (!current && legacy) {
      addMutation(mutations, keySnap, { questionId: snapshot.id, ...legacy, updatedAt: now });
      report.questionKeysCreated += 1;
    } else if (!current && !legacy) {
      report.questionDocumentsMissingKeys += 1;
    } else if (current && legacy && current.correctAnswer !== legacy.correctAnswer) {
      report.answerConflicts += 1;
    }
    if (hasAnswerFields(data)) {
      if ((!current && legacy) || (current && (!legacy || current.correctAnswer === legacy.correctAnswer))) {
        const sanitized = { ...data };
        delete sanitized.correctAnswer;
        delete sanitized.explanation;
        addMutation(mutations, snapshot, sanitized);
        report.questionDocumentsSanitized += 1;
      } else {
        report.unresolvedLegacyKeys += 1;
      }
    }
  }

  const tests = await db.collection('modelTests').get();
  for (const testSnapshot of tests.docs) {
    report.modelTestsScanned += 1;
    const testRef = testSnapshot.ref;
    const testData = testSnapshot.data() as Record<string, any>;
    let rootChanged = false;
    const rawSnapshots = Array.isArray(testData.questionsSnapshot) ? testData.questionsSnapshot : [];
    const cleanSnapshots = [];
    for (const rawQuestion of rawSnapshots) {
      const id = String(rawQuestion?.id || rawQuestion?.questionId || '');
      if (!id) {
        cleanSnapshots.push(rawQuestion);
        continue;
      }
      if (hasAnswerFields(rawQuestion)) {
        const keyReady = await ensureModelTestKey(testRef, id, rawQuestion);
        if (keyReady) {
          cleanSnapshots.push(stripQuestionAnswer(rawQuestion));
          rootChanged = true;
        } else cleanSnapshots.push(rawQuestion);
      } else cleanSnapshots.push(rawQuestion);
    }
    if (rootChanged) {
      addMutation(mutations, testSnapshot, { ...testData, questionsSnapshot: cleanSnapshots });
      report.modelTestDocumentsSanitized += 1;
    }

    const nestedQuestions = await testRef.collection('questions').get();
    for (const nestedSnapshot of nestedQuestions.docs) {
      const nestedData = nestedSnapshot.data() as Record<string, any>;
      if (!hasAnswerFields(nestedData)) continue;
      const id = String(nestedData.id || nestedSnapshot.id);
      const keyReady = await ensureModelTestKey(testRef, id, nestedData);
      if (keyReady) {
        addMutation(mutations, nestedSnapshot, stripQuestionAnswer(nestedData));
        report.modelTestDocumentsSanitized += 1;
      }
    }
  }

  // Historical completed attempts intentionally keep their answer review. Only scrub active attempts.
  const users = await db.collection('users').get();
  for (const userSnapshot of users.docs) {
    const activeAttempts = await userSnapshot.ref.collection('quizAttempts').where('status', '==', 'in-progress').get();
    for (const attemptSnapshot of activeAttempts.docs) {
      report.activeAttemptsScanned += 1;
      const attemptData = attemptSnapshot.data() as Record<string, any>;
      if (Array.isArray(attemptData.questionsSnapshot)) {
        let changed = false;
        const questionsSnapshot = attemptData.questionsSnapshot.map((question: Record<string, any>) => {
          if (!hasAnswerFields(question)) return question;
          changed = true;
          return stripQuestionAnswer(question);
        });
        if (changed) {
          addMutation(mutations, attemptSnapshot, { ...attemptData, questionsSnapshot });
          report.activeAttemptDocumentsSanitized += 1;
        }
      }
      const snapshots = await attemptSnapshot.ref.collection('questions').get();
      for (const questionSnapshot of snapshots.docs) {
        const question = questionSnapshot.data() as Record<string, any>;
        if (!hasAnswerFields(question)) continue;
        addMutation(mutations, questionSnapshot, stripQuestionAnswer(question));
        report.activeAttemptDocumentsSanitized += 1;
      }
    }
  }

  report.plannedWrites = mutations.size;
  console.log(JSON.stringify(report, null, 2));
  if (!apply) return;
  if (report.answerConflicts || report.unresolvedLegacyKeys) {
    throw new Error('Migration stopped because answer-key conflicts or unresolved legacy keys require manual review. No writes were made.');
  }

  const backupDir = path.resolve(argument('--backup-dir')!);
  await mkdir(backupDir, { recursive: true });
  const backupPath = path.join(backupDir, `answer-key-migration-${projectId}-${new Date().toISOString().replace(/[:.]/g, '-')}.jsonl`);
  const backup = await open(backupPath, 'wx', 0o600);
  try {
    for (const mutation of mutations.values()) {
      await backup.appendFile(`${JSON.stringify({
        path: mutation.ref.path,
        beforeExists: mutation.beforeExists,
        beforeData: mutation.beforeExists ? encodeValue(mutation.beforeData) : undefined,
      afterData: mutation.afterData ? encodeValue(mutation.afterData) : undefined,
      })}\n`);
    }
  } finally {
    await backup.close();
  }

  const entries = [...mutations.values()];
  for (let offset = 0; offset < entries.length; offset += 300) {
    const chunk = entries.slice(offset, offset + 300);
    await db.runTransaction(async (transaction) => {
      const snapshots = await transaction.getAll(...chunk.map((entry) => entry.ref));
      snapshots.forEach((snapshot, index) => {
        const expected = chunk[index];
        if (snapshot.exists !== expected.beforeExists || snapshot.updateTime?.toMillis() !== expected.beforeUpdateTime) {
          throw new Error(`Document changed after the report was generated: ${snapshot.ref.path}`);
        }
      });
      chunk.forEach((mutation) => {
        if (mutation.afterData) transaction.set(mutation.ref, mutation.afterData);
        else transaction.delete(mutation.ref);
      });
    });
  }
  console.log(JSON.stringify({ appliedWrites: entries.length, backup: backupPath }, null, 2));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : 'Migration failed.');
  process.exitCode = 1;
});
