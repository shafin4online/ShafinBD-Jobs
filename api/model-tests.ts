import { FieldValue, Timestamp, getFirestore } from 'firebase-admin/firestore';
import { getFirebaseAdminApp, verifyAdminRequest, verifyFirebaseRequest } from './_lib/firebaseAdmin.js';
import { resolveAnswerKey, stripQuestionAnswer } from './_lib/questionBank.js';

const CATEGORIES = new Set(['bcs', 'primary', 'bank', 'ntrca', 'admission', 'special']);
const ANSWERS = new Set(['A', 'B', 'C', 'D']);
const MAX_QUESTIONS = 100;

function publicSnapshot(id: string, source: Record<string, any>, order: number) {
  const question = stripQuestionAnswer(source);
  return {
    id,
    question: String(question.question || ''),
    options: question.options || { A: '', B: '', C: '', D: '' },
    subjectId: String(question.subjectId || ''),
    subjectName: String(question.subjectName || ''),
    topicId: String(question.topicId || ''),
    topicName: String(question.topicName || ''),
    subtopicId: question.subtopicId || null,
    difficulty: question.difficulty || 'medium',
    order,
  };
}

function serializeTest(id: string, data: Record<string, any>, snapshots: any[], includePrivate = false) {
  return {
    id,
    ...data,
    questionsSnapshot: snapshots.map((item, index) => {
      const question = publicSnapshot(String(item.id || item.questionId || ''), item, index + 1);
      if (!includePrivate) return question;
      return { ...question, correctAnswer: item.correctAnswer, explanation: item.explanation || '' };
    }),
  };
}

function requireId(value: unknown, name: string) {
  const id = String(value || '').trim();
  if (!id || id.includes('/')) throw Object.assign(new Error(`${name} is required.`), { statusCode: 400 });
  return id;
}

function asDate(value: unknown, field: string): Timestamp {
  const date = value instanceof Date ? value : new Date(String(value || ''));
  if (Number.isNaN(date.getTime())) throw Object.assign(new Error(`${field} is invalid.`), { statusCode: 400 });
  return Timestamp.fromDate(date);
}

async function getQuestionPayload(db: FirebaseFirestore.Firestore, questionIds: string[]) {
  const questions = await Promise.all(questionIds.map((id) => db.collection('questions').doc(id).get()));
  const keys = await Promise.all(questionIds.map((id) => db.collection('questionAnswerKeys').doc(id).get()));
  if (questions.some((snapshot) => !snapshot.exists || snapshot.data()?.isActive === false)) {
    throw Object.assign(new Error('One or more selected questions are unavailable.'), { statusCode: 400 });
  }
  return questions.map((snapshot, index) => {
    const raw = snapshot.data() as Record<string, any>;
    const answer = resolveAnswerKey(keys[index].exists ? keys[index].data() : undefined, raw);
    if (!answer) throw Object.assign(new Error('One or more selected questions have no valid answer key.'), { statusCode: 400 });
    return { id: snapshot.id, public: publicSnapshot(snapshot.id, raw, index + 1), answer };
  });
}

async function handleRead(req: any, res: any, db: FirebaseFirestore.Firestore) {
  const params = new URLSearchParams(String(req.url || '').split('?')[1] || '');
  const testId = params.get('testId');
  if (params.get('includeAnswers') === 'true') await verifyAdminRequest(req);
  const includeInactive = params.get('includeInactive') === 'true';
  if (includeInactive && params.get('includeAnswers') !== 'true') await verifyAdminRequest(req);
  const category = params.get('category');
  if (category && !CATEGORIES.has(category)) return res.status(400).json({ success: false, error: 'Invalid category.' });

  if (testId) {
    const snapshot = await db.collection('modelTests').doc(testId).get();
    if (!snapshot.exists) return res.status(404).json({ success: false, error: 'Model test not found.' });
    const data = snapshot.data() as Record<string, any>;
    if (data.isActive === false && !includeInactive) return res.status(404).json({ success: false, error: 'Model test not found.' });
    const rawQuestions = Array.isArray(data.questionsSnapshot) ? data.questionsSnapshot : [];
    const questions = rawQuestions.length
      ? rawQuestions
      : (await getQuestionPayload(db, (data.questionIds || []).slice(0, MAX_QUESTIONS))).map((item) => item.public);
    const safe = serializeTest(snapshot.id, data, questions);
    if (params.get('includeAnswers') === 'true') {
      const answerSnapshots = await Promise.all(questions.map((q: any) => snapshot.ref.collection('answerKeys').doc(String(q.id)).get()));
      safe.questionsSnapshot = questions.map((q: any, index: number) => {
        const privateAnswer = resolveAnswerKey(answerSnapshots[index].exists ? answerSnapshots[index].data() : undefined, q);
        return { ...publicSnapshot(String(q.id), q, index + 1), ...(privateAnswer || {}) };
      });
    }
    return res.json({ success: true, test: safe });
  }

  let query: FirebaseFirestore.Query = db.collection('modelTests').orderBy('startsAt', 'desc');
  if (!includeInactive) query = query.where('isActive', '==', true);
  if (category) query = query.where('category', '==', category);
  const snapshots = await query.limit(50).get();
  const tests = snapshots.docs.map((snapshot) => {
    const data = snapshot.data() as Record<string, any>;
    return serializeTest(snapshot.id, data, Array.isArray(data.questionsSnapshot) ? data.questionsSnapshot : []);
  });
  return res.json({ success: true, tests });
}

async function handleCreateOrUpdate(req: any, res: any, db: FirebaseFirestore.Firestore, action: string) {
  await verifyAdminRequest(req);
  const body = req.body || {};
  if (action !== 'create' && action !== 'update') return res.status(400).json({ success: false, error: 'Unsupported admin action.' });
  const input = body.test || {};
  const existingRef = action === 'update' ? db.collection('modelTests').doc(requireId(body.testId, 'testId')) : null;
  const existingSnapshot = existingRef ? await existingRef.get() : null;
  if (existingRef && !existingSnapshot?.exists) return res.status(404).json({ success: false, error: 'Model test not found.' });
  const existing = existingSnapshot?.data() || {};
  const merged = { ...existing, ...input };
  const category = String(merged.category || '');
  if (!CATEGORIES.has(category)) throw Object.assign(new Error('A valid model-test category is required.'), { statusCode: 400 });
  const refreshQuestions = action === 'create' || Array.isArray(input.questionIds);
  const rawQuestionIds: unknown[] = Array.isArray(merged.questionIds) ? merged.questionIds : [];
  const questionIds: string[] = [...new Set<string>(rawQuestionIds.map((id) => String(id)))];
  if (!questionIds.length || questionIds.length > MAX_QUESTIONS || questionIds.some((id) => !id || id.includes('/'))) {
    throw Object.assign(new Error(`Select between 1 and ${MAX_QUESTIONS} valid questions.`), { statusCode: 400 });
  }
  const questionPayload = refreshQuestions ? await getQuestionPayload(db, questionIds) : [];
  const startsAt = input.startsAt === undefined && existing.startsAt ? existing.startsAt as Timestamp : asDate(merged.startsAt, 'Start time');
  const endsAt = input.endsAt === undefined && existing.endsAt ? existing.endsAt as Timestamp : asDate(merged.endsAt, 'End time');
  if (endsAt.toMillis() <= startsAt.toMillis()) throw Object.assign(new Error('End time must be after start time.'), { statusCode: 400 });
  const resultPublishAt = input.resultPublishAt === undefined && existing.resultPublishAt
    ? existing.resultPublishAt as Timestamp
    : input.resultPublishAt ? asDate(input.resultPublishAt, 'Result publish time') : endsAt;
  const totalQuestions = questionIds.length;
  const totalMarks = Math.max(0, Number(merged.totalMarks) || totalQuestions);
  const durationMinutes = Math.min(1440, Math.max(1, Math.floor(Number(merged.durationMinutes) || 60)));
  const negativeMarking = [0, 0.25, 0.5, 1].includes(Number(merged.negativeMarking)) ? Number(merged.negativeMarking) : 0.5;
  const now = Timestamp.now();
  const safeData = {
    title: String(merged.title || '').trim().slice(0, 200),
    category,
    categoryName: String(merged.categoryName || category),
    description: String(merged.description || '').trim().slice(0, 5000),
    instructions: Array.isArray(merged.instructions) ? merged.instructions.map(String).slice(0, 30) : [],
    totalQuestions,
    totalMarks,
    durationMinutes,
    negativeMarking,
    passMarks: Math.max(0, Number(merged.passMarks) || 0),
    startsAt,
    endsAt,
    resultPublishAt,
    questionIds,
    questionsSnapshot: refreshQuestions
      ? questionPayload.map((item) => item.public)
      : (Array.isArray(existing.questionsSnapshot) ? existing.questionsSnapshot : []),
    isFeatured: Boolean(merged.isFeatured),
    isActive: merged.isActive !== false,
    updatedAt: now,
  };
  if (!safeData.title) throw Object.assign(new Error('Model-test title is required.'), { statusCode: 400 });

  const testRef = existingRef || db.collection('modelTests').doc();
  const priorKeys = refreshQuestions ? await testRef.collection('answerKeys').get() : null;
  const batch = db.batch();
  batch.set(testRef, {
    ...safeData,
    ...(action === 'create' ? { totalParticipants: 0, highestScore: 0, averageScore: 0, createdAt: now } : {}),
  }, { merge: action === 'update' });
  if (priorKeys) {
    const includedIds = new Set(questionIds);
    priorKeys.docs.forEach((snapshot) => { if (!includedIds.has(snapshot.id)) batch.delete(snapshot.ref); });
    questionPayload.forEach((item) => {
      batch.set(testRef.collection('answerKeys').doc(item.id), { questionId: item.id, ...item.answer, updatedAt: now });
    });
  }
  await batch.commit();
  return res.status(action === 'create' ? 201 : 200).json({ success: true, testId: testRef.id });
}

async function handleDelete(req: any, res: any, db: FirebaseFirestore.Firestore) {
  await verifyAdminRequest(req);
  const testId = requireId(req.body?.testId, 'testId');
  const testRef = db.collection('modelTests').doc(testId);
  const [testSnap, keySnaps] = await Promise.all([testRef.get(), testRef.collection('answerKeys').get()]);
  if (!testSnap.exists) return res.status(404).json({ success: false, error: 'Model test not found.' });
  const batch = db.batch();
  batch.delete(testRef);
  keySnaps.docs.forEach((snapshot) => batch.delete(snapshot.ref));
  await batch.commit();
  return res.json({ success: true });
}

async function handleStart(req: any, res: any, db: FirebaseFirestore.Firestore, uid: string) {
  const testId = requireId(req.body?.testId, 'testId');
  const testRef = db.collection('modelTests').doc(testId);
  const submissionRef = testRef.collection('submissions').doc(uid);
  const markerRef = db.collection('users').doc(uid).collection('activeModelTests').doc(testId);
  const now = Timestamp.now();
  const result = await db.runTransaction(async (transaction) => {
    const [testSnap, submissionSnap] = await Promise.all([transaction.get(testRef), transaction.get(submissionRef)]);
    if (!testSnap.exists || testSnap.data()?.isActive === false) throw Object.assign(new Error('Model test is unavailable.'), { statusCode: 404 });
    if (submissionSnap.exists && submissionSnap.data()?.status === 'completed') return { alreadyCompleted: true, submission: submissionSnap.data() };
    const test = testSnap.data() as any;
    const startsAt = test.startsAt as Timestamp;
    const endsAt = test.endsAt as Timestamp;
    if (now.toMillis() < startsAt.toMillis() || now.toMillis() > endsAt.toMillis()) {
      throw Object.assign(new Error('This model test is not live.'), { statusCode: 409 });
    }
    const startedAt = submissionSnap.exists ? submissionSnap.data()?.startedAt as Timestamp : now;
    const ids: string[] = Array.isArray(test.questionIds) ? test.questionIds.map(String) : (test.questionsSnapshot || []).map((item: any) => String(item.id));
    if (!ids.length || ids.length > MAX_QUESTIONS) throw Object.assign(new Error('This model test has no usable questions.'), { statusCode: 409 });
    const savedAnswers = submissionSnap.exists
      ? await transaction.getAll(...ids.map((id: string) => submissionRef.collection('answers').doc(id)))
      : [];
    const answers = Object.fromEntries(savedAnswers.flatMap((snapshot, index) => snapshot.exists
      ? [[ids[index], (snapshot.data() as any)?.selectedAnswer]]
      : []));
    if (!submissionSnap.exists) {
      transaction.create(submissionRef, {
        id: uid, modelTestId: testId, userId: uid, userName: '', userPhoto: '',
        status: 'in_progress', startedAt, answers: {},
      });
    }
    transaction.set(markerRef, { testId, questionIds: ids, startedAt, endsAt, updatedAt: now });
    return { alreadyCompleted: false, startedAt, endsAt, durationMinutes: Number(test.durationMinutes) || 60, answers };
  });
  return res.json({ success: true, ...result });
}

async function handleAnswer(req: any, res: any, db: FirebaseFirestore.Firestore, uid: string) {
  const testId = requireId(req.body?.testId, 'testId');
  const questionId = requireId(req.body?.questionId, 'questionId');
  const selectedAnswer = req.body?.selectedAnswer == null ? null : String(req.body.selectedAnswer).toUpperCase();
  if (selectedAnswer !== null && !ANSWERS.has(selectedAnswer)) throw Object.assign(new Error('Invalid answer choice.'), { statusCode: 400 });
  const testRef = db.collection('modelTests').doc(testId);
  const submissionRef = testRef.collection('submissions').doc(uid);
  const markerRef = db.collection('users').doc(uid).collection('activeModelTests').doc(testId);
  const answerRef = submissionRef.collection('answers').doc(questionId);
  const now = Timestamp.now();
  await db.runTransaction(async (transaction) => {
    const [testSnap, submissionSnap, markerSnap] = await Promise.all([transaction.get(testRef), transaction.get(submissionRef), transaction.get(markerRef)]);
    if (!testSnap.exists || !submissionSnap.exists || !markerSnap.exists || submissionSnap.data()?.status !== 'in_progress') {
      throw Object.assign(new Error('No active model-test attempt was found.'), { statusCode: 409 });
    }
    const test = testSnap.data() as any;
    const marker = markerSnap.data() as any;
    const startMs = (marker.startedAt as Timestamp).toMillis();
    const deadline = Math.min((test.endsAt as Timestamp).toMillis(), startMs + (Number(test.durationMinutes) || 60) * 60_000);
    if (now.toMillis() > deadline) throw Object.assign(new Error('The model-test timer has expired.'), { statusCode: 409 });
    if (!(marker.questionIds || []).includes(questionId)) throw Object.assign(new Error('Question is not part of this model test.'), { statusCode: 400 });
    if (selectedAnswer === null) transaction.delete(answerRef);
    else transaction.set(answerRef, { selectedAnswer, updatedAt: now });
    transaction.update(submissionRef, { lastAnswerUpdatedAt: now });
  });
  return res.json({ success: true });
}

async function handleSubmit(req: any, res: any, db: FirebaseFirestore.Firestore, decoded: any) {
  const uid = decoded.uid;
  const testId = requireId(req.body?.testId, 'testId');
  const testRef = db.collection('modelTests').doc(testId);
  const submissionRef = testRef.collection('submissions').doc(uid);
  const markerRef = db.collection('users').doc(uid).collection('activeModelTests').doc(testId);
  const now = Timestamp.now();
  const result = await db.runTransaction(async (transaction) => {
    const testSnap = await transaction.get(testRef);
    const submissionSnap = await transaction.get(submissionRef);
    const markerSnap = await transaction.get(markerRef);
    if (!testSnap.exists || !submissionSnap.exists) throw Object.assign(new Error('Model-test attempt not found.'), { statusCode: 404 });
    const existing = submissionSnap.data() as any;
    if (existing.status === 'completed') return existing;
    if (!markerSnap.exists || existing.status !== 'in_progress') throw Object.assign(new Error('No active model-test attempt was found.'), { statusCode: 409 });

    const test = testSnap.data() as any;
    const marker = markerSnap.data() as any;
    const questionIds: string[] = (marker.questionIds || []).slice(0, MAX_QUESTIONS);
    const answerRefs = questionIds.map((id) => submissionRef.collection('answers').doc(id));
    const privateRefs = questionIds.map((id) => testRef.collection('answerKeys').doc(id));
    const masterRefs = questionIds.map((id) => db.collection('questionAnswerKeys').doc(id));
    const [answerSnaps, privateSnaps, masterSnaps] = await Promise.all([
      transaction.getAll(...answerRefs),
      transaction.getAll(...privateRefs),
      transaction.getAll(...masterRefs),
    ]);
    const legacySnapshots = new Map((test.questionsSnapshot || []).map((item: any) => [item.id, item]));
    let correct = 0;
    let wrong = 0;
    const evaluated: Record<string, any> = {};
    for (let index = 0; index < questionIds.length; index += 1) {
      const id = questionIds[index];
      const selectedAnswer = answerSnaps[index].exists ? answerSnaps[index].data()?.selectedAnswer : null;
      const answer = resolveAnswerKey(
        privateSnaps[index].exists ? privateSnaps[index].data() : masterSnaps[index].exists ? masterSnaps[index].data() : undefined,
        legacySnapshots.get(id) as Record<string, any> | undefined,
      );
      if (!answer) throw Object.assign(new Error('An answer key is missing for this model test.'), { statusCode: 409 });
      const isCorrect = selectedAnswer ? selectedAnswer === answer.correctAnswer : false;
      if (selectedAnswer) isCorrect ? correct += 1 : wrong += 1;
      evaluated[id] = { selectedAnswer: selectedAnswer || null, isCorrect, timeSpentSeconds: 0 };
    }
    const skipped = questionIds.length - correct - wrong;
    const negativeMarking = Math.max(0, Number(test.negativeMarking) || 0);
    const score = Number(Math.max(0, correct - wrong * negativeMarking).toFixed(2));
    const percentage = Math.round(correct / (questionIds.length || 1) * 100);
    const startedAt = marker.startedAt as Timestamp;
    const timeTakenSeconds = Math.max(0, Math.floor((now.toMillis() - startedAt.toMillis()) / 1000));
    const deadline = Math.min((test.endsAt as Timestamp).toMillis(), startedAt.toMillis() + (Number(test.durationMinutes) || 60) * 60_000);
    if (now.toMillis() > deadline + 60_000) throw Object.assign(new Error('The model-test submission window has expired.'), { statusCode: 409 });
    const isPassed = score >= (Number(test.passMarks) || 0);
    const submission = {
      id: uid, modelTestId: testId, userId: uid,
      userName: String(decoded.name || '').trim().slice(0, 80) || 'পরীক্ষার্থী',
      userPhoto: String(decoded.picture || '').slice(0, 500),
      answers: evaluated, score, totalQuestions: questionIds.length,
      correctAnswers: correct, wrongAnswers: wrong, skippedAnswers: skipped,
      percentage, timeTakenSeconds, isPassed, status: 'completed',
      startedAt, completedAt: now,
    };
    transaction.set(submissionRef, submission, { merge: true });
    transaction.set(testRef.collection('leaderboard').doc(uid), {
      id: uid, modelTestId: testId, userId: uid,
      userName: submission.userName, userPhoto: submission.userPhoto,
      score, totalQuestions: questionIds.length, correctAnswers: correct,
      wrongAnswers: wrong, skippedAnswers: skipped, percentage,
      timeTakenSeconds, rank: 1, isPassed, submittedAt: now,
    });
    transaction.update(testRef, {
      totalParticipants: FieldValue.increment(1),
      highestScore: Math.max(Number(test.highestScore) || 0, score),
      updatedAt: now,
    });
    transaction.delete(markerRef);
    return submission;
  });
  return res.json({ success: true, submission: result });
}

export default async function modelTestsHandler(req: any, res: any) {
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  try {
    getFirebaseAdminApp();
    const db = getFirestore();
    if (req.method === 'GET') return await handleRead(req, res, db);
    const action = String(req.body?.action || '');
    if (action === 'create' || action === 'update') return await handleCreateOrUpdate(req, res, db, action);
    if (action === 'delete') return await handleDelete(req, res, db);
    const decoded = await verifyFirebaseRequest(req);
    if (action === 'start') return await handleStart(req, res, db, decoded.uid);
    if (action === 'answer') return await handleAnswer(req, res, db, decoded.uid);
    if (action === 'submit') return await handleSubmit(req, res, db, decoded);
    if (action === 'review') {
      const testId = requireId(req.body?.testId, 'testId');
      const testRef = db.collection('modelTests').doc(testId);
      const [testSnap, submissionSnap] = await Promise.all([
        testRef.get(), testRef.collection('submissions').doc(decoded.uid).get(),
      ]);
      if (!testSnap.exists || !submissionSnap.exists || submissionSnap.data()?.status !== 'completed') {
        return res.status(403).json({ success: false, error: 'Answers are available after completing the model test.' });
      }
      const test = testSnap.data() as any;
      const publishAt = test.resultPublishAt as Timestamp | undefined;
      if (publishAt && Timestamp.now().toMillis() < publishAt.toMillis()) {
        return res.status(403).json({ success: false, error: 'Answers are not published yet.' });
      }
      const ids: string[] = (test.questionIds || []).slice(0, MAX_QUESTIONS);
      const privateDocs = await Promise.all(ids.map((id) => testRef.collection('answerKeys').doc(id).get()));
      const masterDocs = await Promise.all(ids.map((id) => db.collection('questionAnswerKeys').doc(id).get()));
      const legacy = new Map((test.questionsSnapshot || []).map((item: any) => [item.id, item]));
      const answers = Object.fromEntries(ids.map((id, index) => [id, resolveAnswerKey(
        privateDocs[index].exists ? privateDocs[index].data() : masterDocs[index].exists ? masterDocs[index].data() : undefined,
        legacy.get(id) as Record<string, any> | undefined,
      )]));
      return res.json({ success: true, answers });
    }
    return res.status(400).json({ success: false, error: 'Unsupported model-test action.' });
  } catch (error: any) {
    const status = Number(error?.statusCode) || 500;
    if (status >= 500) console.error('[api/model-tests] Server error:', error);
    return res.status(status).json({ success: false, error: status >= 500 ? 'Model-test service is temporarily unavailable.' : error.message });
  }
}
