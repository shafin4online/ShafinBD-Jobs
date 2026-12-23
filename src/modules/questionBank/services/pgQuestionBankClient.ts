import { auth } from '../../../lib/firebase';
import { apiUrl } from '../../../lib/apiBase';
import type {
  CorrectAnswer,
  QuestionBankQuestion,
  QuestionCommunityStats,
  QuestionReportInput,
  QuestionSortOrder,
} from '../../../types/questionBank';

export interface PgTaxonomyNode {
  id: string;
  parentId: string | null;
  ancestorIds: string[];
  depth: number;
  trackGroup: 'core-subject' | 'exam-track';
  name: string;
  slug: string;
  description: string;
  sortOrder: number;
  directChildCount: number;
  subtopicCount: number;
  questionCount: number;
  userStats: {
    readCount: number;
    favoriteCount: number;
    answeredCount: number;
    correctCount: number;
    accuracy: number | null;
  };
}

let cachedPgAvailable: boolean | null = null;

async function getAuthHeaders(withJson = false): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  if (withJson) headers['Content-Type'] = 'application/json';
  const currentUser = auth.currentUser;
  if (currentUser) {
    try {
      headers.Authorization = `Bearer ${await currentUser.getIdToken()}`;
    } catch {
      // Proceed unauthenticated if token refresh fails
    }
  }
  return headers;
}

/**
 * Checks once whether the self-hosted PostgreSQL `/api/pg` backend is active.
 */
export async function isPgBackendActive(forceRefresh = false): Promise<boolean> {
  if (!forceRefresh && cachedPgAvailable !== null) return cachedPgAvailable;
  try {
    const res = await fetch(apiUrl('/api/pg/health'));
    const data = await res.json().catch(() => ({}));
    cachedPgAvailable = Boolean(res.ok && data.success && data.postgres?.ok);
  } catch {
    cachedPgAvailable = false;
  }
  return cachedPgAvailable;
}

export async function pgGetTaxonomy(parentId?: string | null): Promise<{
  globalStats: { totalQuestions: number; taggedQuestions: number };
  nodes: PgTaxonomyNode[];
}> {
  const qs = parentId ? `?parentId=${encodeURIComponent(parentId)}` : '';
  const res = await fetch(apiUrl(`/api/pg/taxonomy${qs}`), {
    headers: await getAuthHeaders(false),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw new Error(data.error || 'Could not load taxonomy.');
  return { globalStats: data.globalStats, nodes: data.nodes || [] };
}

export async function pgGetTaxonomyAll(): Promise<{
  globalStats: { totalQuestions: number; taggedQuestions: number };
  nodes: PgTaxonomyNode[];
}> {
  const res = await fetch(apiUrl('/api/pg/taxonomy?all=true'), {
    headers: await getAuthHeaders(false),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw new Error(data.error || 'Could not load full taxonomy.');
  return { globalStats: data.globalStats, nodes: data.nodes || [] };
}

export async function pgGetQuestions(params: {
  nodeId?: string;
  examCategory?: string;
  examYear?: string;
  difficulty?: string;
  status?: 'all' | 'unread' | 'read' | 'favorite' | 'wrong';
  search?: string;
  sort?: QuestionSortOrder;
  serials?: number[];
  page?: number;
  pageSize?: number;
}): Promise<{
  questions: Array<
    QuestionBankQuestion & {
      userState?: { isRead: boolean; isFavorite: boolean; hasNote: boolean; noteText: string };
    }
  >;
  totalCount: number;
  page: number;
  totalPages: number;
  sort: QuestionSortOrder;
}> {
  const qs = new URLSearchParams();
  if (params.nodeId) qs.set('nodeId', params.nodeId);
  if (params.examCategory && params.examCategory !== 'all') qs.set('examCategory', params.examCategory);
  if (params.examYear && params.examYear !== 'all') qs.set('examYear', params.examYear);
  if (params.difficulty && params.difficulty !== 'all') qs.set('difficulty', params.difficulty);
  if (params.status && params.status !== 'all') qs.set('status', params.status);
  if (params.search && params.search.trim()) qs.set('search', params.search.trim());
  if (params.sort) qs.set('sort', params.sort);
  if (params.serials && params.serials.length > 0) qs.set('serials', params.serials.join(','));
  qs.set('page', String(params.page || 1));
  qs.set('pageSize', String(params.pageSize || 50));

  const res = await fetch(apiUrl(`/api/pg/questions?${qs}`), {
    headers: await getAuthHeaders(false),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw new Error(data.error || 'Could not load questions.');
  return {
    questions: data.questions || [],
    totalCount: Number(data.totalCount || 0),
    page: Number(data.page || 1),
    totalPages: Number(data.totalPages || 1),
    sort: (data.sort as QuestionSortOrder) || params.sort || 'serial_desc',
  };
}

export async function pgGetQuestionBySerial(serialNo: number): Promise<QuestionBankQuestion | null> {
  const res = await fetch(apiUrl(`/api/pg/questions/by-serial/${encodeURIComponent(String(serialNo))}`), {
    headers: await getAuthHeaders(false),
  });
  if (res.status === 404) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw new Error(data.error || 'Could not load question by serial number.');
  return data.question || null;
}

export async function pgGetQuestionsBySerials(
  serials: number[] | string,
  preserveOrder = true
): Promise<{
  requestedCount: number;
  foundCount: number;
  missingSerials: number[];
  questions: QuestionBankQuestion[];
}> {
  const res = await fetch(apiUrl('/api/pg/questions/by-serials'), {
    method: 'POST',
    headers: await getAuthHeaders(true),
    body: JSON.stringify({ serials, preserveOrder }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw new Error(data.error || 'Could not load questions by serial numbers.');
  return {
    requestedCount: Number(data.requestedCount || 0),
    foundCount: Number(data.foundCount || 0),
    missingSerials: Array.isArray(data.missingSerials) ? data.missingSerials : [],
    questions: data.questions || [],
  };
}

export async function pgMarkRead(questionIds: string[], read = true): Promise<void> {
  const res = await fetch(apiUrl('/api/pg/mark-read'), {
    method: 'POST',
    headers: await getAuthHeaders(true),
    body: JSON.stringify({ questionIds, read }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw new Error(data.error || 'Could not mark read.');
}

export async function pgToggleFavorite(questionId: string): Promise<boolean> {
  const res = await fetch(apiUrl('/api/pg/favorite'), {
    method: 'POST',
    headers: await getAuthHeaders(true),
    body: JSON.stringify({ questionId }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw new Error(data.error || 'Could not toggle favorite.');
  return Boolean(data.isFavorite);
}

export async function pgRevealAnswers(
  questionIds: string[]
): Promise<Record<string, { correctAnswer: CorrectAnswer; explanation: string; source: string }>> {
  const res = await fetch(apiUrl('/api/pg/reveal'), {
    method: 'POST',
    headers: await getAuthHeaders(true),
    body: JSON.stringify({ questionIds }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw new Error(data.error || 'Could not reveal answer.');
  return data.solutions || {};
}

export async function pgGetQuestionAnalytics(questionId: string): Promise<QuestionCommunityStats> {
  const res = await fetch(apiUrl(`/api/pg/analytics/${encodeURIComponent(questionId)}`));
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success || !data.stats) {
    return {
      questionId,
      totalRespondents: 0,
      correctCount: 0,
      wrongCount: 0,
      unansweredCount: 0,
      optionCounts: { A: 0, B: 0, C: 0, D: 0, E: 0 },
    };
  }
  return data.stats;
}

export async function pgSaveNote(questionId: string, noteText: string): Promise<void> {
  const res = await fetch(apiUrl('/api/pg/notes'), {
    method: 'POST',
    headers: await getAuthHeaders(true),
    body: JSON.stringify({ questionId, noteText }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw new Error(data.error || 'Could not save note.');
}

export async function pgReportQuestion(input: QuestionReportInput): Promise<void> {
  const res = await fetch(apiUrl('/api/pg/report'), {
    method: 'POST',
    headers: await getAuthHeaders(true),
    body: JSON.stringify(input),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw new Error(data.error || 'Could not submit report.');
}

export async function pgStartQuiz(input: {
  title: string;
  nodeId?: string;
  poolFilter: 'all' | 'unread' | 'read' | 'favorite' | 'wrong';
  questionCount: number;
  durationMinutes: number;
  negativeMarking: number;
  lockOnSelect: boolean;
  layoutMode: 'scrollable' | 'single';
}) {
  const res = await fetch(apiUrl('/api/pg/quiz/start'), {
    method: 'POST',
    headers: await getAuthHeaders(true),
    body: JSON.stringify(input),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw new Error(data.error || 'Could not start quiz.');
  return data;
}

export async function pgSubmitQuiz(input: {
  attemptId: string;
  answers: Record<string, { selectedAnswer: CorrectAnswer | null; timeSpentSeconds?: number }>;
}) {
  const res = await fetch(apiUrl('/api/pg/quiz/submit'), {
    method: 'POST',
    headers: await getAuthHeaders(true),
    body: JSON.stringify(input),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw new Error(data.error || 'Could not submit quiz.');
  return data;
}
