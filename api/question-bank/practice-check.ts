import { FieldValue, Timestamp, getFirestore } from 'firebase-admin/firestore';
import { getFirebaseAdminApp, verifyFirebaseRequest } from '../_lib/firebaseAdmin';
import { isValidQuestionId, resolveAnswerKey } from '../_lib/questionBank';

export default async function questionBankPracticeCheckHandler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  try {
    getFirebaseAdminApp();
    const user = await verifyFirebaseRequest(req);
    const body = req.body || {};
    const questionId = body.questionId;
    const action = body.action;
    const selectedAnswer = String(body.selectedAnswer || '').toUpperCase();
    if (!isValidQuestionId(questionId) || !['check', 'reveal'].includes(action)) {
      return res.status(400).json({ success: false, error: 'Question and practice action are required.' });
    }
    if (action === 'check' && !['A', 'B', 'C', 'D'].includes(selectedAnswer)) {
      return res.status(400).json({ success: false, error: 'Choose an answer before checking it.' });
    }

    const db = getFirestore();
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
      });
      return res.json({ success: true, isCorrect, ...answer });
    }

    return res.json({ success: true, ...answer });
  } catch (error: any) {
    const statusCode = Number(error?.statusCode) || 500;
    return res.status(statusCode).json({ success: false, error: statusCode >= 500 ? 'Answer review is temporarily unavailable.' : error.message });
  }
}
