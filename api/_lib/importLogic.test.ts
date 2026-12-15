import assert from 'node:assert/strict';
import test from 'node:test';
import { duplicateWarningsForRows, summarizeImportChunk } from './importLogic.ts';
import { fingerprint, validateQuestion } from '../question-bank/import.ts';

const selected = { subjectId: 's1', topicId: 't1', subtopicId: 'st1' };
const validQuestion = {
  subjectId: 'untrusted-subject',
  topicId: 'untrusted-topic',
  question: '  What is 2 + 2?  ',
  options: { A: '3', B: '4', C: '5', D: '6' },
  correctAnswer: 'B',
  explanation: 'Basic addition.',
  difficulty: 'easy',
  examYear: 2020,
};

test('valid import rows use the selected hierarchy and split the answer key', () => {
  const result = validateQuestion(validQuestion, selected);
  assert.deepEqual(result.errors, []);
  assert.equal(result.question?.subjectId, selected.subjectId);
  assert.equal(result.question?.topicId, selected.topicId);
  assert.equal(result.question?.subtopicId, selected.subtopicId);
  assert.equal('correctAnswer' in (result.question || {}), false);
  assert.equal('explanation' in (result.question || {}), false);
  assert.deepEqual(result.answerKey, { correctAnswer: 'B', explanation: 'Basic addition.' });
});

test('invalid import rows report missing options and unsupported keys', () => {
  const result = validateQuestion({ ...validQuestion, options: { A: '', B: '', C: '', D: '' }, correctAnswer: 'E', examYear: 1700 }, selected);
  assert.equal(result.question, undefined);
  assert.equal(result.answerKey, undefined);
  assert.ok(result.errors.some((message) => message.includes('Option A is required')));
  assert.ok(result.errors.some((message) => message.includes('Correct answer must be A, B, C, or D')));
  assert.ok(result.errors.some((message) => message.includes('Exam year is outside')));
});

test('duplicate fingerprint normalizes question and option whitespace without suppressing rows', () => {
  const left = fingerprint('The  quick fox', { A: ' one ', B: 'two', C: 'three', D: 'four' });
  const right = fingerprint('the quick fox', { A: 'one', B: 'two', C: 'three', D: 'four' });
  assert.equal(left, right);
  const warnings = duplicateWarningsForRows([
    { rowNumber: 2, fingerprint: left },
    { rowNumber: 7, fingerprint: right },
    { rowNumber: 9, fingerprint: 'different' },
  ]);
  assert.equal(warnings.size, 2);
  assert.match(warnings.get(2) || '', /rows 2, 7/);
  assert.match(warnings.get(2) || '', /It will still be imported/);
  assert.equal(warnings.has(9), false);
});

test('failed chunk retry reconciles saved, invalid, failed, and duplicate counters', () => {
  const failed = summarizeImportChunk(undefined, 5, {
    imported: 0, invalid: 0, duplicate: 0, recoveredFailed: 0, failed: 5, isFinalChunk: true,
  });
  assert.deepEqual(failed, {
    totalRows: 5, importedRows: 0, invalidRows: 0, validRows: 5,
    failedRows: 5, duplicateRows: 0, status: 'partial_failure',
  });

  const retried = summarizeImportChunk(failed, 5, {
    imported: 4, invalid: 1, duplicate: 1, recoveredFailed: 5, failed: 0, isFinalChunk: true,
  });
  assert.deepEqual(retried, {
    totalRows: 5, importedRows: 4, invalidRows: 1, validRows: 4,
    failedRows: 0, duplicateRows: 1, status: 'completed',
  });
});

test('a recovered non-final chunk stays processing until the final chunk arrives', () => {
  const state = summarizeImportChunk({ importedRows: 3, invalidRows: 1, failedRows: 2, duplicateRows: 0 }, 8, {
    imported: 2, invalid: 0, duplicate: 0, recoveredFailed: 2, failed: 0, isFinalChunk: false,
  });
  assert.equal(state.importedRows, 5);
  assert.equal(state.failedRows, 0);
  assert.equal(state.validRows, 7);
  assert.equal(state.status, 'processing');
});
