import { Timestamp } from 'firebase-admin/firestore';

function isTimestamp(value: any): value is Timestamp {
  return value instanceof Timestamp;
}

function normalizeFirestoreValue(value: any): any {
  if (isTimestamp(value)) return { type: 'Timestamp', seconds: value.seconds, nanoseconds: value.nanoseconds };
  if (value instanceof Date) {
    const timestamp = Timestamp.fromDate(value);
    return { type: 'Timestamp', seconds: timestamp.seconds, nanoseconds: timestamp.nanoseconds };
  }
  if (value && typeof value.path === 'string' && typeof value.get === 'function') {
    return { type: 'DocumentReference', path: value.path };
  }
  if (Array.isArray(value)) return value.map(normalizeFirestoreValue);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value).sort().map((key) => [key, normalizeFirestoreValue(value[key])]),
    );
  }
  return value;
}

export function documentMatchesExpected(
  current: Record<string, any> | undefined,
  expected: Record<string, any> | undefined,
) {
  if (!current || !expected) return false;
  return JSON.stringify(normalizeFirestoreValue(current)) === JSON.stringify(normalizeFirestoreValue(expected));
}

export function documentMatchesBackupState(
  currentExists: boolean,
  current: Record<string, any> | undefined,
  backup: { beforeExists: boolean; beforeData?: Record<string, any>; afterData?: Record<string, any> },
) {
  const matchesBefore = backup.beforeExists
    ? currentExists && documentMatchesExpected(current, backup.beforeData)
    : !currentExists;
  const matchesAfter = currentExists && documentMatchesExpected(current, backup.afterData);
  return matchesBefore || matchesAfter;
}
