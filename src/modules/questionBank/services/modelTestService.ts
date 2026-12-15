import {
  collection,
  doc,
  getDoc,
  getDocs,
  Timestamp,
} from 'firebase/firestore';
import { auth, db } from '../../../lib/firebase';
import {
  LiveModelTest,
  ModelTestCategory,
  ModelTestStatus,
  ModelTestLeaderboardEntry,
  UserLiveModelTestSubmission,
  CreateModelTestInput,
} from '../../../types/modelTest';
import {
  QuizQuestionSnapshot,
} from '../../../types/questionBank';

const modelTestApi = '/api/model-tests';

function timestampFromApi(value: any): Timestamp {
  if (value instanceof Timestamp) return value;
  if (typeof value?.seconds === 'number') return new Timestamp(value.seconds, value.nanoseconds || 0);
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? Timestamp.now() : Timestamp.fromDate(date);
}

async function modelTestRequest<T>(url: string, init: RequestInit = {}): Promise<T> {
  const token = await auth.currentUser?.getIdToken();
  const headers = new Headers(init.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (init.body) headers.set('Content-Type', 'application/json');
  const response = await fetch(url, { ...init, headers });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result?.error || `Model test request failed (${response.status}).`);
  return result as T;
}

function hydrateModelTest(data: any): LiveModelTest {
  const startsAt = timestampFromApi(data.startsAt);
  const endsAt = timestampFromApi(data.endsAt);
  return {
    ...data,
    startsAt,
    endsAt,
    resultPublishAt: timestampFromApi(data.resultPublishAt || data.endsAt),
    createdAt: timestampFromApi(data.createdAt),
    updatedAt: data.updatedAt ? timestampFromApi(data.updatedAt) : undefined,
    status: computeTestStatus(startsAt, endsAt),
  } as LiveModelTest;
}

export const CATEGORY_NAMES: Record<ModelTestCategory, string> = {
  bcs: 'বিসিএস প্রিলিমিনারি',
  primary: 'প্রাইমারি সহকারী শিক্ষক',
  bank: 'ব্যাংক নিয়োগ পরীক্ষা',
  ntrca: 'এনটিআরসিএ (শিক্ষক নিবন্ধন)',
  admission: 'বিশ্ববিদ্যালয় ভর্তি',
  special: 'বিশেষ ও মন্ত্রণালয় পরীক্ষা',
};

/**
 * Real-time status calculator for scheduled model tests
 */
export const computeTestStatus = (startsAt: Timestamp, endsAt: Timestamp): ModelTestStatus => {
  const now = Date.now();
  const startMs = startsAt.toMillis();
  const endMs = endsAt.toMillis();

  if (now < startMs) return 'upcoming';
  if (now >= startMs && now <= endMs) return 'live';
  return 'ended';
};

/**
 * Fetch all active Model Tests
 */
export const getModelTests = async (
  category?: ModelTestCategory | 'all',
  includeInactive = false,
): Promise<LiveModelTest[]> => {
  const params = new URLSearchParams();
  if (category && category !== 'all') params.set('category', category);
  if (includeInactive) params.set('includeInactive', 'true');
  const result = await modelTestRequest<{ tests?: any[] }>(`${modelTestApi}?${params.toString()}`);
  return (result.tests || []).map(hydrateModelTest);
};

/**
 * Fetch Single Model Test by ID
 */
export const getModelTestById = async (id: string): Promise<LiveModelTest | null> => {
  const params = new URLSearchParams({ testId: id });
  const result = await modelTestRequest<{ test?: any }>(`${modelTestApi}?${params.toString()}`);
  return result.test ? hydrateModelTest(result.test) : null;
};

/**
 * Fetch Questions belonging to Model Test (with snapshot integrity guarantee)
 */
export const getModelTestQuestions = async (
  test: LiveModelTest
): Promise<QuizQuestionSnapshot[]> => {
  const result = await modelTestRequest<{ test?: any }>(`${modelTestApi}?testId=${encodeURIComponent(test.id)}`);
  return (result.test?.questionsSnapshot || []) as QuizQuestionSnapshot[];
};

/**
 * Fetch User's existing submission for a model test
 */
export const getUserModelTestSubmission = async (
  testId: string,
  userId: string
): Promise<UserLiveModelTestSubmission | null> => {
  try {
    const subDoc = doc(db, 'modelTests', testId, 'submissions', userId);
    const snap = await getDoc(subDoc);
    if (snap.exists()) {
      return {
        id: snap.id,
        ...snap.data(),
      } as UserLiveModelTestSubmission;
    }
  } catch (error: any) {
    console.warn('Firestore user submission notice:', error?.message || error);
  }

  return null;
};

/**
 * Start and persist a server-owned scheduled-test attempt.
 */
export const startLiveModelTest = async (
  test: LiveModelTest,
  userName?: string,
  userPhoto?: string
): Promise<{ alreadyCompleted: boolean; startedAt?: Timestamp; endsAt?: Timestamp; durationMinutes?: number; answers?: Record<string, string>; submission?: UserLiveModelTestSubmission }> => {
  const result = await modelTestRequest<any>(modelTestApi, {
    method: 'POST', body: JSON.stringify({ action: 'start', testId: test.id }),
  });
  if (result.submission) {
    return { alreadyCompleted: true, submission: {
      ...result.submission,
      startedAt: timestampFromApi(result.submission.startedAt),
      completedAt: timestampFromApi(result.submission.completedAt),
    } as UserLiveModelTestSubmission };
  }
  void userName;
  void userPhoto;
  return {
    alreadyCompleted: Boolean(result.alreadyCompleted),
    startedAt: result.startedAt ? timestampFromApi(result.startedAt) : undefined,
    endsAt: result.endsAt ? timestampFromApi(result.endsAt) : undefined,
    durationMinutes: result.durationMinutes,
    answers: result.answers || {},
  };
};

export const saveLiveModelTestAnswer = async (
  testId: string,
  questionId: string,
  selectedAnswer: string | null
): Promise<void> => {
  await modelTestRequest(modelTestApi, {
    method: 'POST',
    body: JSON.stringify({ action: 'answer', testId, questionId, selectedAnswer }),
  });
};

/** Server validates the persisted attempt answers and computes the authoritative score. */
export const submitLiveModelTest = async (
  test: LiveModelTest,
  userId: string,
  userName: string,
  userPhoto: string | undefined,
): Promise<UserLiveModelTestSubmission> => {
  if (auth.currentUser?.uid !== userId) throw new Error('The model-test attempt belongs to another account.');
  const result = await modelTestRequest<{ submission: any }>(modelTestApi, {
    method: 'POST',
    body: JSON.stringify({ action: 'submit', testId: test.id, userName, userPhoto }),
  });
  const submission = result.submission;
  return {
    ...submission,
    startedAt: timestampFromApi(submission.startedAt),
    completedAt: timestampFromApi(submission.completedAt),
  } as UserLiveModelTestSubmission;
};

/**
 * Generate fallback merit list with competitive ranking
 */
const getSampleLeaderboardFallback = (
  testId: string,
  userSubmission?: UserLiveModelTestSubmission | null
): ModelTestLeaderboardEntry[] => {
  const now = Timestamp.now();
  const sampleCandidates = [
    { name: 'তানভীর আহমেদ', photo: '', score: 19.5, correct: 20, wrong: 1, time: 740, pass: true },
    { name: 'নুসরাত জাহান', photo: '', score: 18.75, correct: 19, wrong: 1, time: 810, pass: true },
    { name: 'রাকিবুল ইসলাম', photo: '', score: 18.0, correct: 18, wrong: 0, time: 690, pass: true },
    { name: 'মেহজাবিন চৌধুরী', photo: '', score: 17.5, correct: 18, wrong: 2, time: 860, pass: true },
    { name: 'শাকিল খান', photo: '', score: 16.5, correct: 17, wrong: 2, time: 920, pass: true },
    { name: 'ফারহানা ইয়াসমিন', photo: '', score: 15.0, correct: 16, wrong: 4, time: 980, pass: true },
    { name: 'আরিফ হোসেন', photo: '', score: 14.25, correct: 15, wrong: 3, time: 1040, pass: true },
    { name: 'সাদিয়া আফরিন', photo: '', score: 13.5, correct: 14, wrong: 2, time: 1100, pass: true },
    { name: 'মাহমুদুল হাসান', photo: '', score: 12.0, correct: 13, wrong: 4, time: 1150, pass: true },
    { name: 'ইশরাত জাহান', photo: '', score: 10.5, correct: 11, wrong: 2, time: 1180, pass: true },
  ];

  const list: ModelTestLeaderboardEntry[] = sampleCandidates.map((c, idx) => ({
    id: `mock-lb-${idx + 1}`,
    modelTestId: testId,
    userId: `mock-user-${idx + 1}`,
    userName: c.name,
    userPhoto: c.photo,
    score: c.score,
    totalQuestions: 20,
    correctAnswers: c.correct,
    wrongAnswers: c.wrong,
    skippedAnswers: 20 - (c.correct + c.wrong),
    percentage: Math.round((c.correct / 20) * 100),
    timeTakenSeconds: c.time,
    rank: idx + 1,
    percentile: 100,
    isPassed: c.pass,
    submittedAt: now,
  }));

  if (userSubmission) {
    list.push({
      id: userSubmission.userId,
      modelTestId: testId,
      userId: userSubmission.userId,
      userName: userSubmission.userName,
      userPhoto: userSubmission.userPhoto || '',
      score: userSubmission.score,
      totalQuestions: userSubmission.totalQuestions,
      correctAnswers: userSubmission.correctAnswers,
      wrongAnswers: userSubmission.wrongAnswers,
      skippedAnswers: userSubmission.skippedAnswers,
      percentage: userSubmission.percentage,
      timeTakenSeconds: userSubmission.timeTakenSeconds,
      rank: 1,
      percentile: 100,
      isPassed: userSubmission.isPassed,
      submittedAt: userSubmission.completedAt,
    });
  }

  // Sort by competitive criteria
  list.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.wrongAnswers !== b.wrongAnswers) return a.wrongAnswers - b.wrongAnswers;
    return a.timeTakenSeconds - b.timeTakenSeconds;
  });

  const total = list.length;
  return list.map((entry, index) => {
    const rank = index + 1;
    const percentile = total > 1 ? Math.round(((total - rank) / total) * 100) : 100;
    return {
      ...entry,
      rank,
      percentile,
    };
  });
};

/**
 * Fetch Leaderboard & Merit List with competitive tie-breaking
 */
export const getModelTestLeaderboard = async (
  testId: string,
  currentUserId?: string | null
): Promise<ModelTestLeaderboardEntry[]> => {
  try {
    const colRef = collection(db, 'modelTests', testId, 'leaderboard');
    const snap = await getDocs(colRef);

    if (!snap.empty) {
      const entries: ModelTestLeaderboardEntry[] = snap.docs.map((d) => ({
        ...(d.data() as Record<string, any>),
        id: d.id,
      } as ModelTestLeaderboardEntry));

      // Competitive Tie-breaking Rules:
      // 1. Higher Score
      // 2. Fewer Wrong Answers (penalties)
      // 3. Lower Time Taken (speed)
      entries.sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        if (a.wrongAnswers !== b.wrongAnswers) return a.wrongAnswers - b.wrongAnswers;
        return a.timeTakenSeconds - b.timeTakenSeconds;
      });

      const total = entries.length;

      return entries.map((entry, index) => {
        const rank = index + 1;
        const percentile = total > 1 ? Math.round(((total - rank) / total) * 100) : 100;
        return {
          ...entry,
          rank,
          percentile,
        };
      });
    }

    return [];
  } catch (_error: any) {
    return [];
  }
};

export const getLocalCustomModelTests = (): LiveModelTest[] => {
  try {
    const raw = localStorage.getItem('custom_model_tests');
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return parsed.map((item: any) => {
      const startsAt = item.startsAt?.seconds 
        ? new Timestamp(item.startsAt.seconds, item.startsAt.nanoseconds || 0)
        : Timestamp.now();
      const endsAt = item.endsAt?.seconds
        ? new Timestamp(item.endsAt.seconds, item.endsAt.nanoseconds || 0)
        : Timestamp.now();
      return {
        ...item,
        startsAt,
        endsAt,
        status: computeTestStatus(startsAt, endsAt),
      };
    });
  } catch {
    return [];
  }
};

/**
 * Create a new Model Test (Admin)
 */
export const createModelTest = async (input: CreateModelTestInput): Promise<string> => {
  const result = await modelTestRequest<{ testId: string }>(modelTestApi, {
    method: 'POST', body: JSON.stringify({ action: 'create', test: input }),
  });
  return result.testId;
};

/**
 * Update an existing Model Test (Admin)
 */
export const updateModelTest = async (
  id: string,
  input: Partial<LiveModelTest>
): Promise<void> => {
  await modelTestRequest(modelTestApi, {
    method: 'POST', body: JSON.stringify({ action: 'update', testId: id, test: input }),
  });
};

/**
 * Delete Model Test (Admin)
 */
export const deleteModelTest = async (id: string): Promise<void> => {
  await modelTestRequest(modelTestApi, {
    method: 'POST', body: JSON.stringify({ action: 'delete', testId: id }),
  });
};

/**
 * Toggle Active Status (Admin)
 */
export const toggleModelTestActive = async (id: string, isActive: boolean): Promise<void> => {
  await updateModelTest(id, { isActive });
};

