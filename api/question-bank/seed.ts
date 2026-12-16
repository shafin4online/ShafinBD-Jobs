import { FieldValue, Timestamp, getFirestore } from 'firebase-admin/firestore';
import { getFirebaseAdminApp, verifyAdminRequest } from '../_lib/firebaseAdmin.js';
import { SEED_SUBJECTS, SEED_TOPICS, SEED_QUESTIONS } from '../../src/modules/questionBank/data/seedData.js';
import { SEED_BANGLA_QUESTIONS } from '../../src/modules/questionBank/data/banglaQuestionsData.js';
import { stripQuestionAnswer } from '../_lib/questionBank.js';

const QUESTIONS_PER_BATCH = 150;

async function seedBanglaQuestions(db: FirebaseFirestore.Firestore) {
  const topics = new Map<string, FirebaseFirestore.DocumentSnapshot>();
  const subtopics = new Map<string, FirebaseFirestore.DocumentSnapshot>();
  const topicIds = [...new Set(SEED_BANGLA_QUESTIONS.map((question) => question.topicId))];
  const subtopicIds = [...new Set(SEED_BANGLA_QUESTIONS.map((question) => question.subtopicId).filter(Boolean) as string[])];
  const [subject, topicSnapshots, subtopicSnapshots, existingQuestions] = await Promise.all([
    db.collection('subjects').doc('subject-bangla').get(),
    Promise.all(topicIds.map((id) => db.collection('topics').doc(id).get())),
    Promise.all(subtopicIds.map((id) => db.collection('subtopics').doc(id).get())),
    Promise.all(SEED_BANGLA_QUESTIONS.map((question) => db.collection('questions').doc(question.id).get())),
  ]);
  topicSnapshots.forEach((snapshot) => topics.set(snapshot.id, snapshot));
  subtopicSnapshots.forEach((snapshot) => subtopics.set(snapshot.id, snapshot));
  if (!subject.exists) throw Object.assign(new Error('Seed the Bangla subject and topic hierarchy first.'), { statusCode: 409 });
  for (const question of SEED_BANGLA_QUESTIONS) {
    const topic = topics.get(question.topicId);
    if (!topic?.exists || topic.data()?.subjectId !== question.subjectId || question.subjectId !== 'subject-bangla') {
      throw Object.assign(new Error(`Question hierarchy is invalid for ${question.id}.`), { statusCode: 409 });
    }
    if (question.subtopicId) {
      const subtopic = subtopics.get(question.subtopicId);
      if (!subtopic?.exists || subtopic.data()?.topicId !== question.topicId || subtopic.data()?.subjectId !== question.subjectId) {
        throw Object.assign(new Error(`Subtopic hierarchy is invalid for ${question.id}.`), { statusCode: 409 });
      }
    }
  }

  const duplicates = new Set(existingQuestions.filter((snapshot) => snapshot.exists).map((snapshot) => snapshot.id));
  const pending = SEED_BANGLA_QUESTIONS.filter((question) => !duplicates.has(question.id));
  const countDeltas = new Map<string, { collection: 'subjects' | 'topics' | 'subtopics'; count: number }>();
  const addDelta = (collection: 'subjects' | 'topics' | 'subtopics', id: string) => {
    const key = `${collection}/${id}`;
    const prior = countDeltas.get(key);
    countDeltas.set(key, { collection, count: (prior?.count || 0) + 1 });
  };
  pending.forEach((question) => {
    addDelta('subjects', question.subjectId);
    addDelta('topics', question.topicId);
    if (question.subtopicId) addDelta('subtopics', question.subtopicId);
  });

  const now = Timestamp.now();
  const batch = db.batch();
  pending.forEach((question) => {
    const { correctAnswer, explanation, ...questionData } = question as any;
    batch.create(db.collection('questions').doc(question.id), {
      ...stripQuestionAnswer(questionData), randomKey: Math.random(), isActive: true, createdAt: now, updatedAt: now,
    });
    batch.create(db.collection('questionAnswerKeys').doc(question.id), {
      questionId: question.id, correctAnswer, explanation: explanation || '', updatedAt: now,
    });
  });
  for (const [path, delta] of countDeltas) {
    const [, id] = path.split('/');
    batch.update(db.collection(delta.collection).doc(id), { questionCount: FieldValue.increment(delta.count), updatedAt: now });
  }
  if (pending.length || countDeltas.size) await batch.commit();
  return { inserted: pending.length, duplicates: duplicates.size, total: SEED_BANGLA_QUESTIONS.length };
}

export default async function questionBankSeedHandler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  try {
    getFirebaseAdminApp();
    await verifyAdminRequest(req);
    const db = getFirestore();
    if (req.body?.scope === 'bangla') {
      const result = await seedBanglaQuestions(db);
      return res.json({ success: true, ...result });
    }
    const subjectsSnapshot = await db.collection('subjects').limit(1).get();
    if (!subjectsSnapshot.empty) return res.json({ success: true, seeded: false, message: 'Question Bank already has subjects.' });

    const now = Timestamp.now();
    for (let start = 0; start < SEED_QUESTIONS.length; start += QUESTIONS_PER_BATCH) {
      const questions = SEED_QUESTIONS.slice(start, start + QUESTIONS_PER_BATCH);
      const batch = db.batch();
      for (const question of questions) {
        const { correctAnswer, explanation, ...questionData } = question as any;
        const questionRef = db.collection('questions').doc(question.id);
        batch.set(questionRef, {
          ...stripQuestionAnswer(questionData),
          randomKey: Math.random(),
          isActive: true,
          createdAt: now,
          updatedAt: now,
        });
        batch.set(db.collection('questionAnswerKeys').doc(question.id), {
          questionId: question.id,
          correctAnswer,
          explanation: explanation || '',
          updatedAt: now,
        });
      }
      await batch.commit();
    }

    const hierarchyBatch = db.batch();
    for (const subject of SEED_SUBJECTS) {
      hierarchyBatch.set(db.collection('subjects').doc(subject.id), {
        ...subject,
        questionCount: SEED_QUESTIONS.filter((question) => question.subjectId === subject.id).length,
        topicCount: SEED_TOPICS.filter((topic) => topic.subjectId === subject.id).length,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });
    }
    for (const topic of SEED_TOPICS) {
      hierarchyBatch.set(db.collection('topics').doc(topic.id), {
        ...topic,
        questionCount: SEED_QUESTIONS.filter((question) => question.topicId === topic.id).length,
        subtopicCount: 0,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });
    }
    await hierarchyBatch.commit();
    return res.json({ success: true, seeded: true, questionCount: SEED_QUESTIONS.length });
  } catch (error: any) {
    const statusCode = Number(error?.statusCode) || 500;
    if (statusCode >= 500) console.error('[api/question-bank/seed] Server error:', error);
    return res.status(statusCode).json({ success: false, error: statusCode >= 500 ? 'Sample question bank seeding failed.' : error.message });
  }
}
