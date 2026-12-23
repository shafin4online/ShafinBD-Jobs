import React, { useState } from 'react';
import {
  ArrowLeft,
  Shuffle,
  Clock,
  Sliders,
  ShieldAlert,
  Lock,
  Unlock,
  LayoutList,
  Layers,
  Loader2,
  AlertCircle,
  Play,
} from 'lucide-react';
import { Timestamp } from 'firebase/firestore';
import {
  QuestionBankQuestion,
  QuizAttempt,
  QuizConfigOptions,
  QuizQuestionPoolFilter,
  QuizQuestionSnapshot,
} from '../../../types/questionBank';
import { getQuestions, getRandomQuestions } from '../services/questionService';
import { getUserFavoritesMap } from '../services/favoriteService';
import { getUserQuestionProgressBatch } from '../services/progressService';
import { startQuizAttempt } from '../services/quizService';
import { isPgBackendActive, pgStartQuiz } from '../services/pgQuestionBankClient';

export interface TopicQuizScope {
  title: string;
  subjectId?: string;
  subjectName?: string;
  topicId?: string;
  topicIds?: string[];
  topicName?: string;
  subtopicId?: string | null;
  subtopicName?: string;
  totalQuestions?: number | null;
}

interface TopicQuizSetupViewProps {
  scope: TopicQuizScope;
  userId?: string | null;
  onCancel: () => void;
  onOpenAuthModal?: () => void;
  onStartQuiz: (
    attempt: QuizAttempt,
    questions: QuestionBankQuestion[],
    config: QuizConfigOptions
  ) => void;
}

export const TopicQuizSetupView: React.FC<TopicQuizSetupViewProps> = ({
  scope,
  userId,
  onCancel,
  onOpenAuthModal,
  onStartQuiz,
}) => {
  const maxAllowed = Math.min(200, Math.max(1, scope.totalQuestions || 200));
  const [questionCount, setQuestionCount] = useState<number>(Math.min(20, maxAllowed));
  const [timeMinutes, setTimeMinutes] = useState<number>(10);
  const [isUntimed, setIsUntimed] = useState<boolean>(false);
  const [poolFilter, setPoolFilter] = useState<QuizQuestionPoolFilter>('all');
  const [negativeMarking, setNegativeMarking] = useState<number>(0.5);
  const [lockOnSelect, setLockOnSelect] = useState<boolean>(true);
  const [layoutMode, setLayoutMode] = useState<'scrollable' | 'single'>('scrollable');
  const [isStarting, setIsStarting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const handleStartExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) {
      if (onOpenAuthModal) onOpenAuthModal();
      setError('কুইজ শুরু করতে এবং রেজাল্ট সংরক্ষণ করতে অনুগ্রহ করে সাইন ইন করুন।');
      return;
    }

    const safeCount = Math.min(200, Math.max(1, Number(questionCount) || 10));
    const safeMinutes = isUntimed ? 0 : Math.min(180, Math.max(1, Number(timeMinutes) || 5));

    setError(null);
    setIsStarting(true);

    try {
      if (await isPgBackendActive()) {
        const nodeId = scope.subtopicId || scope.topicId || scope.subjectId || undefined;
        const pgData = await pgStartQuiz({
          title: `${scope.title} — Random Quiz`,
          nodeId,
          poolFilter,
          questionCount: safeCount,
          durationMinutes: safeMinutes,
          negativeMarking,
          lockOnSelect,
          layoutMode,
        });

        const rawQuestions: any[] = Array.isArray(pgData.questions) ? pgData.questions : [];
        if (rawQuestions.length === 0) {
          setError(
            poolFilter === 'all'
              ? 'এই টপিকে এখনো পর্যাপ্ত প্রশ্ন যুক্ত করা হয়নি।'
              : `নির্বাচিত "${poolFilter}" ফিল্টারে এই টপিকে কোনো প্রশ্ন পাওয়া যায়নি। "All" সিলেক্ট করে চেষ্টা করুন।`
          );
          setIsStarting(false);
          return;
        }

        const snapshots: QuizQuestionSnapshot[] = rawQuestions.map((q, idx) => ({
          id: String(q.id),
          order: Number(q.order ?? idx),
          question: q.question,
          options: q.options,
          correctAnswer: '' as any,
          explanation: '',
          subjectId: scope.subjectId,
          subjectName: scope.subjectName || scope.title,
          topicId: scope.topicId,
          topicName: scope.topicName,
          subtopicId: scope.subtopicId ?? null,
          difficulty: q.difficulty,
          source: q.source,
          examName: q.examName,
          examYear: q.examYear,
        }));

        const config: QuizConfigOptions = {
          title: `${scope.title} — Random Quiz`,
          mode: scope.topicId ? 'topic' : 'subject',
          subjectId: scope.subjectId,
          subjectName: scope.subjectName || scope.title,
          topicId: scope.topicId,
          topicIds: scope.topicIds,
          topicName: scope.topicName,
          subtopicId: scope.subtopicId ?? null,
          subtopicName: scope.subtopicName,
          poolFilter,
          questionCount: snapshots.length,
          durationSeconds: safeMinutes * 60,
          negativeMarkingPerWrong: negativeMarking,
          lockOnSelect,
          layoutMode,
        };

        const rawAtt = pgData.attempt || {};
        const startedDate = rawAtt.started_at ? new Date(rawAtt.started_at) : new Date();
        const attempt: QuizAttempt = {
          id: String(rawAtt.id),
          userId,
          title: rawAtt.title || config.title || 'কুইজ অনুশীলন',
          mode: config.mode,
          subjectId: config.subjectId,
          subjectName: config.subjectName,
          topicId: config.topicId,
          topicName: config.topicName,
          subtopicId: config.subtopicId ?? null,
          questionIds: snapshots.map((q) => q.id),
          answers: {},
          markedQuestionIds: [],
          currentQuestionIndex: 0,
          totalQuestions: Number(rawAtt.total_questions || snapshots.length),
          answeredCount: 0,
          correctAnswers: 0,
          wrongAnswers: 0,
          skippedAnswers: 0,
          score: 0,
          percentage: 0,
          negativeMarkingPerWrong: Number(rawAtt.negative_marking ?? negativeMarking),
          durationSeconds: Number(rawAtt.duration_seconds ?? safeMinutes * 60),
          timeTakenSeconds: 0,
          status: 'in-progress',
          startedAt: Timestamp.fromDate(startedDate),
          questionsSnapshot: snapshots,
        };

        onStartQuiz(attempt, rawQuestions as QuestionBankQuestion[], config);
        return;
      }

      let picked: QuestionBankQuestion[] = [];

      if (poolFilter === 'all') {
        picked = await getRandomQuestions({
          subjectId: scope.subjectId,
          topicId: scope.topicId,
          topicIds: scope.topicIds,
          subtopicId: scope.subtopicId ?? undefined,
          count: safeCount,
        });
      } else {
        // Fetch scoped candidate pool and filter by user's read/favorite/wrong status
        const res = await getQuestions({
          subjectId: scope.subjectId,
          topicId: scope.topicId,
          topicIds: scope.topicIds,
          subtopicId: scope.subtopicId ?? undefined,
          limitCount: 200,
          onlyActive: true,
        });
        const candidates = res.questions;
        const ids = candidates.map((q) => q.id);

        // Fetch progress & favorite state in chunks of 60
        const progressMap: Record<string, any> = {};
        const favMap: Record<string, boolean> = {};
        for (let i = 0; i < ids.length; i += 60) {
          const chunk = ids.slice(i, i + 60);
          const [pChunk, fChunk] = await Promise.all([
            getUserQuestionProgressBatch(userId, chunk),
            getUserFavoritesMap(userId, chunk),
          ]);
          Object.assign(progressMap, pChunk);
          Object.assign(favMap, fChunk);
        }

        const filtered = candidates.filter((q) => {
          const prog = progressMap[q.id];
          const isRead = Boolean(prog?.viewed);
          const isFav = Boolean(favMap[q.id]);
          const isWrong = Boolean(prog?.answered && prog?.isCorrect === false);
          if (poolFilter === 'read') return isRead;
          if (poolFilter === 'unread') return !isRead;
          if (poolFilter === 'favorite') return isFav;
          if (poolFilter === 'wrong') return isWrong;
          return true;
        });

        picked = filtered.sort(() => Math.random() - 0.5).slice(0, safeCount);
      }

      if (picked.length === 0) {
        setError(
          poolFilter === 'all'
            ? 'এই টপিকে এখনো পর্যাপ্ত প্রশ্ন যুক্ত করা হয়নি।'
            : `নির্বাচিত "${poolFilter}" ফিল্টারে এই টপিকে কোনো প্রশ্ন পাওয়া যায়নি। "All" সিলেক্ট করে চেষ্টা করুন।`
        );
        setIsStarting(false);
        return;
      }

      const config: QuizConfigOptions = {
        title: `${scope.title} — Random Quiz`,
        mode: scope.topicId ? 'topic' : 'subject',
        subjectId: scope.subjectId,
        subjectName: scope.subjectName || scope.title,
        topicId: scope.topicId,
        topicIds: scope.topicIds,
        topicName: scope.topicName,
        subtopicId: scope.subtopicId ?? null,
        subtopicName: scope.subtopicName,
        poolFilter,
        questionCount: picked.length,
        durationSeconds: safeMinutes * 60,
        negativeMarkingPerWrong: negativeMarking,
        lockOnSelect,
        layoutMode,
      };

      const attempt = await startQuizAttempt(userId, config, picked);
      onStartQuiz(attempt, picked, config);
    } catch (err: any) {
      console.error('Topic Random Quiz start failed:', err);
      setError(err?.message || 'কুইজ শুরু করা যায়নি। আবার চেষ্টা করুন।');
    } finally {
      setIsStarting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto pb-12 space-y-4">
      {/* Header */}
      <div className="rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-blue-700 text-white p-5 shadow-md flex items-center gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div className="min-w-0">
          <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-100 flex items-center gap-1.5">
            <Shuffle className="w-3.5 h-3.5" />
            <span>Random Quiz Setup</span>
          </div>
          <h1 className="text-lg sm:text-xl font-black truncate">{scope.title}</h1>
          {typeof scope.totalQuestions === 'number' && scope.totalQuestions > 0 && (
            <p className="text-xs text-emerald-100 mt-0.5">
              এই টপিকে মোট {scope.totalQuestions.toLocaleString('en-US')}টি প্রশ্ন রয়েছে
            </p>
          )}
        </div>
      </div>

      {/* Form Card */}
      <form
        onSubmit={handleStartExam}
        className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-6"
      >
        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Number of Questions */}
        <div className="space-y-2">
          <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700">
            Number of Questions (প্রশ্নের সংখ্যা: ১–২০০)
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="number"
              min={1}
              max={200}
              value={questionCount}
              onChange={(e) => setQuestionCount(Number(e.target.value))}
              className="w-28 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-extrabold text-slate-900 outline-none focus:border-emerald-600"
            />
            {[10, 20, 50, 100].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setQuestionCount(preset);
                  setTimeMinutes(Math.max(1, Math.round(preset * 0.5)));
                }}
                className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  questionCount === preset
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {preset}টি
              </button>
            ))}
          </div>
        </div>

        {/* Time of Exam */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-blue-600" />
              <span>Time of Exam (সময় — মিনিট: ১–১৮০)</span>
            </label>
            <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={isUntimed}
                onChange={(e) => setIsUntimed(e.target.checked)}
                className="accent-emerald-600 w-4 h-4"
              />
              <span>সময়সীমাহীন</span>
            </label>
          </div>
          {!isUntimed && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="number"
                min={1}
                max={180}
                value={timeMinutes}
                onChange={(e) => setTimeMinutes(Number(e.target.value))}
                className="w-28 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-extrabold text-slate-900 outline-none focus:border-blue-600"
              />
              {[5, 10, 20, 30, 60].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setTimeMinutes(m)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                    timeMinutes === m
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {m} মি.
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Filter Questions */}
        <div className="space-y-2">
          <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5 text-emerald-600" />
            <span>Filter Questions (প্রশ্নের উৎস)</span>
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'unread', label: 'Unread' },
                { id: 'read', label: 'Read' },
                { id: 'favorite', label: 'Favorite' },
                { id: 'wrong', label: 'Wrong' },
              ] as const
            ).map((opt) => (
              <label
                key={opt.id}
                className={`flex items-center justify-center gap-1.5 p-2.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                  poolFilter === opt.id
                    ? 'bg-emerald-50 border-emerald-500 text-emerald-900 ring-1 ring-emerald-500'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="topic-quiz-filter"
                  checked={poolFilter === opt.id}
                  onChange={() => setPoolFilter(opt.id)}
                  className="accent-emerald-600"
                />
                <span>{opt.label}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Negative Marking */}
        <div className="space-y-2">
          <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5 text-rose-500" />
            <span>Negative Marking (নেগেটিভ মার্কিং)</span>
          </label>
          <div className="grid grid-cols-3 gap-2">
            {[
              { value: 0, label: '0 (নেই)' },
              { value: 0.25, label: '-0.25 (ব্যাংক)' },
              { value: 0.5, label: '-0.50 (বিসিএস)' },
            ].map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setNegativeMarking(item.value)}
                className={`py-2.5 px-3 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                  negativeMarking === item.value
                    ? 'bg-rose-50 border-rose-500 text-rose-900 ring-1 ring-rose-500'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* OMR Lock Mode & Layout Mode */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="text-xs font-extrabold text-slate-700">উত্তর দেওয়ার ধরন</div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setLockOnSelect(true)}
                className={`py-2 px-2.5 rounded-lg text-[11px] font-bold border flex items-center justify-center gap-1 cursor-pointer ${
                  lockOnSelect
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                <Lock className="w-3.5 h-3.5" />
                <span>OMR লক</span>
              </button>
              <button
                type="button"
                onClick={() => setLockOnSelect(false)}
                className={`py-2 px-2.5 rounded-lg text-[11px] font-bold border flex items-center justify-center gap-1 cursor-pointer ${
                  !lockOnSelect
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                <Unlock className="w-3.5 h-3.5" />
                <span>ফ্লেক্সিবল</span>
              </button>
            </div>
            <p className="text-[11px] text-slate-500 leading-snug">
              {lockOnSelect
                ? 'অপশন ক্লিক করলে সাথে সাথে লক হবে (আসল বিসিএস OMR-এর মতো)।'
                : 'সাবমিট করার আগে উত্তর পরিবর্তন বা ক্লিয়ার করতে পারবেন।'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="text-xs font-extrabold text-slate-700">পরীক্ষার লেআউট</div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setLayoutMode('scrollable')}
                className={`py-2 px-2.5 rounded-lg text-[11px] font-bold border flex items-center justify-center gap-1 cursor-pointer ${
                  layoutMode === 'scrollable'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                <LayoutList className="w-3.5 h-3.5" />
                <span>সব এক পেজে</span>
              </button>
              <button
                type="button"
                onClick={() => setLayoutMode('single')}
                className={`py-2 px-2.5 rounded-lg text-[11px] font-bold border flex items-center justify-center gap-1 cursor-pointer ${
                  layoutMode === 'single'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>একটি করে</span>
              </button>
            </div>
            <p className="text-[11px] text-slate-500 leading-snug">
              {layoutMode === 'scrollable'
                ? 'সব প্রশ্ন একসাথে স্ক্রল করে দ্রুত উত্তর দিন (LiveMCQ স্টাইল)।'
                : 'প্রতিবার ১টি প্রশ্ন ও নম্বর প্যালেটসহ মনোযোগ দিয়ে উত্তর দিন।'}
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onCancel}
            className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-sm font-bold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isStarting}
            className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-extrabold inline-flex items-center gap-2 shadow-sm disabled:opacity-60 cursor-pointer"
          >
            {isStarting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            <span>{isStarting ? 'প্রশ্ন প্রস্তুত হচ্ছে…' : 'Start Exam'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
