import { createHash } from 'node:crypto';
import { FieldValue, Timestamp, getFirestore } from 'firebase-admin/firestore';
import { getFirebaseAdminApp, verifyAdminRequest } from '../_lib/firebaseAdmin.js';
import { duplicateWarningsForRows, summarizeImportChunk } from '../_lib/importLogic.js';

const MAX_ROWS_PER_REQUEST = 150;
const MAX_IMPORT_ROWS = 100000;
const ANSWER_KEYS = new Set(['A', 'B', 'C', 'D']);

type ImportQuestion = {
  subjectId?: string;
  topicId?: string;
  subtopicId?: string | null;
  question?: string;
  options?: Record<string, unknown>;
  correctAnswer?: string;
  explanation?: string;
  difficulty?: string;
  source?: string;
  examName?: string;
  examYear?: number;
  tags?: unknown;
  isActive?: boolean;
};

type ImportRow = {
  rowNumber: number;
  question?: ImportQuestion;
  errors?: string[];
};

function hash(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function normalizeText(value: string): string {
  return value
    .normalize('NFKC')
    .toLocaleLowerCase()
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function fingerprint(question: string, options: Record<string, string>): string {
  return hash([question, options.A, options.B, options.C, options.D].map(normalizeText).join('\u001f'));
}

export function validateQuestion(
  raw: ImportQuestion | undefined,
  selected: { subjectId: string; topicId: string; subtopicId: string | null }
): { question?: Record<string, unknown>; answerKey?: { correctAnswer: string; explanation: string }; errors: string[] } {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') return { errors: ['Question payload is missing.'] };

  const question = String(raw.question || '').trim();
  if (!question) errors.push('Question text is required.');
  if (question.length > 12000) errors.push('Question text exceeds 12,000 characters.');

  const rawOptions = raw.options || {};
  const options = {
    A: String(rawOptions.A || '').trim(),
    B: String(rawOptions.B || '').trim(),
    C: String(rawOptions.C || '').trim(),
    D: String(rawOptions.D || '').trim(),
  };
  for (const key of Object.keys(options) as Array<keyof typeof options>) {
    if (!options[key]) errors.push(`Option ${key} is required.`);
    if (options[key].length > 6000) errors.push(`Option ${key} exceeds 6,000 characters.`);
  }

  const correctAnswer = String(raw.correctAnswer || '').toUpperCase();
  if (!ANSWER_KEYS.has(correctAnswer)) errors.push('Correct answer must be A, B, C, or D.');

  const difficulty = String(raw.difficulty || 'medium').toLocaleLowerCase();
  if (!['easy', 'medium', 'hard'].includes(difficulty)) errors.push('Difficulty must be easy, medium, or hard.');

  if (String(raw.explanation || '').length > 24000) errors.push('Explanation exceeds 24,000 characters.');

  let examYear: number | undefined;
  if (raw.examYear !== undefined && raw.examYear !== null && String(raw.examYear).trim() !== '') {
    examYear = Number(raw.examYear);
    if (!Number.isInteger(examYear) || examYear < 1800 || examYear > new Date().getFullYear() + 1) {
      errors.push('Exam year is outside the supported range.');
    }
  }

  if (errors.length) return { errors };

  const tags = Array.isArray(raw.tags)
    ? raw.tags.map((tag) => String(tag).trim()).filter(Boolean).slice(0, 100)
    : [];
  const normalizedOptions = options;
  return {
    errors,
    question: {
      subjectId: selected.subjectId,
      topicId: selected.topicId,
      subtopicId: selected.subtopicId,
      question,
      options: normalizedOptions,
      difficulty,
      source: String(raw.source || '').trim(),
      examName: String(raw.examName || '').trim(),
      ...(examYear ? { examYear } : {}),
      tags,
      randomKey: Math.random(),
      duplicateHash: fingerprint(question, normalizedOptions),
      isActive: raw.isActive !== false,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    },
    answerKey: {
      correctAnswer,
      explanation: String(raw.explanation || '').trim(),
    },
  };
}

async function findDuplicateRows(
  db: FirebaseFirestore.Firestore,
  rows: Array<{ rowNumber: number; question: Record<string, unknown> }>
): Promise<Map<number, string>> {
  const warnings = duplicateWarningsForRows(rows.map((row) => ({
    rowNumber: row.rowNumber,
    fingerprint: String((row.question as any).duplicateHash || ''),
  })));

  const uniqueHashes = [...new Set(rows.map((row) => String((row.question as any).duplicateHash || '')))].filter(Boolean);
  const legacyQuestionText = [...new Set(rows.map((row) => String((row.question as any).question || '')))]
    .filter((text) => Boolean(text) && Buffer.byteLength(text, 'utf8') <= 1400);
  const foundFingerprints = new Set<string>();

  for (let i = 0; i < uniqueHashes.length; i += 30) {
    const hashChunk = uniqueHashes.slice(i, i + 30);
    const textChunk = legacyQuestionText.slice(i, i + 30);
    const reads: Promise<FirebaseFirestore.QuerySnapshot>[] = [];
    if (hashChunk.length) reads.push(db.collection('questions').where('duplicateHash', 'in', hashChunk).get());
    if (textChunk.length) reads.push(db.collection('questions').where('question', 'in', textChunk).get());
    for (const snapshot of await Promise.all(reads)) {
      snapshot.docs.forEach((doc) => {
        const data: any = doc.data();
        const key = data.duplicateHash || fingerprint(String(data.question || ''), {
          A: String(data.options?.A || ''),
          B: String(data.options?.B || ''),
          C: String(data.options?.C || ''),
          D: String(data.options?.D || ''),
        });
        foundFingerprints.add(String(key));
      });
    }
  }

  for (const row of rows) {
    const key = String((row.question as any).duplicateHash || '');
    if (foundFingerprints.has(key)) {
      const previous = warnings.get(row.rowNumber);
      warnings.set(row.rowNumber, previous || 'An exact question-and-options match already exists. It will still be imported.');
    }
  }
  return warnings;
}

export default async function questionBankImportHandler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'Method Not Allowed' });

  let importId = '';
  let failureContext: any = null;
  try {
    getFirebaseAdminApp();
    const admin = await verifyAdminRequest(req);
    const body = req.body || {};
    const idempotencyKey = String(body.idempotencyKey || '');
    if (!/^[a-zA-Z0-9_-]{16,128}$/.test(idempotencyKey)) {
      return res.status(400).json({ success: false, error: 'A valid import idempotency key is required.' });
    }

    const fileName = String(body.fileName || 'questions.csv').split(/[\\/]/).pop()?.slice(0, 180) || 'questions.csv';
    const subjectId = String(body.subjectId || '').trim();
    const topicId = String(body.topicId || '').trim();
    const subtopicId = body.subtopicId ? String(body.subtopicId).trim() : null;
    const totalRows = Number(body.totalRows);
    const parsedValidRows = Number(body.parsedValidRows);
    const parsedInvalidRows = Number(body.parsedInvalidRows);
    const chunkIndex = Number(body.chunkIndex);
    const chunkCount = Number(body.chunkCount);
    const isFinalChunk = body.isFinalChunk === true;
    const rows: ImportRow[] = Array.isArray(body.rows) ? body.rows : [];

    if (!subjectId || !topicId || !Number.isInteger(totalRows) || totalRows < 1 || totalRows > MAX_IMPORT_ROWS ||
        !Number.isInteger(parsedValidRows) || !Number.isInteger(parsedInvalidRows) ||
        parsedValidRows < 0 || parsedInvalidRows < 0 || parsedValidRows + parsedInvalidRows !== totalRows ||
        !Number.isInteger(chunkIndex) || !Number.isInteger(chunkCount) || chunkCount !== Math.ceil(totalRows / MAX_ROWS_PER_REQUEST) || chunkIndex < 0 || chunkIndex >= chunkCount ||
        rows.length < 1 || rows.length > MAX_ROWS_PER_REQUEST || isFinalChunk !== (chunkIndex === chunkCount - 1)) {
      return res.status(400).json({ success: false, error: 'Import metadata or chunk size is invalid.' });
    }

    const rowNumbers = rows.map((row) => Number(row.rowNumber));
    if (rowNumbers.some((number) => !Number.isInteger(number) || number < 2 || number > MAX_IMPORT_ROWS + 1) || new Set(rowNumbers).size !== rowNumbers.length) {
      return res.status(400).json({ success: false, error: 'Row numbers must be unique positive CSV row numbers.' });
    }

    const db = getFirestore();
    importId = hash(idempotencyKey).slice(0, 40);
    const logRef = db.collection('questionImports').doc(importId);
    const chunkRef = logRef.collection('chunks').doc(String(chunkIndex));
    const failureRef = logRef.collection('chunkFailures').doc(String(chunkIndex));
    const questionCollection = db.collection('questions');
    const answerKeyCollection = db.collection('questionAnswerKeys');
    const errorCollection = logRef.collection('errors');

    // Validate each row again on the trusted server. Values in CSV cannot select a different hierarchy.
    const validRows: Array<{ rowNumber: number; question: Record<string, unknown>; answerKey: { correctAnswer: string; explanation: string } }> = [];
    const invalidRows: Array<{ rowNumber: number; messages: string[] }> = [];
    for (const row of rows) {
      const rowNumber = Number(row.rowNumber);
      if (Array.isArray(row.errors) && row.errors.length) {
        invalidRows.push({ rowNumber, messages: row.errors.map(String).slice(0, 20) });
        continue;
      }
      const result = validateQuestion(row.question, { subjectId, topicId, subtopicId });
      if (!result.question || !result.answerKey) invalidRows.push({ rowNumber, messages: result.errors });
      else validRows.push({ rowNumber, question: result.question, answerKey: result.answerKey });
    }

    const duplicateWarnings = await findDuplicateRows(db, validRows);
    const chunkHash = hash(JSON.stringify({ subjectId, topicId, subtopicId, rows }));
    const now = Timestamp.now();

    const questionRefs = validRows.map(({ rowNumber }) =>
      questionCollection.doc(`qimp-${hash(`${importId}:${rowNumber}`).slice(0, 48)}`)
    );
    const answerRefs = questionRefs.map((ref) => answerKeyCollection.doc(ref.id));
    const rowErrorRefs = invalidRows.map(({ rowNumber }) => errorCollection.doc(`row-${rowNumber}`));
    const duplicateErrorRefs = [...duplicateWarnings.keys()].map((rowNumber) => errorCollection.doc(`duplicate-${rowNumber}`));
    const allRows = [
      ...validRows.map((row, index) => ({ kind: 'question' as const, rowNumber: row.rowNumber, ref: questionRefs[index] })),
      ...invalidRows.map((row, index) => ({ kind: 'invalid' as const, rowNumber: row.rowNumber, ref: rowErrorRefs[index] })),
    ];

    failureContext = {
      db,
      logRef,
      chunkRef,
      failureRef,
      rowCount: rows.length,
      chunkIndex,
      adminId: admin.uid,
      adminEmail: admin.email || '',
      idempotencyKeyHash: importId,
      fileName,
      subjectId,
      topicId,
      subtopicId,
      totalRows,
      parsedValidRows,
      chunkCount,
    };

    let summary: any;
    try {
    await db.runTransaction(async (transaction) => {
      const subjectRef = db.collection('subjects').doc(subjectId);
      const topicRef = db.collection('topics').doc(topicId);
      const subtopicRef = subtopicId ? db.collection('subtopics').doc(subtopicId) : null;
      const [logSnap, subjectSnap, topicSnap, subtopicSnap, chunkSnap, failureSnap, ...rowSnaps] = await Promise.all([
        transaction.get(logRef),
        transaction.get(subjectRef),
        transaction.get(topicRef),
        subtopicRef ? transaction.get(subtopicRef) : Promise.resolve(null as any),
        transaction.get(chunkRef),
        transaction.get(failureRef),
        ...allRows.map((row) => transaction.get(row.ref)),
        ...answerRefs.map((ref) => transaction.get(ref)),
        ...duplicateErrorRefs.map((ref) => transaction.get(ref)),
      ]);

      if (!subjectSnap.exists || !topicSnap.exists || (topicSnap.data()?.subjectId !== subjectId)) {
        throw Object.assign(new Error('Selected Topic does not belong to the selected Subject.'), { statusCode: 400 });
      }
      if (subtopicRef && (!subtopicSnap?.exists || subtopicSnap.data()?.subjectId !== subjectId || subtopicSnap.data()?.topicId !== topicId)) {
        throw Object.assign(new Error('Selected Subtopic does not belong to the selected Topic and Subject.'), { statusCode: 400 });
      }

      if (logSnap.exists) {
        const existing = logSnap.data() as any;
        if (existing.adminId !== admin.uid || existing.idempotencyKeyHash !== importId || existing.subjectId !== subjectId || existing.topicId !== topicId || existing.subtopicId !== subtopicId || existing.totalRows !== totalRows || existing.chunkCount !== chunkCount) {
          throw Object.assign(new Error('The idempotency key is already bound to a different import.'), { statusCode: 409 });
        }
      }

      if (chunkSnap.exists) {
        if (chunkSnap.data()?.chunkHash !== chunkHash) {
          throw Object.assign(new Error('This chunk index was already used with different rows.'), { statusCode: 409 });
        }
        summary = logSnap.data();
        return;
      }

      const questionSnapshots = rowSnaps.slice(0, allRows.length);
      const answerSnapshots = rowSnaps.slice(allRows.length, allRows.length + answerRefs.length);
      const duplicateSnapshots = rowSnaps.slice(allRows.length + answerRefs.length);
      if (logSnap.exists && logSnap.data()?.status === 'completed') {
        throw Object.assign(new Error('This import is already complete and the requested chunk was not recorded.'), { statusCode: 409 });
      }

      const receivedChunks: number[] = logSnap.exists ? (logSnap.data()?.chunkIndexes || []) : [];
      if (isFinalChunk && Array.from({ length: chunkCount - 1 }, (_, index) => index).some((index) => !receivedChunks.includes(index))) {
        throw Object.assign(new Error('One or more earlier import chunks are missing. Retry the import from the last successful chunk.'), { statusCode: 409 });
      }

      let importedDelta = 0;
      let invalidDelta = 0;
      let duplicateDelta = 0;

      allRows.forEach((row, index) => {
        const rowSnap = questionSnapshots[index];
        if (row.kind === 'question') {
          if (!rowSnap?.exists) {
            const candidate = validRows.find((item) => item.rowNumber === row.rowNumber)!;
            transaction.create(row.ref, candidate.question);
            importedDelta += 1;
          }
          const questionIndex = validRows.findIndex((item) => item.rowNumber === row.rowNumber);
          const answerSnap = answerSnapshots[questionIndex];
          if (!answerSnap?.exists) {
            const candidate = validRows[questionIndex];
            const legacyQuestion = rowSnap?.exists ? rowSnap.data() as any : undefined;
            const legacyAnswer = String(legacyQuestion?.correctAnswer || '').toUpperCase();
            transaction.set(answerRefs[questionIndex], {
              questionId: answerRefs[questionIndex].id,
              correctAnswer: ['A', 'B', 'C', 'D'].includes(legacyAnswer) ? legacyAnswer : candidate.answerKey.correctAnswer,
              explanation: typeof legacyQuestion?.explanation === 'string' ? legacyQuestion.explanation : candidate.answerKey.explanation,
              updatedAt: now,
            });
          }
        } else if (!rowSnap?.exists) {
          const candidate = invalidRows.find((item) => item.rowNumber === row.rowNumber)!;
          transaction.create(row.ref, {
            importId,
            rowNumber: row.rowNumber,
            errorType: 'unknown',
            severity: 'error',
            message: candidate.messages.join(' '),
            createdAt: now,
          });
          invalidDelta += 1;
        }
      });

      duplicateWarnings.forEach((message, rowNumber) => {
        const duplicateIndex = [...duplicateWarnings.keys()].indexOf(rowNumber);
        if (!duplicateSnapshots[duplicateIndex]?.exists) {
          transaction.create(errorCollection.doc(`duplicate-${rowNumber}`), {
            importId,
            rowNumber,
            errorType: 'duplicate',
            severity: 'warning',
            message,
            createdAt: now,
          });
          duplicateDelta += 1;
        }
      });

      if (importedDelta > 0) {
        transaction.update(subjectRef, { questionCount: FieldValue.increment(importedDelta), updatedAt: now });
        transaction.update(topicRef, { questionCount: FieldValue.increment(importedDelta), updatedAt: now });
        if (subtopicRef) transaction.update(subtopicRef, { questionCount: FieldValue.increment(importedDelta), updatedAt: now });
      }

      transaction.create(chunkRef, {
        chunkHash,
        rowNumbers,
        createdAt: now,
      });
      const recoveredFailedRows = failureSnap.exists ? Number(failureSnap.data()?.failedRows || 0) : 0;
      const counters = summarizeImportChunk(logSnap.exists ? logSnap.data() as Record<string, any> : undefined, totalRows, {
        imported: importedDelta,
        invalid: invalidDelta,
        duplicate: duplicateDelta,
        recoveredFailed: recoveredFailedRows,
        failed: 0,
        isFinalChunk,
      });
      transaction.set(logRef, {
        ...(logSnap.exists ? {} : {
          adminId: admin.uid,
          adminEmail: admin.email || '',
          idempotencyKeyHash: importId,
          fileName,
          subjectId,
          topicId,
          subtopicId,
          totalRows,
          failedRows: counters.failedRows,
          chunkCount,
          startedAt: now,
          createdAt: now,
        }),
        importedRows: FieldValue.increment(importedDelta),
        invalidRows: FieldValue.increment(invalidDelta),
        duplicateRows: FieldValue.increment(duplicateDelta),
        failedRows: counters.failedRows,
        validRows: counters.validRows,
        chunkIndexes: FieldValue.arrayUnion(chunkIndex),
        failedChunkIndexes: FieldValue.arrayRemove(chunkIndex),
        status: counters.status,
        updatedAt: now,
        ...(isFinalChunk ? { completedAt: now } : {}),
      }, { merge: true });
      if (failureSnap.exists) transaction.delete(failureRef);

      const nextLog = logSnap.exists ? logSnap.data() as any : {
        totalRows,
        validRows: parsedValidRows,
        invalidRows: 0,
        importedRows: 0,
        failedRows: 0,
        duplicateRows: 0,
      };
      summary = {
        ...nextLog,
        totalRows,
        ...counters,
      };
    });
    } catch (transactionError) {
      if (Number((transactionError as any)?.statusCode) && Number((transactionError as any)?.statusCode) < 500) {
        throw transactionError;
      }
      try {
        await db.runTransaction(async (transaction) => {
          const [logSnap, chunkSnap, failureSnap] = await Promise.all([
            transaction.get(logRef),
            transaction.get(chunkRef),
            transaction.get(failureRef),
          ]);
          if (chunkSnap.exists) return;
          const now = Timestamp.now();
          const failedRows = failureSnap.exists ? Number(failureSnap.data()?.failedRows || rows.length) : rows.length;
          transaction.set(failureRef, {
            chunkIndex,
            failedRows,
            attempts: FieldValue.increment(1),
            lastFailureAt: now,
          }, { merge: true });
          transaction.set(logRef, {
            ...(logSnap.exists ? {} : {
              adminId: admin.uid,
              adminEmail: admin.email || '',
              idempotencyKeyHash: importId,
              fileName,
              subjectId,
              topicId,
              subtopicId,
              totalRows,
              validRows: parsedValidRows,
              importedRows: 0,
              invalidRows: 0,
              duplicateRows: 0,
              chunkCount,
              startedAt: now,
              createdAt: now,
            }),
            failedRows: FieldValue.increment(failureSnap.exists ? 0 : rows.length),
            failedChunkIndexes: FieldValue.arrayUnion(chunkIndex),
            status: 'partial_failure',
            updatedAt: now,
          }, { merge: true });
        });
      } catch (logError) {
        console.warn('Could not persist question import failure summary:', logError);
      }
      throw transactionError;
    }

    return res.json({
      success: true,
      importId,
      totalRows: summary.totalRows,
      validRows: summary.validRows,
      invalidRows: summary.invalidRows,
      importedRows: summary.importedRows,
      failedRows: summary.failedRows || 0,
      duplicateRows: summary.duplicateRows || 0,
      status: summary.status,
    });
  } catch (error: any) {
    const statusCode = Number(error?.statusCode) || 500;
    if (statusCode >= 500) console.error('[api/question-bank/import] Server error:', error);
    let failureSummary: Record<string, unknown> = {};
    if (failureContext) {
      try {
        const snap = await failureContext.logRef.get();
        if (snap.exists) {
          const data = snap.data() as any;
          failureSummary = {
            totalRows: data.totalRows || 0,
            validRows: data.validRows || 0,
            invalidRows: data.invalidRows || 0,
            importedRows: data.importedRows || 0,
            failedRows: data.failedRows || 0,
            duplicateRows: data.duplicateRows || 0,
            status: data.status || 'partial_failure',
          };
        }
      } catch (summaryError) {
        console.warn('Could not load question import failure summary:', summaryError);
      }
    }
    return res.status(statusCode).json({
      success: false,
      importId: importId || undefined,
      ...failureSummary,
      error: statusCode >= 500 ? 'Question import could not be saved. Retry the same import to resume safely.' : error?.message,
    });
  }
}
