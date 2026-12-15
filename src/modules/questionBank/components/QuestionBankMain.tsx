import React, { useState, useEffect } from 'react';
import { 
  BookOpen, 
  HelpCircle, 
  Search, 
  Sparkles, 
  Heart, 
  Layers, 
  TrendingUp, 
  CheckCircle2, 
  RefreshCw,
  Loader2,
  Flame,
  ArrowRight,
  Award,
  History,
  PlayCircle,
  BarChart3,
  Trophy,
} from 'lucide-react';
import { 
  QuestionBankSubject, 
  QuestionBankTopic, 
  QuestionBankQuestion, 
  SubjectProgressStats,
  QuizAttempt,
  QuizConfigOptions,
  QuizQuestionSnapshot
} from '../../../types/questionBank';
import { LiveModelTest } from '../../../types/modelTest';
import { getSubjects } from '../services/subjectService';
import { getTopics } from '../services/topicService';
import { getQuestions, type QuestionQueryParams } from '../services/questionService';
import { getSubjectStats } from '../services/progressService';
import { getModelTestById, getModelTestQuestions, getModelTests } from '../services/modelTestService';
import { seedInitialQuestionBankIfEmpty } from '../services/seedService';
import { BANGLA_CATEGORY_TREE, BanglaCategoryNode } from '../data/banglaCategoryList';
import {
  parseQuestionBankUrl,
  navigateToQuestionBankUrl,
  getCategoryNodeUrl
} from '../utils/questionBankRouter';
import { QuestionBankBreadcrumb } from './QuestionBankBreadcrumb';
import { SubjectCard } from './SubjectCard';
import { TopicListView } from './TopicListView';
import { QuestionPracticeView } from './QuestionPracticeView';
import { FavoritesView } from './FavoritesView';
import { QuizConfigModal } from './QuizConfigModal';
import { QuizPlayerView } from './QuizPlayerView';
import { QuizHistoryModal } from './QuizHistoryModal';
import { StudentAnalyticsDashboard } from './StudentAnalyticsDashboard';
import { ModelTestListView } from './ModelTestListView';
import { LiveModelTestPlayer } from './LiveModelTestPlayer';
import { ModelTestLeaderboardView } from './ModelTestLeaderboardView';
const JobSolutionsArchiveView = React.lazy(() => import('./JobSolutionsArchiveView').then((module) => ({ default: module.JobSolutionsArchiveView })));

interface QuestionBankMainProps {
  userId?: string | null;
  onOpenAuthModal?: () => void;
}

interface UserProgressSummary {
  viewedCount: number;
  answeredCount: number;
  correctCount: number;
}

export const QuestionBankMain: React.FC<QuestionBankMainProps> = ({
  userId,
  onOpenAuthModal,
}) => {
  // Navigation View State
  const [currentView, setCurrentView] = useState<'subjects' | 'topics' | 'practice' | 'favorites' | 'quiz' | 'analytics' | 'modelTests' | 'modelTestPlayer' | 'modelTestLeaderboard' | 'jobSolutions'>('subjects');
  const [selectedSubject, setSelectedSubject] = useState<QuestionBankSubject | null>(null);
  const [selectedTopic, setSelectedTopic] = useState<QuestionBankTopic | null>(null);

  // Model Tests State (Phase 5: Live Competitive Model Tests)
  const [modelTests, setModelTests] = useState<LiveModelTest[]>([]);
  const [selectedModelTest, setSelectedModelTest] = useState<LiveModelTest | null>(null);
  const [isLoadingModelTests, setIsLoadingModelTests] = useState<boolean>(false);

  // Quiz Engine State
  const [isQuizConfigOpen, setIsQuizConfigOpen] = useState<boolean>(false);
  const [isQuizHistoryOpen, setIsQuizHistoryOpen] = useState<boolean>(false);
  const [quizPreselectedSubject, setQuizPreselectedSubject] = useState<QuestionBankSubject | null>(null);
  const [quizPreselectedTopic, setQuizPreselectedTopic] = useState<QuestionBankTopic | null>(null);
  const [activeQuizAttempt, setActiveQuizAttempt] = useState<QuizAttempt | null>(null);
  const [activeQuizQuestions, setActiveQuizQuestions] = useState<QuizQuestionSnapshot[]>([]);
  const [activeQuizConfig, setActiveQuizConfig] = useState<QuizConfigOptions | null>(null);

  // Data State
  const [subjects, setSubjects] = useState<QuestionBankSubject[]>([]);
  const [topics, setTopics] = useState<QuestionBankTopic[]>([]);
  const [questions, setQuestions] = useState<QuestionBankQuestion[]>([]);
  const [activeQuestionQuery, setActiveQuestionQuery] = useState<QuestionQueryParams | null>(null);
  const [questionCursor, setQuestionCursor] = useState<string | undefined>();
  const [hasMoreQuestions, setHasMoreQuestions] = useState(false);
  const [isLoadingMoreQuestions, setIsLoadingMoreQuestions] = useState(false);
  const [progressStats, setProgressStats] = useState<Record<string, UserProgressSummary>>({});
  
  // Loading & Seeding State
  const [isLoadingSubjects, setIsLoadingSubjects] = useState(true);
  const [isLoadingTopics, setIsLoadingTopics] = useState(false);
  const [isLoadingQuestions, setIsLoadingQuestions] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [practiceTitle, setPracticeTitle] = useState('');
  // Active Category Node from URL route (e.g. /question-bank/topic/bangla/...)
  const [activeCategoryNode, setActiveCategoryNode] = useState<BanglaCategoryNode | null>(null);

  // Sync state with browser URL route (handles /question-bank/topic, /question-bank/topic/bangla, subtopics etc)
  useEffect(() => {
    const syncFromUrl = () => {
      const parsed = parseQuestionBankUrl();
      if (!parsed.isQuestionBank) return;

      if (parsed.isTopicPage) {
        // Find default Bangla subject if not yet set
        let bangla = subjects.find((s) => s.id === 'subject-bangla' || s.name.includes('বাংলা'));
        if (!bangla) {
          bangla = {
            id: 'subject-bangla',
            name: 'বাংলা ভাষা ও সাহিত্য',
            slug: 'bangla-language-and-literature',
            description: 'বিসিএস, ব্যাংক, প্রাথমিক শিক্ষক ও সরকারি চাকরির জন্য সম্পূর্ণ বাংলা সাহিত্য ও ব্যাকরণ।',
            questionCount: 1520,
            topicCount: 22,
            sortOrder: 1,
            isActive: true,
            createdAt: null as any,
            updatedAt: null as any,
          };
        }
        setSelectedSubject(bangla);
        setCurrentView('topics');

        if (parsed.matchedNode) {
          setActiveCategoryNode(parsed.matchedNode);
        } else {
          setActiveCategoryNode(BANGLA_CATEGORY_TREE);
        }
      } else if (parsed.canonicalPath === '/question-bank' && !parsed.isTopicPage) {
        // Explicitly routed back to root question bank
        setCurrentView('subjects');
        setActiveCategoryNode(null);
      }
    };

    syncFromUrl();

    window.addEventListener('popstate', syncFromUrl);
    window.addEventListener('hashchange', syncFromUrl);

    return () => {
      window.removeEventListener('popstate', syncFromUrl);
      window.removeEventListener('hashchange', syncFromUrl);
    };
  }, [subjects]);

  // 1. Fetch Subjects with instant reliable data
  const loadSubjects = async () => {
    setIsLoadingSubjects(true);
    try {
      const subs = await getSubjects(true);
      setSubjects(subs);

      // Load progress stats for current user
      if (userId && subs.length > 0) {
        const statsMap: Record<string, UserProgressSummary> = {};
        for (const sub of subs) {
          try {
            const stats = await getSubjectStats(userId, sub.id);
            if (stats) statsMap[sub.id] = stats;
          } catch {
            // Ignore sub-stat read errors
          }
        }
        setProgressStats(statsMap);
      }
    } catch (err) {
      console.warn('Notice loading question bank subjects:', err);
    } finally {
      setIsLoadingSubjects(false);
    }
  };

  const loadModelTests = async () => {
    setIsLoadingModelTests(true);
    try {
      const list = await getModelTests();
      setModelTests(list);
    } catch (err) {
      console.warn('Notice loading model tests:', err);
    } finally {
      setIsLoadingModelTests(false);
    }
  };

  useEffect(() => {
    loadSubjects();
    loadModelTests();
  }, [userId]);

  // 2. Select Subject -> Load Topics
  const handleSelectSubject = async (subject: QuestionBankSubject) => {
    setSelectedSubject(subject);
    setSelectedTopic(null);
    setCurrentView('topics');
    setIsLoadingTopics(true);

    try {
      const tops = await getTopics(subject.id, true);
      setTopics(tops);
    } catch (err) {
      console.warn('Notice fetching topics:', err);
    } finally {
      setIsLoadingTopics(false);
    }
  };

  // 3. Select Topic -> Load Questions for that topic
  const handleSelectTopic = async (topic: QuestionBankTopic) => {
    setSelectedTopic(topic);
    setCurrentView('practice');
    setIsLoadingQuestions(true);
    setPracticeTitle(`${topic.name} অনুশীলন`);

    const questionQuery: QuestionQueryParams = {
        subjectId: topic.subjectId,
        topicId: topic.id,
        limitCount: 50,
        onlyActive: true,
    };
    setActiveQuestionQuery(questionQuery);
    setQuestionCursor(undefined);
    setHasMoreQuestions(false);

    try {
      const res = await getQuestions(questionQuery);

      setQuestions(res.questions);
      setQuestionCursor(res.lastVisible);
      setHasMoreQuestions(Boolean(res.lastVisible && res.hasMore));
    } catch (err) {
      console.warn('Notice fetching questions:', err);
      setQuestions([]);
      setQuestionCursor(undefined);
      setHasMoreQuestions(false);
    } finally {
      setIsLoadingQuestions(false);
    }
  };

  // 4. Practice All Questions of a Subject directly
  const handlePracticeAllSubject = async (subject: QuestionBankSubject) => {
    setSelectedSubject(subject);
    setSelectedTopic(null);
    setCurrentView('practice');
    setIsLoadingQuestions(true);
    setPracticeTitle(`${subject.name} - সকল প্রশ্ন অনুশীলন`);

    const questionQuery: QuestionQueryParams = {
        subjectId: subject.id,
        limitCount: 60,
        onlyActive: true,
    };
    setActiveQuestionQuery(questionQuery);
    setQuestionCursor(undefined);
    setHasMoreQuestions(false);

    try {
      const res = await getQuestions(questionQuery);

      setQuestions(res.questions);
      setQuestionCursor(res.lastVisible);
      setHasMoreQuestions(Boolean(res.lastVisible && res.hasMore));
    } catch (err) {
      console.warn('Notice loading subject questions:', err);
      setQuestions([]);
      setQuestionCursor(undefined);
      setHasMoreQuestions(false);
    } finally {
      setIsLoadingQuestions(false);
    }
  };

  // 5. Practice custom question list (e.g. from Favorites)
  const handlePracticeCustomQuestions = (customQuestions: QuestionBankQuestion[], title: string) => {
    setQuestions(customQuestions);
    setActiveQuestionQuery(null);
    setQuestionCursor(undefined);
    setHasMoreQuestions(false);
    setPracticeTitle(title);
    setCurrentView('practice');
  };

  const handleLoadMoreQuestions = async () => {
    if (!activeQuestionQuery || !questionCursor || !hasMoreQuestions || isLoadingMoreQuestions) return;
    setIsLoadingMoreQuestions(true);
    try {
      const result = await getQuestions({ ...activeQuestionQuery, lastVisible: questionCursor });
      setQuestions((current) => {
        const seen = new Set(current.map((question) => question.id));
        return [...current, ...result.questions.filter((question) => !seen.has(question.id))];
      });
      setQuestionCursor(result.lastVisible);
      setHasMoreQuestions(Boolean(result.lastVisible && result.hasMore));
    } catch (error) {
      console.warn('Unable to load more questions:', error);
      setHasMoreQuestions(false);
    } finally {
      setIsLoadingMoreQuestions(false);
    }
  };

  // 5.1 Open Topic-wise preparation (defaults to comprehensive Bangla subject)
  const handleOpenTopicWisePreparation = () => {
    let bangla = subjects.find(
      (s) => s.id === 'subject-bangla' || s.name.includes('বাংলা')
    );
    if (!bangla) {
      bangla = {
        id: 'subject-bangla',
        name: 'বাংলা ভাষা ও সাহিত্য',
        slug: 'bangla-language-and-literature',
        description: 'বিসিএস, ব্যাংক, প্রাথমিক শিক্ষক ও সরকারি চাকরির জন্য সম্পূর্ণ বাংলা সাহিত্য ও ব্যাকরণ।',
        questionCount: 1520,
        topicCount: 22,
        sortOrder: 1,
        isActive: true,
        createdAt: null as any,
        updatedAt: null as any,
      };
    }
    // Update local state immediately for instant responsive UI
    setSelectedSubject(bangla);
    setActiveCategoryNode(BANGLA_CATEGORY_TREE);
    setCurrentView('topics');

    // Update URL handle gracefully
    try {
      navigateToQuestionBankUrl('/question-bank/topic');
    } catch (e) {
      console.warn('Notice updating topic URL:', e);
    }

    // Load topics in background without blocking view transition
    getTopics(bangla.id, true)
      .then((tops) => {
        if (tops && tops.length > 0) setTopics(tops);
      })
      .catch((err) => console.warn('Background topics fetch:', err));
  };

  // 6. Manual Demo Seed Trigger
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

  // 7. Quiz Engine Handlers
  const handleOpenQuizSetup = (
    subject?: QuestionBankSubject | null,
    topic?: QuestionBankTopic | null
  ) => {
    setQuizPreselectedSubject(subject || null);
    setQuizPreselectedTopic(topic || null);
    setIsQuizConfigOpen(true);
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
    setCurrentView('subjects');
    loadSubjects();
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

  // Filter subjects by search
  const filteredSubjects = subjects.filter((s) =>
    s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (s.description && s.description.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  // Overall question stats across all subjects
  const totalQuestionsInBank = subjects.reduce((acc, s) => acc + (s.questionCount || 0), 0);
  const statsList = Object.values(progressStats) as UserProgressSummary[];
  const totalViewedCount = statsList.reduce((acc, s) => acc + (s.viewedCount || 0), 0);
  const totalAnsweredCount = statsList.reduce((acc, s) => acc + (s.answeredCount || 0), 0);
  const totalCorrectCount = statsList.reduce((acc, s) => acc + (s.correctCount || 0), 0);
  const overallAccuracy = totalAnsweredCount > 0 ? Math.round((totalCorrectCount / totalAnsweredCount) * 100) : 0;

  return (
    <div className="w-full space-y-4 sm:space-y-6">
      {/* Universal Breadcrumb - hidden on main preparation screen and topics screen per user request */}
      {currentView !== 'subjects' && currentView !== 'topics' && (
        <QuestionBankBreadcrumb
          currentView={currentView}
          selectedSubject={selectedSubject}
          selectedTopic={selectedTopic}
          onNavigateHome={() => setCurrentView('subjects')}
          onNavigateSubjects={() => {
            setSelectedSubject(null);
            setSelectedTopic(null);
            setCurrentView('subjects');
          }}
          onNavigateTopics={() => {
            if (selectedSubject) {
              handleSelectSubject(selectedSubject);
            }
          }}
          onNavigateModelTests={() => setCurrentView('modelTests')}
          onNavigateJobSolutions={() => setCurrentView('jobSolutions')}
        />
      )}

      {/* VIEW: PREPARATION / SUBJECTS DASHBOARD */}
      {currentView === 'subjects' && (
        <div className="pt-1">
          {/* 'Topic' Mini Card */}
          <button
            type="button"
            onClick={handleOpenTopicWisePreparation}
            className="w-full sm:w-auto inline-flex items-center gap-3.5 px-5 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600 text-white font-bold shadow-md hover:shadow-lg transition-all duration-200 cursor-pointer border border-emerald-500/30 group active:scale-[0.98]"
          >
            <div className="w-9 h-9 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center text-white shrink-0 group-hover:scale-105 transition-transform shadow-inner">
              <Layers className="w-5 h-5 text-white" />
            </div>
            <div className="text-left">
              <div className="text-base sm:text-lg font-black tracking-tight text-white flex items-center gap-2">
                <span>টপিক অনুযায়ী (Topic)</span>
                <ArrowRight className="w-4 h-4 text-emerald-200 group-hover:translate-x-1 transition-transform" />
              </div>
            </div>
          </button>
        </div>
      )}

      {/* VIEW: TOPICS LIST */}
      {currentView === 'topics' && selectedSubject && (
        <TopicListView
          subject={selectedSubject}
          topics={topics}
          isLoading={isLoadingTopics}
          activeNode={activeCategoryNode}
          onNavigateToNode={(node) => {
            setActiveCategoryNode(node);
          }}
          onBack={() => {
            setSelectedSubject(null);
            setActiveCategoryNode(null);
            setCurrentView('subjects');
            navigateToQuestionBankUrl('/question-bank');
          }}
          onSelectTopic={handleSelectTopic}
          onPracticeAllSubject={() => handlePracticeAllSubject(selectedSubject)}
          onTakeSubjectQuiz={() => handleOpenQuizSetup(selectedSubject)}
          onTakeTopicQuiz={(topic) => handleOpenQuizSetup(selectedSubject, topic)}
          onRefreshTopics={() => {
            if (selectedSubject) {
              handleSelectSubject(selectedSubject);
            }
          }}
          onSelectSubtopic={async (topic, subtopic) => {
            setSelectedTopic(topic);
            setCurrentView('practice');
            setIsLoadingQuestions(true);
            setPracticeTitle(`${subtopic.name} অনুশীলন (${topic.name})`);
            const questionQuery: QuestionQueryParams = {
              subjectId: topic.subjectId,
              topicId: topic.id,
              subtopicId: subtopic.id,
              limitCount: 50,
              onlyActive: true,
            };
            setActiveQuestionQuery(questionQuery);
            setQuestionCursor(undefined);
            setHasMoreQuestions(false);
            try {
              const res = await getQuestions(questionQuery);
              setQuestions(res.questions);
              setQuestionCursor(res.lastVisible);
              setHasMoreQuestions(Boolean(res.lastVisible && res.hasMore));
            } catch {
              setQuestions([]);
              setQuestionCursor(undefined);
              setHasMoreQuestions(false);
            } finally {
              setIsLoadingQuestions(false);
            }
          }}
        />
      )}

      {/* VIEW: QUESTION PRACTICE / READER */}
      {currentView === 'practice' && (
        <QuestionPracticeView
          questions={questions}
          subject={selectedSubject}
          topic={selectedTopic}
          userId={userId}
          title={practiceTitle}
          hasMoreQuestions={hasMoreQuestions}
          isLoadingMoreQuestions={isLoadingMoreQuestions}
          onLoadMoreQuestions={handleLoadMoreQuestions}
          onBack={() => {
            if (selectedTopic && selectedSubject) {
              setCurrentView('topics');
            } else {
              setCurrentView('subjects');
            }
          }}
        />
      )}

      {/* VIEW: FAVORITES */}
      {currentView === 'favorites' && (
        <FavoritesView
          userId={userId || null}
          subjects={subjects}
          onBack={() => setCurrentView('subjects')}
          onPracticeQuestions={handlePracticeCustomQuestions}
          onOpenAuthModal={() => {
            if (onOpenAuthModal) onOpenAuthModal();
          }}
        />
      )}

      {/* VIEW: STUDENT PERFORMANCE ANALYTICS */}
      {currentView === 'analytics' && userId && (
        <StudentAnalyticsDashboard
          userId={userId}
          subjects={subjects}
          onBack={() => setCurrentView('subjects')}
          onOpenAuthModal={onOpenAuthModal}
          onStartQuizWithConfig={(sub, top) => {
            handleOpenQuizSetup(sub, top);
          }}
          onViewQuizHistory={() => setIsQuizHistoryOpen(true)}
        />
      )}

      {currentView === 'analytics' && !userId && (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4 max-w-md mx-auto my-8 animate-fade-in shadow-xs">
          <div className="w-12 h-12 bg-emerald-100 text-emerald-700 rounded-full flex items-center justify-center mx-auto">
            <BarChart3 className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">
            লগইন করে আপনার অ্যানালিটিক্স দেখুন
          </h2>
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

      {/* VIEW: ACTIVE QUIZ PLAYER & EXAM ENGINE */}
      {currentView === 'quiz' && activeQuizAttempt && activeQuizConfig && (
        <QuizPlayerView
          initialAttempt={activeQuizAttempt}
          questions={activeQuizQuestions}
          config={activeQuizConfig}
          userId={userId}
          onExit={handleExitQuiz}
          onOpenAuthModal={onOpenAuthModal}
          onViewAnalytics={() => setCurrentView('analytics')}
        />
      )}

      {/* VIEW: LIVE MODEL TESTS LIST */}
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
              // Upcoming test: show info modal or scroll
              alert(`এই পরীক্ষাটি শুরু হবে: ${test.startsAt?.toDate ? test.startsAt.toDate().toLocaleString('bn-BD') : ''}`);
            }
          }}
          onViewLeaderboard={(test) => {
            setSelectedModelTest(test);
            setCurrentView('modelTestLeaderboard');
          }}
          onOpenAuthModal={onOpenAuthModal}
        />
      )}

      {/* VIEW: LIVE MODEL TEST PLAYER */}
      {currentView === 'modelTestPlayer' && selectedModelTest && userId && (
        <LiveModelTestPlayer
          test={selectedModelTest}
          questions={selectedModelTest.questionsSnapshot || []}
          userId={userId}
          userName="পরীক্ষার্থী"
          onExit={() => {
            setCurrentView('modelTests');
            loadModelTests();
          }}
          onViewLeaderboard={() => {
            setCurrentView('modelTestLeaderboard');
            loadModelTests();
          }}
        />
      )}

      {/* VIEW: MODEL TEST LEADERBOARD & MERIT LIST */}
      {currentView === 'modelTestLeaderboard' && selectedModelTest && (
        <ModelTestLeaderboardView
          test={selectedModelTest}
          userId={userId}
          onBack={() => setCurrentView('modelTests')}
        />
      )}

      {/* VIEW: PREVIOUS EXAMS & JOB SOLUTIONS ARCHIVE */}
      {currentView === 'jobSolutions' && (
        <React.Suspense fallback={<div className="p-8 text-center text-slate-500">আর্কাইভ লোড হচ্ছে…</div>}>
          <JobSolutionsArchiveView
            onBackToSubjects={() => setCurrentView('subjects')}
            userId={userId}
          />
        </React.Suspense>
      )}

      {/* QUIZ CONFIGURATION MODAL */}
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

      {/* QUIZ HISTORY MODAL */}
      <QuizHistoryModal
        isOpen={isQuizHistoryOpen}
        onClose={() => setIsQuizHistoryOpen(false)}
        userId={userId}
        onViewAttempt={handleViewHistoryAttempt}
      />
    </div>
  );
};
