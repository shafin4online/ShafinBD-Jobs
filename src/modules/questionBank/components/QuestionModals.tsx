import React, { useEffect, useState } from 'react';
import {
  X,
  Lightbulb,
  Check,
  PieChart,
  Loader2,
  StickyNote,
  Flag,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  CorrectAnswer,
  QuestionCommunityStats,
  QuestionReportReason,
} from '../../../types/questionBank';
import {
  getQuestionCommunityStats,
  saveQuestionNote,
  submitQuestionReport,
} from '../services/progressService';

export function getBanglaOptionLabel(key: string): string {
  switch (key) {
    case 'A':
      return 'ক';
    case 'B':
      return 'খ';
    case 'C':
      return 'গ';
    case 'D':
      return 'ঘ';
    case 'E':
      return 'ঙ';
    default:
      return key;
  }
}

/* ==========================================
   1. EXPLANATION MODAL (ব্যাখ্যা)
   ========================================== */
export const QuestionExplanationModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  questionText: string;
  correctAnswer?: CorrectAnswer;
  explanation?: string;
  source?: string;
  isLoading?: boolean;
}> = ({ isOpen, onClose, questionText, correctAnswer, explanation, source, isLoading }) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 bg-amber-50/70">
          <div className="flex items-center gap-2 text-amber-900 font-extrabold text-sm sm:text-base">
            <Lightbulb className="w-5 h-5 text-amber-600" />
            <span>ব্যাখ্যা ও সমাধান</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <p className="text-sm font-bold text-slate-900 leading-relaxed">{questionText}</p>

          {isLoading ? (
            <div className="py-8 text-center text-slate-500 text-sm flex items-center justify-center gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
              <span>ব্যাখ্যা লোড হচ্ছে…</span>
            </div>
          ) : (
            <>
              {correctAnswer && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-extrabold">
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span>সঠিক উত্তর: ({getBanglaOptionLabel(correctAnswer)})</span>
                </div>
              )}

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                {explanation && explanation.trim() ? (
                  explanation
                ) : (
                  <span className="text-slate-500 italic">
                    এই প্রশ্নের জন্য বিস্তারিত ব্যাখ্যা এখনো যুক্ত করা হয়নি।
                  </span>
                )}
              </div>

              {source && (
                <div className="text-xs text-slate-500 pt-1">
                  <span className="font-bold text-slate-700">উৎস:</span> {source}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

/* ==========================================
   2. QUESTION ANALYTICS MODAL (Community Pie Chart)
   ========================================== */
export const QuestionAnalyticsModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  questionId: string;
  questionText: string;
}> = ({ isOpen, onClose, questionId, questionText }) => {
  const [stats, setStats] = useState<QuestionCommunityStats | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen || !questionId) return;
    let cancelled = false;
    setLoading(true);
    getQuestionCommunityStats(questionId)
      .then((res) => {
        if (!cancelled) setStats(res);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, questionId]);

  if (!isOpen) return null;

  const total = stats?.totalRespondents || 0;
  const correct = stats?.correctCount || 0;
  const wrong = stats?.wrongCount || 0;
  const unanswered = stats?.unansweredCount || 0;

  const correctPct = total > 0 ? Math.round((correct / total) * 100) : 0;
  const wrongPct = total > 0 ? Math.round((wrong / total) * 100) : 0;
  const unansweredPct = total > 0 ? Math.max(0, 100 - correctPct - wrongPct) : 0;

  // SVG Donut Chart segments
  const r = 42;
  const c = 2 * Math.PI * r;
  const correctLen = total > 0 ? (correct / total) * c : 0;
  const wrongLen = total > 0 ? (wrong / total) * c : 0;
  const unansweredLen = total > 0 ? (unanswered / total) * c : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 bg-blue-50/70">
          <div className="flex items-center gap-2 text-blue-900 font-extrabold text-sm sm:text-base">
            <PieChart className="w-5 h-5 text-blue-600" />
            <span>Question Analytics</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-xs sm:text-sm font-bold text-slate-800 line-clamp-2">{questionText}</p>

          {loading ? (
            <div className="py-8 text-center text-slate-500 text-sm flex items-center justify-center gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
              <span>পরিসংখ্যান লোড হচ্ছে…</span>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-center py-2">
                <div className="relative w-36 h-36 flex items-center justify-center">
                  <svg className="w-36 h-36 -rotate-90" viewBox="0 0 110 110">
                    <circle cx="55" cy="55" r={r} fill="none" stroke="#e2e8f0" strokeWidth="14" />
                    {total > 0 && (
                      <>
                        <circle
                          cx="55"
                          cy="55"
                          r={r}
                          fill="none"
                          stroke="#10b981"
                          strokeWidth="14"
                          strokeDasharray={`${correctLen} ${c}`}
                          strokeDashoffset={0}
                        />
                        <circle
                          cx="55"
                          cy="55"
                          r={r}
                          fill="none"
                          stroke="#ef4444"
                          strokeWidth="14"
                          strokeDasharray={`${wrongLen} ${c}`}
                          strokeDashoffset={-correctLen}
                        />
                        <circle
                          cx="55"
                          cy="55"
                          r={r}
                          fill="none"
                          stroke="#94a3b8"
                          strokeWidth="14"
                          strokeDasharray={`${unansweredLen} ${c}`}
                          strokeDashoffset={-(correctLen + wrongLen)}
                        />
                      </>
                    )}
                  </svg>
                  <div className="absolute text-center">
                    <div className="text-xl font-black text-slate-900">{correctPct}%</div>
                    <div className="text-[10px] font-bold text-slate-500">সঠিক হার</div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                  <div className="text-slate-500 font-semibold">মোট উত্তরদাতা</div>
                  <div className="text-lg font-black text-slate-900 mt-0.5">{total}</div>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200/80">
                  <div className="text-emerald-700 font-semibold">সঠিক উত্তরদাতা</div>
                  <div className="text-lg font-black text-emerald-700 mt-0.5">
                    {correct} <span className="text-xs font-bold">({correctPct}%)</span>
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200/80">
                  <div className="text-rose-700 font-semibold">ভুল উত্তরদাতা</div>
                  <div className="text-lg font-black text-rose-700 mt-0.5">
                    {wrong} <span className="text-xs font-bold">({wrongPct}%)</span>
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-100 border border-slate-200/80">
                  <div className="text-slate-600 font-semibold">উত্তর করেননি</div>
                  <div className="text-lg font-black text-slate-700 mt-0.5">
                    {unanswered} <span className="text-xs font-bold">({unansweredPct}%)</span>
                  </div>
                </div>
              </div>

              {total === 0 && (
                <p className="text-xs text-center text-slate-500">
                  এই প্রশ্নে এখনো পর্যাপ্ত পরীক্ষার্থী উত্তর দেননি। কুইজ বা অনুশীলনে উত্তর দিলে পরিসংখ্যান আপডেট হবে।
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

/* ==========================================
   3. PERSONAL NOTE MODAL
   ========================================== */
export const QuestionNoteModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  questionId: string;
  initialNote: string;
  onSaved: (note: string) => void;
}> = ({ isOpen, onClose, questionId, initialNote, onSaved }) => {
  const [noteText, setNoteText] = useState(initialNote);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setNoteText(initialNote);
    setError(null);
  }, [initialNote, isOpen]);

  if (!isOpen) return null;

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      await saveQuestionNote(questionId, noteText);
      onSaved(noteText.trim());
      onClose();
    } catch (err: any) {
      setError(err?.message || 'নোট সেভ করা যায়নি।');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 bg-indigo-50/70">
          <div className="flex items-center gap-2 text-indigo-900 font-extrabold text-sm">
            <StickyNote className="w-4 h-4 text-indigo-600" />
            <span>ব্যক্তিগত নোট (My Note)</span>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-500 hover:bg-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          {error && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          <textarea
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            maxLength={2000}
            rows={5}
            placeholder="মনে রাখার শর্টকাট, ট্রিকস বা রেফারেন্স লিখে রাখুন..."
            className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 text-sm outline-none focus:border-indigo-500 focus:bg-white"
          />
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-slate-400">{noteText.length}/2000</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'সংরক্ষণ হচ্ছে…' : 'নোট সংরক্ষণ করুন'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ==========================================
   4. REPORT QUESTION MODAL
   ========================================== */
const REPORT_REASONS: Array<{ value: QuestionReportReason; label: string }> = [
  { value: 'wrong_answer', label: 'ভুল উত্তর দেওয়া আছে' },
  { value: 'typo', label: 'প্রশ্ন বা অপশনে বানান ভুল' },
  { value: 'wrong_topic', label: 'ভুল টপিক / অধ্যায়ে যুক্ত' },
  { value: 'missing_explanation', label: 'ব্যাখ্যা অসম্পূর্ণ বা ভুল' },
  { value: 'duplicate', label: 'একই প্রশ্ন ডুপ্লিকেট আছে' },
  { value: 'other', label: 'অন্যান্য সমস্যা' },
];

export const QuestionReportModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  questionId: string;
}> = ({ isOpen, onClose, questionId }) => {
  const [reason, setReason] = useState<QuestionReportReason>('wrong_answer');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setReason('wrong_answer');
      setDetails('');
      setSubmitted(false);
      setError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await submitQuestionReport({ questionId, reason, details });
      setSubmitted(true);
    } catch (err: any) {
      setError(err?.message || 'রিপোর্ট পাঠানো যায়নি।');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 bg-rose-50/70">
          <div className="flex items-center gap-2 text-rose-900 font-extrabold text-sm">
            <Flag className="w-4 h-4 text-rose-600" />
            <span>প্রশ্নে ভুল রিপোর্ট করুন</span>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-500 hover:bg-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {submitted ? (
            <div className="text-center py-4 space-y-3">
              <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
              <div className="font-bold text-slate-900">ধন্যবাদ! আপনার রিপোর্ট জমা হয়েছে।</div>
              <p className="text-xs text-slate-500">আমাদের এডিটর টিম দ্রুত যাচাই করে ঠিক করে দেবে।</p>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer"
              >
                বন্ধ করুন
              </button>
            </div>
          ) : (
            <>
              {error && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                  {error}
                </div>
              )}
              <div className="space-y-1.5">
                {REPORT_REASONS.map((item) => (
                  <label
                    key={item.value}
                    className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                      reason === item.value
                        ? 'border-rose-400 bg-rose-50/70 text-rose-900'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="report-reason"
                      checked={reason === item.value}
                      onChange={() => setReason(item.value)}
                      className="accent-rose-600"
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>
              <textarea
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                rows={3}
                maxLength={1500}
                placeholder="সঠিক উত্তর বা বিস্তারিত তথ্য (ঐচ্ছিক)..."
                className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 text-xs outline-none focus:border-rose-400 focus:bg-white"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSubmit}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'পাঠানো হচ্ছে…' : 'রিপোর্ট পাঠান'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
