import {
  BANGLA_CATEGORY_TREE,
  BANGLA_CATEGORY_FLAT_LIST,
  BANGLA_CATEGORY_BY_ID_MAP,
  BanglaCategoryNode
} from '../data/banglaCategoryList';

/**
 * Normalizes slug or segment for URL matching
 */
export function normalizeSlug(text: string): string {
  try {
    return decodeURIComponent(text)
      .trim()
      .toLowerCase()
      .replace(/^\/+|\/+$/g, '');
  } catch {
    return text.trim().toLowerCase().replace(/^\/+|\/+$/g, '');
  }
}

/**
 * Builds the canonical clean relative URL path for a Bangla Category node.
 * Examples:
 * - /question-bank/topic/bangla
 * - /question-bank/topic/bangla/bangla-literature
 * - /question-bank/topic/bangla/bangla-literature/ancient-era/charyapada
 */
export function getCategoryNodeUrl(node: BanglaCategoryNode): string {
  if (node.level === 1) {
    return `/question-bank/topic/${node.slug || 'bangla'}`;
  }

  const segments: string[] = [];
  let curr: BanglaCategoryNode | undefined = node;
  while (curr) {
    segments.unshift(curr.slug || curr.id);
    if (!curr.parentId) break;
    curr = BANGLA_CATEGORY_BY_ID_MAP[curr.parentId];
  }

  return `/question-bank/topic/${segments.join('/')}`;
}

export function getTopicNodeUrl(
  subjectSlugOrId: string,
  topicSlugOrId?: string | null,
  subtopicSlugOrId?: string | null,
  action?: 'questions' | 'quiz'
): string {
  const parts = ['/question-bank/topic', encodeURIComponent(subjectSlugOrId)];
  if (topicSlugOrId) parts.push(encodeURIComponent(topicSlugOrId));
  if (subtopicSlugOrId) parts.push(encodeURIComponent(subtopicSlugOrId));
  if (action) parts.push(action);
  return parts.join('/');
}

/**
 * Finds a node in BANGLA_CATEGORY_TREE by a path slug array,
 * single identifier, or slug alias.
 */
export function findCategoryNodeBySlugs(slugPathSegments: string[]): BanglaCategoryNode | null {
  if (!slugPathSegments || slugPathSegments.length === 0) return null;

  const normalizedSegments = slugPathSegments.map(normalizeSlug).filter(Boolean);
  if (normalizedSegments.length === 0) return null;

  let currentNode: BanglaCategoryNode | undefined = BANGLA_CATEGORY_TREE;

  if (normalizedSegments.length === 1) {
    const s0 = normalizedSegments[0];
    if (s0 === 'bangla' || s0 === 'subject-bangla' || s0 === currentNode.id || s0 === currentNode.slug) {
      return currentNode;
    }
  }

  const startIndex =
    normalizedSegments[0] === 'bangla' || normalizedSegments[0] === 'subject-bangla' ? 1 : 0;

  for (let i = startIndex; i < normalizedSegments.length; i++) {
    const seg = normalizedSegments[i];
    if (!currentNode || !currentNode.children) {
      currentNode = undefined;
      break;
    }
    const foundChild = currentNode.children.find((child) => {
      const cSlug = normalizeSlug(child.slug || '');
      const cId = normalizeSlug(child.id || '');
      return cSlug === seg || cId === seg;
    });

    if (foundChild) {
      currentNode = foundChild;
    } else {
      currentNode = undefined;
      break;
    }
  }

  if (currentNode) return currentNode;

  const lastSegment = normalizedSegments[normalizedSegments.length - 1];
  const matchedFlat = BANGLA_CATEGORY_FLAT_LIST.find(
    (item) => normalizeSlug(item.slug) === lastSegment || normalizeSlug(item.id) === lastSegment
  );

  return matchedFlat || null;
}

export type QuestionBankSection =
  | 'hub'
  | 'topic'
  | 'smart-search'
  | 'my-section'
  | 'favorites'
  | 'analytics'
  | 'model-tests'
  | 'job-solutions';

export interface ParsedQuestionBankRoute {
  isQuestionBank: boolean;
  isTopicPage: boolean;
  section: QuestionBankSection;
  topicAction: 'browse' | 'questions' | 'quiz';
  segments: string[];
  matchedNode: BanglaCategoryNode | null;
  canonicalPath: string;
}

/**
 * Strips any legacy `#/question-bank...` hash from the browser URL so the address bar
 * stays clean (e.g. `/question-bank/topic` instead of `/question-bank/topic#/question-bank/topic`).
 */
export function canonicalizeQuestionBankUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash || '';
  if (!hash.startsWith('#/question-bank') && !hash.startsWith('#question-bank')) {
    return null;
  }
  const hashPath = hash.replace(/^#/, '');
  const cleanHashPath = hashPath.startsWith('/') ? hashPath : `/${hashPath}`;
  const targetPath =
    window.location.pathname.startsWith('/question-bank') && window.location.pathname.length >= cleanHashPath.length
      ? window.location.pathname
      : cleanHashPath;
  const normalizedTarget = targetPath.replace(/\/+$/, '') || '/question-bank';
  try {
    window.history.replaceState({ qbUrl: normalizedTarget }, '', `${normalizedTarget}${window.location.search}`);
  } catch {
    // Ignore history API restrictions
  }
  return normalizedTarget;
}

/**
 * Parse current browser URL (clean pathname, with automatic legacy hash normalization)
 * into structured Question Bank / Topic Guru route state.
 */
export function parseQuestionBankUrl(explicitPath?: string): ParsedQuestionBankRoute {
  let path = explicitPath ?? (typeof window !== 'undefined' ? window.location.pathname : '/question-bank');

  if (!explicitPath && typeof window !== 'undefined') {
    const hash = window.location.hash || '';
    if (hash.startsWith('#/question-bank') || hash.startsWith('#question-bank')) {
      const normalized = canonicalizeQuestionBankUrl();
      if (normalized) {
        path = normalized;
      } else {
        path = hash.replace(/^#/, '');
      }
    }
  }

  const clean = path.split('?')[0].replace(/^\/+|\/+$/g, '');
  const parts = clean.split('/').filter(Boolean);

  if (parts.length === 0 || parts[0] !== 'question-bank') {
    return {
      isQuestionBank: false,
      isTopicPage: false,
      section: 'hub',
      topicAction: 'browse',
      segments: [],
      matchedNode: null,
      canonicalPath: '/question-bank',
    };
  }

  if (parts.length === 1) {
    return {
      isQuestionBank: true,
      isTopicPage: false,
      section: 'hub',
      topicAction: 'browse',
      segments: [],
      matchedNode: null,
      canonicalPath: '/question-bank',
    };
  }

  const subType = parts[1].toLowerCase();

  if (subType === 'topic' || subType === 'topic-guru') {
    let topicSegments = parts.slice(2);
    let topicAction: 'browse' | 'questions' | 'quiz' = 'browse';

    if (topicSegments.length > 0) {
      const last = topicSegments[topicSegments.length - 1].toLowerCase();
      if (last === 'questions' || last === 'quiz') {
        topicAction = last;
        topicSegments = topicSegments.slice(0, -1);
      }
    }

    if (topicSegments.length === 0) {
      return {
        isQuestionBank: true,
        isTopicPage: true,
        section: 'topic',
        topicAction,
        segments: [],
        matchedNode: null,
        canonicalPath: '/question-bank/topic',
      };
    }

    const firstNorm = normalizeSlug(topicSegments[0]);
    const isBanglaPath =
      firstNorm === 'bangla' ||
      firstNorm === 'subject-bangla' ||
      BANGLA_CATEGORY_FLAT_LIST.some(
        (item) => normalizeSlug(item.slug) === firstNorm || normalizeSlug(item.id) === firstNorm
      );
    const matchedNode = isBanglaPath ? findCategoryNodeBySlugs(topicSegments) : null;

    const suffix = topicAction === 'browse' ? '' : `/${topicAction}`;
    return {
      isQuestionBank: true,
      isTopicPage: true,
      section: 'topic',
      topicAction,
      segments: topicSegments,
      matchedNode,
      canonicalPath: `/question-bank/topic/${topicSegments.join('/')}${suffix}`,
    };
  }

  const sectionMap: Record<string, QuestionBankSection> = {
    'smart-search': 'smart-search',
    search: 'smart-search',
    'my-section': 'my-section',
    favorites: 'favorites',
    analytics: 'analytics',
    'model-tests': 'model-tests',
    'job-solutions': 'job-solutions',
  };

  const section = sectionMap[subType] || 'hub';
  return {
    isQuestionBank: true,
    isTopicPage: false,
    section,
    topicAction: 'browse',
    segments: parts.slice(2),
    matchedNode: null,
    canonicalPath: `/${clean}`,
  };
}

/**
 * Navigates cleanly using History API (pathname only — NEVER appends `#/question-bank/...`).
 */
export function navigateToQuestionBankUrl(url: string, replace = false) {
  if (typeof window === 'undefined') return;
  const withoutHash = url.split('#')[0];
  const normalizedUrl = (withoutHash.startsWith('/') ? withoutHash : `/${withoutHash}`).replace(/\/+$/, '') || '/question-bank';

  const currentClean = window.location.pathname.replace(/\/+$/, '') || '/';
  const hasDirtyHash = Boolean(window.location.hash);

  try {
    if (replace || (currentClean === normalizedUrl && hasDirtyHash)) {
      window.history.replaceState({ qbUrl: normalizedUrl }, '', normalizedUrl);
    } else if (currentClean !== normalizedUrl) {
      window.history.pushState({ qbUrl: normalizedUrl }, '', normalizedUrl);
    }
  } catch {
    // Safe fallback if history API is blocked in an embedded sandbox
  }

  window.dispatchEvent(new PopStateEvent('popstate', { state: { qbUrl: normalizedUrl } }));
}
