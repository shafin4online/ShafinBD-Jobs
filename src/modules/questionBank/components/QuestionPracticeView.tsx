import React, { useState, useEffect } from 'react';
import { 
  ArrowLeft, 
  ChevronLeft, 
  ChevronRight, 
  Heart, 
  CheckCircle2, 
  XCircle, 
  Lightbulb, 
  BookOpen, 
  HelpCircle, 
  RotateCcw, 
  Eye, 
  Check, 
  Award, 
  TrendingUp,
  Share2,
  BookmarkCheck,
  ListFilter,
  Search,
  Loader2,
} from 'lucide-react';
import { 
  QuestionBankQuestion, 
  QuestionBankSubject, 
  QuestionBankTopic, 
  CorrectAnswer 
} from '../../../types/questionBank';
import { markQuestionViewed, revealQuestionAnswer, saveAnswer } from '../services/progressService';
import { toggleFavorite, isFavorite } from '../services/favoriteService';

interface QuestionPracticeViewProps {
  questions: QuestionBankQuestion[];
  subject: QuestionBankSubject | null;
  topic: QuestionBankTopic | null;
  userId?: string | null;
  title?: string;
  hasMoreQuestions?: boolean;
  isLoadingMoreQuestions?: boolean;
  onLoadMoreQuestions?: () => void;
  onBack: () => void;
  onComplete?: () => void;
}

export const QuestionPracticeView: React.FC<QuestionPracticeViewProps> = ({
  questions,
  subject,
  topic,
  userId,
  title,
  hasMoreQuestions = false,
  isLoadingMoreQuestions = false,
  onLoadMoreQuestions,
  onBack,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  // Record user answers: { [questionId]: { selectedAnswer: CorrectAnswer; isCorrect: boolean } }
  const [userAnswers, setUserAnswers] = useState<Record<string, { selectedAnswer: CorrectAnswer; isCorrect: boolean }>>({});
  const [revealedSolutions, setRevealedSolutions] = useState<Record<string, { correctAnswer: CorrectAnswer; explanation: string }>>({});
  const [checkingQuestionId, setCheckingQuestionId] = useState<string | null>(null);
  // Track favorite questions: { [questionId]: boolean }
  const [favorites, setFavorites] = useState<Record<string, boolean>>({});
  // Mode toggle: 'practice' (test yourself) or 'reading' (see answer & explanation directly)
  const [viewMode, setViewMode] = useState<'practice' | 'reading'>('practice');
  // Jump drawer visibility
  const [showQuestionGrid, setShowQuestionGrid] = useState(false);
  // Completed test summary state
  const [isFinished, setIsFinished] = useState(false);
  const [practiceSearch, setPracticeSearch] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | 'easy' | 'medium' | 'hard'>('all');
  const [yearFilter, setYearFilter] = useState('all');

  const currentQuestion = questions[currentIndex] || null;
  const currentSolution = currentQuestion ? revealedSolutions[currentQuestion.id] : undefined;
  const availableYears: number[] = Array.from(
    new Set<number>(questions.map((question) => question.examYear).filter((year): year is number => typeof year === 'number'))
  ).sort((a, b) => b - a);
  const matchingQuestions = questions
    .map((question, index) => ({ question, index }))
    .filter(({ question }) => {
      const search = practiceSearch.trim().toLocaleLowerCase();
      const searchableText = [
        question.question,
        question.options?.A,
        question.options?.B,
        question.options?.C,
        question.options?.D,
        question.examName,
        question.source,
        ...(question.tags || []),
      ].filter(Boolean).join(' ').toLocaleLowerCase();
      const matchesSearch = !search || searchableText.includes(search);
      const matchesDifficulty = difficultyFilter === 'all' || question.difficulty === difficultyFilter;
      const matchesYear = yearFilter === 'all' || String(question.examYear || '') === yearFilter;
      return matchesSearch && matchesDifficulty && matchesYear;
    });

  useEffect(() => {
    if (viewMode !== 'reading' || !currentQuestion || revealedSolutions[currentQuestion.id] || !userId) return;
    const questionId = currentQuestion.id;
    setCheckingQuestionId(questionId);
    revealQuestionAnswer(questionId)
      .then((solution) => setRevealedSolutions((previous) => ({ ...previous, [questionId]: solution })))
      .catch((error) => console.warn('Could not reveal practice answer:', error))
      .finally(() => setCheckingQuestionId((current) => current === questionId ? null : current));
  }, [viewMode, currentQuestion?.id, userId, revealedSolutions]);

  // Sync viewed status and favorite state when current question changes
  useEffect(() => {
    if (!currentQuestion) return;

    if (userId) {
      // Mark as viewed in background
      markQuestionViewed(userId, currentQuestion).catch((err) =>
        console.error('Error marking question viewed:', err)
      );

      // Check favorite status
      isFavorite(userId, currentQuestion.id)
        .then((fav) => {
          setFavorites((prev) => ({ ...prev, [currentQuestion.id]: fav }));
        })
        .catch((err) => console.error('Error checking favorite:', err));
    }
  }, [currentQuestion?.id, userId]);

  if (!questions || questions.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center max-w-xl mx-auto my-6 space-y-4 shadow-sm">
        <HelpCircle className="w-12 h-12 text-slate-300 mx-auto" />
        <h3 className="text-lg font-bold text-slate-800">কোনো প্রশ্ন পাওয়া যায়নি</h3>
        <p className="text-sm text-slate-500">এই অধ্যায় বা ফিল্টারে এখনও কোনো প্রশ্ন যুক্ত করা হয়নি।</p>
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 text-sm font-semibold transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>তালিকায় ফিরে যান</span>
        </button>
      </div>
    );
  }

  // Stats calculation
  const totalAnswered = Object.keys(userAnswers).length;
  const answeredList = Object.values(userAnswers) as Array<{ selectedAnswer: CorrectAnswer; isCorrect: boolean }>;
  const correctCount = answeredList.filter((a) => a.isCorrect).length;
  const wrongCount = totalAnswered - correctCount;
  const accuracyPercent = totalAnswered > 0 ? Math.round((correctCount / totalAnswered) * 100) : 0;

  const currentAnswerRecord = currentQuestion ? userAnswers[currentQuestion.id] : null;
  const hasAnsweredCurrent = !!currentAnswerRecord;

  // Handle Option Select
  const handleSelectOption = async (optionKey: CorrectAnswer) => {
    if (!currentQuestion) return;
    if (viewMode === 'reading') return; // In reading mode, options are informational
    if (!userId) {
      alert('উত্তর যাচাই ও ব্যাখ্যা দেখতে সাইন ইন করুন।');
      return;
    }
    if (checkingQuestionId) return;
    const questionId = currentQuestion.id;
    setCheckingQuestionId(questionId);
    try {
      const result = await saveAnswer(userId, currentQuestion, optionKey);
      setUserAnswers((previous) => ({ ...previous, [questionId]: { selectedAnswer: optionKey, isCorrect: result.isCorrect } }));
      setRevealedSolutions((previous) => ({
        ...previous,
        [questionId]: { correctAnswer: result.correctAnswer, explanation: result.explanation },
      }));
    } catch (error: any) {
      alert(error?.message || 'উত্তর যাচাই করা যায়নি। আবার চেষ্টা করুন।');
    } finally {
      setCheckingQuestionId(null);
    }
  };

  // Toggle Favorite
  const handleToggleFavorite = async () => {
    if (!currentQuestion) return;
    if (!userId) {
      alert('প্রিয় প্রশ্ন সংরক্ষণ করতে অনুগ্রহ করে সাইন ইন করুন।');
      return;
    }

    const currentFav = !!favorites[currentQuestion.id];
    // Optimistic update
    setFavorites((prev) => ({ ...prev, [currentQuestion.id]: !currentFav }));

    try {
      const nowFav = await toggleFavorite(userId, currentQuestion);
      setFavorites((prev) => ({ ...prev, [currentQuestion.id]: nowFav }));
    } catch (err) {
      console.error('Error toggling favorite:', err);
      setFavorites((prev) => ({ ...prev, [currentQuestion.id]: currentFav }));
    }
  };

  const handleNext = () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      setIsFinished(true);
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
    }
  };

  const handleRestart = () => {
    setUserAnswers({});
    setRevealedSolutions({});
    setCurrentIndex(0);
    setIsFinished(false);
  };

  // Difficulty Label & Badge Color
  const getDifficultyBadge = (difficulty: string) => {
    switch (difficulty) {
      case 'easy':
        return (
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
            সহজ
          </span>
        );
      case 'hard':
        return (
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200">
            কঠিন
          </span>
        );
      default:
        return (
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200">
            মাঝারি
          </span>
        );
    }
  };

  // Option Letter in Bangla
  const getBanglaOptionLetter = (key: CorrectAnswer) => {
    switch (key) {
      case 'A': return 'ক';
      case 'B': return 'খ';
      case 'C': return 'গ';
      case 'D': return 'ঘ';
    }
  };

  // Render Finished Summary Screen
  if (isFinished) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 max-w-2xl mx-auto shadow-sm space-y-6 text-center">
        <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
          <Award className="w-9 h-9" />
        </div>

        <div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900">অনুশীলন সম্পন্ন হয়েছে!</h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {topic ? `${topic.name} অধ্যায়ের অনুশীলন সম্পন্ন হয়েছে।` : 'সকল প্রশ্নের অনুশীলন সমাপ্ত হয়েছে।'}
          </p>
        </div>

        {/* Score Stats Grid */}
        <div className="grid grid-cols-3 gap-3 p-4 bg-slate-50 rounded-2xl border border-slate-100">
          <div className="p-3 bg-white rounded-xl shadow-2xs">
            <span className="text-xs text-slate-500 font-medium">মোট প্রশ্ন</span>
            <p className="text-xl font-black text-slate-800 mt-0.5">{questions.length}</p>
          </div>
          <div className="p-3 bg-white rounded-xl shadow-2xs">
            <span className="text-xs text-emerald-600 font-medium">সঠিক উত্তর</span>
            <p className="text-xl font-black text-emerald-600 mt-0.5">{correctCount}</p>
          </div>
          <div className="p-3 bg-white rounded-xl shadow-2xs">
            <span className="text-xs text-rose-500 font-medium">ভুল উত্তর</span>
            <p className="text-xl font-black text-rose-600 mt-0.5">{wrongCount}</p>
          </div>
        </div>

        {/* Accuracy Progress */}
        <div className="p-4 bg-emerald-50/60 rounded-2xl border border-emerald-100 text-left space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-slate-700">
            <span className="flex items-center gap-1.5 text-emerald-800">
              <TrendingUp className="w-4 h-4 text-emerald-600" />
              <span>আপনার সঠিকতার হার (Accuracy)</span>
            </span>
            <span className="text-emerald-700 text-sm">{accuracyPercent}%</span>
          </div>
          <div className="w-full bg-emerald-200/60 rounded-full h-2.5 overflow-hidden">
            <div 
              className="bg-emerald-600 h-2.5 rounded-full transition-all duration-700 ease-out"
              style={{ width: `${accuracyPercent}%` }}
            />
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <button
            onClick={handleRestart}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 font-semibold text-xs sm:text-sm transition-all cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>আবার অনুশীলন করুন</span>
          </button>
          <button
            onClick={onBack}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 font-semibold text-xs sm:text-sm shadow-xs transition-all cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>টপিক তালিকায় ফিরে যান</span>
          </button>
        </div>
      </div>
    );
  }

  const isFavorited = currentQuestion ? !!favorites[currentQuestion.id] : false;

  return (
    <div className="space-y-4 max-w-4xl mx-auto">
      {/* Top Practice Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-3.5 sm:p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center justify-between sm:justify-start gap-3">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-xl transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>ফিরে যান</span>
          </button>

          <div className="text-xs text-slate-500 font-medium">
            <span>প্রশ্ন </span>
            <span className="font-extrabold text-slate-900 text-sm sm:text-base">{currentIndex + 1}</span>
            <span> / {questions.length}</span>
          </div>
        </div>

        {/* Mode Switcher and Quick Tools */}
        <div className="flex items-center justify-between sm:justify-end gap-2">
          {/* Practice Mode vs Reading Mode Toggle */}
          <div className="inline-flex p-1 bg-slate-100 rounded-xl border border-slate-200/80 text-xs font-semibold">
            <button
              onClick={() => setViewMode('practice')}
              className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                viewMode === 'practice'
                  ? 'bg-white text-emerald-800 shadow-2xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              পরীক্ষা মোড
            </button>
            <button
              onClick={() => setViewMode('reading')}
              className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                viewMode === 'reading'
                  ? 'bg-white text-emerald-800 shadow-2xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              পড়ার মোড
            </button>
          </div>

          {/* Question Grid Dropdown Trigger */}
          <button
            onClick={() => setShowQuestionGrid((prev) => !prev)}
            className="p-2 rounded-xl text-slate-600 hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer"
            title="প্রশ্নের তালিকা দেখুন"
          >
            <ListFilter className="w-4 h-4" />
          </button>

          {/* Favorite Toggle Button */}
          <button
            onClick={handleToggleFavorite}
            className={`p-2 rounded-xl border transition-all cursor-pointer flex items-center gap-1 ${
              isFavorited
                ? 'bg-rose-50 border-rose-200 text-rose-600'
                : 'border-slate-200 text-slate-400 hover:text-rose-500 hover:bg-slate-50'
            }`}
            title={isFavorited ? 'প্রিয় তালিকা থেকে বাদ দিন' : 'প্রিয় তালিকায় যুক্ত করুন'}
          >
            <Heart className={`w-4 h-4 ${isFavorited ? 'fill-rose-500' : ''}`} />
          </button>
        </div>
      </div>

      {/* Search/filter is scoped to the questions currently loaded in this practice session. */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 shadow-2xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_150px_120px] gap-2.5">
          <label className="relative">
            <span className="sr-only">Loaded question search</span>
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              value={practiceSearch}
              onChange={(event) => setPracticeSearch(event.target.value)}
              placeholder="লোড করা প্রশ্নে খুঁজুন"
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
            />
          </label>
          <label>
            <span className="sr-only">Difficulty filter</span>
            <select
              value={difficultyFilter}
              onChange={(event) => setDifficultyFilter(event.target.value as typeof difficultyFilter)}
              className="w-full py-2.5 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
            >
              <option value="all">সব কঠিনতা</option>
              <option value="easy">সহজ</option>
              <option value="medium">মাঝারি</option>
              <option value="hard">কঠিন</option>
            </select>
          </label>
          <label>
            <span className="sr-only">Exam year filter</span>
            <select
              value={yearFilter}
              onChange={(event) => setYearFilter(event.target.value)}
              className="w-full py-2.5 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
            >
              <option value="all">সব সাল</option>
              {availableYears.map((year) => <option key={year} value={String(year)}>{year}</option>)}
            </select>
          </label>
        </div>
        {(practiceSearch.trim() || difficultyFilter !== 'all' || yearFilter !== 'all') && (
          <div className="space-y-2">
            <div className="text-xs text-slate-500">বর্তমানে লোড করা {questions.length}টি প্রশ্নের মধ্যে {matchingQuestions.length}টি মিলেছে।</div>
            <div className="grid gap-1.5">
              {matchingQuestions.slice(0, 6).map(({ question, index }) => (
                <button
                  key={question.id}
                  type="button"
                  onClick={() => { setCurrentIndex(index); setPracticeSearch(''); }}
                  className="w-full text-left px-3 py-2 rounded-lg bg-slate-50 hover:bg-emerald-50 border border-slate-100 text-xs sm:text-sm text-slate-700 line-clamp-2"
                >
                  <span className="font-bold text-emerald-700 mr-2">প্রশ্ন {index + 1}</span>
                  {question.question}
                </button>
              ))}
              {matchingQuestions.length === 0 && <p className="text-xs text-slate-500">কোনো মিল পাওয়া যায়নি।</p>}
            </div>
          </div>
        )}
      </div>

      {/* Quick Jump Drawer (if open) */}
      {showQuestionGrid && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm animate-in fade-in duration-200">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-slate-700">দ্রুত যেকোনো প্রশ্নে যান:</span>
            <span className="text-[11px] text-slate-400">মোট {questions.length}টি প্রশ্ন</span>
          </div>
          <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto pr-1">
            {questions.map((q, idx) => {
              const ans = userAnswers[q.id];
              let btnClass = 'bg-slate-100 text-slate-700 border-slate-200';
              if (ans) {
                btnClass = ans.isCorrect
                  ? 'bg-emerald-600 text-white border-emerald-600 font-bold'
                  : 'bg-rose-600 text-white border-rose-600 font-bold';
              }
              if (idx === currentIndex) {
                btnClass += ' ring-2 ring-emerald-500 ring-offset-2';
              }

              return (
                <button
                  key={q.id}
                  onClick={() => {
                    setCurrentIndex(idx);
                    setShowQuestionGrid(false);
                  }}
                  className={`w-8 h-8 rounded-lg text-xs font-semibold flex items-center justify-center border transition-all cursor-pointer ${btnClass}`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Question Card */}
      {currentQuestion && (
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden p-5 sm:p-7 space-y-6">
          {/* Question Metadata Tags */}
          <div className="flex items-center justify-between flex-wrap gap-2 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2 flex-wrap">
              {getDifficultyBadge(currentQuestion.difficulty)}

              {currentQuestion.source && (
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
                  {currentQuestion.source}
                </span>
              )}

              {currentQuestion.examName && (
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200">
                  {currentQuestion.examName}
                  {currentQuestion.examYear ? ` (${currentQuestion.examYear})` : ''}
                </span>
              )}
            </div>

            {currentQuestion.tags && currentQuestion.tags.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap">
                {currentQuestion.tags.slice(0, 2).map((tag, tIdx) => (
                  <span key={tIdx} className="text-[10px] text-slate-500 bg-slate-50 px-1.5 py-0.5 rounded-md border border-slate-200/60">
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Question Prompt */}
          <div>
            <div className="flex items-start gap-2.5">
              <span className="font-extrabold text-emerald-700 text-base sm:text-lg shrink-0 mt-0.5">
                {currentIndex + 1}.
              </span>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 leading-relaxed font-sans">
                {currentQuestion.question}
              </h2>
            </div>
          </div>

          {/* Options Grid */}
          <div className="space-y-3 pt-2">
            {(['A', 'B', 'C', 'D'] as CorrectAnswer[]).map((optionKey) => {
              const optionText = currentQuestion.options[optionKey];
              if (!optionText) return null;

              const isSelected = currentAnswerRecord?.selectedAnswer === optionKey;
              const isCorrectOption = optionKey === currentSolution?.correctAnswer;
              const showSolution = Boolean(currentSolution && (viewMode === 'reading' || hasAnsweredCurrent));

              let optionStyle = 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/70 text-slate-800';
              let badgeStyle = 'bg-slate-100 text-slate-700 border-slate-200';

              if (showSolution) {
                if (isCorrectOption) {
                  optionStyle = 'bg-emerald-50/90 border-emerald-500 text-emerald-950 font-semibold ring-1 ring-emerald-500';
                  badgeStyle = 'bg-emerald-600 text-white border-emerald-600';
                } else if (isSelected && !currentAnswerRecord?.isCorrect) {
                  optionStyle = 'bg-rose-50/90 border-rose-400 text-rose-950 ring-1 ring-rose-400';
                  badgeStyle = 'bg-rose-600 text-white border-rose-600';
                } else {
                  optionStyle = 'bg-slate-50/50 border-slate-200 text-slate-500 opacity-80';
                  badgeStyle = 'bg-slate-100 text-slate-400 border-slate-200';
                }
              }

              return (
                <button
                  key={optionKey}
                  onClick={() => handleSelectOption(optionKey)}
                  disabled={viewMode === 'reading' || hasAnsweredCurrent || checkingQuestionId === currentQuestion.id}
                  className={`w-full flex items-center justify-between gap-3 p-3.5 sm:p-4 rounded-xl border text-left transition-all duration-150 cursor-pointer ${optionStyle} ${
                    viewMode === 'reading' || hasAnsweredCurrent ? 'cursor-default' : 'active:scale-99'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className={`w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center border shrink-0 transition-colors ${badgeStyle}`}>
                      {getBanglaOptionLetter(optionKey)}
                    </span>
                    <span className="text-xs sm:text-sm font-medium leading-relaxed">
                      {optionText}
                    </span>
                  </div>

                  {showSolution && (
                    <div className="shrink-0">
                      {isCorrectOption ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                      ) : isSelected && !currentAnswerRecord?.isCorrect ? (
                        <XCircle className="w-5 h-5 text-rose-500" />
                      ) : null}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Explanation Section (Revealed when answered or in Reading Mode) */}
          {(viewMode === 'reading' || hasAnsweredCurrent) && currentSolution && (
            <div className="mt-6 p-4 sm:p-5 rounded-2xl bg-amber-50/60 border border-amber-200/80 space-y-2.5 animate-in fade-in duration-200">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-bold text-amber-900">
                  <Lightbulb className="w-4 h-4 text-amber-600" />
                  <span>ব্যাখ্যা ও সঠিক উত্তর:</span>
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-800 bg-emerald-100/80 border border-emerald-300 px-2.5 py-0.5 rounded-md">
                  <Check className="w-3.5 h-3.5" />
                  <span>সঠিক উত্তর: ({getBanglaOptionLetter(currentSolution.correctAnswer)})</span>
                </span>
              </div>

              <div className="text-xs sm:text-sm text-slate-800 leading-relaxed font-sans pt-1">
                {currentSolution.explanation ? (
                  currentSolution.explanation
                ) : (
                  <span className="text-slate-500 italic">এই প্রশ্নের জন্য অতিরিক্ত কোনো ব্যাখ্যা নেই।</span>
                )}
              </div>
            </div>
          )}

          {/* Bottom Navigation Buttons */}
          <div className="flex items-center justify-between pt-4 border-t border-slate-100">
            <button
              onClick={handlePrev}
              disabled={currentIndex === 0}
              className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold px-4 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>পূর্ববর্তী</span>
            </button>

            <div className="text-xs text-slate-400 font-medium">
              সঠিক: <span className="font-bold text-emerald-600">{correctCount}</span> | ভুল: <span className="font-bold text-rose-600">{wrongCount}</span>
            </div>

            <button
              onClick={handleNext}
              className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold px-5 py-2 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 shadow-xs transition-all cursor-pointer"
            >
              <span>{currentIndex === questions.length - 1 ? 'সমাপ্তি' : 'পরবর্তী'}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
      {hasMoreQuestions && onLoadMoreQuestions && (
        <div className="flex flex-col items-center gap-1.5">
          <button
            type="button"
            onClick={onLoadMoreQuestions}
            disabled={isLoadingMoreQuestions}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white hover:bg-slate-700 disabled:opacity-60 font-semibold text-sm transition-colors"
          >
            {isLoadingMoreQuestions ? <Loader2 className="w-4 h-4 animate-spin" /> : <BookOpen className="w-4 h-4" />}
            {isLoadingMoreQuestions ? 'লোড হচ্ছে…' : 'আরও প্রশ্ন আনুন'}
          </button>
          <span className="text-[11px] text-slate-400">একবারে আরও ৫০টি প্রশ্ন যোগ হবে।</span>
        </div>
      )}
    </div>
  );
};
