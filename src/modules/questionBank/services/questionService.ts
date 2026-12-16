import {
  collection,
  getDocs,
  query,
  where,
  limit,
  Timestamp,
} from 'firebase/firestore';
import { auth, db } from '../../../lib/firebase';
import { apiUrl } from '../../../lib/apiBase';
import {
  QuestionBankTopic,
  QuestionBankSubtopic,
  QuestionBankQuestion,
  CreateQuestionInput,
  UpdateQuestionInput,
  QuestionDifficulty,
  QuestionSortOrder,
} from '../../../types/questionBank';
import { getUserFavoriteQuestions } from './favoriteService';
import { isPgBackendActive, pgGetQuestions } from './pgQuestionBankClient';

export interface QuestionQueryParams {
  subjectId?: string;
  topicId?: string;
  topicIds?: string[];
  subtopicId?: string | null;
  difficulty?: QuestionDifficulty;
  examCategory?: string;
  examYear?: string;
  search?: string;
  sort?: QuestionSortOrder;
  serials?: number[];
  page?: number;
  includeTotal?: boolean;
  limitCount?: number;
  lastVisible?: string;
  onlyActive?: boolean;
  includeLocalFallback?: boolean;
  includeAnswers?: boolean;
}

export interface PaginatedQuestionsResult {
  questions: QuestionBankQuestion[];
  lastVisible?: string;
  hasMore: boolean;
  totalCount?: number;
}

function hydrateQuestion(raw: any): QuestionBankQuestion {
  const toTimestamp = (value: any) => {
    if (value instanceof Timestamp) return value;
    const seconds = Number(value?.seconds ?? value?._seconds);
    const nanoseconds = Number(value?.nanoseconds ?? value?._nanoseconds ?? 0);
    return Number.isFinite(seconds) ? new Timestamp(seconds, Number.isFinite(nanoseconds) ? nanoseconds : 0) : Timestamp.now();
  };
  return {
    ...raw,
    createdAt: toTimestamp(raw.createdAt),
    updatedAt: toTimestamp(raw.updatedAt),
  } as QuestionBankQuestion;
}

async function questionApiRequest(url: string, includeAnswers = false, body?: Record<string, unknown>) {
  const headers: Record<string, string> = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (includeAnswers || body) {
    const currentUser = auth.currentUser;
    if (!currentUser) throw new Error('Admin sign-in is required to view answer keys.');
    headers.Authorization = `Bearer ${await currentUser.getIdToken()}`;
  }
  const response = await fetch(apiUrl(url), {
    method: body ? 'POST' : 'GET',
    headers,
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.success === false) throw new Error(data.error || `Question API request failed (${response.status}).`);
  return data;
}

async function fetchQuestionsByIds(ids: string[], includeAnswers = false): Promise<QuestionBankQuestion[]> {
  const output: QuestionBankQuestion[] = [];
  for (let index = 0; index < ids.length; index += 100) {
    const chunk = ids.slice(index, index + 100);
    const params = new URLSearchParams({ ids: chunk.join(',') });
    const data = await questionApiRequest(`/api/question-bank/questions?${params}`, includeAnswers);
    output.push(...(data.questions || []).map(hydrateQuestion));
  }
  return output;
}

export const getLocalCustomQuestions = (): QuestionBankQuestion[] => {
  try {
    const raw = localStorage.getItem('custom_questions');
    if (!raw) return [];
    const list = JSON.parse(raw);
    return list.map((item: any) => ({
      ...item,
      createdAt: item.createdAt?.seconds ? new Timestamp(item.createdAt.seconds, item.createdAt.nanoseconds || 0) : Timestamp.now(),
      updatedAt: item.updatedAt?.seconds ? new Timestamp(item.updatedAt.seconds, item.updatedAt.nanoseconds || 0) : Timestamp.now(),
    }));
  } catch {
    return [];
  }
};

/**
 * Fetch questions with cursor pagination (Scales cleanly to 1M+ questions)
 */
export const getQuestions = async (
  params: QuestionQueryParams
): Promise<PaginatedQuestionsResult> => {
  if (!params.includeAnswers && (await isPgBackendActive())) {
    try {
      const nodeId = params.subtopicId || params.topicId || params.subjectId || undefined;
      const pgRes = await pgGetQuestions({
        nodeId,
        examCategory: params.examCategory,
        examYear: params.examYear,
        difficulty: params.difficulty,
        search: params.search,
        sort: params.sort,
        serials: params.serials,
        page: params.page || 1,
        pageSize: params.limitCount || 50,
      });
      return {
        questions: pgRes.questions.map((q) => hydrateQuestion(q)),
        hasMore: pgRes.page < pgRes.totalPages,
        totalCount: pgRes.totalCount,
      };
    } catch (err) {
      console.warn('PG getQuestions fallback:', err);
    }
  }
  try {
    const {
      subjectId,
      topicId,
      topicIds,
      subtopicId,
      difficulty,
      examCategory,
      examYear,
      search,
      page,
      includeTotal,
      limitCount = 30,
      lastVisible,
      onlyActive = true,
      includeAnswers = false,
    } = params;
    const queryParams = new URLSearchParams();
    if (subjectId) queryParams.set('subjectId', subjectId);
    if (topicId) queryParams.set('topicId', topicId);
    else if (topicIds && topicIds.length > 0) queryParams.set('topicIds', topicIds.slice(0, 10).join(','));
    if (subtopicId !== undefined) queryParams.set('subtopicId', subtopicId ?? 'null');
    if (difficulty) queryParams.set('difficulty', difficulty);
    if (examCategory && examCategory !== 'all') queryParams.set('examCategory', examCategory);
    if (examYear && examYear !== 'all') queryParams.set('examYear', examYear);
    if (search && search.trim()) queryParams.set('search', search.trim());
    if (page && page >= 1) queryParams.set('page', String(page));
    if (includeTotal) queryParams.set('includeTotal', 'true');
    queryParams.set('limitCount', String(limitCount));
    queryParams.set('onlyActive', String(onlyActive));
    if (lastVisible) queryParams.set('lastVisible', lastVisible);
    if (includeAnswers) queryParams.set('includeAnswers', 'true');

    const data = await questionApiRequest(`/api/question-bank/questions?${queryParams}`, includeAnswers);
    return {
      questions: (data.questions || []).map(hydrateQuestion),
      lastVisible: data.lastVisible || undefined,
      hasMore: Boolean(data.hasMore),
      ...(typeof data.totalCount === 'number' ? { totalCount: data.totalCount } : {}),
    };
  } catch (error) {
    console.error('Question API read failed:', error);
    return { questions: [], hasMore: false };
  }
};

/**
 * Get a single question by ID
 */
export const getQuestion = async (questionId: string, includeAnswers = false): Promise<QuestionBankQuestion | null> => {
  try {
    const questions = await fetchQuestionsByIds([questionId], includeAnswers);
    return questions[0] || null;
  } catch (error) {
    console.error('Question API lookup failed:', error);
    return null;
  }
};

/**
 * Create a new question with TRANSACTION-SAFE hierarchy validation & atomic counters
 */
export const createQuestion = async (input: CreateQuestionInput): Promise<string> => {
  const data = await questionApiRequest('/api/question-bank/questions', false, { action: 'create', question: input });
  if (!data.question?.id) throw new Error('Question was saved without an identifier.');
  return data.question.id;
};

/**
 * Update Question & adjust active counters if isActive status is toggled
 */
export const updateQuestion = async (
  questionId: string,
  input: UpdateQuestionInput
): Promise<void> => {
  await questionApiRequest('/api/question-bank/questions', false, {
    action: 'update',
    questionId,
    changes: input,
  });
};

/**
 * Delete Question (soft delete or hard delete)
 */
export const deleteQuestion = async (
  questionId: string,
  softDelete = true
): Promise<void> => {
  await questionApiRequest('/api/question-bank/questions', false, {
    action: 'delete',
    questionId,
    softDelete,
  });
};

/**
 * Fetch Truly Uniform Random Questions across 1M+ database using randomKey float
 */
export const getRandomQuestions = async (params: {
  subjectId?: string;
  topicId?: string;
  topicIds?: string[];
  subtopicId?: string | null;
  difficulty?: QuestionDifficulty;
  count: number;
  allowLocalFallback?: boolean;
}): Promise<QuestionBankQuestion[]> => {
  const { count = 10, subjectId, topicId, topicIds, subtopicId, difficulty } = params;
  const queryParams = new URLSearchParams({
    random: 'true',
    randomSeed: String(Math.random()),
    limitCount: String(Math.min(Math.max(count, 1), 200)),
    onlyActive: 'true',
  });
  if (subjectId) queryParams.set('subjectId', subjectId);
  if (topicId) queryParams.set('topicId', topicId);
  else if (topicIds && topicIds.length > 0) queryParams.set('topicIds', topicIds.slice(0, 10).join(','));
  if (subtopicId !== undefined) queryParams.set('subtopicId', subtopicId ?? 'null');
  if (difficulty) queryParams.set('difficulty', difficulty);
  try {
    const data = await questionApiRequest(`/api/question-bank/questions?${queryParams}`);
    return (data.questions || []).map(hydrateQuestion);
  } catch (error) {
    console.error('Random question API request failed:', error);
    return [];
  }
};

/**
 * Build a personal practice pool from saved favorites or recorded question progress.
 * The unanswered pool is specifically questions the user has viewed but not answered;
 * unseen questions cannot be enumerated from the per-user progress collection.
 */
export const getPersonalQuestionPool = async (
  userId: string,
  mode: 'favorites' | 'wrong' | 'unanswered',
  count: number,
  difficulty?: QuestionDifficulty
): Promise<QuestionBankQuestion[]> => {
  if (!userId) return [];

  try {
    let candidates: QuestionBankQuestion[] = [];
    if (mode === 'favorites') {
      candidates = await getUserFavoriteQuestions(userId, Math.min(Math.max(count * 3, count), 300));
    } else {
      const progressRef = collection(db, 'users', userId, 'questionProgress');
      const progressQuery = mode === 'wrong'
        ? query(progressRef, where('isCorrect', '==', false), limit(Math.min(Math.max(count * 8, 100), 1000)))
        : query(progressRef, where('viewed', '==', true), limit(Math.min(Math.max(count * 8, 100), 1000)));
      const progressSnapshot = await getDocs(progressQuery);
      const progressRows = progressSnapshot.docs
        .map((snapshot) => ({ id: snapshot.id, data: snapshot.data() }))
        .filter(({ data }) => mode === 'wrong'
          ? data.answered === true && data.isCorrect === false
          : data.viewed === true && data.answered !== true);
      const ids = progressRows.map(({ data, id }) => String(data.questionId || id));
      candidates = await fetchQuestionsByIds(ids);
    }

    const filtered = difficulty ? candidates.filter((question) => question.difficulty === difficulty) : candidates;
    return filtered.sort(() => Math.random() - 0.5).slice(0, count);
  } catch (error) {
    console.error(`Unable to load ${mode} question pool:`, error);
    return [];
  }
};
