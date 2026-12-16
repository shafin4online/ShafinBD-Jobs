import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAnswerKey, stripQuestionAnswer } from './questionBank.js';

test('public question projection removes correct answer and explanation', () => {
  const publicQuestion = stripQuestionAnswer({ id: 'q1', question: 'Prompt', correctAnswer: 'B', explanation: 'Private' });
  assert.deepEqual(publicQuestion, { id: 'q1', question: 'Prompt' });
});

test('answer resolution prefers private key documents over legacy question fields', () => {
  assert.deepEqual(
    resolveAnswerKey({ correctAnswer: 'C', explanation: 'private' }, { correctAnswer: 'A', explanation: 'legacy' }),
    { correctAnswer: 'C', explanation: 'private' }
  );
});

test('answer resolution accepts legacy fields during staged migration and rejects invalid keys', () => {
  assert.deepEqual(resolveAnswerKey(undefined, { correctAnswer: 'D', explanation: 'legacy' }), {
    correctAnswer: 'D', explanation: 'legacy',
  });
  assert.equal(resolveAnswerKey(undefined, { correctAnswer: 'E' }), null);
});
