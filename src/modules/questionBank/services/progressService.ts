import {
  doc,
  getDoc,
  runTransaction,
  increment,
  Timestamp,
} from 'firebase/firestore';
import { auth, db } from '../../../lib/firebase';
import {
  QuestionBankQuestion,
  QuestionProgress,
  SubjectProgressStats,
  CorrectAnswer,
} from '../../../types/questionBank';

/**
 * Mark question as viewed / read by user and atomically update subject summary stats
 */
export const markQuestionViewed = async (
  userId: string,
  question: QuestionBankQuestion
): Promise<void> => {
  if (!userId || !question.id) return;
  const progressDoc = doc(db, 'users', userId, 'questionProgress', question.id);
  const statsDoc = doc(db, 'users', userId, 'progressStats', question.subjectId);
  const now = Timestamp.now();

  await runTransaction(db, async (transaction) => {
    const progressSnap = await transaction.get(progressDoc);
    const alreadyViewed = progressSnap.exists() && progressSnap.data()?.viewed;

    transaction.set(
      progressDoc,
      {
        questionId: question.id,
        subjectId: question.subjectId,
        topicId: question.topicId,
        subtopicId: question.subtopicId,
        viewed: true,
        lastViewedAt: now,
        firstViewedAt: alreadyViewed ? progressSnap.data()?.firstViewedAt : now,
      },
      { merge: true }
    );

    // Atomically increment subject viewedCount only if not previously viewed
    if (!alreadyViewed) {
      transaction.set(
        statsDoc,
        {
          subjectId: question.subjectId,
          viewedCount: increment(1),
          updatedAt: now,
        },
        { merge: true }
      );
    }
  });
};

/**
 * Save user's answer & atomically update summary stats
 */
export const saveAnswer = async (
  userId: string,
  question: QuestionBankQuestion,
  selectedAnswer: CorrectAnswer
): Promise<{ isCorrect: boolean; correctAnswer: CorrectAnswer; explanation: string }> => {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.uid !== userId || !question.id) {
    throw new Error('Sign in to check and review practice answers.');
  }
  const response = await fetch('/api/question-bank/practice-check', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${await currentUser.getIdToken()}`,
    },
    body: JSON.stringify({ action: 'check', questionId: question.id, selectedAnswer }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.success) throw new Error(data.error || 'Could not check the selected answer.');
  return data;
};

export const revealQuestionAnswer = async (
  questionId: string
): Promise<{ correctAnswer: CorrectAnswer; explanation: string }> => {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Sign in to reveal practice answers.');
  const response = await fetch('/api/question-bank/practice-check', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${await currentUser.getIdToken()}`,
    },
    body: JSON.stringify({ action: 'reveal', questionId }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.success) throw new Error(data.error || 'Could not reveal the answer.');
  return data;
};

/**
 * Get progress on a specific question
 */
export const getQuestionProgress = async (
  userId: string,
  questionId: string
): Promise<QuestionProgress | null> => {
  if (!userId || !questionId) return null;
  try {
    const snap = await getDoc(doc(db, 'users', userId, 'questionProgress', questionId));
    if (!snap.exists()) return null;
    return snap.data() as QuestionProgress;
  } catch (error) {
    console.error('Error fetching question progress:', error);
    return null;
  }
};

/**
 * Instant O(1) read of user's subject progress from summary document
 */
export const getUserSubjectProgress = async (
  userId: string,
  subjectId: string
): Promise<{ viewedCount: number; answeredCount: number; correctCount: number }> => {
  if (!userId || !subjectId) return { viewedCount: 0, answeredCount: 0, correctCount: 0 };
  try {
    const statsSnap = await getDoc(doc(db, 'users', userId, 'progressStats', subjectId));
    if (statsSnap.exists()) {
      const data = statsSnap.data() as SubjectProgressStats;
      return {
        viewedCount: data.viewedCount || 0,
        answeredCount: data.answeredCount || 0,
        correctCount: data.correctCount || 0,
      };
    }
    return { viewedCount: 0, answeredCount: 0, correctCount: 0 };
  } catch (error) {
    console.error(`Error reading progress stats for subject ${subjectId}:`, error);
    return { viewedCount: 0, answeredCount: 0, correctCount: 0 };
  }
};

export const getSubjectStats = getUserSubjectProgress;
