import { FieldPath, FieldValue, Timestamp, getFirestore } from 'firebase-admin/firestore';
import { getFirebaseAdminApp, verifyAdminRequest } from '../_lib/firebaseAdmin.js';
import { resolveAnswerKey, stripQuestionAnswer, VALID_ANSWER_KEYS } from '../_lib/questionBank.js';

const MAX_PAGE_SIZE = 200;

function normalizeBanglaSearch(text: string): string {
  return String(text || '')
    .normalize('NFKC')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .toLowerCase()
    .trim();
}

function serializeQuestion(id: string, data: Record<string, any>, answer?: { correctAnswer: string; explanation: string } | null) {
  const safe = stripQuestionAnswer(data);
  return { id, ...safe, ...(answer || {}) };
}

function getPublicFilters(db: FirebaseFirestore.Firestore, queryParams: URLSearchParams, onlyActive: boolean) {
  let query: FirebaseFirestore.Query = db.collection('questions');
  if (onlyActive) query = query.where('isActive', '==', true);
  const filterFields = ['subjectId', 'topicId', 'difficulty'] as const;
  for (const field of filterFields) {
    const value = queryParams.get(field);
    if (value) query = query.where(field, '==', value);
  }
  if (!queryParams.get('topicId') && queryParams.get('topicIds')) {
    const topicIds = [...new Set(
      String(queryParams.get('topicIds') || '')
        .split(',')
        .map((id) => id.trim())
        .filter((id) => id && !id.includes('/'))
    )].slice(0, 10);
    if (topicIds.length === 1) {
      query = query.where('topicId', '==', topicIds[0]);
    } else if (topicIds.length > 1) {
      query = query.where('topicId', 'in', topicIds);
    }
  }
  if (queryParams.has('subtopicId')) {
    const value = queryParams.get('subtopicId');
    query = query.where('subtopicId', '==', value === 'null' ? null : value);
  }
  return query;
}

function decodeCursor(value: string | null): string | null {
  if (!value) return null;
  try {
    const id = Buffer.from(value, 'base64url').toString('utf8');
    return id && !id.includes('/') ? id : null;
  } catch {
    return null;
  }
}

async function getAnswer(db: FirebaseFirestore.Firestore, questionId: string, legacy?: Record<string, any>) {
  const keySnap = await db.collection('questionAnswerKeys').doc(questionId).get();
  return resolveAnswerKey(keySnap.exists ? keySnap.data() : undefined, legacy);
}

function cleanText(value: unknown, maxLength: number, field: string, required = false): string {
  const result = String(value ?? '').trim();
  if (required && !result) throw Object.assign(new Error(`${field} is required.`), { statusCode: 400 });
  if (result.length > maxLength) throw Object.assign(new Error(`${field} is too long.`), { statusCode: 400 });
  return result;
}

function validateQuestionInput(input: any) {
  const options = {
    A: cleanText(input?.options?.A, 6000, 'Option A', true),
    B: cleanText(input?.options?.B, 6000, 'Option B', true),
    C: cleanText(input?.options?.C, 6000, 'Option C', true),
    D: cleanText(input?.options?.D, 6000, 'Option D', true),
  };
  const correctAnswer = String(input?.correctAnswer || '').toUpperCase();
  if (!VALID_ANSWER_KEYS.has(correctAnswer)) {
    throw Object.assign(new Error('Correct answer must be A, B, C, or D.'), { statusCode: 400 });
  }
  const difficulty = String(input?.difficulty || 'medium').toLowerCase();
  if (!['easy', 'medium', 'hard'].includes(difficulty)) {
    throw Object.assign(new Error('Difficulty must be easy, medium, or hard.'), { statusCode: 400 });
  }
  const examYear = input?.examYear === '' || input?.examYear == null ? undefined : Number(input.examYear);
  if (examYear !== undefined && (!Number.isInteger(examYear) || examYear < 1800 || examYear > new Date().getFullYear() + 1)) {
    throw Object.assign(new Error('Exam year is outside the supported range.'), { statusCode: 400 });
  }
  return {
    publicData: {
      subjectId: cleanText(input?.subjectId, 150, 'Subject', true),
      topicId: cleanText(input?.topicId, 150, 'Topic', true),
      subtopicId: input?.subtopicId ? cleanText(input.subtopicId, 150, 'Subtopic') : null,
      question: cleanText(input?.question, 12000, 'Question', true),
      options,
      difficulty,
      source: cleanText(input?.source, 1000, 'Source'),
      examName: cleanText(input?.examName, 1000, 'Exam name'),
      ...(examYear !== undefined ? { examYear } : {}),
      tags: Array.isArray(input?.tags) ? input.tags.map((tag: unknown) => String(tag).trim()).filter(Boolean).slice(0, 100) : [],
      randomKey: Math.random(),
      isActive: input?.isActive !== false,
    },
    answer: {
      correctAnswer,
      explanation: cleanText(input?.explanation, 24000, 'Explanation'),
    },
  };
}

async function handleAdminWrite(req: any, res: any, db: FirebaseFirestore.Firestore) {
  await verifyAdminRequest(req);
  const body = req.body || {};
  const action = String(body.action || '');

  if (action === 'create') {
    const { publicData, answer } = validateQuestionInput(body.question);
    const questionRef = db.collection('questions').doc();
    const answerRef = db.collection('questionAnswerKeys').doc(questionRef.id);
    const subjectRef = db.collection('subjects').doc(publicData.subjectId);
    const topicRef = db.collection('topics').doc(publicData.topicId);
    const subtopicRef = publicData.subtopicId ? db.collection('subtopics').doc(publicData.subtopicId) : null;
    const now = Timestamp.now();
    await db.runTransaction(async (transaction) => {
      const [subjectSnap, topicSnap, subtopicSnap] = await Promise.all([
        transaction.get(subjectRef),
        transaction.get(topicRef),
        subtopicRef ? transaction.get(subtopicRef) : Promise.resolve(null as any),
      ]);
      if (!subjectSnap.exists || !topicSnap.exists || topicSnap.data()?.subjectId !== publicData.subjectId) {
        throw Object.assign(new Error('Selected Topic does not belong to the selected Subject.'), { statusCode: 400 });
      }
      if (subtopicRef && (!subtopicSnap?.exists || subtopicSnap.data()?.topicId !== publicData.topicId || subtopicSnap.data()?.subjectId !== publicData.subjectId)) {
        throw Object.assign(new Error('Selected Subtopic does not belong to the selected Topic and Subject.'), { statusCode: 400 });
      }
      transaction.create(questionRef, { ...publicData, createdAt: now, updatedAt: now });
      transaction.create(answerRef, { questionId: questionRef.id, ...answer, updatedAt: now });
      if (publicData.isActive) {
        transaction.update(subjectRef, { questionCount: FieldValue.increment(1), updatedAt: now });
        transaction.update(topicRef, { questionCount: FieldValue.increment(1), updatedAt: now });
        if (subtopicRef) transaction.update(subtopicRef, { questionCount: FieldValue.increment(1), updatedAt: now });
      }
    });
    return res.status(201).json({ success: true, question: serializeQuestion(questionRef.id, publicData, answer) });
  }

  const questionId = String(body.questionId || '');
  if (!questionId || questionId.includes('/')) return res.status(400).json({ success: false, error: 'A valid questionId is required.' });
  const questionRef = db.collection('questions').doc(questionId);
  const answerRef = db.collection('questionAnswerKeys').doc(questionId);
  const now = Timestamp.now();

  if (action === 'update') {
    const changes = body.changes || {};
    const answerChanges: Record<string, unknown> = {};
    const publicChanges: Record<string, unknown> = { updatedAt: now };
    for (const field of ['question', 'difficulty', 'source', 'examName', 'examYear', 'tags', 'isActive'] as const) {
      if (Object.prototype.hasOwnProperty.call(changes, field)) publicChanges[field] = changes[field];
    }
    if (Object.prototype.hasOwnProperty.call(changes, 'options')) publicChanges.options = changes.options;
    if (Object.prototype.hasOwnProperty.call(changes, 'correctAnswer')) answerChanges.correctAnswer = changes.correctAnswer;
    if (Object.prototype.hasOwnProperty.call(changes, 'explanation')) answerChanges.explanation = changes.explanation;
    if (Object.keys(answerChanges).length) {
      const validated = validateQuestionInput({
        subjectId: 'existing', topicId: 'existing', question: 'existing', options: { A: 'a', B: 'b', C: 'c', D: 'd' },
        correctAnswer: answerChanges.correctAnswer || 'A', explanation: answerChanges.explanation || '', difficulty: 'medium',
      });
      if (answerChanges.correctAnswer) answerChanges.correctAnswer = validated.answer.correctAnswer;
      if (answerChanges.explanation !== undefined) answerChanges.explanation = validated.answer.explanation;
    }
    if (publicChanges.question !== undefined) publicChanges.question = cleanText(publicChanges.question, 12000, 'Question', true);
    if (publicChanges.options !== undefined) publicChanges.options = validateQuestionInput({
      subjectId: 'existing', topicId: 'existing', question: 'existing', options: publicChanges.options,
      correctAnswer: 'A', difficulty: 'medium',
    }).publicData.options;
    if (publicChanges.difficulty !== undefined && !['easy', 'medium', 'hard'].includes(String(publicChanges.difficulty))) {
      throw Object.assign(new Error('Difficulty must be easy, medium, or hard.'), { statusCode: 400 });
    }

    await db.runTransaction(async (transaction) => {
      const [questionSnap, answerSnap] = await Promise.all([transaction.get(questionRef), transaction.get(answerRef)]);
      if (!questionSnap.exists) throw Object.assign(new Error('Question not found.'), { statusCode: 404 });
      const existing = questionSnap.data() as any;
      const existingAnswer = resolveAnswerKey(answerSnap.exists ? answerSnap.data() : undefined, existing);
      const nextActive = publicChanges.isActive === undefined ? existing.isActive !== false : publicChanges.isActive !== false;
      if (nextActive !== (existing.isActive !== false)) {
        const delta = nextActive ? 1 : -1;
        transaction.update(db.collection('subjects').doc(existing.subjectId), { questionCount: FieldValue.increment(delta), updatedAt: now });
        transaction.update(db.collection('topics').doc(existing.topicId), { questionCount: FieldValue.increment(delta), updatedAt: now });
        if (existing.subtopicId) transaction.update(db.collection('subtopics').doc(existing.subtopicId), { questionCount: FieldValue.increment(delta), updatedAt: now });
      }
      transaction.update(questionRef, {
        ...publicChanges,
        correctAnswer: FieldValue.delete(),
        explanation: FieldValue.delete(),
      });
      if (Object.keys(answerChanges).length) {
        const nextAnswer = { ...(existingAnswer || {}), ...answerChanges };
        if (!VALID_ANSWER_KEYS.has(String(nextAnswer.correctAnswer || '').toUpperCase())) {
          throw Object.assign(new Error('Question has no valid correct answer.'), { statusCode: 400 });
        }
        transaction.set(answerRef, { questionId, ...nextAnswer, updatedAt: now }, { merge: true });
      } else if (!answerSnap.exists && existingAnswer) {
        transaction.set(answerRef, { questionId, ...existingAnswer, updatedAt: now });
      }
    });
    return res.json({ success: true });
  }

  if (action === 'delete') {
    const softDelete = body.softDelete !== false;
    await db.runTransaction(async (transaction) => {
      const [questionSnap, answerSnap] = await Promise.all([transaction.get(questionRef), transaction.get(answerRef)]);
      if (!questionSnap.exists) return;
      const question = questionSnap.data() as any;
      if (softDelete) {
        if (question.isActive !== false) {
          transaction.update(questionRef, { isActive: false, updatedAt: now, correctAnswer: FieldValue.delete(), explanation: FieldValue.delete() });
          transaction.update(db.collection('subjects').doc(question.subjectId), { questionCount: FieldValue.increment(-1), updatedAt: now });
          transaction.update(db.collection('topics').doc(question.topicId), { questionCount: FieldValue.increment(-1), updatedAt: now });
          if (question.subtopicId) transaction.update(db.collection('subtopics').doc(question.subtopicId), { questionCount: FieldValue.increment(-1), updatedAt: now });
        }
      } else {
        transaction.delete(questionRef);
        if (answerSnap.exists) transaction.delete(answerRef);
        if (question.isActive !== false) {
          transaction.update(db.collection('subjects').doc(question.subjectId), { questionCount: FieldValue.increment(-1), updatedAt: now });
          transaction.update(db.collection('topics').doc(question.topicId), { questionCount: FieldValue.increment(-1), updatedAt: now });
          if (question.subtopicId) transaction.update(db.collection('subtopics').doc(question.subtopicId), { questionCount: FieldValue.increment(-1), updatedAt: now });
        }
      }
    });
    return res.json({ success: true });
  }

  return res.status(400).json({ success: false, error: 'Unsupported question action.' });
}

export default async function questionBankQuestionsHandler(req: any, res: any) {
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  try {
    getFirebaseAdminApp();
    const db = getFirestore();
    if (req.method === 'POST') return await handleAdminWrite(req, res, db);

    const params = new URLSearchParams(String(req.url || '').split('?')[1] || '');
    const includeAnswers = params.get('includeAnswers') === 'true';
    if (includeAnswers) await verifyAdminRequest(req);
    const rawIds = params.get('ids');
    if (rawIds) {
      const ids = [...new Set(rawIds.split(',').filter((id) => id && !id.includes('/')))].slice(0, 100);
      const docs = await Promise.all(ids.map((id) => db.collection('questions').doc(id).get()));
      const questions = await Promise.all(
        docs
          .filter((snapshot) => snapshot.exists && (includeAnswers || snapshot.data()?.isActive !== false))
          .map(async (snapshot) => {
            const data = snapshot.data() as Record<string, any>;
            const answer = includeAnswers ? await getAnswer(db, snapshot.id, data) : null;
            return serializeQuestion(snapshot.id, data, answer);
          })
      );
      return res.json({ questions, hasMore: false, lastVisible: null });
    }

    const limitValue = Number(params.get('limitCount') || 30);
    const pageSize = Number.isInteger(limitValue) ? Math.min(Math.max(limitValue, 1), MAX_PAGE_SIZE) : 30;
    const onlyActive = !includeAnswers || params.get('onlyActive') !== 'false';
    const searchQuery = normalizeBanglaSearch(params.get('search') || '');
    const examCategoryFilter = normalizeBanglaSearch(params.get('examCategory') || '');
    const examYearParam = params.get('examYear');
    const examYearFilter = examYearParam && examYearParam !== 'all' ? Number(examYearParam) : null;
    const includeTotal = params.get('includeTotal') === 'true';
    const pageParam = Number(params.get('page') || 0);
    let base = getPublicFilters(db, params, onlyActive);
    let docs: FirebaseFirestore.QueryDocumentSnapshot[] = [];
    let hasMore = false;
    let totalCount: number | undefined;

    if (searchQuery || examCategoryFilter || (examYearFilter && Number.isInteger(examYearFilter))) {
      // Smart Search & multi-filter scan across the scoped active set (bounded for cost safety)
      const scanLimit = searchQuery ? 1200 : 600;
      const scanSnap = await base.orderBy('createdAt', 'desc').limit(scanLimit).get();
      const matched = scanSnap.docs.filter((snapshot) => {
        const d = snapshot.data() as Record<string, any>;
        if (examYearFilter && Number(d.examYear) !== examYearFilter) return false;
        if (examCategoryFilter && examCategoryFilter !== 'all') {
          const catBlob = normalizeBanglaSearch(
            [d.source, d.examName, ...(Array.isArray(d.tags) ? d.tags : [])].filter(Boolean).join(' ')
          );
          if (!catBlob.includes(examCategoryFilter)) return false;
        }
        if (searchQuery) {
          const textBlob = normalizeBanglaSearch(
            [
              d.question,
              d.options?.A,
              d.options?.B,
              d.options?.C,
              d.options?.D,
              d.options?.E,
              d.examName,
              d.source,
              ...(Array.isArray(d.tags) ? d.tags : []),
            ]
              .filter(Boolean)
              .join(' ')
          );
          if (!textBlob.includes(searchQuery)) return false;
        }
        return true;
      });
      totalCount = matched.length;
      const currentPage = pageParam >= 1 ? pageParam : 1;
      const start = (currentPage - 1) * pageSize;
      docs = matched.slice(start, start + pageSize);
      hasMore = start + pageSize < matched.length;
    } else if (params.get('random') === 'true') {
      const parsedSeed = Number(params.get('randomSeed'));
      const rawSeed = Number.isFinite(parsedSeed) ? parsedSeed : Math.random();
      const seed = Math.min(Math.max(rawSeed, 0), 0.999999999);
      const first = await base.where('randomKey', '>=', seed).orderBy('randomKey', 'asc').limit(pageSize).get();
      docs = first.docs;
      if (docs.length < pageSize) {
        const second = await base.where('randomKey', '<', seed).orderBy('randomKey', 'asc').limit(pageSize - docs.length).get();
        docs = [...docs, ...second.docs];
      }
    } else {
      if (includeTotal) {
        try {
          const countSnap = await base.count().get();
          totalCount = countSnap.data().count;
        } catch {
          // Optional total count fallback
        }
      }
      const cursorId = decodeCursor(params.get('lastVisible'));
      if (params.has('lastVisible') && !cursorId) return res.status(400).json({ success: false, error: 'Invalid page cursor.' });
      let pageQuery = base.orderBy('createdAt', 'desc').orderBy(FieldPath.documentId(), 'desc');
      if (cursorId) {
        const cursorSnap = await db.collection('questions').doc(cursorId).get();
        if (cursorSnap.exists) pageQuery = pageQuery.startAfter(cursorSnap);
      } else if (pageParam > 1) {
        const offset = (pageParam - 1) * pageSize;
        if (offset <= 5000) {
          pageQuery = pageQuery.offset(offset);
        }
      }
      const page = await pageQuery.limit(pageSize + 1).get();
      hasMore = page.docs.length > pageSize;
      docs = hasMore ? page.docs.slice(0, pageSize) : page.docs;
    }

    const questions = await Promise.all(docs.map(async (snapshot) => {
      const data = snapshot.data() as Record<string, any>;
      const answer = includeAnswers ? await getAnswer(db, snapshot.id, data) : null;
      return serializeQuestion(snapshot.id, data, answer);
    }));
    const lastVisible = docs.length ? Buffer.from(docs[docs.length - 1].id, 'utf8').toString('base64url') : null;
    return res.json({ questions, hasMore, lastVisible, ...(totalCount !== undefined ? { totalCount } : {}) });
  } catch (error: any) {
    const statusCode = Number(error?.statusCode) || 500;
    if (statusCode >= 500) console.error('[api/question-bank/questions] Server error:', error);
    return res.status(statusCode).json({ success: false, error: statusCode >= 500 ? 'Question data is temporarily unavailable.' : error.message });
  }
}
