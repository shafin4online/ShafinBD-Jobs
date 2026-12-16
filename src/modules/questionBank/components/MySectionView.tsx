import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Heart,
  XCircle,
  History,
  BarChart3,
  Search,
  Layers,
  Trophy,
  BookOpen,
  AlertTriangle,
  Shuffle,
  Loader2,
} from 'lucide-react';
import {
  QuestionBankSubject,
  UserAnalyticsOverview,
  UserTopicAnalytics,
} from '../../../types/questionBank';
import {
  getUserAnalyticsOverview,
  getUserTopicAnalytics,
} from '../services/analyticsService';

interface MySectionViewProps {
  userId?: string | null;
  subjects: QuestionBankSubject[];
  onBack: () => void;
  onOpenTopicGuru: () => void;
  onOpenSmartSearch: () => void;
  onOpenFavorites: () => void;
  onOpenAnalytics: () => void;
  onOpenQuizHistory: () => void;
  onOpenModelTests: () => void;
  onOpenJobSolutions: () => void;
  onStartWrongQuiz: () => void;
  onStartTopicRevision: (subjectId: string, topicId: string, topicName: string) => void;
  onOpenAuthModal?: () => void;
}

export const MySectionView: React.FC<MySectionViewProps> = ({
  userId,
  onBack,
  onOpenTopicGuru,
  onOpenSmartSearch,
  onOpenFavorites,
  onOpenAnalytics,
  onOpenQuizHistory,
  onOpenModelTests,
  onOpenJobSolutions,
  onStartWrongQuiz,
  onStartTopicRevision,
  onOpenAuthModal,
}) => {
  const [overview, setOverview] = useState<UserAnalyticsOverview | null>(null);
  const [weakTopics, setWeakTopics] = useState<UserTopicAnalytics[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    setLoading(true);
    Promise.all([getUserAnalyticsOverview(userId), getUserTopicAnalytics(userId)])
      .then(([ov, topics]) => {
        if (cancelled) return;
        setOverview(ov);
        setWeakTopics(
          topics
            .filter((t) => t.classification === 'weak' || t.accuracy < 60)
            .sort((a, b) => a.accuracy - b.accuracy)
            .slice(0, 6)
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (!userId) {
    return (
      <div className="max-w-md mx-auto my-8 bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4 shadow-xs">
        <BookOpen className="w-10 h-10 text-emerald-600 mx-auto" />
        <h2 className="text-lg font-extrabold text-slate-900">My Section দেখতে সাইন ইন করুন</h2>
        <p className="text-xs text-slate-500">
          আপনার Topic Guru পড়া, ফেভারিট প্রশ্ন, ভুল উত্তর ও দুর্বল টপিকের একীভূত রিপোর্ট এখানে সংরক্ষিত থাকে।
        </p>
        <div className="flex justify-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
          >
            ফিরে যান
          </button>
          <button
            type="button"
            onClick={onOpenAuthModal}
            className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
          >
            সাইন ইন করুন
          </button>
        </div>
      </div>
    );
  }

  const totalMins = Math.round((overview?.totalDurationSeconds || 0) / 60);

  return (
    <div className="max-w-4xl mx-auto space-y-5 pb-12">
      {/* Header */}
      <div className="rounded-2xl bg-gradient-to-r from-emerald-700 via-teal-700 to-slate-900 text-white p-5 shadow-md flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div>
          <h1 className="text-lg sm:text-xl font-black">My Section</h1>
          <p className="text-xs text-emerald-100">
            টপিক গুরু, কুইজ, ফেভারিট ও দুর্বল টপিক — সব এক জায়গায় সিঙ্ক করা
          </p>
        </div>
      </div>

      {/* Unified Activity Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500">মোট কুইজ</div>
          <div className="text-2xl font-black text-slate-900 mt-1">
            {loading ? '…' : overview?.totalQuizzes || 0}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500">উত্তর দেওয়া প্রশ্ন</div>
          <div className="text-2xl font-black text-blue-700 mt-1">
            {loading ? '…' : overview?.totalQuestionsAttempted || 0}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500">সঠিকতার হার</div>
          <div className="text-2xl font-black text-emerald-600 mt-1">
            {loading ? '…' : `${overview?.overallAccuracy || 0}%`}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500">অনুশীলন সময়</div>
          <div className="text-2xl font-black text-indigo-700 mt-1">
            {loading ? '…' : `${totalMins} মি.`}
          </div>
        </div>
      </div>

      {/* Quick Access Grid */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-3">
        <h2 className="text-sm font-extrabold text-slate-900">Quick Access</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={onOpenTopicGuru}
            className="p-3.5 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-left flex items-center gap-2.5 cursor-pointer"
          >
            <Layers className="w-5 h-5 text-blue-700 shrink-0" />
            <div>
              <div className="text-xs sm:text-sm font-extrabold text-blue-950">টপিক গুরু</div>
              <div className="text-[11px] text-blue-700">টপিক-ভিত্তিক পড়া</div>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenFavorites}
            className="p-3.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-left flex items-center gap-2.5 cursor-pointer"
          >
            <Heart className="w-5 h-5 text-rose-600 fill-rose-500 shrink-0" />
            <div>
              <div className="text-xs sm:text-sm font-extrabold text-rose-950">Favorite</div>
              <div className="text-[11px] text-rose-700">সংরক্ষিত প্রিয় প্রশ্ন</div>
            </div>
          </button>

          <button
            type="button"
            onClick={onStartWrongQuiz}
            className="p-3.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-left flex items-center gap-2.5 cursor-pointer"
          >
            <XCircle className="w-5 h-5 text-amber-700 shrink-0" />
            <div>
              <div className="text-xs sm:text-sm font-extrabold text-amber-950">Wrong & Revision</div>
              <div className="text-[11px] text-amber-700">ভুল প্রশ্নের কুইজ</div>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenQuizHistory}
            className="p-3.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-left flex items-center gap-2.5 cursor-pointer"
          >
            <History className="w-5 h-5 text-slate-700 shrink-0" />
            <div>
              <div className="text-xs sm:text-sm font-extrabold text-slate-900">Quiz Results</div>
              <div className="text-[11px] text-slate-600">পূর্বের কুইজ ফলাফল</div>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenAnalytics}
            className="p-3.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-left flex items-center gap-2.5 cursor-pointer"
          >
            <BarChart3 className="w-5 h-5 text-emerald-700 shrink-0" />
            <div>
              <div className="text-xs sm:text-sm font-extrabold text-emerald-950">Analytics</div>
              <div className="text-[11px] text-emerald-700">বিস্তারিত পারফরম্যান্স</div>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenSmartSearch}
            className="p-3.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-left flex items-center gap-2.5 cursor-pointer"
          >
            <Search className="w-5 h-5 text-indigo-700 shrink-0" />
            <div>
              <div className="text-xs sm:text-sm font-extrabold text-indigo-950">Smart Search</div>
              <div className="text-[11px] text-indigo-700">প্রশ্নব্যাংক সার্চ</div>
            </div>
          </button>
        </div>

        <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onOpenModelTests}
            className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            <span>লাইভ মডেল টেস্ট</span>
          </button>
          <button
            type="button"
            onClick={onOpenJobSolutions}
            className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-emerald-600" />
            <span>জব সল্যুশন আর্কাইভ</span>
          </button>
        </div>
      </div>

      {/* Weak Topics Radar (Competitive Advantage over LiveMCQ!) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-rose-500" />
            <span>দুর্বল টপিক রাডার (Weak Topics)</span>
          </h2>
          <span className="text-[11px] font-semibold text-slate-500">৬০%-এর নিচে অ্যাকুরেসি</span>
        </div>

        {loading ? (
          <div className="py-6 text-center text-slate-500 text-xs flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" /> লোড হচ্ছে…
          </div>
        ) : weakTopics.length === 0 ? (
          <p className="text-xs text-slate-500 py-2">
            এখনো কোনো দুর্বল টপিক চিহ্নিত হয়নি। টপিক গুরু থেকে Random Quiz দিলে স্বয়ংক্রিয়ভাবে দুর্বল টপিক এখানে দেখাবে।
          </p>
        ) : (
          <div className="space-y-2">
            {weakTopics.map((wt) => (
              <div
                key={wt.topicId}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-rose-50/50 border border-rose-100"
              >
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                    {wt.topicName || wt.topicId}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    অ্যাকুরেসি: <span className="font-extrabold text-rose-600">{wt.accuracy}%</span> · উত্তর দেওয়া: {wt.totalAttempted}টি
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onStartTopicRevision(wt.subjectId, wt.topicId, wt.topicName || wt.topicId)}
                  className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <Shuffle className="w-3 h-3" />
                  <span>রিভিশন কুইজ</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
