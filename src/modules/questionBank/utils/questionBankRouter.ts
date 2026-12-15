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
  return decodeURIComponent(text)
    .trim()
    .toLowerCase()
    .replace(/^\/+|\/+$/g, '');
}

/**
 * Builds the canonical relative URL path for a Bangla Category node
 * Handles format:
 * Level 1 (Subject): /question-bank/topic/bangla
 * Level 2 (Branch): /question-bank/topic/bangla/bangla-literature
 * Level 3 (Topic): /question-bank/topic/bangla/bangla-literature/ancient-era
 * Level 4 (Subtopic): /question-bank/topic/bangla/bangla-literature/ancient-era/charyapada
 * Level 5 (Leaf): /question-bank/topic/bangla/bangla-literature/ancient-era/charyapada/poets-of-charyapada
 */
export function getCategoryNodeUrl(node: BanglaCategoryNode): string {
  if (node.level === 1) {
    return `/question-bank/topic/${node.slug || 'bangla'}`;
  }

  // Construct segments by traversing parents
  const segments: string[] = [];
  let curr: BanglaCategoryNode | undefined = node;
  while (curr) {
    segments.unshift(curr.slug || curr.id);
    if (!curr.parentId) break;
    curr = BANGLA_CATEGORY_BY_ID_MAP[curr.parentId];
  }

  return `/question-bank/topic/${segments.join('/')}`;
}

/**
 * Finds a node in BANGLA_CATEGORY_TREE by a path slug array,
 * single identifier, or slug alias.
 */
export function findCategoryNodeBySlugs(slugPathSegments: string[]): BanglaCategoryNode | null {
  if (!slugPathSegments || slugPathSegments.length === 0) return null;

  const normalizedSegments = slugPathSegments.map(normalizeSlug).filter(Boolean);
  if (normalizedSegments.length === 0) return null;

  // If first segment is 'bangla' or 'subject-bangla', start walking from BANGLA_CATEGORY_TREE
  let currentNode: BanglaCategoryNode | undefined = BANGLA_CATEGORY_TREE;

  // If path is just ['bangla'], it is root level 1
  if (normalizedSegments.length === 1) {
    const s0 = normalizedSegments[0];
    if (s0 === 'bangla' || s0 === currentNode.id || s0 === currentNode.slug) {
      return currentNode;
    }
  }

  // Walk child by child
  let startIndex = (normalizedSegments[0] === 'bangla' || normalizedSegments[0] === 'subject-bangla') ? 1 : 0;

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

  // Fallback: search across all flat list by leaf slug or id
  const lastSegment = normalizedSegments[normalizedSegments.length - 1];
  const matchedFlat = BANGLA_CATEGORY_FLAT_LIST.find(
    (item) => normalizeSlug(item.slug) === lastSegment || normalizeSlug(item.id) === lastSegment
  );

  return matchedFlat || null;
}

/**
 * Parse current browser URL (window.location.pathname and window.location.hash)
 * to detect question bank route state.
 *
 * Supported formats:
 * - /question-bank
 * - /question-bank/topic (All topics page)
 * - /question-bank/topic/bangla (Bangla subject main page)
 * - /question-bank/topic/bangla/bangla-literature
 * - /question-bank/topic/bangla/bangla-literature/ancient-era/charyapada
 * - #/question-bank/topic/bangla/... (Hash fallback support for client routing)
 */
export interface ParsedQuestionBankRoute {
  isQuestionBank: boolean;
  isTopicPage: boolean;
  segments: string[];
  matchedNode: BanglaCategoryNode | null;
  canonicalPath: string;
}

export function parseQuestionBankUrl(): ParsedQuestionBankRoute {
  let path = window.location.pathname;
  const hash = window.location.hash;

  // If hash starts with '#/question-bank' or '#question-bank', prioritize hash route
  if (hash.startsWith('#/question-bank') || hash.startsWith('#question-bank')) {
    path = hash.replace(/^#/, '');
  }

  const clean = path.replace(/^\/+|\/+$/g, '');
  const parts = clean.split('/').filter(Boolean);

  if (parts.length === 0 || parts[0] !== 'question-bank') {
    return {
      isQuestionBank: false,
      isTopicPage: false,
      segments: [],
      matchedNode: null,
      canonicalPath: '/question-bank'
    };
  }

  // parts[0] === 'question-bank'
  if (parts.length === 1) {
    return {
      isQuestionBank: true,
      isTopicPage: false,
      segments: [],
      matchedNode: null,
      canonicalPath: '/question-bank'
    };
  }

  const subType = parts[1]; // e.g. 'topic'
  if (subType === 'topic') {
    const topicSegments = parts.slice(2); // e.g. ['bangla', 'bangla-literature']
    if (topicSegments.length === 0) {
      return {
        isQuestionBank: true,
        isTopicPage: true,
        segments: [],
        matchedNode: null,
        canonicalPath: '/question-bank/topic'
      };
    }

    const matchedNode = findCategoryNodeBySlugs(topicSegments);
    return {
      isQuestionBank: true,
      isTopicPage: true,
      segments: topicSegments,
      matchedNode,
      canonicalPath: `/question-bank/topic/${topicSegments.join('/')}`
    };
  }

  return {
    isQuestionBank: true,
    isTopicPage: false,
    segments: parts.slice(1),
    matchedNode: null,
    canonicalPath: `/${clean}`
  };
}

/**
 * Pushes or replaces history state cleanly without full page reloads,
 * ensuring both pathname and hash listeners recognize it.
 */
export function navigateToQuestionBankUrl(url: string, replace = false) {
  const hashUrl = `#${url.startsWith('/') ? url : '/' + url}`;
  try {
    if (replace) {
      window.history.replaceState({ qbUrl: url }, '', url);
    } else {
      window.history.pushState({ qbUrl: url }, '', url);
    }
  } catch {
    // If pushState is restricted, hash fallback will take over
  }

  // Also sync hash so preview iframes and hash listeners pick up the navigation reliably
  try {
    if (window.location.hash !== hashUrl) {
      if (replace) {
        window.location.replace(hashUrl);
      } else {
        window.location.hash = hashUrl;
      }
    }
  } catch {
    // Safe ignore
  }

  // Dispatch popstate event so all listeners update synchronously
  window.dispatchEvent(new PopStateEvent('popstate', { state: { qbUrl: url } }));
}
