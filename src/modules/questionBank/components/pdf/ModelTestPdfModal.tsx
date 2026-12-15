import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Printer,
  Download,
  FileText,
  FileCheck2,
  CheckCircle2,
  Layers,
  Settings2,
  Eye,
  Sparkles,
  HelpCircle,
  Clock,
  Award,
} from 'lucide-react';
import { LiveModelTest } from '../../../../types/modelTest';
import { QuizQuestionSnapshot } from '../../../../types/questionBank';
import { getModelTestQuestions } from '../../services/modelTestService';
import { QuestionPaperPdfView } from './QuestionPaperPdfView';
import { OmrSheetPdfView } from './OmrSheetPdfView';

interface ModelTestPdfModalProps {
  test: LiveModelTest;
  isOpen: boolean;
  onClose: () => void;
}

type ViewMode = 'paper' | 'omr' | 'solutions' | 'bundle';

export const ModelTestPdfModal: React.FC<ModelTestPdfModalProps> = ({
  test,
  isOpen,
  onClose,
}) => {
  const [viewMode, setViewMode] = useState<ViewMode>('paper');
  const [setCode, setSetCode] = useState<string>('ক');
  const [showAnswers, setShowAnswers] = useState<boolean>(false);
  const [showExplanations, setShowExplanations] = useState<boolean>(false);
  const [showWatermark, setShowWatermark] = useState<boolean>(true);
  const [questions, setQuestions] = useState<QuizQuestionSnapshot[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const printContainerRef = useRef<HTMLDivElement>(null);

  // Fetch or prepare questions
  useEffect(() => {
    if (!isOpen) return;

    const loadQuestions = async () => {
      setIsLoading(true);
      try {
        setQuestions(await getModelTestQuestions(test));
      } catch {
        setQuestions([]);
      } finally {
        setIsLoading(false);
      }
    };

    loadQuestions();
  }, [test, isOpen]);

  if (!isOpen) return null;

  // Print Handler
  const handlePrint = () => {
    // If inside iframe or browser window, open a pristine printable popup for maximum A4 compatibility
    const content = printContainerRef.current?.innerHTML;
    if (!content) return;

    const printWindow = window.open('', '_blank', 'width=850,height=1000');
    if (printWindow) {
      printWindow.document.write(`
        <!DOCTYPE html>
        <html lang="bn">
        <head>
          <meta charset="utf-8" />
          <title>${test.title} - ShafinBD Jobs</title>
          <link rel="preconnect" href="https://fonts.googleapis.com" />
          <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
          <link href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700;800&family=Kalpurush&family=Inter:wght@400;600;700&display=swap" rel="stylesheet" />
          <script src="https://cdn.tailwindcss.com"></script>
          <style>
            @page {
              size: A4 portrait;
              margin: 10mm 10mm 10mm 10mm;
            }
            body {
              font-family: 'Hind Siliguri', 'Kalpurush', sans-serif;
              background-color: #ffffff;
              color: #0f172a;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
            .page-break-after {
              page-break-after: always;
              break-after: page;
            }
            .page-break-inside-avoid {
              page-break-inside: avoid;
              break-inside: avoid;
            }
          </style>
        </head>
        <body class="p-4">
          ${content}
          <script>
            window.onload = function() {
              setTimeout(function() {
                window.print();
              }, 400);
            };
          </script>
        </body>
        </html>
      `);
      printWindow.document.close();
    } else {
      // Fallback: window.print()
      window.print();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl w-full max-w-5xl my-4 sm:my-8 border border-slate-200 shadow-2xl flex flex-col max-h-[95vh] overflow-hidden">
        {/* Top Header Bar */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shrink-0">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold">
                <FileText className="w-4 h-4" />
              </div>
              <h3 className="text-sm sm:text-base font-black tracking-tight text-white flex items-center gap-2">
                মডেল টেস্ট প্রশ্নপত্র ও ওএমআর শিট জেনারেটর (PDF Studio)
              </h3>
            </div>
            <p className="text-xs text-slate-300 line-clamp-1">{test.title}</p>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              onClick={handlePrint}
              className="px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
            >
              <Printer className="w-4 h-4" />
              <span>প্রিন্ট / PDF ডাউনলোড</span>
            </button>

            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab & Customization Controls Bar */}
        <div className="p-3 bg-slate-100/90 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
          {/* View Modes */}
          <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-slate-200 shadow-2xs overflow-x-auto scrollbar-none font-bold">
            <button
              onClick={() => setViewMode('paper')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                viewMode === 'paper'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>প্রশ্নপত্র (Question Paper)</span>
            </button>

            <button
              onClick={() => setViewMode('omr')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                viewMode === 'omr'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              <span>ওএমআর শিট (OMR Sheet)</span>
            </button>

            <button
              onClick={() => setViewMode('solutions')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                viewMode === 'solutions'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              <span>উত্তরমালা ও সমাধান</span>
            </button>

            <button
              onClick={() => setViewMode('bundle')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                viewMode === 'bundle'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Layers className="w-3.5 h-3.5 text-amber-500" />
              <span>পূর্ণাঙ্গ সেট (All-In-One)</span>
            </button>
          </div>

          {/* Quick Options */}
          <div className="flex items-center gap-3 font-semibold text-slate-700">
            {/* Set Code Selector */}
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold text-slate-500">সেট:</span>
              <div className="flex rounded-lg border border-slate-300 bg-white overflow-hidden">
                {['ক', 'খ', 'গ', 'ঘ'].map((code) => (
                  <button
                    key={code}
                    onClick={() => setSetCode(code)}
                    className={`px-2 py-0.5 text-xs font-black transition-colors ${
                      setCode === code
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {code}
                  </button>
                ))}
              </div>
            </div>

            {/* Answer toggle (only in paper mode) */}
            {viewMode === 'paper' && (
              <label className="flex items-center gap-1 text-[11px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={showAnswers}
                  onChange={(e) => setShowAnswers(e.target.checked)}
                  className="accent-slate-900 w-3.5 h-3.5"
                />
                <span>উত্তরমালা যোগ</span>
              </label>
            )}

            {/* Watermark toggle */}
            <label className="flex items-center gap-1 text-[11px] cursor-pointer">
              <input
                type="checkbox"
                checked={showWatermark}
                onChange={(e) => setShowWatermark(e.target.checked)}
                className="accent-slate-900 w-3.5 h-3.5"
              />
              <span>জলছাপ</span>
            </label>
          </div>
        </div>

        {/* Scrollable Printable Document Preview Area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-200/70">
          {isLoading ? (
            <div className="p-16 text-center text-slate-500 space-y-2">
              <Clock className="w-8 h-8 animate-spin mx-auto text-amber-500" />
              <p className="text-xs font-bold">মডেল টেস্টের প্রশ্ন ও ওএমআর তৈরি হচ্ছে...</p>
            </div>
          ) : (
            <div ref={printContainerRef} className="space-y-8">
              {/* MODE 1: QUESTION PAPER */}
              {viewMode === 'paper' && (
                <QuestionPaperPdfView
                  test={test}
                  questions={questions}
                  setCode={setCode}
                  showAnswers={showAnswers}
                  showExplanations={showExplanations}
                  showWatermark={showWatermark}
                />
              )}

              {/* MODE 2: OMR SHEET */}
              {viewMode === 'omr' && (
                <OmrSheetPdfView
                  test={test}
                  setCode={setCode}
                  totalQuestions={test.totalQuestions || questions.length || 100}
                />
              )}

              {/* MODE 3: SOLUTIONS & EXPLANATIONS */}
              {viewMode === 'solutions' && (
                <QuestionPaperPdfView
                  test={test}
                  questions={questions}
                  setCode={setCode}
                  showAnswers={true}
                  showExplanations={true}
                  showWatermark={showWatermark}
                />
              )}

              {/* MODE 4: FULL BUNDLE (PAPER + OMR + SOLUTIONS) */}
              {viewMode === 'bundle' && (
                <div className="space-y-12">
                  <div className="page-break-after">
                    <QuestionPaperPdfView
                      test={test}
                      questions={questions}
                      setCode={setCode}
                      showAnswers={false}
                      showExplanations={false}
                      showWatermark={showWatermark}
                    />
                  </div>

                  <div className="page-break-after pt-4">
                    <OmrSheetPdfView
                      test={test}
                      setCode={setCode}
                      totalQuestions={test.totalQuestions || questions.length || 100}
                    />
                  </div>

                  <div className="pt-4">
                    <QuestionPaperPdfView
                      test={test}
                      questions={questions}
                      setCode={setCode}
                      showAnswers={true}
                      showExplanations={true}
                      showWatermark={showWatermark}
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer Bar */}
        <div className="p-3 bg-white border-t border-slate-200 flex items-center justify-between text-xs font-semibold text-slate-600 shrink-0">
          <span>
            প্রিন্ট সাইজ: <strong>A4</strong> • ফরম্যাট: <strong>ভেক্টর প্রিন্ট (Vector Sharp Bangla)</strong>
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors cursor-pointer"
            >
              বন্ধ করুন
            </button>
            <button
              onClick={handlePrint}
              className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-4 h-4 text-amber-400" />
              <span>প্রিন্ট / PDF সংরক্ষণ করুন</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
