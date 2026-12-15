import React from 'react';
import { LiveModelTest } from '../../../../types/modelTest';
import { toBanglaNumber } from '../../../../utils/banglaNumber';
import { CATEGORY_NAMES } from '../../services/modelTestService';

interface OmrSheetPdfViewProps {
  test: LiveModelTest;
  setCode?: string;
  totalQuestions?: number;
}

export const OmrSheetPdfView: React.FC<OmrSheetPdfViewProps> = ({
  test,
  setCode = 'ক',
  totalQuestions = 100,
}) => {
  // Use actual question count or 100
  const qCount = Math.max(20, Math.min(totalQuestions || test.totalQuestions || 100, 100));

  // Determine columns (e.g., 4 columns of 25 for 100, or 2 columns of 25 for 50, etc.)
  const questionsPerCol = qCount <= 20 ? 10 : 25;
  const numCols = Math.ceil(qCount / questionsPerCol);

  const setCodes = ['ক', 'খ', 'গ', 'ঘ'];

  return (
    <div className="bg-white text-slate-900 font-sans p-6 sm:p-8 max-w-4xl mx-auto border-2 border-slate-900 shadow-sm print:border-none print:shadow-none print:p-0 relative">
      <div className="space-y-4">
        {/* Header with Title & Barcode */}
        <div className="flex flex-col sm:flex-row items-center justify-between border-b-2 border-slate-900 pb-3 gap-3 text-center sm:text-left">
          <div className="space-y-0.5">
            <span className="text-[10px] font-bold text-slate-600 tracking-wider uppercase block">
              ShafinBD Jobs Career Examination System • Optical Mark Reader
            </span>
            <h1 className="text-xl sm:text-2xl font-black text-slate-950 tracking-tight">
              ওএমআর উত্তরপত্র (OMR ANSWER SHEET)
            </h1>
            <p className="text-xs font-bold text-slate-700">
              {test.title} • {CATEGORY_NAMES[test.category]}
            </p>
          </div>

          {/* Barcode & Serial Box */}
          <div className="border border-slate-900 p-2 rounded bg-slate-50 print:bg-white text-center shrink-0 space-y-1">
            <div className="font-mono text-[9px] font-bold tracking-widest text-slate-700">
              OMR SERIAL NO: SBJ-2026-90412
            </div>
            {/* Visual Barcode Bars */}
            <div className="h-6 w-36 flex items-center justify-center gap-[2px] mx-auto overflow-hidden">
              {[2, 1, 3, 1, 4, 2, 1, 3, 2, 4, 1, 2, 3, 1, 4, 2, 1, 3, 2, 1, 4, 2].map((w, i) => (
                <div key={i} className="bg-slate-900 h-full" style={{ width: `${w * 1.5}px` }} />
              ))}
            </div>
          </div>
        </div>

        {/* Candidate Information & Roll Matrix Grid */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 text-xs border border-slate-900 p-3 rounded-lg bg-slate-50/40 print:bg-white">
          {/* Section 1: Instructions & Correct Filling (4 cols) */}
          <div className="md:col-span-4 space-y-2 border-b md:border-b-0 md:border-r border-slate-300 pr-2 pb-2 md:pb-0">
            <div className="font-black text-slate-900 text-xs border-b border-slate-200 pb-1">
              জরুরি নির্দেশনা (INSTRUCTIONS)
            </div>
            <ul className="text-[10px] space-y-1 text-slate-700 leading-tight">
              <li>• শুধুমাত্র <strong>কালো কালির বলপয়েন্ট</strong> কলম ব্যবহার করুন।</li>
              <li>• বৃত্তটি সম্পূর্ণভাবে কালো করে ভরাট করুন।</li>
              <li>• কোনো ধরনের কাটাকাটি, টিক বা ফ্লুইড ব্যবহার করবেন না।</li>
            </ul>

            {/* Bubble Demo visual */}
            <div className="bg-white border border-slate-300 p-2 rounded text-[10px] space-y-1">
              <div className="font-bold text-slate-800">বৃত্ত ভরাটের নমুনা:</div>
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1 font-bold text-emerald-700">
                  <span className="w-4 h-4 rounded-full bg-slate-900 text-white flex items-center justify-center text-[8px]">●</span>
                  সঠিক
                </span>
                <span className="flex items-center gap-1 text-slate-400">
                  <span className="w-4 h-4 rounded-full border border-slate-500 flex items-center justify-center text-[9px]">✓</span>
                  ভুল
                </span>
                <span className="flex items-center gap-1 text-slate-400">
                  <span className="w-4 h-4 rounded-full border border-slate-500 flex items-center justify-center text-[9px]">✕</span>
                  ভুল
                </span>
                <span className="flex items-center gap-1 text-slate-400">
                  <span className="w-4 h-4 rounded-full border border-slate-500 bg-slate-400/40 flex items-center justify-center text-[8px]">◐</span>
                  ভুল
                </span>
              </div>
            </div>
          </div>

          {/* Section 2: Roll Number Bubble Matrix (4 cols) */}
          <div className="md:col-span-4 space-y-1 border-b md:border-b-0 md:border-r border-slate-300 pr-2 pb-2 md:pb-0">
            <div className="font-black text-slate-900 text-xs text-center">
              রোল নম্বর (ROLL NUMBER)
            </div>
            {/* 6 Digit Input Boxes */}
            <div className="flex justify-center gap-1 mb-1">
              {[...Array(6)].map((_, i) => (
                <div
                  key={i}
                  className="w-5 h-6 border-2 border-slate-900 rounded bg-white flex items-center justify-center font-bold text-xs"
                />
              ))}
            </div>

            {/* 0-9 Bubbles below each box */}
            <div className="flex justify-center gap-1">
              {[...Array(6)].map((_, colIdx) => (
                <div key={colIdx} className="flex flex-col gap-0.5 items-center">
                  {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) => (
                    <div
                      key={digit}
                      className="w-4 h-4 rounded-full border border-slate-800 flex items-center justify-center text-[9px] font-bold text-slate-700 hover:bg-slate-200"
                    >
                      {toBanglaNumber(digit)}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>

          {/* Section 3: Set Code & Signatures (4 cols) */}
          <div className="md:col-span-4 space-y-3 pl-1">
            {/* Set Code Matrix */}
            <div>
              <div className="font-black text-slate-900 text-xs mb-1">
                প্রশ্নপত্রের সেট কোড (SET CODE)
              </div>
              <div className="flex items-center justify-between bg-white border border-slate-300 p-2 rounded">
                {setCodes.map((sc) => {
                  const isPreselected = sc === setCode;
                  return (
                    <div key={sc} className="flex flex-col items-center gap-1">
                      <span className="font-black text-xs text-slate-900">{sc}</span>
                      <div
                        className={`w-5 h-5 rounded-full border-2 border-slate-900 flex items-center justify-center text-[9px] font-bold ${
                          isPreselected ? 'bg-slate-900 text-white' : 'bg-white'
                        }`}
                      >
                        {sc}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Candidate Signature Box */}
            <div className="pt-1">
              <span className="font-bold text-[10px] text-slate-700 block mb-0.5">পরীক্ষার্থীর স্বাক্ষর:</span>
              <div className="h-8 border border-slate-400 rounded bg-white" />
            </div>

            {/* Invigilator Signature Box */}
            <div>
              <span className="font-bold text-[10px] text-slate-700 block mb-0.5">কক্ষ পরিদর্শকের স্বাক্ষর:</span>
              <div className="h-8 border border-slate-400 rounded bg-white" />
            </div>
          </div>
        </div>

        {/* Answer Bubble Columns Matrix */}
        <div className="border-2 border-slate-900 rounded-lg p-3 bg-white">
          <div className="text-center font-black text-xs tracking-wider text-slate-900 border-b border-slate-300 pb-1 mb-2 uppercase">
            উত্তর প্রদানের বৃত্তসমূহ (ANSWER BUBBLE MATRIX — {toBanglaNumber(qCount)}টি প্রশ্ন)
          </div>

          {/* Grid of columns */}
          <div className={`grid grid-cols-1 ${numCols === 2 ? 'sm:grid-cols-2' : numCols === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-4'} gap-4 text-xs`}>
            {[...Array(numCols)].map((_, colIdx) => {
              const startQ = colIdx * questionsPerCol + 1;
              const endQ = Math.min((colIdx + 1) * questionsPerCol, qCount);

              return (
                <div key={colIdx} className="space-y-1 border-r last:border-r-0 border-slate-200 pr-2">
                  {/* Column Header */}
                  <div className="grid grid-cols-6 text-[10px] font-black text-slate-500 pb-1 border-b border-slate-200 text-center">
                    <span className="text-left font-bold">নং</span>
                    <span>ক</span>
                    <span>খ</span>
                    <span>গ</span>
                    <span>ঘ</span>
                  </div>

                  {/* Rows */}
                  {[...Array(endQ - startQ + 1)].map((_, rowIdx) => {
                    const qNum = startQ + rowIdx;
                    return (
                      <div
                        key={qNum}
                        className="grid grid-cols-6 items-center py-0.5 hover:bg-slate-50 rounded"
                      >
                        {/* Question Number */}
                        <span className="font-bold text-[11px] text-slate-900 text-left font-mono">
                          {toBanglaNumber(qNum)}.
                        </span>

                        {/* 4 Option Bubbles */}
                        {['A', 'B', 'C', 'D'].map((opt) => (
                          <div key={opt} className="flex justify-center">
                            <div className="w-4 h-4 rounded-full border border-slate-800 flex items-center justify-center text-[8px] font-bold text-slate-700 hover:bg-slate-300 transition-colors cursor-pointer select-none">
                              {opt}
                            </div>
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer Warning */}
        <div className="text-center border-t border-slate-300 pt-2 text-[10px] text-slate-500 space-y-0.5">
          <p className="font-extrabold text-slate-800 uppercase tracking-wider">
            ★ ওএমআর উত্তরপত্রটি কোনো অবস্থাতেই ভাঁজ করা বা স্ট্যাপল করা সম্পূর্ণ নিষেধ ★
          </p>
          <p>ShafinBD Jobs ক্যারিয়ার সিস্টেম — জাতীয় মেধা তালিকা ও রিয়েল এক্সাম সিমুলেশন</p>
        </div>
      </div>
    </div>
  );
};
