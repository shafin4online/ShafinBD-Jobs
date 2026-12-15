export interface FingerprintedImportRow {
  rowNumber: number;
  fingerprint: string;
}

export function duplicateWarningsForRows(rows: FingerprintedImportRow[]): Map<number, string> {
  const grouped = new Map<string, number[]>();
  for (const row of rows) {
    const numbers = grouped.get(row.fingerprint) || [];
    numbers.push(row.rowNumber);
    grouped.set(row.fingerprint, numbers);
  }
  const warnings = new Map<number, string>();
  for (const rowNumbers of grouped.values()) {
    if (rowNumbers.length < 2) continue;
    const message = `Exact question and option duplicate in this import (rows ${rowNumbers.join(', ')}). It will still be imported.`;
    rowNumbers.forEach((rowNumber) => warnings.set(rowNumber, message));
  }
  return warnings;
}

export function summarizeImportChunk(
  current: Record<string, any> | undefined,
  totalRows: number,
  deltas: { imported: number; invalid: number; duplicate: number; recoveredFailed: number; failed: number; isFinalChunk: boolean },
) {
  const invalidRows = Math.max(0, Number(current?.invalidRows || 0) + deltas.invalid);
  const importedRows = Math.max(0, Number(current?.importedRows || 0) + deltas.imported);
  const failedRows = Math.max(0, Number(current?.failedRows || 0) - deltas.recoveredFailed + deltas.failed);
  const duplicateRows = Math.max(0, Number(current?.duplicateRows || 0) + deltas.duplicate);
  return {
    totalRows,
    importedRows,
    invalidRows,
    validRows: Math.max(0, totalRows - invalidRows),
    failedRows,
    duplicateRows,
    status: failedRows > 0 ? 'partial_failure' : deltas.isFinalChunk ? 'completed' : 'processing',
  } as const;
}
