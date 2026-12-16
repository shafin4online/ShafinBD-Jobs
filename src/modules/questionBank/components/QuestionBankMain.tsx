import React, { useState, useEffect, useCallback } from 'react';
import { BarChart3 } from 'lucide-react';
import {
  QuestionBankSubject,
  QuestionBankTopic,
  QuestionBankSubtopic,
  QuestionBankQuestion,
  NodeProgressStats,
  QuizAttempt,
  QuizConfigOptions,
  QuizQuestionSnapshot,
  QuestionSortOrder,
} from '../../../types/questionBank';
import { LiveModelTest } from '../../../types/modelTest';
import { getSubjects } from '../services/subjectService';
import { getQuestions, type QuestionQueryParams } from '../services/questionService';
import { getAllUserNodeStats } from '../services/progressService';
import { getUserFavoriteCountsByNode } from '../services/favoriteService';
import {
  getModelTestById,
  getModelTestQuestions,
  getModelTests,
} from '../services/modelTestService';
import { seedInitialQuestionBankIfEmpty } from '../services/seedService';
import {
  BANGLA_CATEGORY_TREE,
  BanglaCategoryNode,
} from '../data/banglaCategoryList';
import { mergeSubjectsWithTopicGuruCatalog } from '../data/topicGuruCatalog';
import {
  canonicalizeQuestionBankUrl,
  parseQuestionBankUrl,
  navigateToQuestionBankUrl,
  normalizeSlug,
} from '../utils/questionBankRouter';
import { TopicGuruView } from './TopicGuruView';
import { QuestionReaderListView } from './QuestionReaderListView';
import { TopicQuizSetupView, type TopicQuizScope } from './TopicQuizSetupView';
import { SmartSearchView } from './SmartSearchView';
import { MySectionView } from './MySectionView';
import { FavoritesView } from './FavoritesView';
import { QuizConfigModal } from './QuizConfigModal';
import { QuizPlayerView } from './QuizPlayerView';
import { QuizHistoryModal } from './QuizHistoryModal';
import { StudentAnalyticsDashboard } from './StudentAnalyticsDashboard';
import { ModelTestListView } from './ModelTestListView';
import { LiveModelTestPlayer } from './LiveModelTestPlayer';
import { ModelTestLeaderboardView } from './ModelTestLeaderboardView';

const JobSolutionsArchiveView = React.lazy(() =>
  import('./JobSolutionsArchiveView').then((module) => ({
    default: module.JobSolutionsArchiveView,
  }))
);

interface QuestionBankMainProps {
  userId?: string | null;
  onOpenAuthModal?: () => void;
}

type ActiveQBView =
  | 'topicGuru'
  | 'reader'
  | 'quizSetup'
  | 'quiz'
  | 'smartSearch'
  | 'mySection'
  | 'favorites'
  | 'analytics'
  | 'modelTests'
  | 'modelTestPlayer'
  | 'modelTestLeaderboard'
  | 'jobSolutions';

const PAGE_SIZE = 50;

export const QuestionBankMain: React.FC<QuestionBankMainProps> = ({
  userId,
  onOpenAuthModal,
}) => {
  const [currentView, setCurrentView] = useState<ActiveQBView>('topicGuru');

  // Topic Guru Navigation State
  const [subjects, setSubjects] = useState<QuestionBankSubject[]>([]);
  const [isLoadingSubjects, setIsLoadingSubjects] = useState(true);
  const [activeSubject, setActiveSubject] = useState<QuestionBankSubject | null>(null);
  const [activeBanglaNode, setActiveBanglaNode] = useState<BanglaCategoryNode | null>(null);
  const [activeTopic, setActiveTopic] = useState<QuestionBankTopic | null>(null);

  // User real progress & favorite counts
  const [nodeStats, setNodeStats] = useState<Record<string, NodeProgressStats>>({});
  const [favoriteCounts, setFavoriteCounts] = useState<Record<string, number>>({});

  // Reader (50/page) State
  const [readerQuestions, setReaderQuestions] = useState<QuestionBankQuestion[]>([]);
  const [readerTitle, setReaderTitle] = useState('');
  const [readerQuery, setReaderQuery] = useState<QuestionQueryParams | null>(null);
  const [readerPage, setReaderPage] = useState(1);
  const [readerSort, setReaderSort] = useState<QuestionSortOrder>('serial_desc');
  const [readerTotalCount, setReaderTotalCount] = useState(0);
  const [isLoadingQuestions, setIsLoadingQuestions] = useState(false);
  const [readerSubject, setReaderSubject] = useState<QuestionBankSubject | null>(null);
  const [readerTopic, setReaderTopic] = useState<QuestionBankTopic | null>(null);
  const [readerQuizScope, setReaderQuizScope] = useState<TopicQuizScope | null>(null);

  // Topic Quiz Setup & Active Quiz State
  const [pendingQuizScope, setPendingQuizScope] = useState<TopicQuizScope | null>(null);
  const [isQuizConfigOpen, setIsQuizConfigOpen] = useState(false);
  const [isQuizHistoryOpen, setIsQuizHistoryOpen] = useState(false);
  const [quizPreselectedSubject, setQuizPreselectedSubject] = useState<QuestionBankSubject | null>(null);
  const [quizPreselectedTopic, setQuizPreselectedTopic] = useState<QuestionBankTopic | null>(null);
  const [activeQuizAttempt, setActiveQuizAttempt] = useState<QuizAttempt | null>(null);
  const [activeQuizQuestions, setActiveQuizQuestions] = useState<QuizQuestionSnapshot[]>([]);
  const [activeQuizConfig, setActiveQuizConfig] = useState<QuizConfigOptions | null>(null);

  // Model Tests State
  const [modelTests, setModelTests] = useState<LiveModelTest[]>([]);
  const [selectedModelTest, setSelectedModelTest] = useState<LiveModelTest | null>(null);
  const [isSeeding, setIsSeeding] = useState(false);

  const createFallbackBanglaSubject = (): QuestionBankSubject => ({
    id: 'subject-bangla',
    name: 'বাংলা ভাষা ও সাহিত্য',
    slug: 'bangla',
    description: 'বিসিএস, ব্যাংক, প্রাথমিক শিক্ষক ও সরকারি চাকরির জন্য সম্পূর্ণ বাংলা সাহিত্য ও ব্যাকরণ।',
    questionCount: 0,
    topicCount: 15,
    sortOrder: 1,
    isActive: true,
    createdAt: null as any,
    updatedAt: null as any,
  });

  const loadUserStats = useCallback(async () => {
    if (!userId) {
      setNodeStats({});
      setFavoriteCounts({});
      return;
    }
    const [stats, favs] = await Promise.all([
      getAllUserNodeStats(userId),
      getUserFavoriteCountsByNode(userId),
    ]);
    setNodeStats(stats);
    setFavoriteCounts(favs);
  }, [userId]);

  const loadSubjects = useCallback(async () => {
    setIsLoadingSubjects(true);
    try {
      const subs = await getSubjects(true);
      setSubjects(mergeSubjectsWithTopicGuruCatalog(subs));
    } catch (err) {
      console.warn('Notice loading question bank subjects:', err);
      setSubjects(mergeSubjectsWithTopicGuruCatalog([]));
    } finally {
      setIsLoadingSubjects(false);
    }
  }, []);

  const loadModelTests = useCallback(async () => {
    try {
      const list = await getModelTests();
      setModelTests(list);
    } catch (err) {
      console.warn('Notice loading model tests:', err);
    }
  }, []);

  useEffect(() => {
    loadSubjects();
    loadModelTests();
  }, [loadSubjects, loadModelTests]);

  useEffect(() => {
    loadUserStats();
  }, [loadUserStats]);

  // Helper to fetch a specific 50-question page for Reader View
  const fetchReaderPage = useCallback(
    async (baseQuery: QuestionQueryParams, targetPage: number, targetSort?: QuestionSortOrder) => {
      const effectiveSort = targetSort ?? readerSort;
      setIsLoadingQuestions(true);
      setReaderPage(targetPage);
      if (targetSort) setReaderSort(targetSort);
      try {
        const res = await getQuestions({
          ...baseQuery,
          sort: effectiveSort,
          page: targetPage,
          limitCount: PAGE_SIZE,
          onlyActive: true,
          includeTotal: true,
        });
        setReaderQuestions(res.questions);
        if (typeof res.totalCount === 'number') {
          setReaderTotalCount(res.totalCount);
        }
      } catch (err) {
        console.warn('Could not load questions page:', err);
        setReaderQuestions([]);
      } finally {
        setIsLoadingQuestions(false);
      }
    },
    [readerSort]
  );

  // Sync component view from clean URL pathname (and strip legacy #/question-bank/... hashes)
  useEffect(() => {
    const syncFromUrl = () => {
      canonicalizeQuestionBankUrl();
      const parsed = parseQuestionBankUrl();
      if (!parsed.isQuestionBank) return;

      // Normalize bare `/question-bank` to `/question-bank/topic` or show Topic Guru Hub cleanly
      if (parsed.section === 'hub' || (parsed.section === 'topic' && parsed.segments.length === 0)) {
        setActiveSubject(null);
        setActiveBanglaNode(null);
        setActiveTopic(null);
        setCurrentView('topicGuru');
        if (parsed.canonicalPath === '/question-bank') {
          navigateToQuestionBankUrl('/question-bank/topic', true);
        }
        return;
      }

      if (parsed.section === 'smart-search') {
        setCurrentView('smartSearch');
        return;
      }
      if (parsed.section === 'my-section') {
        setCurrentView('mySection');
        return;
      }
      if (parsed.section === 'favorites') {
        setCurrentView('favorites');
        return;
      }
      if (parsed.section === 'analytics') {
        setCurrentView('analytics');
        return;
      }
      if (parsed.section === 'model-tests') {
        setCurrentView('modelTests');
        return;
      }
      if (parsed.section === 'job-solutions') {
        setCurrentView('jobSolutions');
        return;
      }

      // Topic Guru nested path: `/question-bank/topic/<subjectSlug>/...`
      if (parsed.section === 'topic' && parsed.segments.length > 0) {
        const firstSeg = normalizeSlug(parsed.segments[0]);
        if (parsed.matchedNode) {
          const banglaSub =
            subjects.find((s) => s.id === 'subject-bangla' || s.name.includes('বাংলা')) ||
            createFallbackBanglaSubject();
          setActiveSubject(banglaSub);
          setActiveBanglaNode(parsed.matchedNode);
          setActiveTopic(null);
          if (parsed.topicAction === 'browse') {
            setCurrentView('topicGuru');
          }
          return;
        }

        const matchedSubject = subjects.find(
          (s) =>
            normalizeSlug(s.slug || '') === firstSeg ||
            normalizeSlug(s.id) === firstSeg
        );
        if (matchedSubject) {
          setActiveSubject(matchedSubject);
          setActiveBanglaNode(null);
          if (parsed.topicAction === 'browse') {
            setCurrentView('topicGuru');
          }
        }
      }
    };

    syncFromUrl();
    window.addEventListener('popstate', syncFromUrl);
    return () => {
      window.removeEventListener('popstate', syncFromUrl);
    };
  }, [subjects]);

  // Keep activeSubject hydrated once Firestore subjects load
  useEffect(() => {
    if (subjects.length === 0 || !activeSubject) return;
    const matched = subjects.find(
      (s) =>
        s.id === activeSubject.id ||
        (activeSubject.id === 'subject-bangla' && s.name.includes('বাংলা'))
    );
    if (matched && matched !== activeSubject) {
      setActiveSubject(matched);
    }
  }, [subjects, activeSubject]);

  const handleOpenQuestions = (params: {
    subject: QuestionBankSubject;
    topic?: QuestionBankTopic | null;
    topicIds?: string[];
    subtopic?: QuestionBankSubtopic | null;
    title: string;
    totalCount: number;
    url: string;
  }) => {
    const query: QuestionQueryParams = {
      subjectId: params.subject.id,
      ...(params.topic ? { topicId: params.topic.id } : {}),
      ...(params.topicIds && params.topicIds.length > 0 ? { topicIds: params.topicIds } : {}),
      ...(params.subtopic ? { subtopicId: params.subtopic.id } : {}),
    };
    setReaderSubject(params.subject);
    setReaderTopic(params.topic || null);
    setReaderTitle(params.title);
    setReaderTotalCount(params.totalCount);
    setReaderQuery(query);
    setReaderQuizScope({
      title: params.title,
      subjectId: params.subject.id,
      subjectName: params.subject.name,
      topicId: params.topic?.id,
      topicIds: params.topicIds,
      topicName: params.topic?.name,
      subtopicId: params.subtopic?.id ?? null,
      subtopicName: params.subtopic?.name,
      totalQuestions: params.totalCount,
    });
    setCurrentView('reader');
    navigateToQuestionBankUrl(params.url);
    void fetchReaderPage(query, 1);
  };

  const handleOpenScopedQuiz = (scope: TopicQuizScope, url: string) => {
    setPendingQuizScope(scope);
    setCurrentView('quizSetup');
    navigateToQuestionBankUrl(url);
  };

  const handleStartQuiz = (
    attempt: QuizAttempt,
    questionsList: QuestionBankQuestion[],
    config: QuizConfigOptions
  ) => {
    setActiveQuizAttempt(attempt);
    const snapshots: QuizQuestionSnapshot[] =
      attempt.questionsSnapshot && attempt.questionsSnapshot.length > 0
        ? attempt.questionsSnapshot
        : questionsList.map((q) => ({
            id: q.id,
            question: q.question,
            options: q.options,
            correctAnswer: (attempt.status === 'completed' ? q.correctAnswer : '') as any,
            explanation: attempt.status === 'completed' ? q.explanation : '',
            subjectId: q.subjectId,
            subjectName: config.subjectName,
            topicId: q.topicId,
            topicName: config.topicName,
            difficulty: q.difficulty,
            source: q.source,
            examName: q.examName,
            examYear: q.examYear,
          }));
    setActiveQuizQuestions(snapshots);
    setActiveQuizConfig(config);
    setCurrentView('quiz');
  };

  const handleExitQuiz = () => {
    setActiveQuizAttempt(null);
    setActiveQuizQuestions([]);
    setActiveQuizConfig(null);
    setCurrentView('topicGuru');
    navigateToQuestionBankUrl('/question-bank/topic');
    void loadUserStats();
    void loadSubjects();
  };

  const handleNavigateSection = (
    section:
      | 'smart-search'
      | 'my-section'
      | 'favorites'
      | 'analytics'
      | 'model-tests'
      | 'job-solutions'
  ) => {
    const viewMap: Record<typeof section, ActiveQBView> = {
      'smart-search': 'smartSearch',
      'my-section': 'mySection',
      favorites: 'favorites',
      analytics: 'analytics',
      'model-tests': 'modelTests',
      'job-solutions': 'jobSolutions',
    };
    setCurrentView(viewMap[section]);
    navigateToQuestionBankUrl(`/question-bank/${section}`);
  };

  const handleBackToTopicHub = () => {
    setActiveSubject(null);
    setActiveBanglaNode(null);
    setActiveTopic(null);
    setCurrentView('topicGuru');
    navigateToQuestionBankUrl('/question-bank/topic');
    void loadUserStats();
  };

  const handleManualSeed = async () => {
    setIsSeeding(true);
    try {
      await seedInitialQuestionBankIfEmpty();
      await loadSubjects();
      await loadModelTests();
    } catch (err) {
      console.warn('Notice seeding questions:', err);
    } finally {
      setIsSeeding(false);
    }
  };

  const handleViewHistoryAttempt = (attempt: QuizAttempt) => {
    if (attempt.questionsSnapshot && attempt.questionsSnapshot.length > 0) {
      setActiveQuizAttempt(attempt);
      setActiveQuizQuestions(attempt.questionsSnapshot);
      setActiveQuizConfig({
        title: attempt.title,
        mode: attempt.mode,
        subjectId: attempt.subjectId,
        subjectName: attempt.subjectName,
        questionCount: attempt.totalQuestions,
        durationSeconds: attempt.durationSeconds,
        negativeMarkingPerWrong: attempt.negativeMarkingPerWrong,
      });
      setCurrentView('quiz');
    }
  };

  const readerTotalPages = Math.max(1, Math.ceil(Math.max(readerTotalCount, readerQuestions.length) / PAGE_SIZE));

  return (
    <div className="w-full px-2 sm:px-0 space-y-4 sm:space-y-6">
      {/* 1. TOPIC GURU HUB & RECURSIVE SUBTOPICS (`/question-bank/topic`) */}
      {currentView === 'topicGuru' && (
        <TopicGuruView
          subjects={subjects}
          isLoadingSubjects={isLoadingSubjects}
          userId={userId}
          nodeStats={nodeStats}
          favoriteCounts={favoriteCounts}
          activeSubject={activeSubject}
          activeBanglaNode={activeBanglaNode}
          activeTopic={activeTopic}
          onSelectSubject={(sub) => setActiveSubject(sub)}
          onSelectBanglaNode={(node) => setActiveBanglaNode(node)}
          onSelectTopicDrilldown={(t) => setActiveTopic(t)}
          onOpenQuestions={handleOpenQuestions}
          onOpenScopedQuiz={handleOpenScopedQuiz}
          onNavigateSection={handleNavigateSection}
          onBackToRoot={handleBackToTopicHub}
          onManualSeed={handleManualSeed}
          isSeeding={isSeeding}
        />
      )}

      {/* 2. 50/PAGE SCROLLABLE QUESTION READER & FOCUS PRACTICE MODE */}
      {currentView === 'reader' && (
        <QuestionReaderListView
          questions={readerQuestions}
          subject={readerSubject}
          topic={readerTopic}
          userId={userId}
          title={readerTitle}
          totalQuestionsCount={readerTotalCount}
          currentPage={readerPage}
          totalPages={readerTotalPages}
          pageSize={PAGE_SIZE}
          sortOrder={readerSort}
          onSortChange={(nextSort) => {
            if (readerQuery) void fetchReaderPage(readerQuery, 1, nextSort);
          }}
          isLoading={isLoadingQuestions}
          onPageChange={(nextPage) => {
            if (readerQuery) void fetchReaderPage(readerQuery, nextPage, readerSort);
          }}
          onBack={() => {
            setCurrentView('topicGuru');
            navigateToQuestionBankUrl(
              activeBanglaNode
                ? `/question-bank/topic/${activeBanglaNode.slug || 'bangla'}`
                : activeSubject
                ? `/question-bank/topic/${activeSubject.slug || activeSubject.id}`
                : '/question-bank/topic'
            );
            void loadUserStats();
          }}
          onStartScopedQuiz={
            readerQuizScope
              ? () => {
                  setPendingQuizScope(readerQuizScope);
                  setCurrentView('quizSetup');
                }
              : undefined
          }
          onOpenAuthModal={onOpenAuthModal}
          onProgressMutated={() => void loadUserStats()}
        />
      )}

      {/* 3. SCOPED RANDOM QUIZ SETUP */}
      {currentView === 'quizSetup' && pendingQuizScope && (
        <TopicQuizSetupView
          scope={pendingQuizScope}
          userId={userId}
          onCancel={() => {
            setCurrentView('topicGuru');
            navigateToQuestionBankUrl('/question-bank/topic');
          }}
          onOpenAuthModal={onOpenAuthModal}
          onStartQuiz={handleStartQuiz}
        />
      )}

      {/* 4. ACTIVE QUIZ PLAYER & RESULT / ANSWERSHEET */}
      {currentView === 'quiz' && activeQuizAttempt && activeQuizConfig && (
        <QuizPlayerView
          initialAttempt={activeQuizAttempt}
          questions={activeQuizQuestions}
          config={activeQuizConfig}
          userId={userId}
          onExit={handleExitQuiz}
          onOpenAuthModal={onOpenAuthModal}
          onViewAnalytics={() => handleNavigateSection('analytics')}
        />
      )}

      {/* 5. SMART SEARCH (`/question-bank/smart-search`) */}
      {currentView === 'smartSearch' && (
        <SmartSearchView
          subjects={subjects}
          userId={userId}
          onBack={handleBackToTopicHub}
          onOpenAuthModal={onOpenAuthModal}
        />
      )}

      {/* 6. CONNECTED MY SECTION (`/question-bank/my-section`) */}
      {currentView === 'mySection' && (
        <MySectionView
          userId={userId}
          subjects={subjects}
          onBack={handleBackToTopicHub}
          onOpenTopicGuru={handleBackToTopicHub}
          onOpenSmartSearch={() => handleNavigateSection('smart-search')}
          onOpenFavorites={() => handleNavigateSection('favorites')}
          onOpenAnalytics={() => handleNavigateSection('analytics')}
          onOpenQuizHistory={() => setIsQuizHistoryOpen(true)}
          onOpenModelTests={() => handleNavigateSection('model-tests')}
          onOpenJobSolutions={() => handleNavigateSection('job-solutions')}
          onStartWrongQuiz={() => {
            setQuizPreselectedSubject(null);
            setQuizPreselectedTopic(null);
            setIsQuizConfigOpen(true);
          }}
          onStartTopicRevision={(subjectId, topicId, topicName) => {
            const sub = subjects.find((s) => s.id === subjectId);
            handleOpenScopedQuiz(
              {
                title: `${topicName} — দুর্বল টপিক রিভিশন`,
                subjectId,
                subjectName: sub?.name,
                topicId,
                topicName,
              },
              `/question-bank/topic/${sub?.slug || subjectId}/quiz`
            );
          }}
          onOpenAuthModal={onOpenAuthModal}
        />
      )}

      {/* 7. FAVORITES */}
      {currentView === 'favorites' && (
        <FavoritesView
          userId={userId || null}
          subjects={subjects}
          onBack={handleBackToTopicHub}
          onPracticeQuestions={(customQuestions, title) => {
            setReaderQuestions(customQuestions);
            setReaderTitle(title);
            setReaderTotalCount(customQuestions.length);
            setReaderPage(1);
            setReaderQuery(null);
            setReaderQuizScope(null);
            setCurrentView('reader');
          }}
          onOpenAuthModal={() => onOpenAuthModal?.()}
        />
      )}

      {/* 8. STUDENT ANALYTICS */}
      {currentView === 'analytics' && userId && (
        <StudentAnalyticsDashboard
          userId={userId}
          subjects={subjects}
          onBack={handleBackToTopicHub}
          onOpenAuthModal={onOpenAuthModal}
          onStartQuizWithConfig={(sub, top) => {
            if (sub) {
              handleOpenScopedQuiz(
                {
                  title: top ? top.name : sub.name,
                  subjectId: sub.id,
                  subjectName: sub.name,
                  topicId: top?.id,
                  topicName: top?.name,
                  totalQuestions: top ? top.questionCount : sub.questionCount,
                },
                `/question-bank/topic/${sub.slug || sub.id}/quiz`
              );
            } else {
              setQuizPreselectedSubject(null);
              setQuizPreselectedTopic(null);
              setIsQuizConfigOpen(true);
            }
          }}
          onViewQuizHistory={() => setIsQuizHistoryOpen(true)}
        />
      )}

      {currentView === 'analytics' && !userId && (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4 max-w-md mx-auto my-8 shadow-xs">
          <div className="w-12 h-12 bg-emerald-100 text-emerald-700 rounded-full flex items-center justify-center mx-auto">
            <BarChart3 className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">লগইন করে আপনার অ্যানালিটিক্স দেখুন</h2>
          <p className="text-xs text-slate-500">
            আপনার প্রস্তুতি বিশ্লেষণ, দুর্বল ও শক্তিশালী টপিকের সঠিক ডেটা দেখতে সাইন ইন করুন।
          </p>
          <button
            onClick={onOpenAuthModal}
            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
          >
            সাইন ইন করুন
          </button>
        </div>
      )}

      {/* 9. LIVE MODEL TESTS */}
      {currentView === 'modelTests' && (
        <ModelTestListView
          modelTests={modelTests}
          userId={userId}
          onSelectTest={async (test) => {
            if (test.status === 'live') {
              if (!userId && onOpenAuthModal) {
                onOpenAuthModal();
                return;
              }
              try {
                const fullTest = await getModelTestById(test.id);
                if (!fullTest) throw new Error('পরীক্ষার প্রশ্ন পাওয়া যায়নি।');
                fullTest.questionsSnapshot = await getModelTestQuestions(fullTest);
                setSelectedModelTest(fullTest);
              } catch (error) {
                alert(error instanceof Error ? error.message : 'পরীক্ষার তথ্য লোড করা যায়নি।');
                return;
              }
              setCurrentView('modelTestPlayer');
            } else if (test.status === 'ended') {
              setSelectedModelTest(test);
              setCurrentView('modelTestLeaderboard');
            } else {
              setSelectedModelTest(test);
              alert(
                `এই পরীক্ষাটি শুরু হবে: ${
                  test.startsAt?.toDate ? test.startsAt.toDate().toLocaleString('bn-BD') : ''
                }`
              );
            }
          }}
          onViewLeaderboard={(test) => {
            setSelectedModelTest(test);
            setCurrentView('modelTestLeaderboard');
          }}
          onOpenAuthModal={onOpenAuthModal}
        />
      )}

      {currentView === 'modelTestPlayer' && selectedModelTest && userId && (
        <LiveModelTestPlayer
          test={selectedModelTest}
          questions={selectedModelTest.questionsSnapshot || []}
          userId={userId}
          userName="পরীক্ষার্থী"
          onExit={() => {
            setCurrentView('modelTests');
            void loadModelTests();
          }}
          onViewLeaderboard={() => {
            setCurrentView('modelTestLeaderboard');
            void loadModelTests();
          }}
        />
      )}

      {currentView === 'modelTestLeaderboard' && selectedModelTest && (
        <ModelTestLeaderboardView
          test={selectedModelTest}
          userId={userId}
          onBack={() => setCurrentView('modelTests')}
        />
      )}

      {/* 10. JOB SOLUTIONS ARCHIVE */}
      {currentView === 'jobSolutions' && (
        <React.Suspense
          fallback={<div className="p-8 text-center text-slate-500">আর্কাইভ লোড হচ্ছে…</div>}
        >
          <JobSolutionsArchiveView
            onBackToSubjects={handleBackToTopicHub}
            userId={userId}
          />
        </React.Suspense>
      )}

      {/* MODALS */}
      <QuizConfigModal
        isOpen={isQuizConfigOpen}
        onClose={() => setIsQuizConfigOpen(false)}
        subjects={subjects}
        preselectedSubject={quizPreselectedSubject}
        preselectedTopic={quizPreselectedTopic}
        userId={userId}
        onOpenAuthModal={onOpenAuthModal}
        onStartQuiz={handleStartQuiz}
      />

      <QuizHistoryModal
        isOpen={isQuizHistoryOpen}
        onClose={() => setIsQuizHistoryOpen(false)}
        userId={userId}
        onViewAttempt={handleViewHistoryAttempt}
      />
    </div>
  );
};
