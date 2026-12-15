import { collection, doc, writeBatch } from 'firebase/firestore';
import { auth, db } from '../../../lib/firebase';
import {
  CreateQuestionInput,
  ImportStatus,
  QuestionImportError,
} from '../../../types/questionBank';

export interface ImportRowErrorInput {
  rowNumber: number;
  messages: string[];
}

export interface BatchImportParams {
  fileName: string;
  subjectId: string;
  topicId: string;
  subtopicId: string | null;
  questions: CreateQuestionInput[];
  rowNumbers?: number[];
  rowErrors?: ImportRowErrorInput[];
  idempotencyKey?: string;
  totalRows?: number;
  parsedValidRows?: number;
  parsedInvalidRows?: number;
  onProgress?: (progress: number) => void;
}

export interface BatchImportResult {
  importId: string;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  totalImported: number;
  failedRows: number;
  duplicateRows: number;
  status: Extract<ImportStatus, 'completed' | 'partial_failure' | 'failed'>;
  errorMessage?: string;
}

export class BatchImportError extends Error {
  constructor(message: string, public readonly result: BatchImportResult) {
    super(message);
    this.name = 'BatchImportError';
  }
}

interface ImportPayloadRow {
  rowNumber: number;
  question?: CreateQuestionInput;
  errors?: string[];
}

interface ImportApiResponse {
  success?: boolean;
  importId?: string;
  totalRows?: number;
  validRows?: number;
  invalidRows?: number;
  importedRows?: number;
  failedRows?: number;
  duplicateRows?: number;
  status?: BatchImportResult['status'];
  error?: string;
  errorMessage?: string;
}

const IMPORT_CHUNK_SIZE = 150;

function newIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `import-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

async function makeStableAttemptKey(params: BatchImportParams, rows: ImportPayloadRow[]) {
  const fingerprintSource = JSON.stringify({
    fileName: params.fileName,
    subjectId: params.subjectId,
    topicId: params.topicId,
    subtopicId: params.subtopicId,
    rows,
  });
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(fingerprintSource));
    const fingerprint = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
    const storageKey = `question-import-attempt:${fingerprint}`;
    try {
      const prior = sessionStorage.getItem(storageKey);
      if (prior) return { idempotencyKey: prior, storageKey };
      const idempotencyKey = newIdempotencyKey();
      sessionStorage.setItem(storageKey, idempotencyKey);
      return { idempotencyKey, storageKey };
    } catch {
      return { idempotencyKey: newIdempotencyKey(), storageKey: '' };
    }
  }
  return { idempotencyKey: newIdempotencyKey(), storageKey: '' };
}

/**
 * Upload a validated import in bounded, sequential requests to the trusted API.
 * Stable row numbers + an import idempotency key make retried chunks safe.
 */
export const batchImportQuestions = async (
  params: BatchImportParams
): Promise<BatchImportResult> => {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('ইমপোর্টের জন্য অনুমোদিত Firebase অ্যাকাউন্টে সাইন-ইন করুন।');
  }

  const rows: ImportPayloadRow[] = params.questions.map((question, index) => ({
    rowNumber: params.rowNumbers?.[index] ?? index + 2,
    question,
  }));
  for (const rowError of params.rowErrors || []) {
    rows.push({ rowNumber: rowError.rowNumber, errors: rowError.messages });
  }
  rows.sort((a, b) => a.rowNumber - b.rowNumber);

  if (rows.length === 0) {
    throw new Error('ইমপোর্ট করার মতো কোনো সারি নেই।');
  }

  const attempt = params.idempotencyKey
    ? { idempotencyKey: params.idempotencyKey, storageKey: '' }
    : await makeStableAttemptKey(params, rows);
  const idempotencyKey = attempt.idempotencyKey;

  const token = await currentUser.getIdToken();
  const chunkCount = Math.ceil(rows.length / IMPORT_CHUNK_SIZE);
  let finalResult: ImportApiResponse | null = null;

  for (let chunkIndex = 0; chunkIndex < chunkCount; chunkIndex += 1) {
    const chunkRows = rows.slice(chunkIndex * IMPORT_CHUNK_SIZE, (chunkIndex + 1) * IMPORT_CHUNK_SIZE);
    try {
      const response = await fetch('/api/question-bank/import', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          idempotencyKey,
          fileName: params.fileName,
          subjectId: params.subjectId,
          topicId: params.topicId,
          subtopicId: params.subtopicId,
          totalRows: params.totalRows ?? rows.length,
          parsedValidRows: params.parsedValidRows ?? params.questions.length,
          parsedInvalidRows: params.parsedInvalidRows ?? (params.rowErrors || []).length,
          chunkIndex,
          chunkCount,
          isFinalChunk: chunkIndex === chunkCount - 1,
          rows: chunkRows,
        }),
      });

      const data = await response.json().catch(() => ({} as ImportApiResponse));
      if (!response.ok || !data.success) {
        const apiError = new Error(data.error || `Import request failed (${response.status}).`);
        (apiError as any).importSummary = data;
        throw apiError;
      }
      finalResult = data;
      params.onProgress?.(Math.round(((chunkIndex + 1) / chunkCount) * 100));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Import request failed.';
      const apiSummary = (error as any)?.importSummary as ImportApiResponse | undefined;
      const totalRows = params.totalRows ?? rows.length;
      const importedRows = apiSummary?.importedRows ?? finalResult?.importedRows ?? 0;
      const invalidRows = apiSummary?.invalidRows ?? finalResult?.invalidRows ?? 0;
      const failedRows = apiSummary?.failedRows ?? Math.max(finalResult?.failedRows ?? 0, totalRows - importedRows - invalidRows);
      throw new BatchImportError(message, {
        importId: apiSummary?.importId || finalResult?.importId || '',
        totalRows,
        validRows: apiSummary?.validRows ?? finalResult?.validRows ?? params.parsedValidRows ?? params.questions.length,
        invalidRows,
        totalImported: importedRows,
        failedRows,
        duplicateRows: apiSummary?.duplicateRows ?? finalResult?.duplicateRows ?? 0,
        status: importedRows > 0 ? 'partial_failure' : 'failed',
        errorMessage: message,
      });
    }
  }

  if (!finalResult?.importId || !finalResult.status) {
    throw new Error('সার্ভার থেকে ইমপোর্টের সারসংক্ষেপ পাওয়া যায়নি।');
  }

  if (attempt.storageKey) sessionStorage.removeItem(attempt.storageKey);

  return {
    importId: finalResult.importId,
    totalRows: finalResult.totalRows ?? rows.length,
    validRows: finalResult.validRows ?? params.questions.length,
    invalidRows: finalResult.invalidRows ?? (params.rowErrors || []).length,
    totalImported: finalResult.importedRows ?? 0,
    failedRows: finalResult.failedRows ?? 0,
    duplicateRows: finalResult.duplicateRows ?? 0,
    status: finalResult.status,
    errorMessage: finalResult.errorMessage,
  };
};

/** Legacy helper retained for callers that log validation errors directly. */
export const logImportErrors = async (
  importId: string,
  errors: Omit<QuestionImportError, 'id' | 'importId'>[]
): Promise<void> => {
  if (!errors.length) return;
  const errorsRef = collection(db, 'questionImports', importId, 'errors');
  const batch = writeBatch(db);

  errors.slice(0, 450).forEach((error, index) => {
    const errorDoc = doc(errorsRef, `legacy-${error.rowNumber}-${index}`);
    batch.set(errorDoc, { ...error, importId });
  });

  await batch.commit();
};
