import { FieldValue, Timestamp, getFirestore } from 'firebase-admin/firestore';
import { getFirebaseAdminApp, verifyFirebaseRequest } from '../_lib/firebaseAdmin.js';
import { isValidQuestionId, resolveAnswerKey } from '../_lib/questionBank.js';

export default async function questionBankPracticeCheckHandler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  try {
    getFirebaseAdminApp();
    const user = await verifyFirebaseRequest(req);
    const body = req.body || {};
    const questionId = body.questionId;
    const action = body.action;
    const selectedAnswer = String(body.selectedAnswer || '').toUpperCase();
    if (!['check', 'reveal', 'reveal_batch', 'mark_read'].includes(action)) {
      return res.status(400).json({ success: false, error: 'Question and practice action are required.' });
    }
    const db = getFirestore();

    if (action === 'mark_read') {
      const rawIds: unknown[] = Array.isArray(body.questionIds) ? body.questionIds : (questionId ? [questionId] : []);
      const ids = [...new Set(rawIds.map(String).filter((id) => isValidQuestionId(id)))].slice(0, 60);
      const targetRead = body.read !== false;
      if (ids.length === 0) {
        return res.status(400).json({ success: false, error: 'At least one valid questionId is required.' });
      }
      const now = Timestamp.now();
      const userRef = db.collection('users').doc(user.uid);
      const qDocs = await Promise.all(ids.map((id) => db.collection('questions').doc(id).get()));
      const pDocs = await Promise.all(ids.map((id) => userRef.collection('questionProgress').doc(id).get()));

      const batch = db.batch();
      const subjectDeltas: Record<string, number> = {};
      const nodeDeltas: Record<string, number> = {};
      let changedCount = 0;

      for (let i = 0; i < ids.length; i++) {
        const qSnap = qDocs[i];
        if (!qSnap.exists) continue;
        const qData = qSnap.data() as Record<string, any>;
        const pSnap = pDocs[i];
        const prevViewed = pSnap.exists && pSnap.data()?.viewed === true;
        if (prevViewed === targetRead) continue;

        const delta = targetRead ? 1 : -1;
        changedCount += 1;

        const pRef = userRef.collection('questionProgress').doc(qSnap.id);
        batch.set(
          pRef,
          {
            questionId: qSnap.id,
            subjectId: qData.subjectId || '',
            topicId: qData.topicId || '',
            subtopicId: qData.subtopicId || null,
            viewed: targetRead,
            lastViewedAt: now,
            ...(!pSnap.exists && targetRead ? { firstViewedAt: now } : {}),
          },
          { merge: true }
        );

        if (qData.subjectId) {
          subjectDeltas[qData.subjectId] = (subjectDeltas[qData.subjectId] || 0) + delta;
          nodeDeltas[qData.subjectId] = (nodeDeltas[qData.subjectId] || 0) + delta;
        }
        if (qData.topicId) {
          nodeDeltas[qData.topicId] = (nodeDeltas[qData.topicId] || 0) + delta;
        }
        if (qData.subtopicId) {
          nodeDeltas[qData.subtopicId] = (nodeDeltas[qData.subtopicId] || 0) + delta;
        }
      }

      for (const [subjectId, delta] of Object.entries(subjectDeltas)) {
        if (delta !== 0) {
          batch.set(
            userRef.collection('progressStats').doc(subjectId),
            { subjectId, viewedCount: FieldValue.increment(delta), updatedAt: now },
            { merge: true }
          );
        }
      }
      for (const [nodeId, delta] of Object.entries(nodeDeltas)) {
        if (delta !== 0) {
          batch.set(
            userRef.collection('nodeStats').doc(nodeId),
            { nodeId, viewedCount: FieldValue.increment(delta), updatedAt: now },
            { merge: true }
          );
        }
      }
      if (changedCount > 0) await batch.commit();
      return res.json({ success: true, changedCount, read: targetRead });
    }

    if (action === 'reveal_batch') {
      const rawIds: unknown[] = Array.isArray(body.questionIds) ? body.questionIds : [];
      const ids = [...new Set(rawIds.map(String).filter((id) => isValidQuestionId(id)))].slice(0, 60);
      if (ids.length === 0) return res.json({ success: true, solutions: {} });

      const activeAttempts = await db.collection('users').doc(user.uid).collection('quizAttempts')
        .where('status', '==', 'in-progress').limit(100).get();
      const lockedIds = new Set<string>();
      activeAttempts.docs.forEach((attempt) => {
        (attempt.data().questionIds || []).forEach((id: string) => lockedIds.add(String(id)));
      });
      const activeModelTests = await db.collection('users').doc(user.uid).collection('activeModelTests').limit(50).get();
      activeModelTests.docs.forEach((attempt) => {
        const data = attempt.data();
        if ((data.endsAt?.toMillis?.() || 0) > Date.now()) {
          (data.questionIds || []).forEach((id: string) => lockedIds.add(String(id)));
        }
      });

      const allowedIds = ids.filter((id) => !lockedIds.has(id));
      const [qSnaps, keySnaps] = await Promise.all([
        Promise.all(allowedIds.map((id) => db.collection('questions').doc(id).get())),
        Promise.all(allowedIds.map((id) => db.collection('questionAnswerKeys').doc(id).get())),
      ]);
      const solutions: Record<string, { correctAnswer: string; explanation: string }> = {};
      for (let i = 0; i < allowedIds.length; i++) {
        const qSnap = qSnaps[i];
        if (!qSnap.exists || qSnap.data()?.isActive !== true) continue;
        const resolved = resolveAnswerKey(keySnaps[i].exists ? keySnaps[i].data() : undefined, qSnap.data());
        if (resolved) solutions[allowedIds[i]] = resolved;
      }
      return res.json({ success: true, solutions, lockedCount: ids.length - allowedIds.length });
    }

    if (!isValidQuestionId(questionId)) {
      return res.status(400).json({ success: false, error: 'Question and practice action are required.' });
    }
    if (action === 'check' && !['A', 'B', 'C', 'D', 'E'].includes(selectedAnswer)) {
      return res.status(400).json({ success: false, error: 'Choose an answer before checking it.' });
    }
    const activeAttempts = await db.collection('users').doc(user.uid).collection('quizAttempts')
      .where('status', '==', 'in-progress').limit(100).get();
    if (activeAttempts.size === 100 || activeAttempts.docs.some((attempt) => (attempt.data().questionIds || []).includes(questionId))) {
      return res.status(409).json({ success: false, error: 'Review answers after submitting the active quiz.' });
    }
    const activeModelTests = await db.collection('users').doc(user.uid).collection('activeModelTests').limit(50).get();
    if (activeModelTests.size === 50 || activeModelTests.docs.some((attempt) => {
      const data = attempt.data();
      return (data.endsAt?.toMillis?.() || 0) > Date.now() && (data.questionIds || []).includes(questionId);
    })) {
      return res.status(409).json({ success: false, error: 'Review answers after submitting the active model test.' });
    }

    const questionRef = db.collection('questions').doc(questionId);
    const questionSnap = await questionRef.get();
    if (!questionSnap.exists || questionSnap.data()?.isActive !== true) {
      return res.status(404).json({ success: false, error: 'Question not found.' });
    }
    const question = questionSnap.data() as Record<string, any>;
    const answerSnap = await db.collection('questionAnswerKeys').doc(questionId).get();
    const answer = resolveAnswerKey(answerSnap.exists ? answerSnap.data() : undefined, question);
    if (!answer) return res.status(409).json({ success: false, error: 'Answer key is not available for this question.' });

    if (action === 'check') {
      const progressRef = db.collection('users').doc(user.uid).collection('questionProgress').doc(questionId);
      const statsRef = db.collection('users').doc(user.uid).collection('progressStats').doc(String(question.subjectId || 'unknown'));
      const now = Timestamp.now();
      const isCorrect = selectedAnswer === answer.correctAnswer;
      await db.runTransaction(async (transaction) => {
        const [progressSnap, statsSnap] = await Promise.all([
          transaction.get(progressRef),
          transaction.get(statsRef),
        ]);
        const previous = progressSnap.exists ? progressSnap.data() as any : {};
        const previouslyAnswered = previous.answered === true;
        const wasCorrect = previous.isCorrect === true;
        const statsPatch: Record<string, unknown> = { subjectId: question.subjectId, updatedAt: now };
        if (!previouslyAnswered) statsPatch.answeredCount = FieldValue.increment(1);
        if (!previouslyAnswered && isCorrect) statsPatch.correctCount = FieldValue.increment(1);
        else if (previouslyAnswered && wasCorrect !== isCorrect) statsPatch.correctCount = FieldValue.increment(isCorrect ? 1 : -1);
        transaction.set(progressRef, {
          questionId,
          subjectId: question.subjectId,
          topicId: question.topicId,
          subtopicId: question.subtopicId || null,
          viewed: true,
          answered: true,
          selectedAnswer,
          isCorrect,
          answeredAt: now,
          lastViewedAt: now,
          ...(!previous.firstViewedAt ? { firstViewedAt: now } : {}),
        }, { merge: true });
        transaction.set(statsRef, statsPatch, { merge: true });
        // Update community question analytics
        const communityRef = db.collection('questionStats').doc(questionId);
        transaction.set(
          communityRef,
          {
            questionId,
            totalRespondents: FieldValue.increment(1),
            ...(isCorrect
              ? { correctCount: FieldValue.increment(1) }
              : { wrongCount: FieldValue.increment(1) }),
            [`optionCounts.${selectedAnswer}`]: FieldValue.increment(1),
            updatedAt: now,
          },
          { merge: true }
        );
      });
      return res.json({ success: true, isCorrect, ...answer });
    }

    return res.json({ success: true, ...answer });
  } catch (error: any) {
    const statusCode = Number(error?.statusCode) || 500;
    if (statusCode >= 500) console.error('[api/question-bank/practice-check] Server error:', error);
    return res.status(statusCode).json({ success: false, error: statusCode >= 500 ? 'Answer review is temporarily unavailable.' : error.message });
  }
}
