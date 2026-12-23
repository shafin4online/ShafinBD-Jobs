import {
  collection,
  doc,
  updateDoc,
  getDoc,
  getDocs,
  query,
  orderBy,
  limit,
  writeBatch,
  Timestamp,
  serverTimestamp,
} from 'firebase/firestore';
import { auth, db } from '../../../lib/firebase';
import { apiUrl } from '../../../lib/apiBase';
import { isPgBackendActive, pgSubmitQuiz } from './pgQuestionBankClient';
import {
  QuizAttempt,
  QuizConfigOptions,
  QuizQuestionSnapshot,
  QuestionBankQuestion,
  CorrectAnswer,
  QuestionDifficulty,
} from '../../../types/questionBank';

const PG_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Convert QuestionBankQuestion to QuizQuestionSnapshot with explicit order index
 */
export const toQuestionSnapshot = (
  q: QuestionBankQuestion,
  order: number,
  subjectName?: string,
  topicName?: string
): QuizQuestionSnapshot => {
  return {
    id: q.id,
    order,
    question: q.question,
    options: {
      A: q.options?.A || '',
      B: q.options?.B || '',
      C: q.options?.C || '',
      D: q.options?.D || '',
    },
    // Keys are resolved by the server only after submission.
    correctAnswer: '' as CorrectAnswer,
    explanation: '',
    subjectId: q.subjectId,
    subjectName: subjectName || '',
    topicId: q.topicId,
    topicName: topicName || '',
    subtopicId: q.subtopicId ?? null,
    difficulty: q.difficulty,
    source: q.source,
    examName: q.examName,
    examYear: q.examYear,
    tags: q.tags || [],
  };
};

/**
 * Start a Quiz Attempt with Question Snapshots in Subcollection
 * Architecture:
 * - Parent: users/{userId}/quizAttempts/{attemptId} (lightweight metadata, config, questionIds)
 * - Subcollection: users/{userId}/quizAttempts/{attemptId}/questions/{questionId} (immutable snapshot per question)
 * This avoids document 1MB limits for 100+ questions and guarantees question immutability.
 */
export const startQuizAttempt = async (
  userId: string,
  config: QuizConfigOptions,
  questions: QuestionBankQuestion[]
): Promise<QuizAttempt> => {
  const attemptsRef = collection(db, 'users', userId, 'quizAttempts');
  const newDoc = doc(attemptsRef);
  const now = Timestamp.now();

  const questionSnapshots: QuizQuestionSnapshot[] = questions.map((q, idx) =>
    toQuestionSnapshot(q, idx, config.subjectName, config.topicName)
  );

  // Lightweight parent attempt document
  const attemptData: QuizAttempt = {
    id: newDoc.id,
    userId,
    title: config.title || 'কুইজ অনুশীলন',
    mode: config.mode,
    subjectId: config.subjectId,
    subjectName: config.subjectName,
    topicId: config.topicId,
    topicName: config.topicName,
    subtopicId: config.subtopicId ?? null,
    difficulty: config.difficulty,
    
    questionIds: questions.map((q) => q.id),
    answers: {},
    markedQuestionIds: [],
    currentQuestionIndex: 0,
    
    totalQuestions: questions.length,
    answeredCount: 0,
    correctAnswers: 0,
    wrongAnswers: 0,
    skippedAnswers: 0,
    score: 0,
    percentage: 0,
    negativeMarkingPerWrong: config.negativeMarkingPerWrong ?? 0,
    
    durationSeconds: config.durationSeconds || 0,
    timeTakenSeconds: 0,
    status: 'in-progress',
    startedAt: now,
  };

  // Write parent doc and subcollection docs in batch
  const batch = writeBatch(db);
  batch.set(newDoc, { ...attemptData, startedAt: serverTimestamp() });

  const questionsSubcollection = collection(
    db,
    'users',
    userId,
    'quizAttempts',
    newDoc.id,
    'questions'
  );

  for (const snapshot of questionSnapshots) {
    const qDoc = doc(questionsSubcollection, snapshot.id);
    // Security Hardening: Client cannot inspect Firestore to view answer key during in-progress quiz
    const sanitizedSnapshot: QuizQuestionSnapshot = {
      ...snapshot,
      correctAnswer: '' as any,
      explanation: '',
    };
    batch.set(qDoc, sanitizedSnapshot);
  }

  await batch.commit();

  const storedAttempt = await getDoc(newDoc);

  // Return sanitized snapshots for in-progress quiz so browser memory has no answer leaks
  const inProgressSnapshots: QuizQuestionSnapshot[] = questionSnapshots.map((s) => ({
    ...s,
    correctAnswer: '' as any,
    explanation: '',
  }));

  return {
    ...attemptData,
    startedAt: (storedAttempt.data()?.startedAt as Timestamp | undefined) || now,
    questionsSnapshot: inProgressSnapshots,
  };
};

/**
 * Save user's answer incrementally during the quiz
 * Ensures reloading the browser doesn't lose current progress
 */
export const saveQuizAnswer = async (
  userId: string,
  attemptId: string,
  questionId: string,
  selectedAnswer: CorrectAnswer | null,
  timeSpentSeconds = 0
): Promise<void> => {
  if (PG_UUID_RE.test(attemptId) && (await isPgBackendActive())) {
    return;
  }
  try {
    const attemptDoc = doc(db, 'users', userId, 'quizAttempts', attemptId);
    await updateDoc(attemptDoc, {
      [`answers.${questionId}`]: {
        selectedAnswer,
        timeSpentSeconds,
      },
    });
  } catch (error) {
    console.error('Error auto-saving quiz answer:', error);
  }
};

/**
 * Toggle Mark for Review for a question
 */
export const markForReview = async (
  userId: string,
  attemptId: string,
  markedQuestionIds: string[]
): Promise<void> => {
  if (PG_UUID_RE.test(attemptId) && (await isPgBackendActive())) {
    return;
  }
  try {
    const attemptDoc = doc(db, 'users', userId, 'quizAttempts', attemptId);
    await updateDoc(attemptDoc, {
      markedQuestionIds,
    });
  } catch (error) {
    console.error('Error updating marked questions:', error);
  }
};

/**
 * Submit Quiz Attempt with Server-Authoritative Evaluation & Idempotency
 * 1. Calls server endpoint /api/quiz/submit with user inputs (attemptId, answers, durationSeconds)
 * 2. Server evaluates score, negative marking, deadline/timer, and idempotent state transitions
 * The browser never calculates or stores authoritative scores; server failure is surfaced to the user.
 */
export const submitQuizAttemptWithAnswers = async (params: {
  userId: string;
  attemptId: string;
  userAnswers: Record<string, { selectedAnswer: CorrectAnswer | null; timeSpentSeconds?: number }>;
  markedQuestionIds: string[];
  timeTakenSeconds: number;
}): Promise<{
  attempt: QuizAttempt;
  correctAnswers: number;
  wrongAnswers: number;
  skippedAnswers: number;
  score: number;
  percentage: number;
}> => {
  const {
    userId,
    attemptId,
    userAnswers,
    markedQuestionIds,
    timeTakenSeconds,
  } = params;

  // PostgreSQL-backed Quiz Attempt: grade authoritatively via /api/pg/quiz/submit
  if (PG_UUID_RE.test(attemptId) && (await isPgBackendActive())) {
    const pgRes = await pgSubmitQuiz({
      attemptId,
      answers: userAnswers,
    });
    const rawAtt = pgRes.attempt || {};
    const rawQuestions: any[] = Array.isArray(pgRes.questions) ? pgRes.questions : [];
    const snapshots: QuizQuestionSnapshot[] = rawQuestions.map((r, idx) => ({
      id: String(r.question_id || r.id),
      order: Number(r.question_order ?? idx),
      question: r.question_text || r.question || '',
      options: r.options || {
        A: r.option_a || '',
        B: r.option_b || '',
        C: r.option_c || '',
        D: r.option_d || '',
        ...(r.option_e ? { E: r.option_e } : {}),
      },
      correctAnswer: String(r.correct_answer || r.correctAnswer || '').trim().toUpperCase() as CorrectAnswer,
      explanation: r.explanation || '',
      subjectId: String(r.subject_id || rawAtt.node_id || ''),
      topicId: String(r.topic_id || rawAtt.node_id || ''),
      source: r.source_citation || r.source || '',
    }));

    const gradedAnswers: QuizAttempt['answers'] = {};
    for (const snap of snapshots) {
      const submitted = userAnswers[snap.id];
      const sel = submitted?.selectedAnswer ?? null;
      gradedAnswers[snap.id] = {
        selectedAnswer: sel,
        isCorrect: sel !== null && sel === snap.correctAnswer,
        timeSpentSeconds: submitted?.timeSpentSeconds,
      };
    }

    const correctAnswers = Number(rawAtt.correct_answers || 0);
    const wrongAnswers = Number(rawAtt.wrong_answers || 0);
    const skippedAnswers = Number(rawAtt.skipped_answers || 0);
    const score = Number(rawAtt.score || 0);
    const percentage = Number(rawAtt.percentage || 0);

    const startedDate = rawAtt.started_at ? new Date(rawAtt.started_at) : new Date();
    const completedDate = rawAtt.completed_at ? new Date(rawAtt.completed_at) : new Date();

    const mappedAttempt: QuizAttempt = {
      id: String(rawAtt.id || attemptId),
      userId,
      title: rawAtt.title || 'Random Quiz',
      mode: rawAtt.node_id ? 'topic' : 'subject',
      questionIds: snapshots.map((q) => q.id),
      answers: gradedAnswers,
      markedQuestionIds,
      currentQuestionIndex: 0,
      totalQuestions: Number(rawAtt.total_questions || snapshots.length),
      answeredCount: Number(rawAtt.answered_count || correctAnswers + wrongAnswers),
      correctAnswers,
      wrongAnswers,
      skippedAnswers,
      score,
      percentage,
      negativeMarkingPerWrong: Number(rawAtt.negative_marking || 0),
      durationSeconds: Number(rawAtt.duration_seconds || 0),
      timeTakenSeconds: Number(rawAtt.time_taken_seconds ?? timeTakenSeconds),
      status: 'completed',
      startedAt: Timestamp.fromDate(startedDate),
      completedAt: Timestamp.fromDate(completedDate),
      questionsSnapshot: snapshots,
    };

    return {
      attempt: mappedAttempt,
      correctAnswers,
      wrongAnswers,
      skippedAnswers,
      score,
      percentage,
    };
  }

  // Server-Authoritative Evaluation via /api/quiz/submit
  try {
    const currentUser = auth.currentUser;
    if (!currentUser || currentUser.uid !== userId) {
      throw new Error('The signed-in account does not match this quiz attempt.');
    }
    const token = await currentUser.getIdToken();
    const response = await fetch(apiUrl('/api/quiz/submit'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        userId,
        attemptId,
        answers: userAnswers,
        markedQuestionIds,
        durationSeconds: timeTakenSeconds,
      }),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.success || !data.attempt) {
      throw new Error(data.error || `Quiz submission failed (${response.status}).`);
    }
    const fullSnapshots =
      data.questions && data.questions.length > 0
        ? data.questions
        : await getQuizAttemptQuestions(userId, attemptId);
    return {
      attempt: {
        ...data.attempt,
        questionsSnapshot: fullSnapshots.length > 0 ? fullSnapshots : (data.attempt.questionsSnapshot || []),
      },
      correctAnswers: data.correctAnswers,
      wrongAnswers: data.wrongAnswers,
      skippedAnswers: data.skippedAnswers,
      score: data.score,
      percentage: data.percentage,
    };
  } catch (serverErr) {
    const message = serverErr instanceof Error ? serverErr.message : 'Unknown server error.';
    throw new Error(`Server-side quiz evaluation is unavailable. Your attempt was not scored. ${message}`);
  }

};

/**
 * Fetch all snapshotted questions from the attempt's subcollection
 */
export const getQuizAttemptQuestions = async (
  userId: string,
  attemptId: string
): Promise<QuizQuestionSnapshot[]> => {
  try {
    const subcollectionRef = collection(db, 'users', userId, 'quizAttempts', attemptId, 'questions');
    const q = query(subcollectionRef, orderBy('order', 'asc'));
    const snap = await getDocs(q);
    if (!snap.empty) {
      return snap.docs.map((d) => ({ id: d.id, ...d.data() } as QuizQuestionSnapshot));
    }
    return [];
  } catch (error) {
    console.error('Error fetching quiz attempt question subcollection:', error);
    return [];
  }
};

/**
 * Fetch a single quiz attempt by ID with questions subcollection loaded
 */
export const getQuizAttemptById = async (
  userId: string,
  attemptId: string
): Promise<QuizAttempt | null> => {
  try {
    const attemptDoc = doc(db, 'users', userId, 'quizAttempts', attemptId);
    const snap = await getDoc(attemptDoc);
    if (!snap.exists()) return null;

    const attemptData = { id: snap.id, ...snap.data() } as QuizAttempt;
    const questionsSnapshot = await getQuizAttemptQuestions(userId, attemptId);

    return {
      ...attemptData,
      questionsSnapshot: questionsSnapshot.length > 0 ? questionsSnapshot : (attemptData.questionsSnapshot || []),
    };
  } catch (error) {
    console.error('Error fetching quiz attempt:', error);
    return null;
  }
};

/**
 * Fetch user's recent quiz attempts
 */
export const getUserQuizAttempts = async (
  userId: string,
  limitCount = 20
): Promise<QuizAttempt[]> => {
  try {
    const attemptsRef = collection(db, 'users', userId, 'quizAttempts');
    const q = query(attemptsRef, orderBy('startedAt', 'desc'), limit(limitCount));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as QuizAttempt));
  } catch (error) {
    console.error('Error fetching quiz attempts list:', error);
    return [];
  }
};

/**
 * Abandon/exit a quiz early
 */
export const abandonQuizAttempt = async (
  userId: string,
  attemptId: string,
  timeTakenSeconds = 0
): Promise<void> => {
  if (PG_UUID_RE.test(attemptId) && (await isPgBackendActive())) {
    return;
  }
  try {
    const attemptDoc = doc(db, 'users', userId, 'quizAttempts', attemptId);
    await updateDoc(attemptDoc, {
      status: 'abandoned',
      timeTakenSeconds,
      completedAt: serverTimestamp(),
    });
  } catch (error) {
    console.error('Error abandoning quiz attempt:', error);
  }
};

// Aliases for legacy compatibility
export const createQuizAttempt = async (
  userId: string,
  params: {
    subjectId?: string;
    topicId?: string;
    subtopicId?: string | null;
    totalQuestions: number;
    difficulty?: QuestionDifficulty;
  }
): Promise<string> => {
  const attempt = await startQuizAttempt(
    userId,
    {
      mode: params.subjectId ? 'subject' : 'mixed',
      subjectId: params.subjectId,
      topicId: params.topicId,
      subtopicId: params.subtopicId,
      difficulty: params.difficulty,
      questionCount: params.totalQuestions,
      durationSeconds: 0,
    },
    []
  );
  return attempt.id;
};

export const completeQuizAttempt = async (
  userId: string,
  attemptId: string,
  results: {
    correctAnswers: number;
    wrongAnswers: number;
    skippedAnswers?: number;
    score: number;
    percentage?: number;
    durationSeconds?: number;
  }
): Promise<void> => {
  const attemptDoc = doc(db, 'users', userId, 'quizAttempts', attemptId);
  const now = Timestamp.now();
  await updateDoc(attemptDoc, {
    ...results,
    status: 'completed',
    completedAt: now,
  });
};
