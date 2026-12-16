import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Search,
  X,
  ChevronLeft,
  ChevronRight,
  Check,
  Lightbulb,
  PieChart,
  Heart,
  Loader2,
  SlidersHorizontal,
} from 'lucide-react';
import {
  CorrectAnswer,
  QuestionBankQuestion,
  QuestionBankSubject,
} from '../../../types/questionBank';
import { getQuestions } from '../services/questionService';
import {
  markQuestionsReadBatch,
  revealQuestionAnswer,
} from '../services/progressService';
import { toggleFavorite, getUserFavoritesMap } from '../services/favoriteService';
import {
  QuestionAnalyticsModal,
  QuestionExplanationModal,
  getBanglaOptionLabel,
} from './QuestionModals';

const EXAM_CATEGORIES = [
  { id: 'all', label: 'All Categories' },
  { id: 'bcs', label: 'BCS' },
  { id: 'bank', label: 'BANK' },
  { id: 'ntrca', label: 'NTRCA' },
  { id: 'primary', label: 'Primary (DPE)' },
  { id: 'bjs', label: 'BJS' },
  { id: 'bar', label: 'BAR Council' },
  { id: '9th', label: '9th To 13th Grade' },
  { id: '14th', label: '14th To 20th Grade' },
  { id: 'iba', label: 'IBA' },
  { id: 'others', label: 'Others' },
];

interface SmartSearchViewProps {
  subjects: QuestionBankSubject[];
  userId?: string | null;
  onBack: () => void;
  onOpenAuthModal?: () => void;
}

function highlightMatch(text: string, query: string): React.ReactNode {
  const trimmed = query.trim();
  if (!trimmed) return text;
  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
  return parts.map((part, i) =>
    part.toLowerCase() === trimmed.toLowerCase() ? (
      <mark key={i} className="bg-amber-200/90 text-slate-950 rounded px-0.5 font-bold">
        {part}
      </mark>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    )
  );
}

export const SmartSearchView: React.FC<SmartSearchViewProps> = ({
  subjects,
  userId,
  onBack,
  onOpenAuthModal,
}) => {
  const [queryInput, setQueryInput] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [subjectId, setSubjectId] = useState('all');
  const [year, setYear] = useState('all');
  const [page, setPage] = useState(1);

  const [results, setResults] = useState<QuestionBankQuestion[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  const [revealedMap, setRevealedMap] = useState<
    Record<string, { correctAnswer: CorrectAnswer; explanation: string; visible: boolean }>
  >({});
  const [loadingAnsId, setLoadingAnsId] = useState<string | null>(null);
  const [favoriteMap, setFavoriteMap] = useState<Record<string, boolean>>({});
  const [readMap, setReadMap] = useState<Record<string, boolean>>({});

  const [explanationQ, setExplanationQ] = useState<QuestionBankQuestion | null>(null);
  const [analyticsQ, setAnalyticsQ] = useState<QuestionBankQuestion | null>(null);

  const pageSize = 50;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  const runSearch = async (targetQuery: string, targetPage: number) => {
    const q = targetQuery.trim();
    if (!q && category === 'all' && subjectId === 'all' && year === 'all') {
      setResults([]);
      setTotalCount(0);
      setHasSearched(false);
      return;
    }
    setIsSearching(true);
    setHasSearched(true);
    try {
      const res = await getQuestions({
        search: q || undefined,
        examCategory: category !== 'all' ? category : undefined,
        subjectId: subjectId !== 'all' ? subjectId : undefined,
        examYear: year !== 'all' ? year : undefined,
        page: targetPage,
        limitCount: pageSize,
        onlyActive: true,
        includeTotal: true,
      });
      setResults(res.questions);
      setTotalCount(res.totalCount ?? res.questions.length);
      if (userId && res.questions.length > 0) {
        const favs = await getUserFavoritesMap(
          userId,
          res.questions.map((item) => item.id)
        );
        setFavoriteMap((prev) => ({ ...prev, ...favs }));
      }
    } finally {
      setIsSearching(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setActiveQuery(queryInput);
      setPage(1);
      if (queryInput.trim().length >= 2 || category !== 'all' || subjectId !== 'all' || year !== 'all') {
        void runSearch(queryInput, 1);
      } else {
        setResults([]);
        setTotalCount(0);
        setHasSearched(false);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [queryInput, category, subjectId, year]);

  const handleToggleAnswer = async (q: QuestionBankQuestion) => {
    const existing = revealedMap[q.id];
    if (existing) {
      setRevealedMap((prev) => ({ ...prev, [q.id]: { ...existing, visible: !existing.visible } }));
      return;
    }
    if (!userId) {
      onOpenAuthModal?.();
      return;
    }
    setLoadingAnsId(q.id);
    try {
      const sol = await revealQuestionAnswer(q.id);
      setRevealedMap((prev) => ({ ...prev, [q.id]: { ...sol, visible: true } }));
    } catch (err: any) {
      alert(err?.message || 'উত্তর লোড করা যায়নি।');
    } finally {
      setLoadingAnsId(null);
    }
  };

  const handleOpenExplanation = async (q: QuestionBankQuestion) => {
    setExplanationQ(q);
    if (revealedMap[q.id]) return;
    if (!userId) {
      setExplanationQ(null);
      onOpenAuthModal?.();
      return;
    }
    setLoadingAnsId(q.id);
    try {
      const sol = await revealQuestionAnswer(q.id);
      setRevealedMap((prev) => ({ ...prev, [q.id]: { ...sol, visible: false } }));
    } catch (err: any) {
      setExplanationQ(null);
      alert(err?.message || 'ব্যাখ্যা লোড করা যায়নি।');
    } finally {
      setLoadingAnsId(null);
    }
  };

  const handleFavorite = async (q: QuestionBankQuestion) => {
    if (!userId) {
      onOpenAuthModal?.();
      return;
    }
    const prev = Boolean(favoriteMap[q.id]);
    setFavoriteMap((m) => ({ ...m, [q.id]: !prev }));
    try {
      const nowFav = await toggleFavorite(userId, q);
      setFavoriteMap((m) => ({ ...m, [q.id]: nowFav }));
    } catch {
      setFavoriteMap((m) => ({ ...m, [q.id]: prev }));
    }
  };

  const handleMarkRead = async (q: QuestionBankQuestion) => {
    if (!userId) {
      onOpenAuthModal?.();
      return;
    }
    const next = !readMap[q.id];
    setReadMap((m) => ({ ...m, [q.id]: next }));
    try {
      await markQuestionsReadBatch([q.id], next);
    } catch {
      setReadMap((m) => ({ ...m, [q.id]: !next }));
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-4 pb-12">
      {/* Header */}
      <div className="rounded-2xl bg-gradient-to-r from-indigo-700 to-blue-700 text-white p-4 sm:p-5 shadow-md flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div>
          <h1 className="text-lg sm:text-xl font-black">Smart Search</h1>
          <p className="text-xs text-blue-100">
            যেকোনো প্রশ্ন, অপশন, পরীক্ষা বা সাল লিখে দ্রুত খুঁজে নিন
          </p>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            placeholder="প্রশ্ন খুঁজুন... (যেমন: চর্যাপদ, সংবিধান, 45th BCS)"
            className="w-full pl-10 pr-10 py-3 rounded-xl border border-slate-300 bg-slate-50 text-sm font-medium outline-none focus:border-blue-600 focus:bg-white"
          />
          {queryInput && (
            <button
              type="button"
              onClick={() => setQueryInput('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full text-slate-400 hover:bg-slate-200 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="relative">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full py-2.5 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm font-bold text-slate-700 outline-none focus:border-blue-500"
            >
              {EXAM_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <select
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}
            className="w-full py-2.5 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm font-bold text-slate-700 outline-none focus:border-blue-500"
          >
            <option value="all">সকল বিষয় (All Topics)</option>
            {subjects.map((sub) => (
              <option key={sub.id} value={sub.id}>
                {sub.name}
              </option>
            ))}
          </select>

          <select
            value={year}
            onChange={(e) => setYear(e.target.value)}
            className="w-full py-2.5 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm font-bold text-slate-700 outline-none focus:border-blue-500"
          >
            <option value="all">সকল সাল (All Years)</option>
            {Array.from({ length: 20 }, (_, i) => new Date().getFullYear() - i).map((yr) => (
              <option key={yr} value={String(yr)}>
                {yr}
              </option>
            ))}
          </select>
        </div>

        {/* Quick suggestions */}
        {!hasSearched && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[11px] font-bold text-slate-400 mr-1 inline-flex items-center gap-1">
              <SlidersHorizontal className="w-3 h-3" /> জনপ্রিয় সার্চ:
            </span>
            {['চর্যাপদ', 'সন্ধি', 'রবীন্দ্রনাথ', 'সংবিধান', 'মুক্তিযুদ্ধ'].map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => setQueryInput(chip)}
                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-xs font-semibold text-slate-600 cursor-pointer"
              >
                {chip}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Results Area */}
      {isSearching ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500 flex items-center justify-center gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
          <span className="text-sm font-semibold">প্রশ্ন খোঁজা হচ্ছে…</span>
        </div>
      ) : !hasSearched ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-2">
          <Search className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-base font-extrabold text-slate-800">প্রশ্ন খুঁজতে টাইপ করুন</h3>
          <p className="text-xs text-slate-500">
            অন্তত ২ অক্ষর লিখুন অথবা ক্যাটাগরি/বিষয় সিলেক্ট করুন।
          </p>
        </div>
      ) : results.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
          <h3 className="text-base font-extrabold text-slate-800">কোনো মিল পাওয়া যায়নি</h3>
          <p className="text-xs text-slate-500">অন্য কীওয়ার্ড বা ফিল্টার দিয়ে আবার চেষ্টা করুন।</p>
        </div>
      ) : (
        <div className="space-y-3.5">
          <div className="flex items-center justify-between text-xs font-bold text-slate-600 px-1">
            <span>মোট {totalCount.toLocaleString('en-US')}টি প্রশ্ন পাওয়া গেছে</span>
            <span>
              পেজ {page} / {totalPages}
            </span>
          </div>

          {results.map((q, idx) => {
            const sol = revealedMap[q.id];
            const showAns = Boolean(sol?.visible);
            const optionKeys = (['A', 'B', 'C', 'D', 'E'] as CorrectAnswer[]).filter(
              (k) => Boolean(q.options?.[k])
            );

            return (
              <article key={q.id} className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {q.examName && (
                      <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-bold">
                        {q.examName}
                        {q.examYear ? ` (${q.examYear})` : ''}
                      </span>
                    )}
                    {q.source && <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold">{q.source}</span>}
                  </div>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(readMap[q.id])}
                      onChange={() => handleMarkRead(q)}
                      className="accent-emerald-600 w-3.5 h-3.5"
                    />
                    <span className="text-[11px] font-semibold">Mark as read</span>
                  </label>
                </div>

                <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-relaxed">
                  <span className="text-blue-700 font-extrabold mr-1.5">
                    {(page - 1) * pageSize + idx + 1}.
                  </span>
                  {highlightMatch(q.question, activeQuery)}
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {optionKeys.map((k) => {
                    const isCorrect = showAns && sol?.correctAnswer === k;
                    return (
                      <div
                        key={k}
                        className={`flex items-start gap-2 p-2.5 rounded-xl border text-xs sm:text-sm ${
                          isCorrect
                            ? 'bg-emerald-50 border-emerald-500 text-emerald-950 font-bold'
                            : 'bg-slate-50 border-slate-200/80 text-slate-800'
                        }`}
                      >
                        <span
                          className={`w-6 h-6 rounded-lg text-xs font-extrabold flex items-center justify-center shrink-0 ${
                            isCorrect ? 'bg-emerald-600 text-white' : 'bg-white border border-slate-200'
                          }`}
                        >
                          {getBanglaOptionLabel(k)}
                        </span>
                        <span className="leading-relaxed">
                          {highlightMatch(q.options[k] || '', activeQuery)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-100">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={loadingAnsId === q.id}
                      onClick={() => handleToggleAnswer(q)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 cursor-pointer ${
                        showAns
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      }`}
                    >
                      {loadingAnsId === q.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                      <span>উত্তর দেখুন</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenExplanation(q)}
                      className="px-3 py-1.5 rounded-xl bg-amber-50 text-amber-900 border border-amber-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
                      <span>ব্যাখ্যা দেখুন</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setAnalyticsQ(q)}
                      className="px-3 py-1.5 rounded-xl bg-blue-50 text-blue-800 border border-blue-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <PieChart className="w-3.5 h-3.5" />
                      <span>Analytics</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleFavorite(q)}
                    className={`p-2 rounded-xl border cursor-pointer ${
                      favoriteMap[q.id]
                        ? 'bg-rose-50 border-rose-200 text-rose-600'
                        : 'border-slate-200 text-slate-400 hover:text-rose-500'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${favoriteMap[q.id] ? 'fill-rose-500' : ''}`} />
                  </button>
                </div>
              </article>
            );
          })}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => {
                  const next = page - 1;
                  setPage(next);
                  void runSearch(activeQuery, next);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold disabled:opacity-40 cursor-pointer inline-flex items-center gap-1"
              >
                <ChevronLeft className="w-4 h-4" /> Previous
              </button>
              <span className="px-3 py-2 text-xs font-extrabold text-slate-700">
                {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => {
                  const next = page + 1;
                  setPage(next);
                  void runSearch(activeQuery, next);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold disabled:opacity-40 cursor-pointer inline-flex items-center gap-1"
              >
                Next <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      )}

      <QuestionExplanationModal
        isOpen={Boolean(explanationQ)}
        onClose={() => setExplanationQ(null)}
        questionText={explanationQ?.question || ''}
        correctAnswer={explanationQ ? revealedMap[explanationQ.id]?.correctAnswer : undefined}
        explanation={explanationQ ? revealedMap[explanationQ.id]?.explanation : undefined}
        source={explanationQ?.source || explanationQ?.examName}
        isLoading={Boolean(explanationQ && loadingAnsId === explanationQ.id)}
      />

      <QuestionAnalyticsModal
        isOpen={Boolean(analyticsQ)}
        onClose={() => setAnalyticsQ(null)}
        questionId={analyticsQ?.id || ''}
        questionText={analyticsQ?.question || ''}
      />
    </div>
  );
};
