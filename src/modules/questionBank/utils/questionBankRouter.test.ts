import assert from 'node:assert/strict';
import test from 'node:test';
import {
  parseQuestionBankUrl,
  getTopicNodeUrl,
  canonicalizeQuestionBankUrl,
} from './questionBankRouter.ts';

test('parses clean /question-bank/topic root without hash', () => {
  const parsed = parseQuestionBankUrl('/question-bank/topic');
  assert.equal(parsed.isQuestionBank, true);
  assert.equal(parsed.isTopicPage, true);
  assert.equal(parsed.section, 'topic');
  assert.equal(parsed.topicAction, 'browse');
  assert.equal(parsed.canonicalPath, '/question-bank/topic');
});

test('parses nested Bangla topic, questions, and quiz routes cleanly', () => {
  const browse = parseQuestionBankUrl('/question-bank/topic/bangla/bangla-sahitya');
  assert.equal(browse.section, 'topic');
  assert.equal(browse.topicAction, 'browse');
  assert.ok(browse.matchedNode);

  const questions = parseQuestionBankUrl('/question-bank/topic/bangla/bangla-sahitya/questions');
  assert.equal(questions.topicAction, 'questions');
  assert.equal(questions.canonicalPath, '/question-bank/topic/bangla/bangla-sahitya/questions');

  const quiz = parseQuestionBankUrl('/question-bank/topic/bangla/quiz');
  assert.equal(quiz.topicAction, 'quiz');
  assert.equal(quiz.canonicalPath, '/question-bank/topic/bangla/quiz');
});

test('parses smart-search and my-section routes cleanly', () => {
  assert.equal(parseQuestionBankUrl('/question-bank/smart-search').section, 'smart-search');
  assert.equal(parseQuestionBankUrl('/question-bank/my-section').section, 'my-section');
});

test('builds clean topic node URLs without hash fragments', () => {
  const url = getTopicNodeUrl('english-literature', 'shakespeare', null, 'questions');
  assert.equal(url, '/question-bank/topic/english-literature/shakespeare/questions');
  assert.equal(url.includes('#'), false);
});

test('canonicalizes duplicate hash URL /question-bank/topic#/question-bank/topic to clean pathname', () => {
  let replacedUrl = '';
  const prevWindow = (globalThis as any).window;
  (globalThis as any).window = {
    location: {
      pathname: '/question-bank/topic',
      hash: '#/question-bank/topic',
      search: '',
    },
    history: {
      replaceState: (_state: unknown, _title: string, url: string) => {
        replacedUrl = url;
      },
    },
  };
  try {
    const normalized = canonicalizeQuestionBankUrl();
    assert.equal(normalized, '/question-bank/topic');
    assert.equal(replacedUrl, '/question-bank/topic');
  } finally {
    (globalThis as any).window = prevWindow;
  }
});
