import React, { useState, useMemo, useEffect } from 'react';
import {
  BookOpen,
  Search,
  Filter,
  Award,
  Calendar,
  Clock,
  CheckCircle2,
  Trophy,
  PlayCircle,
  FileText,
  Printer,
  ChevronRight,
  Flame,
  Bookmark,
  Sparkles,
  ArrowRight,
  X,
  Check,
  RotateCcw,
  HelpCircle,
  GraduationCap,
  Layers,
  Zap,
  Target,
  BarChart2,
  AlertCircle,
  Eye,
  EyeOff,
  Share2,
} from 'lucide-react';
import { JobSolutionExam, JobSolutionCategory } from '../../../types/jobSolution';
import { QuizQuestionSnapshot, CorrectAnswer } from '../../../types/questionBank';
import { toBanglaNumber, toBanglaOptionLabel } from '../../../utils/banglaNumber';
import { ModelTestPdfModal } from './pdf/ModelTestPdfModal';
import { LiveModelTest } from '../../../types/modelTest';
import { Timestamp } from 'firebase/firestore';

const FALLBACK_CATEGORY_LABELS: Record<JobSolutionCategory, string> = {
  bcs: '১০ম-৪৬তম বিসিএস প্রিলিমিনারি',
  primary: 'প্রাথমিক সহকারী শিক্ষক নিয়োগ',
  bank: 'সরকারি ও বেসরকারি ব্যাংক জব সলিউশন',
  ntrca: 'শিক্ষক নিবন্ধন (NTRCA)',
  ministry: 'মন্ত্রণালয় ও সরকারি অধিদপ্তর',
};

async function requestArchiveReview(
  examId: string,
  questionIds: string[],
  selectedAnswers?: Record<string, CorrectAnswer | null>
) {
  const response = await fetch('/api/question-bank/archive-review', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ examId, questionIds, selectedAnswers, negativeMarking: 0.5 }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.success) throw new Error(data.error || 'সমাধান লোড করা যায়নি।');
  return data;
}

interface JobSolutionsArchiveViewProps {
  onBackToSubjects: () => void;
  userId?: string | null;
}

export const JobSolutionsArchiveView: React.FC<JobSolutionsArchiveViewProps> = ({
  onBackToSubjects,
  userId,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'all' | JobSolutionCategory>('all');
  const [selectedYear, setSelectedYear] = useState<number | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [archiveExams, setArchiveExams] = useState<JobSolutionExam[]>([]);
  const [categoryLabels, setCategoryLabels] = useState<Record<JobSolutionCategory, string>>(FALLBACK_CATEGORY_LABELS);
  const [archiveLoading, setArchiveLoading] = useState(true);
  const [archiveError, setArchiveError] = useState('');

  // Active Modals & Modes
  const [studyExam, setStudyExam] = useState<JobSolutionExam | null>(null);
  const [mockExam, setMockExam] = useState<JobSolutionExam | null>(null);
  const [specialPracticeExam, setSpecialPracticeExam] = useState<JobSolutionExam | null>(null);
  const [pdfExam, setPdfExam] = useState<JobSolutionExam | null>(null);

  // Study Mode State
  const [revealedAnswers, setRevealedAnswers] = useState<Record<string, boolean>>({});
  const [revealedSolutions, setRevealedSolutions] = useState<Record<string, { correctAnswer: CorrectAnswer; explanation: string }>>({});
  const [revealAllInStudy, setRevealAllInStudy] = useState(false);

  // Special Practice Mode State
  const [practiceSubjectFilter, setPracticeSubjectFilter] = useState<string>('all');
  const [practiceSpeedSeconds, setPracticeSpeedSeconds] = useState<number>(45); // seconds per question
  const [practiceTimerRemaining, setPracticeTimerRemaining] = useState<number>(45);
  const [practiceNegativeMark, setPracticeNegativeMark] = useState<number>(0.50);
  const [practiceQuestionLimit, setPracticeQuestionLimit] = useState<number | 'all'>('all');
  const [practiceCurrentIndex, setPracticeCurrentIndex] = useState<number>(0);
  const [practiceUserAnswers, setPracticeUserAnswers] = useState<Record<string, CorrectAnswer>>({});
  const [practiceSolutions, setPracticeSolutions] = useState<Record<string, { correctAnswer: CorrectAnswer; explanation: string }>>({});
  const [practicePendingQuestionId, setPracticePendingQuestionId] = useState<string | null>(null);
  const [practiceIsFinished, setPracticeIsFinished] = useState<boolean>(false);
  const [practiceShowInstantExplanation, setPracticeShowInstantExplanation] = useState<boolean>(true);

  // Mock Test State
  const [mockAnswers, setMockAnswers] = useState<Record<string, CorrectAnswer | null>>({});
  const [mockSolutions, setMockSolutions] = useState<Record<string, { correctAnswer: CorrectAnswer; explanation: string }>>({});
  const [mockScoreResult, setMockScoreResult] = useState<{ score: number; correct: number; wrong: number; skipped: number; total: number; percentage: number } | null>(null);
  const [isSubmittingMock, setIsSubmittingMock] = useState(false);
  const [mockTimeRemaining, setMockTimeRemaining] = useState<number>(0);
  const [isMockSubmitted, setIsMockSubmitted] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setArchiveLoading(true);
    fetch('/api/question-bank/archive')
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data.success) throw new Error(data.error || 'আর্কাইভ লোড করা যায়নি।');
        if (!cancelled) {
          setArchiveExams(data.exams || []);
          setCategoryLabels({ ...FALLBACK_CATEGORY_LABELS, ...(data.categories || {}) });
          setArchiveError('');
        }
      })
      .catch((error) => {
        if (!cancelled) setArchiveError(error instanceof Error ? error.message : 'আর্কাইভ লোড করা যায়নি।');
      })
      .finally(() => {
        if (!cancelled) setArchiveLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  // Unique years list
  const availableYears = useMemo(() => {
    const years: number[] = Array.from(new Set<number>(archiveExams.map((e) => Number(e.examYear))));
    return years.sort((a, b) => b - a);
  }, [archiveExams]);

  // Filtered Exams
  const filteredExams = useMemo(() => {
    return archiveExams.filter((exam) => {
      const matchCategory = selectedCategory === 'all' || exam.category === selectedCategory;
      const matchYear = selectedYear === 'all' || exam.examYear === selectedYear;
      const matchSearch =
        searchQuery.trim() === '' ||
        exam.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        exam.organization.toLowerCase().includes(searchQuery.toLowerCase()) ||
        exam.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        exam.tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchCategory && matchYear && matchSearch;
    });
  }, [archiveExams, selectedCategory, selectedYear, searchQuery]);

  // Handle Start Study Mode
  const handleOpenStudy = (exam: JobSolutionExam) => {
    setStudyExam(exam);
    setRevealedAnswers({});
    setRevealAllInStudy(false);
  };

  const handleSpecialPracticeAnswer = async (questionId: string, selectedAnswer: CorrectAnswer) => {
    if (!specialPracticeExam || practiceUserAnswers[questionId] || practicePendingQuestionId) return;
    setPracticePendingQuestionId(questionId);
    try {
      const data = await requestArchiveReview(specialPracticeExam.id, [questionId], { [questionId]: selectedAnswer });
      const solution = data.questions?.[0];
      if (!solution) throw new Error('Answer review was not returned.');
      setPracticeUserAnswers((previous) => ({ ...previous, [questionId]: selectedAnswer }));
      setPracticeSolutions((previous) => ({
        ...previous,
        [questionId]: { correctAnswer: solution.correctAnswer, explanation: solution.explanation || '' },
      }));
    } catch (error: any) {
      alert(error?.message || 'উত্তর যাচাই করা যায়নি।');
    } finally {
      setPracticePendingQuestionId(null);
    }
  };

  const handleOpenPdf = async (exam: JobSolutionExam) => {
    try {
      const data = await requestArchiveReview(exam.id, exam.questions.map((question) => question.id));
      const solutions = new Map((data.questions || []).map((solution: any) => [solution.id, solution]));
      setPdfExam({
        ...exam,
        questions: exam.questions.map((question) => ({ ...question, ...(solutions.get(question.id) as Record<string, any> | undefined) })),
      });
    } catch (error: any) {
      alert(error?.message || 'প্রশ্নপত্রের সমাধান লোড করা যায়নি।');
    }
  };

  const toggleRevealAnswer = async (exam: JobSolutionExam, qId: string) => {
    if (revealedAnswers[qId]) {
      setRevealedAnswers((prev) => ({ ...prev, [qId]: false }));
      return;
    }
    try {
      const result = await requestArchiveReview(exam.id, [qId]);
      const solution = result.questions?.[0];
      if (solution) {
        setRevealedSolutions((prev) => ({ ...prev, [qId]: { correctAnswer: solution.correctAnswer, explanation: solution.explanation || '' } }));
        setRevealedAnswers((prev) => ({ ...prev, [qId]: true }));
      }
    } catch (error: any) {
      alert(error?.message || 'সমাধান লোড করা যায়নি।');
    }
  };

  const handleToggleRevealAll = async () => {
    if (!studyExam) return;
    const nextVal = !revealAllInStudy;
    setRevealAllInStudy(nextVal);
    if (!nextVal) {
      setRevealedAnswers({});
      return;
    }
    try {
      const ids = studyExam.questions.map((question) => question.id);
      const result = await requestArchiveReview(studyExam.id, ids);
      const solutions: Record<string, { correctAnswer: CorrectAnswer; explanation: string }> = {};
      for (const item of result.questions || []) solutions[item.id] = { correctAnswer: item.correctAnswer, explanation: item.explanation || '' };
      setRevealedSolutions((previous) => ({ ...previous, ...solutions }));
      const updated: Record<string, boolean> = {};
      ids.forEach((id) => { updated[id] = true; });
      setRevealedAnswers(updated);
    } catch (error: any) {
      alert(error?.message || 'সমাধান লোড করা যায়নি।');
    }
  };

  // Special Practice Questions Filtered
  const practiceQuestions = useMemo(() => {
    if (!specialPracticeExam) return [];
    let list = [...specialPracticeExam.questions];
    if (practiceSubjectFilter !== 'all') {
      list = list.filter((q) => q.subjectId === practiceSubjectFilter);
    }
    if (practiceQuestionLimit !== 'all' && typeof practiceQuestionLimit === 'number') {
      list = list.slice(0, practiceQuestionLimit);
    }
    return list;
  }, [specialPracticeExam, practiceSubjectFilter, practiceQuestionLimit]);

  // Handle Start Special Practice Mode
  const handleOpenSpecialPractice = (exam: JobSolutionExam) => {
    setSpecialPracticeExam(exam);
    setPracticeSubjectFilter('all');
    setPracticeCurrentIndex(0);
    setPracticeUserAnswers({});
    setPracticeSolutions({});
    setPracticeIsFinished(false);
    setPracticeTimerRemaining(practiceSpeedSeconds);
  };

  // Practice Countdown Timer
  useEffect(() => {
    if (!specialPracticeExam || practiceIsFinished || practiceQuestions.length === 0) return;
    if (practiceSpeedSeconds === 0) return; // no timer

    const interval = setInterval(() => {
      setPracticeTimerRemaining((prev) => {
        if (prev <= 1) {
          // auto advance or timeout
          if (practiceCurrentIndex < practiceQuestions.length - 1) {
            setPracticeCurrentIndex((curr) => curr + 1);
            return practiceSpeedSeconds;
          } else {
            setPracticeIsFinished(true);
            return 0;
          }
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [specialPracticeExam, practiceCurrentIndex, practiceIsFinished, practiceQuestions.length, practiceSpeedSeconds]);

  // Special Practice Score Calculation
  const practiceScoreResult = useMemo(() => {
    if (!specialPracticeExam || !practiceIsFinished || practiceQuestions.length === 0) return null;
    let correct = 0;
    let wrong = 0;
    let skipped = 0;

    practiceQuestions.forEach((q) => {
      const ans = practiceUserAnswers[q.id];
      if (!ans) {
        skipped++;
      } else if (ans === practiceSolutions[q.id]?.correctAnswer) {
        correct++;
      } else {
        wrong++;
      }
    });

    const netScore = Math.max(0, correct - wrong * practiceNegativeMark);
    return {
      correct,
      wrong,
      skipped,
      total: practiceQuestions.length,
      netScore: Math.round(netScore * 100) / 100,
      accuracy: Math.round((correct / (practiceQuestions.length || 1)) * 100),
    };
  }, [specialPracticeExam, practiceIsFinished, practiceQuestions, practiceUserAnswers, practiceSolutions, practiceNegativeMark]);

  // Handle Mock Test Mode
  const handleOpenMockTest = (exam: JobSolutionExam) => {
    setMockExam(exam);
    setMockAnswers({});
    setMockSolutions({});
    setMockScoreResult(null);
    setMockTimeRemaining((exam.durationMinutes || 60) * 60);
    setIsMockSubmitted(false);
  };

  const handleSubmitArchiveMock = async () => {
    if (!mockExam || isSubmittingMock) return;
    setIsSubmittingMock(true);
    try {
      const selectedAnswers: Record<string, CorrectAnswer | null> = {};
      mockExam.questions.forEach((question) => { selectedAnswers[question.id] = mockAnswers[question.id] || null; });
      const result = await requestArchiveReview(mockExam.id, mockExam.questions.map((question) => question.id), selectedAnswers);
      const solutions: Record<string, { correctAnswer: CorrectAnswer; explanation: string }> = {};
      for (const item of result.questions || []) solutions[item.id] = { correctAnswer: item.correctAnswer, explanation: item.explanation || '' };
      setMockSolutions(solutions);
      setMockScoreResult(result.result || null);
      setIsMockSubmitted(true);
    } catch (error: any) {
      alert(error?.message || 'পরীক্ষার উত্তর যাচাই করা যায়নি।');
    } finally {
      setIsSubmittingMock(false);
    }
  };

  // PDF Adapter for LiveModelTest modal
  const pdfAdapterModelTest: LiveModelTest | null = useMemo(() => {
    if (!pdfExam) return null;
    return {
      id: pdfExam.id,
      title: pdfExam.title,
      category: pdfExam.category === 'bcs' ? 'bcs' : pdfExam.category === 'primary' ? 'primary' : 'bank',
      categoryName: pdfExam.categoryName,
      description: pdfExam.description,
      instructions: [
        'প্রতিটি প্রশ্নের মান ১ নম্বর।',
        'ভুল উত্তরের জন্য ০.৫০ নম্বর কাটা যাবে।',
        'কালো বলপয়েন্ট কলম দিয়ে ওএমআর শিটের বৃত্ত সম্পূর্ণ ভরাট করুন।',
      ],
      totalQuestions: pdfExam.questions.length,
      totalMarks: pdfExam.totalMarks,
      durationMinutes: pdfExam.durationMinutes,
      negativeMarking: 0.5,
      passMarks: Math.round(pdfExam.totalMarks * 0.4),
      startsAt: Timestamp.now(),
      endsAt: Timestamp.now(),
      resultPublishAt: Timestamp.now(),
      status: 'ended',
      totalParticipants: 1850,
      questionIds: pdfExam.questions.map((q) => q.id),
      questionsSnapshot: pdfExam.questions,
      isActive: true,
      createdAt: Timestamp.now(),
    };
  }, [pdfExam]);

  return (
    <div className="space-y-6 text-slate-800 animate-fade-in">
      {/* Hero Header */}
      <div className="relative overflow-hidden bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-3xl p-6 sm:p-8 shadow-xl border border-indigo-900/40">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/30 text-amber-300 text-xs font-bold tracking-wide">
              <Trophy className="w-3.5 h-3.5 text-amber-400" />
              <span>বিগত বছরের অফিসিয়াল প্রশ্ন ও জব সলিউশন আর্কাইভ</span>
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight text-white">
              ১০ম থেকে ৪৬তম বিসিএস, প্রাথমিক শিক্ষক ও ব্যাংক জব সলিউশন
            </h1>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              ১০ম থেকে ৪৬তম বিসিএস প্রিলিমিনারি, প্রাথমিক সহকারী শিক্ষক নিয়োগের সকল পর্ব, বাংলাদেশ ব্যাংক, সোনালী ও কম্বাইন্ড ব্যাংকের বিগত বছরের নির্ভুল প্রশ্ন ও পূর্ণ সমাধান।
            </p>

            {/* Quick Metrics */}
            <div className="flex items-center gap-2.5 pt-2 text-xs flex-wrap font-medium">
              <div className="bg-white/10 backdrop-blur-xs px-3 py-1.5 rounded-xl border border-white/10 flex items-center gap-1.5">
                <GraduationCap className="w-3.5 h-3.5 text-amber-400" />
                <span>১০ম-৪৬তম বিসিএস আর্কাইভ</span>
              </div>

              <div className="bg-white/10 backdrop-blur-xs px-3 py-1.5 rounded-xl border border-white/10 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-emerald-400" />
                <span>প্রাইমারি শিক্ষক সব পর্ব</span>
              </div>

              <div className="bg-white/10 backdrop-blur-xs px-3 py-1.5 rounded-xl border border-white/10 flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-sky-400" />
                <span>সরকারি ও প্রাইভেট ব্যাংক</span>
              </div>

              <div className="bg-white/10 backdrop-blur-xs px-3 py-1.5 rounded-xl border border-white/10 flex items-center gap-1.5">
                <Printer className="w-3.5 h-3.5 text-indigo-300" />
                <span>PDF ও ওএমআর শিট ডাউনলোড</span>
              </div>
            </div>
          </div>

          <div className="shrink-0 flex sm:flex-col gap-2">
            <button
              onClick={onBackToSubjects}
              className="px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer backdrop-blur-xs"
            >
              <ArrowRight className="w-4 h-4 rotate-180" />
              <span>প্রশ্নব্যাংক ড্যাশবোর্ড</span>
            </button>
          </div>
        </div>
      </div>

      {/* Filter Tabs and Search Bar */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200 shadow-sm space-y-4">
        {/* Category Selector Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none text-xs font-bold">
          <button
            onClick={() => setSelectedCategory('all')}
            className={`px-3.5 py-2 rounded-xl transition-all cursor-pointer shrink-0 ${
              selectedCategory === 'all'
                ? 'bg-slate-900 text-white shadow-md'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            সকল জব সলিউশন ({archiveExams.length})
          </button>

          {(['bcs', 'primary', 'bank', 'ntrca', 'ministry'] as JobSolutionCategory[]).map((cat) => {
            const count = archiveExams.filter((e) => e.category === cat).length;
            return (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-2 rounded-xl transition-all cursor-pointer shrink-0 ${
                  selectedCategory === cat
                    ? 'bg-indigo-600 text-white shadow-md'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {categoryLabels[cat]} ({count})
              </button>
            );
          })}
        </div>

        {/* Secondary Filters: Year and Search */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          {/* Year selector */}
          <div className="sm:col-span-1">
            <select
              value={selectedYear}
              onChange={(e) =>
                setSelectedYear(e.target.value === 'all' ? 'all' : parseInt(e.target.value, 10))
              }
              className="w-full px-3.5 py-2.5 bg-slate-50 rounded-xl border border-slate-200 text-slate-800 font-bold focus:outline-indigo-500"
            >
              <option value="all">সকল সাল (All Exam Years)</option>
              {availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  {toBanglaNumber(yr)} সালের পরীক্ষা ({yr})
                </option>
              ))}
            </select>
          </div>

          {/* Search box */}
          <div className="sm:col-span-2 relative">
            <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="পরীক্ষার নাম বা সাল দিয়ে খুঁজুন (যেমন: ৪৬তম বিসিএস, প্রাথমিক শিক্ষক ৩য় ধাপ, বাংলাদেশ ব্যাংক AD...)"
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 rounded-xl border border-slate-200 text-slate-800 font-medium focus:outline-indigo-500"
            />
          </div>
        </div>
      </div>

      {/* Exam Cards Grid */}
      {filteredExams.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 shadow-sm space-y-3">
          <BookOpen className="w-12 h-12 text-slate-300 mx-auto" />
          <h3 className="text-sm font-black text-slate-800">কোনো পরীক্ষা পাওয়া যায়নি</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            আপনার ফিল্টারে কোনো প্রশ্নপত্র পাওয়া যায়নি। দয়া করে সাল বা ক্যাটাগরি ফিল্টার পরিবর্তন করুন।
          </p>
          <button
            onClick={() => {
              setSelectedCategory('all');
              setSelectedYear('all');
              setSearchQuery('');
            }}
            className="px-4 py-2 bg-indigo-600 text-white text-xs font-bold rounded-xl cursor-pointer"
          >
            ফিল্টার রিসেট করুন
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredExams.map((exam) => (
            <div
              key={exam.id}
              className="bg-white rounded-3xl p-5 border border-slate-200 hover:border-indigo-300 hover:shadow-md transition-all flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                {/* Badges Bar */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-100">
                    {exam.categoryName}
                  </span>

                  <div className="flex items-center gap-1.5">
                    {exam.badgeText && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                        {exam.badgeText}
                      </span>
                    )}
                    <span className="text-[11px] font-extrabold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                      {toBanglaNumber(exam.examYear)} সাল
                    </span>
                  </div>
                </div>

                {/* Exam Title & Organization */}
                <div>
                  <h3 className="text-base font-black text-slate-900 leading-snug">
                    {exam.title}
                  </h3>
                  <p className="text-xs text-slate-500 font-semibold mt-0.5">
                    {exam.organization} {exam.examDate ? `• ${exam.examDate}` : ''}
                  </p>
                </div>

                {/* Description */}
                <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                  {exam.description}
                </p>

                {/* Metrics Pill Grid */}
                <div className="grid grid-cols-3 gap-2 pt-1 text-center text-xs">
                  <div className="bg-slate-50 p-2 rounded-xl border border-slate-100">
                    <span className="text-[10px] text-slate-400 font-medium block">সংরক্ষিত প্রশ্ন</span>
                    <span className="font-black text-slate-800">{exam.questions.length}টি প্রশ্ন</span>
                  </div>

                  <div className="bg-slate-50 p-2 rounded-xl border border-slate-100">
                    <span className="text-[10px] text-slate-400 font-medium block">পূর্ণমান</span>
                    <span className="font-black text-slate-800">{toBanglaNumber(exam.totalMarks)}</span>
                  </div>

                  <div className="bg-slate-50 p-2 rounded-xl border border-slate-100">
                    <span className="text-[10px] text-slate-400 font-medium block">পরীক্ষার সময়</span>
                    <span className="font-black text-slate-800">{toBanglaNumber(exam.durationMinutes)} মিনিট</span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-3 border-t border-slate-100 space-y-2">
                {/* Mode Buttons */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => handleOpenStudy(exam)}
                    className="py-2.5 px-3 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-indigo-200"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>সমাধান ও ব্যাখ্যা পড়ুন</span>
                  </button>

                  <button
                    onClick={() => handleOpenSpecialPractice(exam)}
                    className="py-2.5 px-3 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 transition-all shadow-xs cursor-pointer"
                  >
                    <Zap className="w-3.5 h-3.5 fill-slate-950" />
                    <span>স্পেশাল প্র্যাকটিস মোড</span>
                  </button>
                </div>

                {/* Live Mock Test & PDF Download */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => handleOpenMockTest(exam)}
                    className="py-2 px-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <PlayCircle className="w-3.5 h-3.5 text-emerald-600" />
                    <span>মক টেস্ট দিন</span>
                  </button>

                  <button
                    onClick={() => void handleOpenPdf(exam)}
                    className="py-2 px-3 bg-slate-50 hover:bg-indigo-50 text-slate-700 hover:text-indigo-900 border border-slate-200 hover:border-indigo-200 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5 text-indigo-600" />
                    <span>PDF ও ওএমআর</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 1. STUDY & READING MODAL */}
      {studyExam && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl w-full max-w-4xl my-4 sm:my-8 border border-slate-200 shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
            {/* Header */}
            <div className="p-4 sm:p-5 bg-gradient-to-r from-indigo-950 to-slate-900 text-white flex items-center justify-between gap-3 shrink-0">
              <div>
                <h3 className="text-base font-black text-white flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-indigo-400" />
                  <span>{studyExam.title} — সমাধান ও বিস্তারিত ব্যাখ্যা</span>
                </h3>
                <p className="text-xs text-indigo-200 mt-0.5">
                  মোট {studyExam.questions.length}টি প্রশ্ন সংরক্ষিত • {studyExam.organization}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleToggleRevealAll}
                  className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  {revealAllInStudy ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>{revealAllInStudy ? 'সব উত্তর লুকান' : 'সব উত্তর দেখুন'}</span>
                </button>
                <button
                  onClick={() => setStudyExam(null)}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Questions List */}
            <div className="p-4 sm:p-6 overflow-y-auto space-y-4 flex-1 bg-slate-50/50">
              {studyExam.questions.map((q, idx) => {
                const isRevealed = !!revealedAnswers[q.id];
                const solution = revealedSolutions[q.id];
                const optKeys: CorrectAnswer[] = ['A', 'B', 'C', 'D'];

                return (
                  <div
                    key={q.id || idx}
                    className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <h4 className="text-sm font-extrabold text-slate-900 leading-snug">
                        <span className="text-indigo-600 mr-1.5">{toBanglaNumber(idx + 1)}.</span>
                        {q.question}
                      </h4>
                      <button
                        onClick={() => toggleRevealAnswer(studyExam, q.id)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all shrink-0 cursor-pointer ${
                          isRevealed
                            ? 'bg-slate-200 text-slate-700'
                            : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                        }`}
                      >
                        {isRevealed ? 'লুকান' : 'উত্তর দেখুন'}
                      </button>
                    </div>

                    {/* Options Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {optKeys.map((key) => {
                        const isCorrect = solution?.correctAnswer === key;
                        return (
                          <div
                            key={key}
                            className={`p-2.5 rounded-xl border flex items-center gap-2 transition-all ${
                              isRevealed && isCorrect
                                ? 'bg-emerald-50 border-emerald-400 text-emerald-950 font-black'
                                : 'bg-slate-50/80 border-slate-200 text-slate-700'
                            }`}
                          >
                            <span
                              className={`w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-black shrink-0 ${
                                isRevealed && isCorrect
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-slate-200 text-slate-600'
                              }`}
                            >
                              {toBanglaOptionLabel(key)}
                            </span>
                            <span>{q.options[key]}</span>
                            {isRevealed && isCorrect && (
                              <Check className="w-4 h-4 text-emerald-600 ml-auto shrink-0" />
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Explanation Box */}
                    {isRevealed && solution?.explanation && (
                      <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 leading-relaxed space-y-0.5">
                        <span className="font-black text-amber-800">ব্যাখ্যা ও রেফারেন্স: </span>
                        <span>{solution.explanation}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Modal Bottom Bar */}
            <div className="p-4 bg-white border-t border-slate-200 flex items-center justify-between text-xs shrink-0 font-bold">
              <span className="text-slate-500">
                পড়ার পর ‘স্পেশাল প্র্যাকটিস মোড’ অথবা ‘মক টেস্ট’ দিয়ে প্রস্তুতি যাচাই করুন।
              </span>
              <button
                onClick={() => setStudyExam(null)}
                className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl cursor-pointer"
              >
                পড়া সম্পন্ন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. SPECIAL PRACTICE MODE MODAL */}
      {specialPracticeExam && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl w-full max-w-4xl my-4 sm:my-8 border border-slate-200 shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
            {/* Header */}
            <div className="p-4 sm:p-5 bg-gradient-to-r from-amber-600 via-amber-700 to-slate-900 text-white flex items-center justify-between gap-3 shrink-0">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-black/30 text-amber-200 text-[10px] font-black uppercase">
                    স্পেশাল প্র্যাকটিস মোড
                  </span>
                  <h3 className="text-base font-black text-white">
                    {specialPracticeExam.title}
                  </h3>
                </div>
                <p className="text-xs text-amber-100">
                  প্রশ্ন: {practiceQuestions.length}টি • স্পিড টাইমার: {practiceSpeedSeconds > 0 ? `${practiceSpeedSeconds} সেকেন্ড/প্রশ্ন` : 'সীমাহীন'} • নেগেটিভ মার্কিং: -{practiceNegativeMark}
                </p>
              </div>

              <button
                onClick={() => setSpecialPracticeExam(null)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Practice Configuration & Controls Toolbar */}
            <div className="p-3 bg-slate-100 border-b border-slate-200 flex items-center justify-between gap-3 flex-wrap text-xs font-bold">
              <div className="flex items-center gap-2 flex-wrap">
                {/* Subject filter */}
                <div className="flex items-center gap-1.5">
                  <Filter className="w-3.5 h-3.5 text-slate-500" />
                  <select
                    value={practiceSubjectFilter}
                    onChange={(e) => {
                      setPracticeSubjectFilter(e.target.value);
                      setPracticeCurrentIndex(0);
                      setPracticeUserAnswers({});
                      setPracticeSolutions({});
                      setPracticeIsFinished(false);
                    }}
                    className="px-2.5 py-1.5 bg-white rounded-lg border border-slate-300 text-slate-800 font-bold"
                  >
                    <option value="all">সব বিষয় (সকল সংরক্ষিত প্রশ্ন)</option>
                    <option value="subject-bangla">বাংলা ভাষা ও সাহিত্য</option>
                    <option value="subject-english">English Language & Literature</option>
                    <option value="subject-math-science">গণিত, মানসিক দক্ষতা ও বিজ্ঞান</option>
                    <option value="subject-bangladesh">বাংলাদেশ বিষয়াবলি</option>
                    <option value="subject-international">আন্তর্জাতিক বিষয়াবলি</option>
                  </select>
                </div>

                {/* Speed Timer */}
                <div className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-slate-500" />
                  <select
                    value={practiceSpeedSeconds}
                    onChange={(e) => {
                      const sec = parseInt(e.target.value, 10);
                      setPracticeSpeedSeconds(sec);
                      setPracticeTimerRemaining(sec);
                    }}
                    className="px-2.5 py-1.5 bg-white rounded-lg border border-slate-300 text-slate-800 font-bold"
                  >
                    <option value={30}>৩০ সেকেন্ড / প্রশ্ন</option>
                    <option value={45}>৪৫ সেকেন্ড / প্রশ্ন</option>
                    <option value={60}>৬০ সেকেন্ড / প্রশ্ন</option>
                    <option value={0}>টাইমার বন্ধ (স্বাভাবিক গতি)</option>
                  </select>
                </div>
              </div>

              {/* Progress counter */}
              <div className="flex items-center gap-2">
                <span className="text-slate-600 font-extrabold">
                  অগ্রগতি: {toBanglaNumber(practiceCurrentIndex + 1)} / {toBanglaNumber(practiceQuestions.length)}
                </span>
                {practiceSpeedSeconds > 0 && !practiceIsFinished && (
                  <span className={`px-2 py-0.5 rounded-full text-xs font-black ${
                    practiceTimerRemaining <= 10 ? 'bg-rose-100 text-rose-700 animate-pulse' : 'bg-amber-100 text-amber-800'
                  }`}>
                    ⏱ {toBanglaNumber(practiceTimerRemaining)} সে.
                  </span>
                )}
              </div>
            </div>

            {/* Main Practice Content */}
            <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1 bg-slate-50/50">
              {practiceIsFinished && practiceScoreResult ? (
                /* Practice Completed Summary */
                <div className="space-y-6">
                  <div className="bg-gradient-to-r from-amber-600 via-amber-700 to-slate-900 text-white p-6 rounded-3xl shadow-lg space-y-4 text-center">
                    <Trophy className="w-12 h-12 text-amber-300 mx-auto" />
                    <div>
                      <h4 className="text-xl font-black">স্পেশাল প্র্যাকটিস সমাপ্ত!</h4>
                      <p className="text-xs text-amber-200 mt-1">
                        আপনার নির্ভুলতা ও গতি পর্যালোচনা নিচে দেখুন
                      </p>
                    </div>

                    <div className="grid grid-cols-4 gap-2 text-center text-xs pt-2">
                      <div className="bg-white/10 p-2.5 rounded-2xl">
                        <span className="block text-emerald-200 text-[10px]">সঠিক উত্তর</span>
                        <span className="font-black text-white text-base">{toBanglaNumber(practiceScoreResult.correct)}</span>
                      </div>
                      <div className="bg-white/10 p-2.5 rounded-2xl">
                        <span className="block text-rose-200 text-[10px]">ভুল উত্তর</span>
                        <span className="font-black text-white text-base">{toBanglaNumber(practiceScoreResult.wrong)}</span>
                      </div>
                      <div className="bg-white/10 p-2.5 rounded-2xl">
                        <span className="block text-slate-200 text-[10px]">উত্তরহীন</span>
                        <span className="font-black text-white text-base">{toBanglaNumber(practiceScoreResult.skipped)}</span>
                      </div>
                      <div className="bg-white/10 p-2.5 rounded-2xl">
                        <span className="block text-amber-200 text-[10px]">প্রাপ্ত নম্বর (Net)</span>
                        <span className="font-black text-white text-base">{toBanglaNumber(practiceScoreResult.netScore)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Review Questions list */}
                  <div className="space-y-3">
                    <h5 className="text-sm font-black text-slate-800">
                      সকল প্রশ্নের সঠিক উত্তর ও ব্যাখ্যা পর্যালোচনা:
                    </h5>
                    {practiceQuestions.map((q, qIdx) => {
                      const userChoice = practiceUserAnswers[q.id];
                      const solution = practiceSolutions[q.id];
                      const isCorrect = userChoice === solution?.correctAnswer;
                      return (
                        <div
                          key={q.id || qIdx}
                          className={`p-4 rounded-2xl border ${
                            isCorrect ? 'bg-emerald-50/50 border-emerald-200' : userChoice ? 'bg-rose-50/50 border-rose-200' : 'bg-slate-50 border-slate-200'
                          } space-y-2`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-bold text-slate-900">
                              {toBanglaNumber(qIdx + 1)}. {q.question}
                            </span>
                            <span className={`text-[10px] font-black px-2 py-0.5 rounded-md ${
                              isCorrect ? 'bg-emerald-600 text-white' : userChoice ? 'bg-rose-600 text-white' : 'bg-slate-300 text-slate-700'
                            }`}>
                              {isCorrect ? 'সঠিক' : userChoice ? 'ভুল' : 'উত্তরহীন'}
                            </span>
                          </div>

                          <div className="text-xs text-slate-600 flex items-center gap-3">
                            <span>আপনার উত্তর: <strong className={isCorrect ? 'text-emerald-700' : 'text-rose-700'}>{userChoice ? toBanglaOptionLabel(userChoice) : 'দেওয়া হয়নি'}</strong></span>
                            <span>সঠিক উত্তর: <strong className="text-emerald-700">{solution ? `${toBanglaOptionLabel(solution.correctAnswer)} (${q.options[solution.correctAnswer]})` : '—'}</strong></span>
                          </div>

                          {solution?.explanation && (
                            <p className="text-xs text-amber-900 bg-amber-50 p-2.5 rounded-xl border border-amber-200">
                              <strong>ব্যাখ্যা:</strong> {solution.explanation}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : practiceQuestions.length === 0 ? (
                <div className="text-center py-12 text-slate-500">
                  <BookOpen className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                  <p>এই বিষয়ে কোনো প্রশ্ন পাওয়া যায়নি। বিষয় ফিল্টার পরিবর্তন করুন।</p>
                </div>
              ) : (
                /* Question by Question practice card */
                (() => {
                  const currentQ = practiceQuestions[practiceCurrentIndex];
                  const userChoice = practiceUserAnswers[currentQ?.id];
                  const currentSolution = currentQ ? practiceSolutions[currentQ.id] : undefined;
                  const optKeys: CorrectAnswer[] = ['A', 'B', 'C', 'D'];
                  const isAnswered = !!userChoice;

                  return (
                    <div className="space-y-4">
                      {/* Question Card */}
                      <div className="p-5 sm:p-6 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-4">
                        <div className="flex items-center justify-between text-xs text-slate-500">
                          <span className="font-extrabold text-amber-700">
                            প্রশ্ন {toBanglaNumber(practiceCurrentIndex + 1)} / {toBanglaNumber(practiceQuestions.length)}
                          </span>
                          <span className="bg-slate-100 px-2.5 py-1 rounded-md text-[11px] font-bold">
                            মান: ১ • নেগেটিভ: -{practiceNegativeMark}
                          </span>
                        </div>

                        <h4 className="text-base sm:text-lg font-black text-slate-900 leading-snug">
                          {currentQ.question}
                        </h4>

                        {/* Options */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                          {optKeys.map((key) => {
                            const isSelected = userChoice === key;
                            const isCorrect = currentSolution?.correctAnswer === key;

                            let optStyle = 'bg-slate-50 border-slate-200 hover:border-amber-400 text-slate-800';
                            if (isAnswered) {
                              if (isCorrect) {
                                optStyle = 'bg-emerald-50 border-emerald-500 text-emerald-950 font-black shadow-xs';
                              } else if (isSelected && !isCorrect) {
                                optStyle = 'bg-rose-50 border-rose-400 text-rose-950 font-black';
                              }
                            }

                            return (
                              <button
                                key={key}
                                disabled={isAnswered || practicePendingQuestionId === currentQ.id}
                                onClick={() => {
                                  void handleSpecialPracticeAnswer(currentQ.id, key);
                                }}
                                className={`p-3.5 rounded-xl border text-left flex items-center gap-3 transition-all cursor-pointer ${optStyle} disabled:cursor-default`}
                              >
                                <span className={`w-6 h-6 rounded-md flex items-center justify-center text-xs font-black shrink-0 ${
                                  isAnswered && isCorrect
                                    ? 'bg-emerald-600 text-white'
                                    : isAnswered && isSelected && !isCorrect
                                    ? 'bg-rose-600 text-white'
                                    : 'bg-slate-200 text-slate-700'
                                }`}>
                                  {toBanglaOptionLabel(key)}
                                </span>
                                <span className="text-xs sm:text-sm font-semibold">{currentQ.options[key]}</span>
                              </button>
                            );
                          })}
                        </div>

                        {/* Instant explanation upon selecting answer */}
                        {isAnswered && currentSolution?.explanation && (
                          <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-950 leading-relaxed animate-fade-in">
                            <span className="font-black text-amber-900">ব্যাখ্যা ও সমাধান: </span>
                            <span>{currentSolution.explanation}</span>
                          </div>
                        )}
                      </div>

                      {/* Navigation buttons */}
                      <div className="flex items-center justify-between gap-3">
                        <button
                          disabled={practiceCurrentIndex === 0}
                          onClick={() => {
                            setPracticeCurrentIndex((prev) => Math.max(0, prev - 1));
                            setPracticeTimerRemaining(practiceSpeedSeconds);
                          }}
                          className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs disabled:opacity-40 cursor-pointer"
                        >
                          পূর্ববর্তী প্রশ্ন
                        </button>

                        {practiceCurrentIndex < practiceQuestions.length - 1 ? (
                          <button
                            onClick={() => {
                              setPracticeCurrentIndex((prev) => prev + 1);
                              setPracticeTimerRemaining(practiceSpeedSeconds);
                            }}
                            className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs shadow-md transition-all cursor-pointer flex items-center gap-1.5"
                          >
                            <span>পরবর্তী প্রশ্ন</span>
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        ) : (
                          <button
                            onClick={() => setPracticeIsFinished(true)}
                            className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs shadow-md transition-all cursor-pointer"
                          >
                            প্র্যাকটিস সমাপ্ত করুন
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })()
              )}
            </div>

            {/* Bottom Bar */}
            <div className="p-4 bg-white border-t border-slate-200 flex items-center justify-between text-xs font-bold shrink-0">
              {practiceIsFinished ? (
                <>
                  <button
                    onClick={() => {
                      setPracticeCurrentIndex(0);
                      setPracticeUserAnswers({});
                      setPracticeSolutions({});
                      setPracticeIsFinished(false);
                      setPracticeTimerRemaining(practiceSpeedSeconds);
                    }}
                    className="px-4 py-2 bg-amber-100 hover:bg-amber-200 text-amber-900 rounded-xl flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>আবার প্র্যাকটিস করুন</span>
                  </button>
                  <button
                    onClick={() => setSpecialPracticeExam(null)}
                    className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl cursor-pointer"
                  >
                    বন্ধ করুন
                  </button>
                </>
              ) : (
                <>
                  <span className="text-slate-500">
                    উত্তর দেওয়া হয়েছে: {Object.keys(practiceUserAnswers).length} / {practiceQuestions.length}
                  </span>
                  <button
                    onClick={() => setPracticeIsFinished(true)}
                    className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl cursor-pointer"
                  >
                    ফলাফল দেখুন
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 3. MOCK TEST EXAM PLAYER MODAL */}
      {mockExam && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl w-full max-w-4xl my-4 sm:my-8 border border-slate-200 shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
            {/* Header */}
            <div className="p-4 sm:p-5 bg-gradient-to-r from-emerald-950 to-slate-900 text-white flex items-center justify-between gap-3 shrink-0">
              <div>
                <h3 className="text-base font-black text-white flex items-center gap-2">
                  <PlayCircle className="w-4 h-4 text-emerald-400" />
                  <span>{mockExam.title} — প্র্যাকটিস মক টেস্ট</span>
                </h3>
                <p className="text-xs text-emerald-200 mt-0.5">
                  মোট প্রশ্ন: {mockExam.questions.length} • সময়: {toBanglaNumber(mockExam.durationMinutes)} মিনিট • নেগেটিভ মার্ক: -০.৫০
                </p>
              </div>
              <button
                onClick={() => setMockExam(null)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Questions List */}
            <div className="p-4 sm:p-6 overflow-y-auto space-y-4 flex-1 bg-slate-50/50">
              {/* Score Results Card */}
              {isMockSubmitted && mockScoreResult && (
                <div className="bg-gradient-to-r from-emerald-600 to-teal-700 text-white p-6 rounded-3xl shadow-lg space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-emerald-100 uppercase tracking-wider">
                      পরীক্ষার ফলাফল মূল্যায়ন
                    </span>
                    <span className="text-2xl font-black">{mockScoreResult.score} / {mockScoreResult.total}</span>
                  </div>

                  <div className="grid grid-cols-4 gap-2 text-center text-xs pt-1">
                    <div className="bg-white/10 p-2 rounded-xl">
                      <span className="block text-emerald-200 text-[10px]">সঠিক</span>
                      <span className="font-bold text-white">{mockScoreResult.correct}টি</span>
                    </div>
                    <div className="bg-white/10 p-2 rounded-xl">
                      <span className="block text-rose-200 text-[10px]">ভুল</span>
                      <span className="font-bold text-white">{mockScoreResult.wrong}টি</span>
                    </div>
                    <div className="bg-white/10 p-2 rounded-xl">
                      <span className="block text-slate-200 text-[10px]">উত্তর দেননি</span>
                      <span className="font-bold text-white">{mockScoreResult.skipped}টি</span>
                    </div>
                    <div className="bg-white/10 p-2 rounded-xl">
                      <span className="block text-amber-200 text-[10px]">সঠিকতার হার</span>
                      <span className="font-bold text-white">{mockScoreResult.percentage}%</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Questions */}
              {mockExam.questions.map((q, idx) => {
                const userChoice = mockAnswers[q.id];
                const optKeys: CorrectAnswer[] = ['A', 'B', 'C', 'D'];

                return (
                  <div
                    key={q.id || idx}
                    className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-3"
                  >
                    <h4 className="text-sm font-extrabold text-slate-900 leading-snug">
                      <span className="text-emerald-700 mr-1.5">{toBanglaNumber(idx + 1)}.</span>
                      {q.question}
                    </h4>

                    {/* Options selection */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {optKeys.map((key) => {
                        const isSelected = userChoice === key;
                        const solution = mockSolutions[q.id];
                        const isCorrect = solution?.correctAnswer === key;

                        let style = 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300';
                        if (!isMockSubmitted) {
                          if (isSelected) style = 'bg-emerald-50 border-emerald-500 font-black text-emerald-950';
                        } else {
                          if (isCorrect) style = 'bg-emerald-100 border-emerald-500 font-black text-emerald-950';
                          else if (isSelected && !isCorrect) style = 'bg-rose-100 border-rose-400 font-black text-rose-950';
                        }

                        return (
                          <div
                            key={key}
                            onClick={() => {
                              if (!isMockSubmitted) {
                                setMockAnswers((prev) => ({ ...prev, [q.id]: key }));
                              }
                            }}
                            className={`p-2.5 rounded-xl border flex items-center gap-2 transition-all cursor-pointer ${style}`}
                          >
                            <span className="w-5 h-5 rounded-md bg-white border border-slate-300 flex items-center justify-center text-[10px] font-black shrink-0">
                              {toBanglaOptionLabel(key)}
                            </span>
                            <span>{q.options[key]}</span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Explanations after submit */}
                    {isMockSubmitted && mockSolutions[q.id]?.explanation && (
                      <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 leading-relaxed">
                        <span className="font-bold">ব্যাখ্যা: </span>
                        <span>{mockSolutions[q.id].explanation}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Bottom Controls */}
            <div className="p-4 bg-white border-t border-slate-200 flex items-center justify-between text-xs font-bold shrink-0">
              {!isMockSubmitted ? (
                <>
                  <span className="text-slate-500">
                    উত্তর দেওয়া হয়েছে: {Object.keys(mockAnswers).length} / {mockExam.questions.length}
                  </span>
                  <button
                    onClick={() => void handleSubmitArchiveMock()}
                    disabled={isSubmittingMock}
                    className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl shadow-md transition-all cursor-pointer font-black disabled:opacity-60"
                  >
                    {isSubmittingMock ? 'উত্তর যাচাই হচ্ছে…' : 'পরীক্ষা সমাপ্ত ও সাবমিট করুন'}
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={() => handleOpenMockTest(mockExam)}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>আবার পরীক্ষা দিন</span>
                  </button>
                  <button
                    onClick={() => setMockExam(null)}
                    className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl cursor-pointer"
                  >
                    বন্ধ করুন
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 4. PDF & OMR SHEET GENERATOR MODAL */}
      {pdfAdapterModelTest && (
        <ModelTestPdfModal
          test={pdfAdapterModelTest}
          isOpen={!!pdfAdapterModelTest}
          onClose={() => setPdfExam(null)}
        />
      )}
    </div>
  );
};
