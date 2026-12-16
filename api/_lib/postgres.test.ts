import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildQuestionSearchText,
  computeQuestionDuplicateHash,
  normalizeUnicodeText,
} from './postgres.ts';

test('normalizes Bangla Unicode forms, zero-width chars, and extra spaces', () => {
  const cleaned = normalizeUnicodeText('  চর্যাপদ\u200B   কোন   গ্রন্থাগার  ');
  assert.equal(cleaned, 'চর্যাপদ কোন গ্রন্থাগার');
});

test('computes deterministic SHA-256 duplicate hash regardless of whitespace or casing', () => {
  const h1 = computeQuestionDuplicateHash('Who wrote Hamlet?', {
    A: 'Shakespeare',
    B: 'Marlowe',
    C: 'Milton',
    D: 'Keats',
  });
  const h2 = computeQuestionDuplicateHash('  who   wrote hamlet? ', {
    A: 'shakespeare ',
    B: '  marlowe',
    C: 'MILTON',
    D: 'keats',
  });
  assert.equal(h1, h2);
  assert.equal(h1.length, 64);
});

test('builds unified lowercase search text across stem, options, exam, and tags', () => {
  const text = buildQuestionSearchText({
    question: 'বাংলা ভাষার প্রাচীনতম নিদর্শন কোনটি?',
    options: { A: 'শ্রীকৃষ্ণকীর্তন', B: 'চর্যাপদ', C: 'মঙ্গলকাব্য', D: 'বৈষ্ণব পদাবলী' },
    examName: '45th BCS',
    sourceCitation: 'ড. মাহবুবুল আলম',
    tags: ['প্রাচীন যুগ'],
  });
  assert.ok(text.includes('চর্যাপদ'));
  assert.ok(text.includes('45th bcs'));
  assert.ok(text.includes('প্রাচীন যুগ'));
});
