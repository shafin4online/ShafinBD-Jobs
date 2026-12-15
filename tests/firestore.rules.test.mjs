import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, serverTimestamp, setDoc, setLogLevel } from 'firebase/firestore';

const projectId = 'demo-shafinbdjobs';
setLogLevel('silent');
let testEnv;

before(async () => {
  const rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  testEnv = await initializeTestEnvironment({
    projectId,
    firestore: { rules },
  });

  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await Promise.all([
      setDoc(doc(db, 'subjects/public-subject'), { name: 'Public subject' }),
      setDoc(doc(db, 'questions/private-question'), {
        question: 'Private question fixture',
        correctAnswer: 'A',
        explanation: 'Private answer fixture',
      }),
      setDoc(doc(db, 'questionAnswerKeys/private-question'), {
        correctAnswer: 'A',
        explanation: 'Private answer fixture',
      }),
      setDoc(doc(db, 'modelTests/private-test'), { title: 'Private test fixture' }),
      setDoc(doc(db, 'modelTests/private-test/questions/q1'), { id: 'q1', question: 'Question' }),
      setDoc(doc(db, 'modelTests/private-test/answerKeys/q1'), { correctAnswer: 'A' }),
      setDoc(doc(db, 'questionImports/import-1'), { status: 'completed' }),
      setDoc(doc(db, 'questionImports/import-1/errors/row-2'), { messages: ['Invalid row'] }),
      setDoc(doc(db, 'users/student-1/quizAttempts/attempt-1'), {
        userId: 'student-1',
        status: 'in-progress',
        startedAt: serverTimestamp(),
        correctAnswers: 0,
        wrongAnswers: 0,
        skippedAnswers: 0,
        score: 0,
        percentage: 0,
        mode: 'subject',
        totalQuestions: 2,
        questionIds: ['q1', 'q2'],
        answers: {},
        markedQuestionIds: [],
        durationSeconds: 300,
        negativeMarkingPerWrong: 0,
      }),
      setDoc(doc(db, 'users/student-1/quizAttempts/attempt-1/questions/q1'), {
        id: 'q1',
        question: 'Sanitized question snapshot',
        correctAnswer: '',
        explanation: '',
      }),
      setDoc(doc(db, 'users/student-1/quizAttempts/completed-attempt'), {
        userId: 'student-1',
        status: 'completed',
        totalQuestions: 1,
        questionIds: ['q3'],
      }),
      setDoc(doc(db, 'users/student-1/quizAttempts/completed-attempt/questions/q3'), {
        id: 'q3',
        question: 'Completed review snapshot',
        correctAnswer: 'B',
        explanation: 'Revealed after submission',
      }),
      setDoc(doc(db, 'modelTests/private-test/submissions/student-1'), { score: 1 }),
    ]);
  });
});

after(async () => {
  await testEnv?.cleanup();
});

test('public taxonomy remains readable', async () => {
  const db = testEnv.unauthenticatedContext().firestore();
  await assertSucceeds(getDoc(doc(db, 'subjects/public-subject')));
});

test('question documents and answer-key documents are never directly readable or writable', async () => {
  const contexts = [
    testEnv.unauthenticatedContext(),
    testEnv.authenticatedContext('student-1'),
    testEnv.authenticatedContext('admin-1', { admin: true }),
  ];

  for (const context of contexts) {
    const db = context.firestore();
    await assertFails(getDoc(doc(db, 'questions/private-question')));
    await assertFails(getDoc(doc(db, 'questionAnswerKeys/private-question')));
    await assertFails(setDoc(doc(db, 'questionAnswerKeys/new-question'), { correctAnswer: 'B' }));
  }
});

test('scheduled model tests, their snapshots, answer keys, and active markers are server-only', async () => {
  for (const context of [
    testEnv.authenticatedContext('student-1'),
    testEnv.authenticatedContext('admin-1', { admin: true }),
  ]) {
    const db = context.firestore();
    await assertFails(getDoc(doc(db, 'modelTests/private-test')));
    await assertFails(getDoc(doc(db, 'modelTests/private-test/questions/q1')));
    await assertFails(getDoc(doc(db, 'modelTests/private-test/answerKeys/q1')));
    await assertFails(getDoc(doc(db, 'users/student-1/activeModelTests/private-test')));
    await assertFails(setDoc(doc(db, 'users/student-1/activeModelTests/private-test'), { active: true }));
  }
});

test('a student can read a sanitized quiz snapshot but cannot create one containing an answer', async () => {
  const db = testEnv.authenticatedContext('student-1').firestore();
  const attemptPath = 'users/student-1/quizAttempts/attempt-1';

  await assertSucceeds(getDoc(doc(db, `${attemptPath}/questions/q1`)));
  await assertFails(setDoc(doc(db, `${attemptPath}/questions/q2`), {
    id: 'q2',
    question: 'Question with exposed key',
    correctAnswer: 'A',
    explanation: 'Answer explanation',
  }));
  await assertSucceeds(setDoc(doc(db, `${attemptPath}/questions/q2`), {
    id: 'q2',
    question: 'Sanitized question',
    correctAnswer: '',
    explanation: '',
  }));
});

test('completed quiz answer review is accessible to its owner, not other students', async () => {
  const ownerDb = testEnv.authenticatedContext('student-1').firestore();
  const otherDb = testEnv.authenticatedContext('student-2').firestore();
  const path = 'users/student-1/quizAttempts/completed-attempt/questions/q3';

  const review = await assertSucceeds(getDoc(doc(ownerDb, path)));
  assert.equal(review.data()?.correctAnswer, 'B');
  await assertFails(getDoc(doc(otherDb, path)));
});

test('attempts and submissions are limited to their owner and cannot be client-written as results', async () => {
  const ownerDb = testEnv.authenticatedContext('student-1').firestore();
  const otherDb = testEnv.authenticatedContext('student-2').firestore();

  await assertSucceeds(getDoc(doc(ownerDb, 'users/student-1/quizAttempts/attempt-1')));
  await assertFails(getDoc(doc(otherDb, 'users/student-1/quizAttempts/attempt-1')));
  await assertSucceeds(getDoc(doc(ownerDb, 'modelTests/private-test/submissions/student-1')));
  await assertFails(getDoc(doc(otherDb, 'modelTests/private-test/submissions/student-1')));
  await assertFails(setDoc(doc(ownerDb, 'modelTests/private-test/submissions/student-1'), { score: 100 }));
});

test('admin import logs require a trusted claim; client passcodes and verified email alone do not authorize', async () => {
  const ordinary = testEnv.authenticatedContext('ordinary', { passcode: 'admin-passcode' }).firestore();
  const verifiedEmail = testEnv.authenticatedContext('email-only', { email_verified: true }).firestore();
  const admin = testEnv.authenticatedContext('admin', { admin: true }).firestore();

  await assertFails(getDoc(doc(ordinary, 'questionImports/import-1')));
  await assertFails(getDoc(doc(verifiedEmail, 'questionImports/import-1')));
  await assertFails(getDoc(doc(ordinary, 'questionImports/import-1/errors/row-2')));
  await assertSucceeds(getDoc(doc(admin, 'questionImports/import-1')));
  await assertSucceeds(getDoc(doc(admin, 'questionImports/import-1/errors/row-2')));
});
