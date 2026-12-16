import {
  collection,
  doc,
  getDoc,
  getDocs,
  runTransaction,
  increment,
  Timestamp,
} from 'firebase/firestore';
import { auth, db } from '../../../lib/firebase';
import { apiUrl } from '../../../lib/apiBase';
import {
  isPgBackendActive,
  pgGetQuestionAnalytics,
  pgMarkRead,
  pgReportQuestion,
  pgRevealAnswers,
  pgSaveNote,
} from './pgQuestionBankClient';
import {
  QuestionBankQuestion,
  QuestionProgress,
  SubjectProgressStats,
  NodeProgressStats,
  QuestionCommunityStats,
  QuestionReportInput,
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
  const response = await fetch(apiUrl('/api/question-bank/practice-check'), {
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
  if (await isPgBackendActive()) {
    const solutions = await pgRevealAnswers([questionId]);
    const sol = solutions[questionId];
    if (!sol) throw new Error('Could not reveal the answer.');
    return { correctAnswer: sol.correctAnswer, explanation: sol.explanation };
  }
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Sign in to reveal practice answers.');
  const response = await fetch(apiUrl('/api/question-bank/practice-check'), {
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

export const revealQuestionAnswersBatch = async (
  questionIds: string[]
): Promise<Record<string, { correctAnswer: CorrectAnswer; explanation: string }>> => {
  if (await isPgBackendActive()) {
    return pgRevealAnswers(questionIds);
  }
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('উত্তর দেখার জন্য অনুগ্রহ করে সাইন ইন করুন।');
  if (questionIds.length === 0) return {};
  const response = await fetch(apiUrl('/api/question-bank/practice-check'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${await currentUser.getIdToken()}`,
    },
    body: JSON.stringify({ action: 'reveal_batch', questionIds: questionIds.slice(0, 60) }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.success) throw new Error(data.error || 'উত্তরগুলো লোড করা যায়নি।');
  return data.solutions || {};
};

export const markQuestionsReadBatch = async (
  questionIds: string[],
  read = true
): Promise<{ changedCount: number; read: boolean }> => {
  if (await isPgBackendActive()) {
    await pgMarkRead(questionIds, read);
    return { changedCount: questionIds.length, read };
  }
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('পড়ার অগ্রগতি সংরক্ষণ করতে অনুগ্রহ করে সাইন ইন করুন।');
  if (questionIds.length === 0) return { changedCount: 0, read };
  const response = await fetch(apiUrl('/api/question-bank/practice-check'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${await currentUser.getIdToken()}`,
    },
    body: JSON.stringify({ action: 'mark_read', questionIds: questionIds.slice(0, 60), read }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.success) throw new Error(data.error || 'অগ্রগতি সংরক্ষণ করা যায়নি।');
  return { changedCount: Number(data.changedCount || 0), read: Boolean(data.read) };
};

export const getQuestionCommunityStats = async (
  questionId: string
): Promise<QuestionCommunityStats> => {
  if (await isPgBackendActive()) {
    return pgGetQuestionAnalytics(questionId);
  }
  const response = await fetch(apiUrl(`/api/question-bank/analytics?questionId=${encodeURIComponent(questionId)}`));
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.success || !data.stats) {
    return {
      questionId,
      totalRespondents: 0,
      correctCount: 0,
      wrongCount: 0,
      unansweredCount: 0,
      optionCounts: { A: 0, B: 0, C: 0, D: 0, E: 0 },
    };
  }
  return data.stats as QuestionCommunityStats;
};

export const saveQuestionNote = async (questionId: string, noteText: string): Promise<void> => {
  if (await isPgBackendActive()) {
    return pgSaveNote(questionId, noteText);
  }
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('নোট সংরক্ষণ করতে সাইন ইন করুন।');
  const response = await fetch(apiUrl('/api/question-bank/analytics'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${await currentUser.getIdToken()}`,
    },
    body: JSON.stringify({ action: 'save_note', questionId, noteText }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.success) throw new Error(data.error || 'নোট সংরক্ষণ করা যায়নি।');
};

export const getQuestionNotesBatch = async (questionIds: string[]): Promise<Record<string, string>> => {
  const currentUser = auth.currentUser;
  if (!currentUser || questionIds.length === 0) return {};
  try {
    const response = await fetch(apiUrl('/api/question-bank/analytics'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${await currentUser.getIdToken()}`,
      },
      body: JSON.stringify({ action: 'get_notes', questionIds: questionIds.slice(0, 100) }),
    });
    const data = await response.json().catch(() => ({}));
    return response.ok && data.success ? data.notes || {} : {};
  } catch {
    return {};
  }
};

export const submitQuestionReport = async (input: QuestionReportInput): Promise<void> => {
  if (await isPgBackendActive()) {
    return pgReportQuestion(input);
  }
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('রিপোর্ট করতে সাইন ইন করুন।');
  const response = await fetch(apiUrl('/api/question-bank/analytics'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${await currentUser.getIdToken()}`,
    },
    body: JSON.stringify({ action: 'report', ...input }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.success) throw new Error(data.error || 'রিপোর্ট পাঠানো যায়নি।');
};

export const getAllUserNodeStats = async (
  userId: string
): Promise<Record<string, NodeProgressStats>> => {
  if (!userId) return {};
  try {
    const [nodeSnap, subjectSnap] = await Promise.all([
      getDocs(collection(db, 'users', userId, 'nodeStats')),
      getDocs(collection(db, 'users', userId, 'progressStats')),
    ]);
    const map: Record<string, NodeProgressStats> = {};
    subjectSnap.forEach((d) => {
      const data = d.data() as SubjectProgressStats;
      map[d.id] = {
        nodeId: d.id,
        viewedCount: Math.max(0, Number(data.viewedCount || 0)),
        favoriteCount: 0,
        answeredCount: Math.max(0, Number(data.answeredCount || 0)),
        correctCount: Math.max(0, Number(data.correctCount || 0)),
        wrongCount: Math.max(0, Number((data.answeredCount || 0) - (data.correctCount || 0))),
      };
    });
    nodeSnap.forEach((d) => {
      const data = d.data() as Partial<NodeProgressStats>;
      const prev = map[d.id];
      map[d.id] = {
        nodeId: d.id,
        viewedCount: Math.max(prev?.viewedCount || 0, Number(data.viewedCount || 0)),
        favoriteCount: Math.max(0, Number(data.favoriteCount || 0)),
        answeredCount: Math.max(prev?.answeredCount || 0, Number(data.answeredCount || 0)),
        correctCount: Math.max(prev?.correctCount || 0, Number(data.correctCount || 0)),
        wrongCount: Math.max(prev?.wrongCount || 0, Number(data.wrongCount || 0)),
      };
    });
    return map;
  } catch (error) {
    console.warn('Could not load nodeStats:', error);
    return {};
  }
};

export const getUserQuestionProgressBatch = async (
  userId: string,
  questionIds: string[]
): Promise<Record<string, QuestionProgress>> => {
  if (!userId || questionIds.length === 0) return {};
  try {
    const docs = await Promise.all(
      questionIds.slice(0, 60).map((id) => getDoc(doc(db, 'users', userId, 'questionProgress', id)))
    );
    const map: Record<string, QuestionProgress> = {};
    for (const snap of docs) {
      if (snap.exists()) map[snap.id] = snap.data() as QuestionProgress;
    }
    return map;
  } catch {
    return {};
  }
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
