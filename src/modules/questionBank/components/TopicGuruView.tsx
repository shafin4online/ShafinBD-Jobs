import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Info,
  Search,
  ChevronRight,
  Layers,
  BookOpen,
  Shuffle,
  Heart,
  BarChart3,
  Trophy,
  Loader2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  QuestionBankSubject,
  QuestionBankTopic,
  QuestionBankSubtopic,
  NodeProgressStats,
} from '../../../types/questionBank';
import {
  BANGLA_CATEGORY_TREE,
  BANGLA_CATEGORY_BY_ID_MAP,
  BanglaCategoryNode,
} from '../data/banglaCategoryList';
import {
  resolveBanglaNodeQuestionCount,
  resolveBanglaTaxonomyTarget,
} from '../utils/banglaTaxonomyMap';
import {
  getCategoryNodeUrl,
  getTopicNodeUrl,
  navigateToQuestionBankUrl,
} from '../utils/questionBankRouter';
import { getTopics } from '../services/topicService';
import { getSubtopicsByTopic } from '../services/subtopicService';
import {
  isPgBackendActive,
  pgGetTaxonomyAll,
  type PgTaxonomyNode,
} from '../services/pgQuestionBankClient';
import { TopicNodeCard } from './TopicNodeCard';
import { TopicQuizScope } from './TopicQuizSetupView';

interface TopicGuruViewProps {
  subjects: QuestionBankSubject[];
  isLoadingSubjects: boolean;
  userId?: string | null;
  nodeStats: Record<string, NodeProgressStats>;
  favoriteCounts: Record<string, number>;
  /** Currently drilled-down subject (null = Topic Guru root hub at /question-bank/topic) */
  activeSubject: QuestionBankSubject | null;
  /** Currently drilled-down Bangla recursive node (when activeSubject is Bangla) */
  activeBanglaNode: BanglaCategoryNode | null;
  /** Currently drilled-down non-Bangla topic (for Level 3 subtopics) */
  activeTopic: QuestionBankTopic | null;
  onSelectSubject: (subject: QuestionBankSubject) => void;
  onSelectBanglaNode: (node: BanglaCategoryNode | null) => void;
  onSelectTopicDrilldown: (topic: QuestionBankTopic | null) => void;
  onOpenQuestions: (params: {
    subject: QuestionBankSubject;
    topic?: QuestionBankTopic | null;
    topicIds?: string[];
    subtopic?: QuestionBankSubtopic | null;
    title: string;
    totalCount: number;
    url: string;
  }) => void;
  onOpenScopedQuiz: (scope: TopicQuizScope, url: string) => void;
  onNavigateSection: (
    section: 'smart-search' | 'my-section' | 'favorites' | 'analytics' | 'model-tests' | 'job-solutions'
  ) => void;
  onBackToRoot: () => void;
  onManualSeed?: () => void;
  isSeeding?: boolean;
}

function isExamTrackSubject(subject: QuestionBankSubject): boolean {
  const n = subject.name.toLowerCase();
  return (
    n.includes('bank') ||
    n.includes('ব্যাংক') ||
    n.includes('ntrca') ||
    n.includes('নিবন্ধন') ||
    n.includes('প্রাইমারি') ||
    n.includes('primary') ||
    n.includes('গ্রেড') ||
    n.includes('grade') ||
    n.includes('iba') ||
    n.includes('কমন টপিক') ||
    n.includes('টেকনিক্যাল')
  );
}

function isBanglaSubjectItem(subject: QuestionBankSubject | null): boolean {
  if (!subject) return false;
  return subject.id === 'subject-bangla' || subject.name.includes('বাংলা');
}

function countDescendantNodes(node: BanglaCategoryNode): number {
  if (!node.children || node.children.length === 0) return 0;
  return node.children.reduce((acc, child) => acc + 1 + countDescendantNodes(child), 0);
}

export const TopicGuruView: React.FC<TopicGuruViewProps> = ({
  subjects,
  isLoadingSubjects,
  userId,
  nodeStats,
  favoriteCounts,
  activeSubject,
  activeBanglaNode,
  activeTopic,
  onSelectSubject,
  onSelectBanglaNode,
  onSelectTopicDrilldown,
  onOpenQuestions,
  onOpenScopedQuiz,
  onNavigateSection,
  onBackToRoot,
  onManualSeed,
  isSeeding = false,
}) => {
  const [showInfo, setShowInfo] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [trackFilter, setTrackFilter] = useState<'all' | 'core' | 'exam'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Full PostgreSQL taxonomy lookup map (covers all depths: Subject -> Branch -> Era -> Topic -> Subtopic)
  const [pgActive, setPgActive] = useState(false);
  const [pgNodesById, setPgNodesById] = useState<Record<string, PgTaxonomyNode>>({});

  // Topics & Subtopics for currently selected subject
  const [topics, setTopics] = useState<QuestionBankTopic[]>([]);
  const [loadingTopics, setLoadingTopics] = useState(false);
  const [subtopicsByTopic, setSubtopicsByTopic] = useState<Record<string, QuestionBankSubtopic[]>>({});
  const [loadingSubtopics, setLoadingSubtopics] = useState(false);

  // Hydrate full PG taxonomy once (and refresh user stats when auth state changes)
  useEffect(() => {
    let cancelled = false;
    isPgBackendActive()
      .then(async (active) => {
        if (cancelled) return;
        setPgActive(active);
        if (!active) return;
        const { nodes } = await pgGetTaxonomyAll();
        if (cancelled) return;
        const map: Record<string, PgTaxonomyNode> = {};
        for (const n of nodes) {
          map[n.id] = n;
        }
        setPgNodesById(map);
      })
      .catch((err) => {
        console.warn('PG full taxonomy hydration skipped:', err);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  // Fetch topics when drilling into a subject
  useEffect(() => {
    if (!activeSubject?.id) {
      setTopics([]);
      return;
    }
    let cancelled = false;
    setLoadingTopics(true);
    getTopics(activeSubject.id, true)
      .then((list) => {
        if (!cancelled) setTopics(list);
      })
      .finally(() => {
        if (!cancelled) setLoadingTopics(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeSubject?.id]);

  // Preload subtopics for Bangla taxonomy counts or when drilling into a topic
  useEffect(() => {
    if (!activeSubject || topics.length === 0) return;
    if (!isBanglaSubjectItem(activeSubject) && !activeTopic) return;
    let cancelled = false;

    const targetTopics = activeTopic
      ? [activeTopic].filter((t) => !subtopicsByTopic[t.id])
      : topics.filter((t) => !subtopicsByTopic[t.id]);

    if (targetTopics.length === 0) return;

    setLoadingSubtopics(true);
    Promise.all(
      targetTopics.map(async (t) => {
        try {
          const children = await getSubtopicsByTopic(t.id, true);
          return [t.id, children] as const;
        } catch {
          return [t.id, [] as QuestionBankSubtopic[]] as const;
        }
      })
    )
      .then((entries) => {
        if (cancelled) return;
        setSubtopicsByTopic((prev) => {
          const next = { ...prev };
          for (const [tid, list] of entries) next[tid] = list;
          return next;
        });
      })
      .finally(() => {
        if (!cancelled) setLoadingSubtopics(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeSubject, topics, activeTopic]);

  const handleCopyLink = (id: string, relativePath: string) => {
    const clean = relativePath.startsWith('/') ? relativePath : `/${relativePath}`;
    const fullUrl = `${window.location.origin}${clean}`;
    navigator.clipboard?.writeText(fullUrl).then(() => {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    }).catch(() => {});
  };

  // Global stats
  const totalQuestionsAll = useMemo(
    () => subjects.reduce((sum, s) => sum + (s.questionCount || 0), 0),
    [subjects]
  );

  // =========================================================================
  // VIEW A: ROOT HUB (`/question-bank/topic`) — ALL SUBJECTS & EXAM TRACKS
  // =========================================================================
  if (!activeSubject) {
    const q = searchQuery.trim().toLowerCase();
    const visibleSubjects = subjects.filter((sub) => {
      if (trackFilter === 'core' && isExamTrackSubject(sub)) return false;
      if (trackFilter === 'exam' && !isExamTrackSubject(sub)) return false;
      if (q) {
        return (
          sub.name.toLowerCase().includes(q) ||
          (sub.description || '').toLowerCase().includes(q)
        );
      }
      return true;
    });

    return (
      <div className="max-w-4xl mx-auto space-y-4 pb-14">
        {/* Top Blue/Emerald Header Banner (LiveMCQ Topic Guru style) */}
        <div className="rounded-2xl bg-gradient-to-r from-blue-700 via-indigo-700 to-emerald-700 text-white px-4 py-4 sm:px-6 sm:py-5 shadow-md">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onBackToRoot}
                className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors cursor-pointer"
                title="প্রশ্নব্যাংক হোম"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div className="flex items-center gap-2">
                <h1 className="text-lg sm:text-xl font-black tracking-tight">টপিক গুরু</h1>
                <button
                  type="button"
                  onClick={() => setShowInfo((prev) => !prev)}
                  className="p-1 rounded-full hover:bg-white/20 transition-colors cursor-pointer"
                  title="টপিক গুরু সম্পর্কে তথ্য"
                >
                  <Info className="w-4 h-4 text-blue-100" />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigateSection('smart-search')}
                className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Smart Search</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateSection('my-section')}
                className="px-3 py-1.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>My Section</span>
              </button>
            </div>
          </div>

          {showInfo && (
            <div className="mt-3 p-3.5 rounded-xl bg-white/15 backdrop-blur-xs border border-white/20 text-xs sm:text-sm text-blue-50 flex items-start justify-between gap-3">
              <p className="leading-relaxed">
                <strong>টপিক গুরু</strong>-তে বিসিএস, ব্যাংক ও সকল সরকারি চাকরির সিলেবাস ছোট ছোট টপিক ও সাবটপিকে সাজানো আছে। প্রতিটি টপিক পড়ে <strong>Mark as read</strong> করুন এবং পড়া শেষে ওই টপিকের <strong>Random Quiz</strong> দিয়ে প্রস্তুতি যাচাই করুন।
              </p>
              <button
                type="button"
                onClick={() => setShowInfo(false)}
                className="p-1 rounded-lg hover:bg-white/20 shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Global Counter + Quick Access Strip */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
          <div className="text-xs sm:text-sm text-slate-700 leading-relaxed">
            <div>
              মোট প্রশ্ন:{' '}
              <span className="font-extrabold text-slate-950">
                {totalQuestionsAll.toLocaleString('en-US')}টি
              </span>
              । টপিক যুক্ত করা হয়েছে:{' '}
              <span className="font-extrabold text-emerald-700">
                {totalQuestionsAll.toLocaleString('en-US')}টি
              </span>
            </div>
            <div className="text-xs text-slate-500">
              নতুন প্রশ্ন ও টপিক যুক্ত করার কাজ চলমান রয়েছে।
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onNavigateSection('favorites')}
              className="px-3 py-1.5 rounded-xl bg-white hover:bg-rose-50 border border-slate-200 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Heart className="w-3.5 h-3.5 text-rose-500" /> Favorite
            </button>
            <button
              type="button"
              onClick={() => onNavigateSection('analytics')}
              className="px-3 py-1.5 rounded-xl bg-white hover:bg-emerald-50 border border-slate-200 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <BarChart3 className="w-3.5 h-3.5 text-emerald-600" /> Analytics
            </button>
            <button
              type="button"
              onClick={() => onNavigateSection('model-tests')}
              className="px-3 py-1.5 rounded-xl bg-white hover:bg-amber-50 border border-slate-200 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trophy className="w-3.5 h-3.5 text-amber-600" /> Model Test
            </button>
            <button
              type="button"
              onClick={() => onNavigateSection('job-solutions')}
              className="px-3 py-1.5 rounded-xl bg-white hover:bg-indigo-50 border border-slate-200 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-indigo-600" /> Job Solutions
            </button>
          </div>
        </div>

        {/* Search & Track Filter Bar (Competitive Advantage over LiveMCQ!) */}
        <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 shadow-2xs flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <label className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="বিষয় বা টপিক খুঁজুন... (যেমন: বাংলা, English, Bank, সাধারণ বিজ্ঞান)"
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm outline-none focus:border-blue-500 focus:bg-white"
            />
          </label>
          <div className="inline-flex p-1 bg-slate-100 rounded-xl border border-slate-200 text-xs font-bold shrink-0">
            {(
              [
                { id: 'all', label: 'সবগুলো' },
                { id: 'core', label: 'বিষয়ভিত্তিক' },
                { id: 'exam', label: 'চাকরি ও ব্যাংক' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTrackFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  trackFilter === tab.id
                    ? 'bg-white text-blue-700 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Subject / Track Cards List */}
        {isLoadingSubjects ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-48 bg-white rounded-2xl border border-slate-200 animate-pulse" />
            ))}
          </div>
        ) : visibleSubjects.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
            <Layers className="w-10 h-10 text-slate-300 mx-auto" />
            <h3 className="text-base font-extrabold text-slate-800">কোনো বিষয় পাওয়া যায়নি</h3>
            {subjects.length === 0 && onManualSeed && (
              <button
                type="button"
                disabled={isSeeding}
                onClick={onManualSeed}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
              >
                {isSeeding ? 'ডেমো ডেটা লোড হচ্ছে…' : 'প্রাথমিক প্রশ্নব্যাংক লোড করুন'}
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3.5">
            {visibleSubjects.map((sub, idx) => {
              const pgSub = pgNodesById[sub.id];
              const stats = nodeStats[sub.id];
              const readCount = Math.max(pgSub?.userStats?.readCount || 0, stats?.viewedCount || 0);
              const favCount = Math.max(
                pgSub?.userStats?.favoriteCount || 0,
                favoriteCounts[sub.id] || stats?.favoriteCount || 0
              );
              const accuracy =
                pgSub?.userStats?.accuracy ??
                (stats && stats.answeredCount > 0
                  ? Math.round((stats.correctCount / stats.answeredCount) * 100)
                  : null);
              const isBangla = isBanglaSubjectItem(sub);
              const subtopicCount = isBangla
                ? pgSub?.subtopicCount || countDescendantNodes(BANGLA_CATEGORY_TREE)
                : pgSub?.subtopicCount || sub.topicCount || 0;
              const liveQuestionCount = pgSub ? pgSub.questionCount : sub.questionCount;
              const subSlug = isBangla ? 'bangla' : sub.slug || sub.id;
              const subUrl = getTopicNodeUrl(subSlug);

              return (
                <TopicNodeCard
                  key={sub.id}
                  index={idx}
                  title={sub.name}
                  subtitle={sub.description}
                  questionCount={liveQuestionCount}
                  subtopicCount={subtopicCount}
                  readCount={readCount}
                  favoriteCount={favCount}
                  accuracyPercent={accuracy}
                  copied={copiedId === sub.id}
                  onCopyUrl={() => handleCopyLink(sub.id, subUrl)}
                  onAllQuestions={() =>
                    onOpenQuestions({
                      subject: sub,
                      title: `${sub.name} — সকল প্রশ্ন`,
                      totalCount: liveQuestionCount,
                      url: getTopicNodeUrl(subSlug, null, null, 'questions'),
                    })
                  }
                  onAllSubtopics={
                    subtopicCount > 0
                      ? () => {
                          onSelectSubject(sub);
                          if (isBangla) {
                            onSelectBanglaNode(BANGLA_CATEGORY_TREE);
                            navigateToQuestionBankUrl('/question-bank/topic/bangla');
                          } else {
                            onSelectTopicDrilldown(null);
                            navigateToQuestionBankUrl(subUrl);
                          }
                        }
                      : undefined
                  }
                  onRandomQuiz={() =>
                    onOpenScopedQuiz(
                      {
                        title: sub.name,
                        subjectId: sub.id,
                        subjectName: sub.name,
                        totalQuestions: liveQuestionCount,
                      },
                      getTopicNodeUrl(subSlug, null, null, 'quiz')
                    )
                  }
                />
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // VIEW B: BANGLA RECURSIVE MULTI-LEVEL DRILL-DOWN (`/question-bank/topic/bangla/...`)
  // =========================================================================
  if (isBanglaSubjectItem(activeSubject)) {
    const currentNode = activeBanglaNode || BANGLA_CATEGORY_TREE;
    const isDrilledDown = currentNode.id !== 'bangla';
    const hasChildren = Boolean(currentNode.children && currentNode.children.length > 0);
    const items = hasChildren ? currentNode.children! : [currentNode];

    const filteredItems = searchQuery.trim()
      ? items.filter((n) => n.name.toLowerCase().includes(searchQuery.trim().toLowerCase()))
      : items;

    const getPgNodeForBangla = (node: BanglaCategoryNode): PgTaxonomyNode | undefined => {
      if (node.id === 'bangla') return pgNodesById['subject-bangla'];
      return pgNodesById[node.id];
    };

    const getBanglaNodeQuestionCount = (node: BanglaCategoryNode): number | null => {
      const pgNode = getPgNodeForBangla(node);
      if (pgNode) return pgNode.questionCount;
      if (node.id === 'bangla') return activeSubject.questionCount;
      if (pgActive) return null;
      return resolveBanglaNodeQuestionCount(node, activeSubject.questionCount, topics, subtopicsByTopic);
    };

    const getBanglaNodeReadAndFav = (node: BanglaCategoryNode) => {
      const pgNode = getPgNodeForBangla(node);
      if (pgNode) {
        return {
          read: Math.max(pgNode.userStats?.readCount || 0, nodeStats[pgNode.id]?.viewedCount || 0),
          fav: Math.max(pgNode.userStats?.favoriteCount || 0, favoriteCounts[pgNode.id] || 0),
          accuracy: pgNode.userStats?.accuracy ?? null,
        };
      }
      const target = resolveBanglaTaxonomyTarget(node);
      if (target?.subtopicId) {
        return {
          read: nodeStats[target.subtopicId]?.viewedCount || 0,
          fav: favoriteCounts[target.subtopicId] || 0,
          accuracy: null,
        };
      }
      if (target?.topicId) {
        return {
          read: nodeStats[target.topicId]?.viewedCount || 0,
          fav: favoriteCounts[target.topicId] || 0,
          accuracy: null,
        };
      }
      if (target?.topicIds) {
        const read = target.topicIds.reduce((s, id) => s + (nodeStats[id]?.viewedCount || 0), 0);
        const fav = target.topicIds.reduce((s, id) => s + (favoriteCounts[id] || 0), 0);
        return { read, fav, accuracy: null };
      }
      return {
        read: nodeStats[activeSubject.id]?.viewedCount || 0,
        fav: favoriteCounts[activeSubject.id] || 0,
        accuracy: null,
      };
    };

    const openQuestionsForBanglaNode = (node: BanglaCategoryNode) => {
      const pgNode = getPgNodeForBangla(node);
      const qCount = getBanglaNodeQuestionCount(node) || 0;
      const nodeUrl = `${getCategoryNodeUrl(node)}/questions`;

      if (node.id === 'bangla') {
        onOpenQuestions({
          subject: activeSubject,
          title: `${activeSubject.name} — সকল প্রশ্ন`,
          totalCount: pgNode?.questionCount ?? activeSubject.questionCount,
          url: nodeUrl,
        });
        return;
      }

      // When PostgreSQL backend is active, pass the exact PG taxonomy node ID directly
      // instead of remapping to legacy Firestore IDs.
      if (pgActive || pgNode) {
        const directTopic: QuestionBankTopic = {
          id: node.id,
          subjectId: activeSubject.id,
          name: node.name,
          slug: node.slug,
          questionCount: qCount,
          subtopicCount: pgNode?.subtopicCount ?? countDescendantNodes(node),
          sortOrder: node.sortOrder,
          isActive: true,
          createdAt: null as any,
          updatedAt: null as any,
        };
        onOpenQuestions({
          subject: activeSubject,
          topic: directTopic,
          title: node.name,
          totalCount: qCount,
          url: nodeUrl,
        });
        return;
      }

      const target = resolveBanglaTaxonomyTarget(node);
      if (target?.topicIds && target.topicIds.length > 0) {
        onOpenQuestions({
          subject: activeSubject,
          topicIds: target.topicIds,
          title: node.name,
          totalCount: qCount,
          url: nodeUrl,
        });
        return;
      }
      const matchedTopic = topics.find((t) => t.id === target?.topicId);
      const topicObj: QuestionBankTopic = matchedTopic || {
        id: target?.topicId || node.id,
        subjectId: activeSubject.id,
        name: node.name,
        slug: node.slug,
        questionCount: qCount,
        subtopicCount: node.children?.length || 0,
        sortOrder: node.sortOrder,
        isActive: true,
        createdAt: null as any,
        updatedAt: null as any,
      };
      if (target?.subtopicId) {
        const matchedSub = subtopicsByTopic[topicObj.id]?.find((s) => s.id === target.subtopicId);
        const subObj: QuestionBankSubtopic = matchedSub || {
          id: target.subtopicId,
          subjectId: activeSubject.id,
          topicId: topicObj.id,
          name: node.name,
          slug: node.slug,
          questionCount: qCount,
          sortOrder: node.sortOrder,
          isActive: true,
          createdAt: null as any,
          updatedAt: null as any,
        };
        onOpenQuestions({
          subject: activeSubject,
          topic: topicObj,
          subtopic: subObj,
          title: node.name,
          totalCount: qCount,
          url: nodeUrl,
        });
        return;
      }
      onOpenQuestions({
        subject: activeSubject,
        topic: topicObj,
        title: node.name,
        totalCount: qCount,
        url: nodeUrl,
      });
    };

    const openQuizForBanglaNode = (node: BanglaCategoryNode) => {
      const pgNode = getPgNodeForBangla(node);
      const qCount = getBanglaNodeQuestionCount(node);
      const quizUrl = `${getCategoryNodeUrl(node)}/quiz`;

      if (pgActive || pgNode) {
        onOpenScopedQuiz(
          {
            title: node.name,
            subjectId: activeSubject.id,
            subjectName: activeSubject.name,
            topicId: node.id === 'bangla' ? undefined : node.id,
            topicName: node.id === 'bangla' ? undefined : node.name,
            subtopicId: null,
            totalQuestions: qCount,
          },
          quizUrl
        );
        return;
      }

      const target = resolveBanglaTaxonomyTarget(node);
      onOpenScopedQuiz(
        {
          title: node.name,
          subjectId: activeSubject.id,
          subjectName: activeSubject.name,
          topicId: target?.topicId,
          topicIds: target?.topicIds,
          topicName: target?.topicId ? node.name : undefined,
          subtopicId: target?.subtopicId ?? null,
          subtopicName: target?.subtopicId ? node.name : undefined,
          totalQuestions: qCount,
        },
        quizUrl
      );
    };

    const handleBanglaBack = () => {
      if (isDrilledDown && currentNode.parentId) {
        const parent = BANGLA_CATEGORY_BY_ID_MAP[currentNode.parentId];
        if (parent) {
          onSelectBanglaNode(parent);
          navigateToQuestionBankUrl(getCategoryNodeUrl(parent));
          return;
        }
      }
      onSelectBanglaNode(null);
      onBackToRoot();
    };

    return (
      <div className="max-w-4xl mx-auto space-y-4 pb-14">
        {/* Header */}
        <div className="rounded-2xl bg-gradient-to-r from-blue-700 via-indigo-700 to-emerald-700 text-white p-4 sm:p-5 shadow-md space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={handleBanglaBack}
                className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-wider text-blue-100">
                  সাবটপিক
                </div>
                <h1 className="text-lg sm:text-xl font-black truncate">{currentNode.name}</h1>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => openQuestionsForBanglaNode(currentNode)}
                className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">All Questions</span>
              </button>
              <button
                type="button"
                onClick={() => openQuizForBanglaNode(currentNode)}
                className="px-3 py-1.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>Random Quiz</span>
              </button>
            </div>
          </div>

          {/* Breadcrumb */}
          <div className="flex items-center gap-1.5 text-xs text-blue-100 overflow-x-auto whitespace-nowrap">
            <button
              type="button"
              onClick={onBackToRoot}
              className="hover:text-white font-semibold cursor-pointer"
            >
              টপিক গুরু
            </button>
            {currentNode.path.map((seg, i) => (
              <React.Fragment key={i}>
                <ChevronRight className="w-3.5 h-3.5 opacity-70 shrink-0" />
                <span className={i === currentNode.path.length - 1 ? 'font-extrabold text-white' : ''}>
                  {seg}
                </span>
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* Search inside subtopics */}
        <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-2xs">
          <label className="relative block">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="এই অধ্যায়ের সাবটপিক খুঁজুন..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm outline-none focus:border-blue-500 focus:bg-white"
            />
          </label>
        </div>

        {loadingTopics ? (
          <div className="py-12 text-center text-slate-500 text-sm">
            <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-blue-600" />
            সাবটপিক লোড হচ্ছে…
          </div>
        ) : (
          <div className="space-y-3.5">
            {filteredItems.map((node, idx) => {
              const qCount = getBanglaNodeQuestionCount(node);
              const pgNode = getPgNodeForBangla(node);
              const subCount = pgNode ? pgNode.subtopicCount : countDescendantNodes(node);
              const { read, fav, accuracy } = getBanglaNodeReadAndFav(node);
              const nodeUrl = getCategoryNodeUrl(node);

              return (
                <TopicNodeCard
                  key={node.id}
                  index={idx}
                  title={node.name}
                  subtitle={node.description}
                  questionCount={qCount}
                  subtopicCount={subCount}
                  readCount={read}
                  favoriteCount={fav}
                  accuracyPercent={accuracy}
                  copied={copiedId === node.id}
                  onCopyUrl={() => handleCopyLink(node.id, nodeUrl)}
                  onAllQuestions={() => openQuestionsForBanglaNode(node)}
                  onAllSubtopics={
                    subCount > 0
                      ? () => {
                          setSearchQuery('');
                          onSelectBanglaNode(node);
                          navigateToQuestionBankUrl(nodeUrl);
                        }
                      : undefined
                  }
                  onRandomQuiz={() => openQuizForBanglaNode(node)}
                />
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // VIEW C: ALL OTHER FIRESTORE SUBJECTS (Level 2 Topics -> Level 3 Subtopics)
  // =========================================================================
  const subSlug = activeSubject.slug || activeSubject.id;
  const subtopicsForActive = activeTopic ? subtopicsByTopic[activeTopic.id] || [] : [];

  const filteredTopics = searchQuery.trim()
    ? topics.filter((t) => t.name.toLowerCase().includes(searchQuery.trim().toLowerCase()))
    : topics;

  const filteredSubtopics = searchQuery.trim()
    ? subtopicsForActive.filter((s) => s.name.toLowerCase().includes(searchQuery.trim().toLowerCase()))
    : subtopicsForActive;

  return (
    <div className="max-w-4xl mx-auto space-y-4 pb-14">
      {/* Header */}
      <div className="rounded-2xl bg-gradient-to-r from-blue-700 via-indigo-700 to-emerald-700 text-white p-4 sm:p-5 shadow-md space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (activeTopic) {
                  onSelectTopicDrilldown(null);
                  navigateToQuestionBankUrl(getTopicNodeUrl(subSlug));
                } else {
                  onBackToRoot();
                }
              }}
              className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-blue-100">
                সাবটপিক
              </div>
              <h1 className="text-lg sm:text-xl font-black truncate">
                {activeTopic ? activeTopic.name : activeSubject.name}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                onOpenQuestions({
                  subject: activeSubject,
                  topic: activeTopic || null,
                  title: activeTopic ? activeTopic.name : `${activeSubject.name} — সকল প্রশ্ন`,
                  totalCount: activeTopic ? activeTopic.questionCount : activeSubject.questionCount,
                  url: getTopicNodeUrl(subSlug, activeTopic ? activeTopic.slug || activeTopic.id : null, null, 'questions'),
                })
              }
              className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">All Questions</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onOpenScopedQuiz(
                  {
                    title: activeTopic ? activeTopic.name : activeSubject.name,
                    subjectId: activeSubject.id,
                    subjectName: activeSubject.name,
                    topicId: activeTopic?.id,
                    topicName: activeTopic?.name,
                    totalQuestions: activeTopic ? activeTopic.questionCount : activeSubject.questionCount,
                  },
                  getTopicNodeUrl(subSlug, activeTopic ? activeTopic.slug || activeTopic.id : null, null, 'quiz')
                )
              }
              className="px-3 py-1.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>Random Quiz</span>
            </button>
          </div>
        </div>

        {/* Breadcrumb */}
        <div className="flex items-center gap-1.5 text-xs text-blue-100 overflow-x-auto whitespace-nowrap">
          <button type="button" onClick={onBackToRoot} className="hover:text-white font-semibold cursor-pointer">
            টপিক গুরু
          </button>
          <ChevronRight className="w-3.5 h-3.5 opacity-70 shrink-0" />
          <button
            type="button"
            onClick={() => {
              onSelectTopicDrilldown(null);
              navigateToQuestionBankUrl(getTopicNodeUrl(subSlug));
            }}
            className={!activeTopic ? 'font-extrabold text-white' : 'hover:text-white cursor-pointer'}
          >
            {activeSubject.name}
          </button>
          {activeTopic && (
            <>
              <ChevronRight className="w-3.5 h-3.5 opacity-70 shrink-0" />
              <span className="font-extrabold text-white">{activeTopic.name}</span>
            </>
          )}
        </div>
      </div>

      {/* Search */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-2xs">
        <label className="relative block">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={activeTopic ? 'সাবটপিক খুঁজুন...' : 'টপিক খুঁজুন...'}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm outline-none focus:border-blue-500 focus:bg-white"
          />
        </label>
      </div>

      {/* Level 3: Subtopics list */}
      {activeTopic ? (
        loadingSubtopics ? (
          <div className="py-12 text-center text-slate-500 text-sm">
            <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-blue-600" />
            সাবটপিক লোড হচ্ছে…
          </div>
        ) : filteredSubtopics.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-500 text-sm">
            এই টপিকে কোনো সাবটপিক নেই। উপরের <strong>All Questions</strong> বা <strong>Random Quiz</strong> দিয়ে শুরু করুন।
          </div>
        ) : (
          <div className="space-y-3.5">
            {filteredSubtopics.map((st, idx) => {
              const pgSt = pgNodesById[st.id];
              const stStats = nodeStats[st.id];
              const stUrl = getTopicNodeUrl(subSlug, activeTopic.slug || activeTopic.id, st.slug || st.id);
              return (
                <TopicNodeCard
                  key={st.id}
                  index={idx}
                  title={st.name}
                  subtitle={st.description}
                  questionCount={pgSt ? pgSt.questionCount : st.questionCount}
                  subtopicCount={0}
                  readCount={Math.max(pgSt?.userStats?.readCount || 0, stStats?.viewedCount || 0)}
                  favoriteCount={Math.max(pgSt?.userStats?.favoriteCount || 0, favoriteCounts[st.id] || 0)}
                  accuracyPercent={pgSt?.userStats?.accuracy ?? null}
                  copied={copiedId === st.id}
                  onCopyUrl={() => handleCopyLink(st.id, stUrl)}
                  onAllQuestions={() =>
                    onOpenQuestions({
                      subject: activeSubject,
                      topic: activeTopic,
                      subtopic: st,
                      title: st.name,
                      totalCount: st.questionCount,
                      url: `${stUrl}/questions`,
                    })
                  }
                  onRandomQuiz={() =>
                    onOpenScopedQuiz(
                      {
                        title: st.name,
                        subjectId: activeSubject.id,
                        subjectName: activeSubject.name,
                        topicId: activeTopic.id,
                        topicName: activeTopic.name,
                        subtopicId: st.id,
                        subtopicName: st.name,
                        totalQuestions: st.questionCount,
                      },
                      `${stUrl}/quiz`
                    )
                  }
                />
              );
            })}
          </div>
        )
      ) : loadingTopics ? (
        <div className="py-12 text-center text-slate-500 text-sm">
          <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-blue-600" />
          টপিক লোড হচ্ছে…
        </div>
      ) : filteredTopics.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-500 text-sm">
          এই বিষয়ে কোনো টপিক পাওয়া যায়নি।
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredTopics.map((t, idx) => {
            const pgT = pgNodesById[t.id];
            const tStats = nodeStats[t.id];
            const tUrl = getTopicNodeUrl(subSlug, t.slug || t.id);
            return (
              <TopicNodeCard
                key={t.id}
                index={idx}
                title={t.name}
                subtitle={t.description}
                questionCount={pgT ? pgT.questionCount : t.questionCount}
                subtopicCount={pgT ? pgT.subtopicCount : t.subtopicCount}
                readCount={Math.max(pgT?.userStats?.readCount || 0, tStats?.viewedCount || 0)}
                favoriteCount={Math.max(pgT?.userStats?.favoriteCount || 0, favoriteCounts[t.id] || 0)}
                accuracyPercent={pgT?.userStats?.accuracy ?? null}
                copied={copiedId === t.id}
                onCopyUrl={() => handleCopyLink(t.id, tUrl)}
                onAllQuestions={() =>
                  onOpenQuestions({
                    subject: activeSubject,
                    topic: t,
                    title: t.name,
                    totalCount: t.questionCount,
                    url: `${tUrl}/questions`,
                  })
                }
                onAllSubtopics={
                  t.subtopicCount > 0
                    ? () => {
                        setSearchQuery('');
                        onSelectTopicDrilldown(t);
                        navigateToQuestionBankUrl(tUrl);
                      }
                    : undefined
                }
                onRandomQuiz={() =>
                  onOpenScopedQuiz(
                    {
                      title: t.name,
                      subjectId: activeSubject.id,
                      subjectName: activeSubject.name,
                      topicId: t.id,
                      topicName: t.name,
                      totalQuestions: t.questionCount,
                    },
                    `${tUrl}/quiz`
                  )
                }
              />
            );
          })}
        </div>
      )}
    </div>
  );
};
