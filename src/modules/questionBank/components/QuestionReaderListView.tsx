import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Filter,
  CheckCheck,
  Eye,
  EyeOff,
  PieChart,
  Lightbulb,
  Heart,
  StickyNote,
  Flag,
  Search,
  Loader2,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  LayoutList,
  Layers,
  Shuffle,
  Check,
  HelpCircle,
} from 'lucide-react';
import {
  QuestionBankQuestion,
  QuestionBankSubject,
  QuestionBankTopic,
  CorrectAnswer,
  QuestionProgress,
  QuestionSortOrder,
} from '../../../types/questionBank';
import {
  revealQuestionAnswer,
  revealQuestionAnswersBatch,
  markQuestionsReadBatch,
  getUserQuestionProgressBatch,
  getQuestionNotesBatch,
} from '../services/progressService';
import { toggleFavorite, getUserFavoritesMap } from '../services/favoriteService';
import { QuestionPracticeView } from './QuestionPracticeView';
import {
  QuestionAnalyticsModal,
  QuestionExplanationModal,
  QuestionNoteModal,
  QuestionReportModal,
  getBanglaOptionLabel,
} from './QuestionModals';

export interface QuestionReaderListViewProps {
  questions: QuestionBankQuestion[];
  subject: QuestionBankSubject | null;
  topic: QuestionBankTopic | null;
  userId?: string | null;
  title: string;
  totalQuestionsCount: number;
  currentPage: number;
  totalPages: number;
  pageSize?: number;
  sortOrder?: QuestionSortOrder;
  onSortChange?: (nextSort: QuestionSortOrder) => void;
  isLoading: boolean;
  onPageChange: (nextPage: number) => void;
  onBack: () => void;
  onStartScopedQuiz?: () => void;
  onOpenAuthModal?: () => void;
  onProgressMutated?: () => void;
}

type StatusFilter = 'all' | 'unread' | 'read' | 'favorite' | 'wrong';

export const QuestionReaderListView: React.FC<QuestionReaderListViewProps> = ({
  questions,
  subject,
  topic,
  userId,
  title,
  totalQuestionsCount,
  currentPage,
  totalPages,
  pageSize = 50,
  sortOrder = 'serial_desc',
  onSortChange,
  isLoading,
  onPageChange,
  onBack,
  onStartScopedQuiz,
  onOpenAuthModal,
  onProgressMutated,
}) => {
  // Dual mode: 'list' (LiveMCQ 50/page scrollable reader) vs 'focus' (single-question interactive practice)
  const [readerMode, setReaderMode] = useState<'list' | 'focus'>('list');

  // Inline filter drawer
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | 'easy' | 'medium' | 'hard'>('all');
  const [yearFilter, setYearFilter] = useState('all');
  const [localSearch, setLocalSearch] = useState('');

  // Go-to-Page modal
  const [showGoToPage, setShowGoToPage] = useState(false);
  const [goToPageInput, setGoToPageInput] = useState(String(currentPage));

  // Per-question user state maps
  const [progressMap, setProgressMap] = useState<Record<string, QuestionProgress>>({});
  const [favoriteMap, setFavoriteMap] = useState<Record<string, boolean>>({});
  const [notesMap, setNotesMap] = useState<Record<string, string>>({});

  // Answer reveal state
  const [revealedMap, setRevealedMap] = useState<
    Record<string, { correctAnswer: CorrectAnswer; explanation: string; visible: boolean }>
  >({});
  const [loadingAnswerFor, setLoadingAnswerFor] = useState<string | null>(null);
  const [showAllAnswers, setShowAllAnswers] = useState(false);
  const [isBatchRevealing, setIsBatchRevealing] = useState(false);
  const [isMarkingAllRead, setIsMarkingAllRead] = useState(false);

  // Modals
  const [explanationModalQ, setExplanationModalQ] = useState<QuestionBankQuestion | null>(null);
  const [analyticsModalQ, setAnalyticsModalQ] = useState<QuestionBankQuestion | null>(null);
  const [noteModalQ, setNoteModalQ] = useState<QuestionBankQuestion | null>(null);
  const [reportModalQ, setReportModalQ] = useState<QuestionBankQuestion | null>(null);

  // Floating scroll direction & quick serial-copy feedback
  const [isNearBottom, setIsNearBottom] = useState(false);
  const [copiedSerialNo, setCopiedSerialNo] = useState<number | null>(null);

  useEffect(() => {
    setGoToPageInput(String(currentPage));
    setShowAllAnswers(false);
  }, [currentPage]);

  useEffect(() => {
    const onScroll = () => {
      const scrolled = window.scrollY;
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      setIsNearBottom(maxScroll > 300 && scrolled > maxScroll * 0.65);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Hydrate per-question read, favorite, and note status for current page
  useEffect(() => {
    if (!userId || questions.length === 0) return;
    let cancelled = false;
    const ids = questions.map((q) => q.id);

    Promise.all([
      getUserQuestionProgressBatch(userId, ids),
      getUserFavoritesMap(userId, ids),
      getQuestionNotesBatch(ids),
    ]).then(([prog, favs, notes]) => {
      if (cancelled) return;
      setProgressMap((prev) => ({ ...prev, ...prog }));
      setFavoriteMap((prev) => ({ ...prev, ...favs }));
      setNotesMap((prev) => ({ ...prev, ...notes }));
    });

    return () => {
      cancelled = true;
    };
  }, [userId, questions]);

  const availableYears: number[] = useMemo(
    () =>
      Array.from(
        new Set<number>(
          questions
            .map((q) => q.examYear)
            .filter((y): y is number => typeof y === 'number')
        )
      ).sort((a, b) => b - a),
    [questions]
  );

  const filteredQuestions = useMemo(() => {
    const qText = localSearch.trim().toLowerCase();
    return questions.filter((q) => {
      const prog = progressMap[q.id];
      const isRead = Boolean(prog?.viewed);
      const isFav = Boolean(favoriteMap[q.id]);
      const isWrong = Boolean(prog?.answered && prog?.isCorrect === false);

      if (statusFilter === 'read' && !isRead) return false;
      if (statusFilter === 'unread' && isRead) return false;
      if (statusFilter === 'favorite' && !isFav) return false;
      if (statusFilter === 'wrong' && !isWrong) return false;

      if (difficultyFilter !== 'all' && q.difficulty !== difficultyFilter) return false;
      if (yearFilter !== 'all' && String(q.examYear || '') !== yearFilter) return false;

      if (qText) {
        const blob = [
          q.question,
          q.options?.A,
          q.options?.B,
          q.options?.C,
          q.options?.D,
          q.options?.E,
          q.examName,
          q.source,
          ...(q.tags || []),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!blob.includes(qText)) return false;
      }
      return true;
    });
  }, [questions, progressMap, favoriteMap, statusFilter, difficultyFilter, yearFilter, localSearch]);

  const readOnPageCount = useMemo(
    () => questions.filter((q) => Boolean(progressMap[q.id]?.viewed)).length,
    [questions, progressMap]
  );
  const pageReadPercent = questions.length > 0 ? (readOnPageCount / questions.length) * 100 : 0;

  const requireAuth = (msg: string): boolean => {
    if (!userId) {
      if (onOpenAuthModal) onOpenAuthModal();
      else alert(msg);
      return false;
    }
    return true;
  };

  const handleToggleAnswer = async (q: QuestionBankQuestion) => {
    const existing = revealedMap[q.id];
    if (existing) {
      setRevealedMap((prev) => ({
        ...prev,
        [q.id]: { ...existing, visible: !existing.visible },
      }));
      return;
    }
    if (!requireAuth('উত্তর দেখার জন্য অনুগ্রহ করে সাইন ইন করুন।')) return;
    setLoadingAnswerFor(q.id);
    try {
      const solution = await revealQuestionAnswer(q.id);
      setRevealedMap((prev) => ({
        ...prev,
        [q.id]: { ...solution, visible: true },
      }));
    } catch (err: any) {
      alert(err?.message || 'উত্তর লোড করা যায়নি।');
    } finally {
      setLoadingAnswerFor(null);
    }
  };

  const handleOpenExplanation = async (q: QuestionBankQuestion) => {
    setExplanationModalQ(q);
    if (revealedMap[q.id]) return;
    if (!requireAuth('ব্যাখ্যা দেখার জন্য অনুগ্রহ করে সাইন ইন করুন।')) {
      setExplanationModalQ(null);
      return;
    }
    setLoadingAnswerFor(q.id);
    try {
      const solution = await revealQuestionAnswer(q.id);
      setRevealedMap((prev) => ({
        ...prev,
        [q.id]: { ...solution, visible: false },
      }));
    } catch (err: any) {
      alert(err?.message || 'ব্যাখ্যা লোড করা যায়নি।');
      setExplanationModalQ(null);
    } finally {
      setLoadingAnswerFor(null);
    }
  };

  const handleToggleAllAnswers = async () => {
    if (showAllAnswers) {
      setShowAllAnswers(false);
      setRevealedMap((prev) => {
        const next = { ...prev };
        for (const q of questions) {
          if (next[q.id]) next[q.id] = { ...next[q.id], visible: false };
        }
        return next;
      });
      return;
    }
    if (!requireAuth('সব উত্তর দেখার জন্য অনুগ্রহ করে সাইন ইন করুন।')) return;
    const missingIds = questions.map((q) => q.id).filter((id) => !revealedMap[id]);
    setIsBatchRevealing(true);
    try {
      const batch = missingIds.length > 0 ? await revealQuestionAnswersBatch(missingIds) : {};
      setRevealedMap((prev) => {
        const next = { ...prev };
        for (const q of questions) {
          const sol = batch[q.id] || next[q.id];
          if (sol) next[q.id] = { correctAnswer: sol.correctAnswer, explanation: sol.explanation, visible: true };
        }
        return next;
      });
      setShowAllAnswers(true);
    } catch (err: any) {
      alert(err?.message || 'উত্তরগুলো লোড করা যায়নি।');
    } finally {
      setIsBatchRevealing(false);
    }
  };

  const handleToggleSingleRead = async (q: QuestionBankQuestion) => {
    if (!requireAuth('পড়ার অগ্রগতি সেভ করতে অনুগ্রহ করে সাইন ইন করুন।')) return;
    const prevRead = Boolean(progressMap[q.id]?.viewed);
    const nextRead = !prevRead;
    setProgressMap((prev) => ({
      ...prev,
      [q.id]: {
        ...(prev[q.id] || {
          questionId: q.id,
          subjectId: q.subjectId,
          topicId: q.topicId,
          subtopicId: q.subtopicId,
          answered: false,
        }),
        viewed: nextRead,
      },
    }));
    try {
      await markQuestionsReadBatch([q.id], nextRead);
      onProgressMutated?.();
    } catch {
      setProgressMap((prev) => ({
        ...prev,
        [q.id]: {
          ...(prev[q.id] || {
            questionId: q.id,
            subjectId: q.subjectId,
            topicId: q.topicId,
            subtopicId: q.subtopicId,
            answered: false,
          }),
          viewed: prevRead,
        },
      }));
    }
  };

  const handleMarkAllRead = async () => {
    if (!requireAuth('সবগুলো পড়া হিসেবে মার্ক করতে সাইন ইন করুন।')) return;
    const unreadIds = questions.filter((q) => !progressMap[q.id]?.viewed).map((q) => q.id);
    if (unreadIds.length === 0) return;
    setIsMarkingAllRead(true);
    try {
      await markQuestionsReadBatch(unreadIds, true);
      setProgressMap((prev) => {
        const next = { ...prev };
        for (const q of questions) {
          next[q.id] = {
            ...(next[q.id] || {
              questionId: q.id,
              subjectId: q.subjectId,
              topicId: q.topicId,
              subtopicId: q.subtopicId,
              answered: false,
            }),
            viewed: true,
          };
        }
        return next;
      });
      onProgressMutated?.();
    } catch (err: any) {
      alert(err?.message || 'মার্ক করা যায়নি।');
    } finally {
      setIsMarkingAllRead(false);
    }
  };

  const handleToggleFavorite = async (q: QuestionBankQuestion) => {
    if (!requireAuth('ফেভারিট সংরক্ষণ করতে অনুগ্রহ করে সাইন ইন করুন।')) return;
    const prevFav = Boolean(favoriteMap[q.id]);
    setFavoriteMap((prev) => ({ ...prev, [q.id]: !prevFav }));
    try {
      const nowFav = await toggleFavorite(userId!, q);
      setFavoriteMap((prev) => ({ ...prev, [q.id]: nowFav }));
      onProgressMutated?.();
    } catch {
      setFavoriteMap((prev) => ({ ...prev, [q.id]: prevFav }));
    }
  };

  const handleGoToPageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const target = Math.min(Math.max(1, Number(goToPageInput) || 1), Math.max(1, totalPages));
    setShowGoToPage(false);
    if (target !== currentPage) {
      onPageChange(target);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Switch to existing Focus Practice View if user selects Focus Mode
  if (readerMode === 'focus') {
    return (
      <div className="space-y-3">
        <div className="max-w-4xl mx-auto flex justify-end">
          <button
            type="button"
            onClick={() => setReaderMode('list')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 text-xs font-bold cursor-pointer"
          >
            <LayoutList className="w-4 h-4" />
            <span>৫০/পেজ লিস্ট রিডারে ফিরুন</span>
          </button>
        </div>
        <QuestionPracticeView
          questions={questions}
          subject={subject}
          topic={topic}
          userId={userId}
          title={title}
          onBack={onBack}
        />
      </div>
    );
  }

  const renderPaginationBar = () => (
    <div className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-2xl border border-slate-200 px-3.5 py-2.5 shadow-2xs">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={currentPage <= 1 || isLoading}
          onClick={() => {
            onPageChange(currentPage - 1);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          title="পূর্ববর্তী পেজ"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => setShowGoToPage(true)}
          className="px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-extrabold text-xs sm:text-sm cursor-pointer transition-colors"
          title="নির্দিষ্ট পেজে যান"
        >
          {currentPage} / {Math.max(1, totalPages)}
        </button>

        <button
          type="button"
          disabled={currentPage >= totalPages || isLoading}
          onClick={() => {
            onPageChange(currentPage + 1);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          title="পরবর্তী পেজ"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {onSortChange && (
          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <select
              aria-label="প্রশ্ন সাজানোর ক্রম"
              value={sortOrder}
              disabled={isLoading}
              onChange={(e) => onSortChange(e.target.value as QuestionSortOrder)}
              className="bg-transparent outline-none text-xs font-bold text-slate-700 cursor-pointer"
            >
              <option value="serial_desc">নতুন আগে (Serial ↓)</option>
              <option value="serial_asc">ক্রম অনুসারে (Serial ↑)</option>
              <option value="difficulty_asc">সহজ → কঠিন</option>
              <option value="difficulty_desc">কঠিন → সহজ</option>
              <option value="year_desc">পরীক্ষার সাল ↓</option>
            </select>
          </label>
        )}
        <button
          type="button"
          disabled={isMarkingAllRead || questions.length === 0}
          onClick={handleMarkAllRead}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold disabled:opacity-50 cursor-pointer"
        >
          {isMarkingAllRead ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCheck className="w-3.5 h-3.5" />}
          <span>Mark all as read</span>
        </button>

        <button
          type="button"
          disabled={isBatchRevealing || questions.length === 0}
          onClick={handleToggleAllAnswers}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
            showAllAnswers
              ? 'bg-blue-600 text-white border-blue-600'
              : 'bg-blue-50 hover:bg-blue-100 text-blue-800 border-blue-200'
          }`}
        >
          {isBatchRevealing ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : showAllAnswers ? (
            <EyeOff className="w-3.5 h-3.5" />
          ) : (
            <Eye className="w-3.5 h-3.5" />
          )}
          <span>{showAllAnswers ? 'উত্তর লুকান' : 'সব উত্তর'}</span>
        </button>

        <button
          type="button"
          onClick={() => setShowFilterPanel((prev) => !prev)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
            showFilterPanel || statusFilter !== 'all' || difficultyFilter !== 'all' || yearFilter !== 'all' || localSearch.trim()
              ? 'bg-slate-900 text-white border-slate-900'
              : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
          }`}
        >
          <Filter className="w-3.5 h-3.5" />
          <span>Filter</span>
        </button>
      </div>
    </div>
  );

  // Compute question display number matching active sort direction
  const effectiveTotal = Math.max(totalQuestionsCount, questions.length);
  const isAscendingSort = sortOrder === 'serial_asc' || sortOrder === 'difficulty_asc';
  const startDescendingNum = Math.max(questions.length, effectiveTotal - (currentPage - 1) * pageSize);
  const startAscendingNum = (currentPage - 1) * pageSize + 1;

  return (
    <div className="max-w-4xl mx-auto space-y-4 pb-16">
      {/* Top Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-blue-700 via-indigo-700 to-emerald-700 text-white p-4 sm:p-5 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            title="পেছনে যান"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-blue-100">প্রশ্ন সমূহ</div>
            <h1 className="text-base sm:text-lg font-black truncate">{title}</h1>
            <div className="text-xs text-blue-100 mt-0.5">
              মোট {effectiveTotal.toLocaleString('en-US')}টি প্রশ্ন · পেজ {currentPage}/{Math.max(1, totalPages)} (প্রতি পেজে {pageSize}টি)
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setReaderMode('focus')}
            className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>ফোকাস মোড</span>
          </button>
          {onStartScopedQuiz && (
            <button
              type="button"
              onClick={onStartScopedQuiz}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>Random Quiz</span>
            </button>
          )}
        </div>
      </div>

      {/* Top Pagination & Tools */}
      {renderPaginationBar()}

      {/* Expandable Inline Filter Panel */}
      {showFilterPanel && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-extrabold">
                {readOnPageCount}/{questions.length} · {pageReadPercent.toFixed(2)}% Completed (এই পেজে)
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'unread', label: 'Unread' },
                  { id: 'read', label: 'Read' },
                  { id: 'favorite', label: 'Favorite' },
                  { id: 'wrong', label: 'Wrong' },
                ] as const
              ).map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setStatusFilter(chip.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    statusFilter === chip.id
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_140px_120px] gap-2.5">
            <label className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder="এই পেজের প্রশ্নে খুঁজুন..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm outline-none focus:border-emerald-500 focus:bg-white"
              />
            </label>
            <select
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value as any)}
              className="py-2 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm font-semibold"
            >
              <option value="all">সব কঠিনতা</option>
              <option value="easy">সহজ</option>
              <option value="medium">মাঝারি</option>
              <option value="hard">কঠিন</option>
            </select>
            <select
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              className="py-2 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm font-semibold"
            >
              <option value="all">সব সাল</option>
              {availableYears.map((y) => (
                <option key={y} value={String(y)}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Question List */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((skeleton) => (
            <div key={skeleton} className="bg-white rounded-2xl border border-slate-200 p-5 animate-pulse space-y-3">
              <div className="h-4 bg-slate-200 rounded w-3/4" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="h-10 bg-slate-100 rounded-xl" />
                <div className="h-10 bg-slate-100 rounded-xl" />
                <div className="h-10 bg-slate-100 rounded-xl" />
                <div className="h-10 bg-slate-100 rounded-xl" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredQuestions.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
          <HelpCircle className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-base font-extrabold text-slate-800">কোনো প্রশ্ন পাওয়া যায়নি</h3>
          <p className="text-xs text-slate-500">
            {questions.length > 0
              ? 'নির্বাচিত ফিল্টারে এই পেজে কোনো প্রশ্ন মেলেনি। ফিল্টার পরিবর্তন করে দেখুন।'
              : 'এই টপিকে এখনো কোনো প্রশ্ন যুক্ত করা হয়নি।'}
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredQuestions.map((q, idx) => {
            const displayNum = isAscendingSort ? startAscendingNum + idx : Math.max(1, startDescendingNum - idx);
            const isRead = Boolean(progressMap[q.id]?.viewed);
            const isFav = Boolean(favoriteMap[q.id]);
            const hasNote = Boolean(notesMap[q.id]);
            const solution = revealedMap[q.id];
            const showAnswer = Boolean(solution?.visible);
            const optionKeys = (['A', 'B', 'C', 'D', 'E'] as CorrectAnswer[]).filter(
              (k) => Boolean(q.options?.[k])
            );

            return (
              <article
                key={q.id}
                className={`bg-white rounded-2xl border transition-all p-4 sm:p-5 shadow-2xs ${
                  isRead ? 'border-emerald-200/80' : 'border-slate-200/90'
                }`}
              >
                {/* Header: Metadata + Mark as read checkbox */}
                <div className="flex items-start justify-between gap-3 mb-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {typeof q.serialNo === 'number' && q.serialNo > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          if (navigator?.clipboard?.writeText) {
                            void navigator.clipboard.writeText(String(q.serialNo));
                          }
                          setCopiedSerialNo(q.serialNo!);
                          setTimeout(() => setCopiedSerialNo((prev) => (prev === q.serialNo ? null : prev)), 1500);
                        }}
                        title="মডেল টেস্টের জন্য প্রশ্ন আইডি কপি করুন"
                        className="text-[11px] font-extrabold px-2 py-0.5 rounded-md bg-slate-900 text-white hover:bg-blue-700 transition-colors cursor-pointer"
                      >
                        {copiedSerialNo === q.serialNo ? `✓ #${q.serialNo} কপিড` : `ID #${q.serialNo}`}
                      </button>
                    )}
                    {q.examName && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200/80">
                        {q.examName}
                        {q.examYear ? ` (${q.examYear})` : ''}
                      </span>
                    )}
                    {q.source && !q.examName && (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                        {q.source}
                      </span>
                    )}
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                        q.difficulty === 'easy'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : q.difficulty === 'hard'
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : 'bg-amber-50 text-amber-700 border-amber-200'
                      }`}
                    >
                      {q.difficulty === 'easy' ? 'সহজ' : q.difficulty === 'hard' ? 'কঠিন' : 'মাঝারি'}
                    </span>
                  </div>

                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 cursor-pointer shrink-0 select-none">
                    <input
                      type="checkbox"
                      checked={isRead}
                      onChange={() => handleToggleSingleRead(q)}
                      className="w-4 h-4 rounded accent-emerald-600 cursor-pointer"
                    />
                    <span className={isRead ? 'text-emerald-700 font-bold' : ''}>Mark as read</span>
                  </label>
                </div>

                {/* Question Stem */}
                <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-relaxed mb-3.5">
                  <span className="text-blue-700 font-extrabold mr-1.5">{displayNum}.</span>
                  {q.question}
                </h3>

                {/* Options */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-4">
                  {optionKeys.map((key) => {
                    const isCorrect = showAnswer && solution?.correctAnswer === key;
                    return (
                      <div
                        key={key}
                        className={`flex items-start gap-2.5 p-2.5 sm:p-3 rounded-xl border text-xs sm:text-sm transition-colors ${
                          isCorrect
                            ? 'bg-emerald-50 border-emerald-500 text-emerald-950 font-bold ring-1 ring-emerald-500'
                            : 'bg-slate-50/70 border-slate-200/80 text-slate-800'
                        }`}
                      >
                        <span
                          className={`w-6 h-6 rounded-lg text-xs font-extrabold flex items-center justify-center shrink-0 ${
                            isCorrect
                              ? 'bg-emerald-600 text-white'
                              : 'bg-white border border-slate-200 text-slate-700'
                          }`}
                        >
                          {getBanglaOptionLabel(key)}
                        </span>
                        <span className="leading-relaxed flex-1">{q.options[key]}</span>
                        {isCorrect && <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />}
                      </div>
                    );
                  })}
                </div>

                {/* Per-question Action Buttons */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={loadingAnswerFor === q.id}
                      onClick={() => handleToggleAnswer(q)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                        showAnswer
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                      }`}
                    >
                      {loadingAnswerFor === q.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Check className="w-3.5 h-3.5" />
                      )}
                      <span>উত্তর</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setAnalyticsModalQ(q)}
                      className="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      title="Question Analytics"
                    >
                      <PieChart className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Analytics</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenExplanation(q)}
                      className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
                      <span>ব্যাখ্যা</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (requireAuth('নোট লিখতে সাইন ইন করুন।')) setNoteModalQ(q);
                      }}
                      className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                        hasNote
                          ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                          : 'bg-white border-slate-200 text-slate-400 hover:text-indigo-600 hover:bg-slate-50'
                      }`}
                      title={hasNote ? 'নোট দেখুন / এডিট করুন' : 'ব্যক্তিগত নোট যোগ করুন'}
                    >
                      <StickyNote className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (requireAuth('রিপোর্ট করতে সাইন ইন করুন।')) setReportModalQ(q);
                      }}
                      className="p-2 rounded-xl border border-slate-200 bg-white text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      title="ভুল রিপোর্ট করুন"
                    >
                      <Flag className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleFavorite(q)}
                      className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                        isFav
                          ? 'bg-rose-50 border-rose-200 text-rose-600'
                          : 'bg-white border-slate-200 text-slate-400 hover:text-rose-500 hover:bg-slate-50'
                      }`}
                      title={isFav ? 'ফেভারিট থেকে সরান' : 'ফেভারিটে যোগ করুন'}
                    >
                      <Heart className={`w-4 h-4 ${isFav ? 'fill-rose-500' : ''}`} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Bottom Pagination */}
      {questions.length > 0 && renderPaginationBar()}

      {/* Floating Scroll Helper */}
      <button
        type="button"
        onClick={() =>
          window.scrollTo({
            top: isNearBottom ? 0 : document.documentElement.scrollHeight,
            behavior: 'smooth',
          })
        }
        className="fixed bottom-6 right-6 z-40 w-11 h-11 rounded-full bg-blue-600 hover:bg-blue-700 text-white shadow-lg flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
        title={isNearBottom ? 'উপরে যান' : 'নিচে যান'}
      >
        {isNearBottom ? <ArrowUp className="w-5 h-5" /> : <ArrowDown className="w-5 h-5" />}
      </button>

      {/* Go To Page Modal */}
      {showGoToPage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          onClick={() => setShowGoToPage(false)}
        >
          <form
            onSubmit={handleGoToPageSubmit}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-slate-200 p-5 w-full max-w-xs shadow-2xl space-y-4"
          >
            <h3 className="text-base font-extrabold text-slate-900">Go to Page</h3>
            <p className="text-xs text-slate-500">
              ১ থেকে {Math.max(1, totalPages)} এর মধ্যে পেজ নম্বর লিখুন:
            </p>
            <input
              type="number"
              min={1}
              max={Math.max(1, totalPages)}
              value={goToPageInput}
              onChange={(e) => setGoToPageInput(e.target.value)}
              autoFocus
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold outline-none focus:border-blue-600"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowGoToPage(false)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
              >
                Go
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modals */}
      <QuestionExplanationModal
        isOpen={Boolean(explanationModalQ)}
        onClose={() => setExplanationModalQ(null)}
        questionText={explanationModalQ?.question || ''}
        correctAnswer={explanationModalQ ? revealedMap[explanationModalQ.id]?.correctAnswer : undefined}
        explanation={explanationModalQ ? revealedMap[explanationModalQ.id]?.explanation : undefined}
        source={explanationModalQ?.source || explanationModalQ?.examName}
        isLoading={Boolean(explanationModalQ && loadingAnswerFor === explanationModalQ.id)}
      />

      <QuestionAnalyticsModal
        isOpen={Boolean(analyticsModalQ)}
        onClose={() => setAnalyticsModalQ(null)}
        questionId={analyticsModalQ?.id || ''}
        questionText={analyticsModalQ?.question || ''}
      />

      <QuestionNoteModal
        isOpen={Boolean(noteModalQ)}
        onClose={() => setNoteModalQ(null)}
        questionId={noteModalQ?.id || ''}
        initialNote={noteModalQ ? notesMap[noteModalQ.id] || '' : ''}
        onSaved={(text) => {
          if (noteModalQ) {
            setNotesMap((prev) => ({ ...prev, [noteModalQ.id]: text }));
          }
        }}
      />

      <QuestionReportModal
        isOpen={Boolean(reportModalQ)}
        onClose={() => setReportModalQ(null)}
        questionId={reportModalQ?.id || ''}
      />
    </div>
  );
};
