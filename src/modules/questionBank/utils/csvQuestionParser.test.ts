import assert from 'node:assert/strict';
import test from 'node:test';
import { detectCsvDelimiter, normalizeQuestionText, parseCsvTable } from './csvQuestionParser.ts';

test('parses quoted delimiters, escaped quotes, CRLF, and embedded newlines', () => {
  const input = 'question,optionA,optionB\r\n"What is ""X"", Y?","first, option","two\nlines"\r\nNext,One,Two';
  const result = parseCsvTable(input);

  assert.equal(result.errors.length, 0);
  assert.deepEqual(result.headers, ['question', 'optionA', 'optionB']);
  assert.equal(result.rows[0].cells[0], 'What is "X", Y?');
  assert.equal(result.rows[0].cells[1], 'first, option');
  assert.equal(result.rows[0].cells[2], 'two\nlines');
  assert.equal(result.rows[1].rowNumber, 4);
});

test('detects a UTF-8 BOM and tab-separated values', () => {
  const input = '\uFEFFquestion\toption A\tcorrect answer\r\nQ\tA\tA';
  assert.equal(detectCsvDelimiter(input), '\t');
  const result = parseCsvTable(input, detectCsvDelimiter(input));
  assert.equal(result.headers[0], 'question');
  assert.deepEqual(result.rows[0].cells, ['Q', 'A', 'A']);
});

test('reports row-local malformed quotes and ragged rows', () => {
  const result = parseCsvTable('question,optionA\nBad "quote,A\nQ,A,extra');
  assert.match(result.rows[0].errors.join(' '), /quote found inside an unquoted field/i);
  assert.match(result.rows[1].errors.join(' '), /expected 2 columns but found 3/i);
});

test('rejects blank and semantically duplicate headers', () => {
  const result = parseCsvTable('Question, option A, option_a,\nQ,A,B,');
  assert.match(result.errors.join(' '), /blank/i);
  assert.match(result.errors.join(' '), /duplicate/i);
});

test('normalizes Unicode compatibility forms and whitespace for fingerprints', () => {
  assert.equal(normalizeQuestionText('Ａ   B\u200b'), 'a b');
});
