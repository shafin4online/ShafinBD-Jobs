import React from 'react';
import { LiveModelTest } from '../../../../types/modelTest';
import { QuizQuestionSnapshot } from '../../../../types/questionBank';
import { toBanglaNumber, toBanglaOptionLabel } from '../../../../utils/banglaNumber';
import { CATEGORY_NAMES } from '../../services/modelTestService';

interface QuestionPaperPdfViewProps {
  test: LiveModelTest;
  questions: QuizQuestionSnapshot[];
  setCode?: string;
  showAnswers?: boolean;
  showExplanations?: boolean;
  showWatermark?: boolean;
}

export const QuestionPaperPdfView: React.FC<QuestionPaperPdfViewProps> = ({
  test,
  questions,
  setCode = 'ক',
  showAnswers = false,
  showExplanations = false,
  showWatermark = true,
}) => {
  return (
    <div className="bg-white text-slate-900 font-sans p-6 sm:p-8 max-w-4xl mx-auto border border-slate-200 shadow-sm print:border-none print:shadow-none print:p-0 relative">
      {/* Watermark */}
      {showWatermark && (
        <div className="absolute inset-0 pointer-events-none flex items-center justify-center opacity-[0.04] select-none z-0">
          <span className="text-8xl font-black rotate-[-35deg] text-slate-900 tracking-widest uppercase">
            ShafinBD Jobs
          </span>
        </div>
      )}

      <div className="relative z-10 space-y-4">
        {/* Top Header */}
        <div className="text-center border-b-2 border-slate-900 pb-3 space-y-1">
          <div className="text-[11px] font-bold text-slate-600 tracking-wider">
            ShafinBD Jobs ক্যারিয়ার এক্সামিনেশন সেল • মডেল টেস্ট ও মূল্যায়ন পরীক্ষা
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-950 tracking-tight">
            {test.title}
          </h1>
          <div className="text-xs font-bold text-slate-700">
            শাখা/ক্যাটাগরি: <span className="font-extrabold">{CATEGORY_NAMES[test.category] || 'মডেল টেস্ট'}</span>
          </div>

          {/* Exam Specs Table */}
          <div className="flex flex-wrap items-center justify-between text-xs font-bold pt-2 border-t border-slate-300 px-2 mt-2">
            <span>সময়: {toBanglaNumber(test.durationMinutes)} মিনিট</span>
            <span>পূর্ণমান: {toBanglaNumber(test.totalMarks || questions.length)}</span>
            <span>ভুল উত্তরের জন্য কর্তন: -{toBanglaNumber(test.negativeMarking)} নম্বর</span>
            <span className="bg-slate-900 text-white px-2 py-0.5 rounded text-[11px] font-extrabold print:text-black print:border print:border-black print:bg-white">
              সেট কোড: {setCode}
            </span>
          </div>
        </div>

        {/* Candidate Information Box */}
        <div className="border border-slate-400 rounded-lg p-2.5 text-xs grid grid-cols-1 sm:grid-cols-2 gap-2 bg-slate-50/50 print:bg-white print:border-slate-800">
          <div className="space-y-1.5">
            <div>
              <span className="font-bold text-slate-700">পরীক্ষার্থীর নাম: </span>
              <span className="inline-block border-b border-dotted border-slate-600 w-48 sm:w-56">&nbsp;</span>
            </div>
            <div>
              <span className="font-bold text-slate-700">রেজিস্ট্রেশন নম্বর: </span>
              <span className="inline-block border-b border-dotted border-slate-600 w-40 sm:w-48">&nbsp;</span>
            </div>
          </div>
          <div className="space-y-1.5 sm:text-right">
            <div>
              <span className="font-bold text-slate-700">রোল নম্বর: </span>
              <span className="inline-flex gap-1 ml-1">
                {[...Array(6)].map((_, i) => (
                  <span
                    key={i}
                    className="w-5 h-5 border border-slate-700 inline-block text-center font-mono text-[10px]"
                  />
                ))}
              </span>
            </div>
            <div>
              <span className="font-bold text-slate-700">কেন্দ্র/শাখা: </span>
              <span className="inline-block border-b border-dotted border-slate-600 w-40">&nbsp;</span>
            </div>
          </div>
        </div>

        {/* Instructions */}
        <div className="bg-amber-50/70 print:bg-white border border-amber-200 print:border-slate-300 rounded-lg p-2.5 text-[11px] text-slate-800 space-y-1 leading-snug">
          <div className="font-black text-amber-950 print:text-black">বিশেষ নির্দেশনাবলী:</div>
          <ol className="list-decimal list-inside space-y-0.5 text-slate-700 print:text-black">
            <li>প্রতিটি প্রশ্নের মান ১ নম্বর। ভুল উত্তরের জন্য ০.৫০ (নির্ধারিত) নম্বর কর্তন করা হবে।</li>
            <li>সরবরাহকৃত ওএমআর (OMR) উত্তরপত্রে প্রতিটি প্রশ্নের বিপরীতে সঠিক বৃত্তটি কালো বলপয়েন্ট কলম দিয়ে ভরাট করুন।</li>
            <li>উত্তরপত্রে কোনো ধরনের ফ্লুইড বা ঘষামাজা গ্রহণযোগ্য হবে না।</li>
          </ol>
        </div>

        {/* Questions Grid: 2 Columns on desktop and print */}
        <div className="pt-2">
          <div className="grid grid-cols-1 md:grid-cols-2 print:grid-cols-2 gap-x-6 gap-y-4 text-xs">
            {questions.map((q, index) => {
              const qNumberBn = toBanglaNumber(index + 1);
              return (
                <div
                  key={q.id || index}
                  className="page-break-inside-avoid space-y-1.5 pb-2 border-b border-slate-100 print:border-slate-200"
                >
                  {/* Question Prompt */}
                  <div className="font-bold text-slate-950 leading-snug flex items-start gap-1">
                    <span className="font-black shrink-0">{qNumberBn}.</span>
                    <span>{q.question}</span>
                  </div>

                  {/* 4 Options Grid */}
                  <div className="grid grid-cols-2 gap-x-2 gap-y-1 pl-4 text-[11px] text-slate-800 font-medium">
                    <div className="flex items-start gap-1">
                      <span className="font-bold text-slate-600">(ক)</span>
                      <span>{q.options.A}</span>
                    </div>
                    <div className="flex items-start gap-1">
                      <span className="font-bold text-slate-600">(খ)</span>
                      <span>{q.options.B}</span>
                    </div>
                    <div className="flex items-start gap-1">
                      <span className="font-bold text-slate-600">(গ)</span>
                      <span>{q.options.C}</span>
                    </div>
                    <div className="flex items-start gap-1">
                      <span className="font-bold text-slate-600">(ঘ)</span>
                      <span>{q.options.D}</span>
                    </div>
                  </div>

                  {/* Optional answer tag if showAnswers is true */}
                  {showAnswers && !showExplanations && (
                    <div className="pl-4 pt-0.5 text-[10px] font-extrabold text-emerald-700">
                      সঠিক উত্তর: ({toBanglaOptionLabel(q.correctAnswer)})
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Answer Key Sheet Section (Optional) */}
        {showAnswers && (
          <div className="page-break-after pt-8 border-t-2 border-slate-900 space-y-4">
            <div className="text-center space-y-0.5">
              <h2 className="text-base font-black text-slate-950 uppercase tracking-tight">
                উত্তরমালা (Answer Key)
              </h2>
              <p className="text-[11px] font-bold text-slate-600">
                {test.title} • সেট কোড: {setCode}
              </p>
            </div>

            {/* Answer Matrix */}
            <div className="grid grid-cols-5 sm:grid-cols-10 print:grid-cols-10 gap-1.5 text-xs text-center">
              {questions.map((q, idx) => (
                <div
                  key={idx}
                  className="border border-slate-300 p-1.5 rounded bg-slate-50 print:bg-white flex flex-col items-center"
                >
                  <span className="text-[10px] font-bold text-slate-500">{toBanglaNumber(idx + 1)}</span>
                  <span className="text-xs font-black text-emerald-800">
                    {toBanglaOptionLabel(q.correctAnswer)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Detailed Solutions & Explanations Section (Optional) */}
        {showExplanations && (
          <div className="pt-6 space-y-4 border-t border-slate-300">
            <div className="text-center space-y-0.5">
              <h2 className="text-base font-black text-slate-950 uppercase tracking-tight">
                বিস্তারিত সমাধান ও ব্যাখ্যা (Solutions & Explanations)
              </h2>
              <p className="text-[11px] font-bold text-slate-600">
                স্ব-মূল্যায়ন ও রিভিশনের জন্য প্রতিটি প্রশ্নের নির্ভুল রেফারেন্স
              </p>
            </div>

            <div className="space-y-3 text-xs">
              {questions.map((q, idx) => (
                <div
                  key={idx}
                  className="page-break-inside-avoid p-3 rounded-lg border border-slate-200 bg-slate-50/60 print:bg-white print:border-slate-300 space-y-1"
                >
                  <div className="font-bold text-slate-950">
                    <span className="font-black">{toBanglaNumber(idx + 1)}. </span>
                    {q.question}
                  </div>
                  <div className="text-emerald-800 font-extrabold text-[11px]">
                    সঠিক উত্তর: ({toBanglaOptionLabel(q.correctAnswer)}) {q.options[q.correctAnswer]}
                  </div>
                  {q.explanation && (
                    <div className="text-slate-600 print:text-black text-[11px] leading-relaxed pt-0.5">
                      <span className="font-bold text-slate-700">ব্যাখ্যা: </span>
                      {q.explanation}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Footer info */}
        <div className="pt-6 border-t border-slate-300 flex items-center justify-between text-[10px] text-slate-500 print:text-black">
          <span>ShafinBD Jobs — চাকরির প্রস্তুতি ও মডেল টেস্ট প্ল্যাটফর্ম</span>
          <span>ওয়েবসাইট: shafinbdjobs.com</span>
        </div>
      </div>
    </div>
  );
};
