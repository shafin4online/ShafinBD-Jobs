export interface CsvRecord {
  rowNumber: number;
  cells: string[];
  errors: string[];
}

export interface CsvTable {
  headers: string[];
  rows: CsvRecord[];
  errors: string[];
}

/** Parse RFC-4180-style delimited text, including quoted delimiters and newlines. */
export function parseCsvTable(input: string, delimiter = ','): CsvTable {
  const text = input.replace(/^\uFEFF/, '');
  const records: CsvRecord[] = [];
  const errors: string[] = [];
  let cells: string[] = [];
  let cell = '';
  let rowErrors: string[] = [];
  let inQuotes = false;
  let afterQuote = false;
  let physicalLine = 1;
  let rowStartLine = 1;

  const pushCell = () => {
    cells.push(cell);
    cell = '';
    afterQuote = false;
  };
  const pushRecord = () => {
    pushCell();
    const blank = cells.every((value) => value.trim() === '') && rowErrors.length === 0;
    if (!blank) records.push({ rowNumber: rowStartLine, cells, errors: rowErrors });
    cells = [];
    rowErrors = [];
    rowStartLine = physicalLine + 1;
  };

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];

    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
          afterQuote = true;
        }
      } else if (char === '\r' || char === '\n') {
        if (char === '\r' && text[i + 1] === '\n') i += 1;
        cell += '\n';
        physicalLine += 1;
      } else {
        cell += char;
      }
      continue;
    }

    if (char === delimiter) {
      pushCell();
      continue;
    }

    if (char === '\r' || char === '\n') {
      if (char === '\r' && text[i + 1] === '\n') i += 1;
      pushRecord();
      physicalLine += 1;
      continue;
    }

    if (char === '"') {
      if (cell.trim() === '' && !afterQuote) {
        cell = '';
        inQuotes = true;
      } else {
        rowErrors.push(`Line ${physicalLine}: quote found inside an unquoted field.`);
        cell += char;
      }
      continue;
    }

    if (afterQuote && char.trim() !== '') {
      rowErrors.push(`Line ${physicalLine}: unexpected text after a closing quote.`);
      afterQuote = false;
    }
    cell += char;
  }

  if (inQuotes) {
    rowErrors.push(`Line ${rowStartLine}: quoted field was not closed.`);
  }
  if (cell.length > 0 || cells.length > 0 || rowErrors.length > 0) {
    pushRecord();
  }

  if (records.length === 0) {
    return { headers: [], rows: [], errors: ['The file is empty.'] };
  }

  errors.push(...records[0].errors);
  const headers = records[0].cells.map((value) => value.trim());
  if (headers.some((value) => value === '')) {
    errors.push('One or more column headers are blank.');
  }
  const headerKeys = headers.map((value) => value.normalize('NFKC').toLocaleLowerCase().replace(/[\s_.-]+/g, ''));
  if (new Set(headerKeys).size !== headerKeys.length) {
    errors.push('Duplicate column headers were found.');
  }

  const rows = records.slice(1).map((record) => {
    const rowErrorsForRecord = [...record.errors];
    if (record.cells.length !== headers.length) {
      rowErrorsForRecord.push(
        `Expected ${headers.length} columns but found ${record.cells.length}.`
      );
    }
    return { ...record, errors: rowErrorsForRecord };
  });

  return { headers, rows, errors };
}

export function detectCsvDelimiter(input: string): string {
  const firstLine = input.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/, 1)[0] || '';
  let inQuotes = false;
  let commaCount = 0;
  let tabCount = 0;
  for (let i = 0; i < firstLine.length; i += 1) {
    const char = firstLine[i];
    if (char === '"') {
      if (inQuotes && firstLine[i + 1] === '"') i += 1;
      else inQuotes = !inQuotes;
    } else if (!inQuotes && char === ',') commaCount += 1;
    else if (!inQuotes && char === '\t') tabCount += 1;
  }
  return tabCount > commaCount ? '\t' : ',';
}

export function normalizeQuestionText(value: string): string {
  return value
    .normalize('NFKC')
    .toLocaleLowerCase()
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
