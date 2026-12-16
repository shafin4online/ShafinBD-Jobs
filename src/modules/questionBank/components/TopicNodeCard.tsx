import React from 'react';
import {
  BookOpen,
  Layers,
  Shuffle,
  Heart,
  Share2,
  Check,
  ChevronRight,
  TrendingUp,
} from 'lucide-react';

export interface TopicNodeCardProps {
  index: number;
  title: string;
  subtitle?: string;
  questionCount: number | null;
  subtopicCount: number;
  readCount: number;
  favoriteCount: number;
  accuracyPercent?: number | null;
  isActive?: boolean;
  copied?: boolean;
  onAllQuestions: () => void;
  onAllSubtopics?: () => void;
  onRandomQuiz: () => void;
  onCopyUrl?: () => void;
}

function formatCompactCount(value: number): string {
  if (value >= 100000) return `${(value / 1000).toFixed(0)}K`;
  if (value >= 1000) return `${(value / 1000).toFixed(1)}K`;
  return String(value);
}

export const TopicNodeCard: React.FC<TopicNodeCardProps> = ({
  index,
  title,
  subtitle,
  questionCount,
  subtopicCount,
  readCount,
  favoriteCount,
  accuracyPercent = null,
  isActive = false,
  copied = false,
  onAllQuestions,
  onAllSubtopics,
  onRandomQuiz,
  onCopyUrl,
}) => {
  const safeTotal = questionCount ?? 0;
  const safeRead = Math.min(Math.max(0, readCount), safeTotal || readCount);
  const readPct = safeTotal > 0 ? Math.min(100, (safeRead / safeTotal) * 100) : 0;
  const hasSubtopics = subtopicCount > 0 && Boolean(onAllSubtopics);

  // SVG circular progress math
  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (readPct / 100) * circumference;

  const ringLabel =
    questionCount === null
      ? '—'
      : `${formatCompactCount(safeRead)}/${formatCompactCount(safeTotal)}`;

  return (
    <article
      className={`group rounded-2xl bg-white border transition-all duration-200 p-4 sm:p-5 shadow-xs hover:shadow-md ${
        isActive
          ? 'border-emerald-500 ring-2 ring-emerald-500/20'
          : 'border-slate-200/90 hover:border-slate-300'
      }`}
    >
      {/* Top Row: Title + Accuracy + Share + Favorite Count */}
      <div className="flex items-start justify-between gap-3 mb-4">
        <div
          onClick={() => (hasSubtopics && onAllSubtopics ? onAllSubtopics() : onAllQuestions())}
          className="min-w-0 cursor-pointer"
        >
          <h3 className="text-base sm:text-lg font-extrabold text-slate-900 group-hover:text-emerald-700 transition-colors leading-snug">
            <span className="text-slate-400 mr-1.5 font-bold">{index + 1}.</span>
            {title}
          </h3>
          {subtitle && (
            <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{subtitle}</p>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {typeof accuracyPercent === 'number' && (
            <span
              className={`hidden sm:inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                accuracyPercent >= 75
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : accuracyPercent >= 50
                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                  : 'bg-rose-50 text-rose-700 border-rose-200'
              }`}
              title="কুইজ অ্যাকুরেসি"
            >
              <TrendingUp className="w-3 h-3" />
              {accuracyPercent}%
            </span>
          )}

          {onCopyUrl && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCopyUrl();
              }}
              title="লিংক কপি করুন"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              {copied ? (
                <Check className="w-4 h-4 text-emerald-600" />
              ) : (
                <Share2 className="w-4 h-4" />
              )}
            </button>
          )}

          <div
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-50/70 border border-rose-100 text-rose-600"
            title="এই টপিকে আপনার ফেভারিট প্রশ্ন"
          >
            <Heart className="w-4 h-4 fill-rose-500 text-rose-500" />
            <span className="text-xs font-extrabold">{favoriteCount}</span>
          </div>
        </div>
      </div>

      {/* Middle Row: Circular Progress Ring + % Read + Subtopics & Questions */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 mb-4 border-b border-slate-100">
        <div className="flex items-center gap-4">
          {/* SVG Circular Ring */}
          <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
            <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
              <circle
                cx="40"
                cy="40"
                r={radius}
                fill="none"
                stroke="#e2e8f0"
                strokeWidth="6"
              />
              <circle
                cx="40"
                cy="40"
                r={radius}
                fill="none"
                stroke="#10b981"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className="transition-all duration-500"
              />
            </svg>
            <span className="absolute text-[11px] font-extrabold text-slate-800 whitespace-nowrap">
              {ringLabel}
            </span>
          </div>

          <div className="text-xs sm:text-sm text-slate-600 leading-snug">
            <div className="font-extrabold text-slate-900 text-sm sm:text-base">
              {readPct.toFixed(2)}% প্রশ্ন
            </div>
            <div>পড়া হয়েছে</div>
          </div>
        </div>

        <div className="text-xs sm:text-sm text-slate-600 space-y-1 text-left sm:text-right">
          {subtopicCount > 0 && (
            <div>
              Subtopics:{' '}
              <span className="font-extrabold text-slate-900">
                {subtopicCount.toLocaleString('en-US')}
              </span>
            </div>
          )}
          <div>
            Questions:{' '}
            <span className="font-extrabold text-slate-900">
              {questionCount === null ? '—' : questionCount.toLocaleString('en-US')}
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Row: 3 Action Buttons (LiveMCQ-style pastel clarity) */}
      <div className={`grid gap-2.5 ${hasSubtopics ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2'}`}>
        <button
          type="button"
          onClick={onAllQuestions}
          className="min-h-[44px] px-4 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200/80 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer active:scale-[0.99]"
        >
          <BookOpen className="w-4 h-4 shrink-0" />
          <span>All Questions</span>
        </button>

        {hasSubtopics && onAllSubtopics && (
          <button
            type="button"
            onClick={onAllSubtopics}
            className="min-h-[44px] px-4 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-800 border border-orange-200/80 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer active:scale-[0.99]"
          >
            <Layers className="w-4 h-4 shrink-0" />
            <span>All Subtopics</span>
            <ChevronRight className="w-4 h-4 shrink-0" />
          </button>
        )}

        <button
          type="button"
          onClick={onRandomQuiz}
          className="min-h-[44px] px-4 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200/80 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer active:scale-[0.99]"
        >
          <Shuffle className="w-4 h-4 shrink-0" />
          <span>Random Quiz</span>
        </button>
      </div>
    </article>
  );
};
