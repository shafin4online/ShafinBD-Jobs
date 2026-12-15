import React, { useState, useEffect, useRef } from 'react';
import {
  FileSpreadsheet,
  Upload,
  Download,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Layers,
  BookOpen,
  Filter,
  Search,
  RefreshCw,
  Sparkles,
  ArrowRight,
  Info,
  Check,
  FileText,
} from 'lucide-react';
import {
  QuestionBankSubject,
  QuestionBankTopic,
  QuestionBankSubtopic,
  CreateQuestionInput,
  CorrectAnswer,
  QuestionDifficulty,
} from '../../../types/questionBank';
import { getSubjects } from '../../../modules/questionBank/services/subjectService';
import { getTopics } from '../../../modules/questionBank/services/topicService';
import { getSubtopicsByTopic } from '../../../modules/questionBank/services/subtopicService';
import { BatchImportError, batchImportQuestions } from '../../../modules/questionBank/services/importService';
import { seedBanglaQuestionBank } from '../../../modules/questionBank/services/seedService';
import {
  detectCsvDelimiter,
  normalizeQuestionText,
  parseCsvTable,
} from '../../../modules/questionBank/utils/csvQuestionParser';

interface ParsedQuestionRow {
  rowNumber: number;
  question: string;
  options: {
    A: string;
    B: string;
    C: string;
    D: string;
  };
  correctAnswer: CorrectAnswer;
  explanation: string;
  difficulty: QuestionDifficulty;
  examName: string;
  examYear?: number;
  source: string;
  tags: string[];
  subject: string;
  topic: string;
  subtopic: string;
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

interface ExcelBulkQuestionImporterProps {
  onSuccess?: () => void;
}

export const ExcelBulkQuestionImporter: React.FC<ExcelBulkQuestionImporterProps> = ({ onSuccess }) => {
  // Category selections
  const [subjects, setSubjects] = useState<QuestionBankSubject[]>([]);
  const [topics, setTopics] = useState<QuestionBankTopic[]>([]);
  const [subtopics, setSubtopics] = useState<QuestionBankSubtopic[]>([]);

  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');
  const [selectedTopicId, setSelectedTopicId] = useState<string>('');
  const [selectedSubtopicId, setSelectedSubtopicId] = useState<string>('');

  // Mode: file upload vs text paste
  const [importMode, setImportMode] = useState<'excel' | 'paste'>('excel');
  const [pastedText, setPastedText] = useState<string>('');
  const [fileName, setFileName] = useState<string>('');
  const [importIdempotencyKey, setImportIdempotencyKey] = useState<string>('');
  const [parserMessage, setParserMessage] = useState<string>('');

  // Parsing & Validation
  const [isParsing, setIsParsing] = useState<boolean>(false);
  const [parsedRows, setParsedRows] = useState<ParsedQuestionRow[]>([]);
  const [filterPreview, setFilterPreview] = useState<'all' | 'valid' | 'invalid'>('all');
  const [previewSearch, setPreviewSearch] = useState<string>('');

  // Execution & Progress
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const [importProgress, setImportProgress] = useState<number>(0);
  const [importResult, setImportResult] = useState<{
    success: boolean;
    totalRows: number;
    validRows: number;
    invalidRows: number;
    importedCount: number;
    failedRows: number;
    duplicateRows: number;
    message: string;
  } | null>(null);

  // Quick Seed for Bangla Questions
  const [isSeedingBangla, setIsSeedingBangla] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Load subjects on mount
  useEffect(() => {
    loadSubjects();
  }, []);

  const loadSubjects = async () => {
    try {
      const subs = await getSubjects(false);
      setSubjects(subs);
      setSelectedSubjectId((current) =>
        subs.some((subject) => subject.id === current) ? current : ''
      );
    } catch {
      setParserMessage('বিষয় তালিকা লোড করা যায়নি। সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।');
    }
  };

  // Load topics whenever selectedSubjectId changes
  useEffect(() => {
    if (!selectedSubjectId) {
      setTopics([]);
      setSelectedTopicId('');
      setSubtopics([]);
      setSelectedSubtopicId('');
      return;
    }

    getTopics(selectedSubjectId, false)
      .then((tops) => {
        setTopics(tops);
        setSelectedTopicId((current) =>
          tops.some((topic) => topic.id === current) ? current : ''
        );
      })
      .catch(() => {
        setTopics([]);
        setSelectedTopicId('');
        setParserMessage('এই বিষয়ের টপিক লোড করা যায়নি।');
      });
  }, [selectedSubjectId]);

  // Load subtopics whenever selectedTopicId changes
  useEffect(() => {
    if (!selectedTopicId) {
      setSubtopics([]);
      setSelectedSubtopicId('');
      return;
    }

    getSubtopicsByTopic(selectedTopicId, false)
      .then((subs) => {
        setSubtopics(subs);
        setSelectedSubtopicId((current) =>
          subs.some((subtopic) => subtopic.id === current) ? current : ''
        );
      })
      .catch(() => {
        setSubtopics([]);
        setSelectedSubtopicId('');
        setParserMessage('এই টপিকের সাবটপিক লোড করা যায়নি.');
      });
  }, [selectedTopicId]);

  const normalizeHeader = (value: string) =>
    value.normalize('NFKC').toLocaleLowerCase().replace(/[\s_.-]+/g, '').trim();

  // Normalize cell value to string while accepting Bengali and English aliases.
  const getCellStr = (row: any, keys: string[]): string => {
    const rowKeys = Object.keys(row);
    for (const k of keys) {
      const foundKey = rowKeys.find((rk) => normalizeHeader(rk) === normalizeHeader(k));
      if (foundKey && row[foundKey] !== undefined && row[foundKey] !== null) {
        return String(row[foundKey]).trim();
      }
    }
    return '';
  };

  const toAsciiDigits = (value: string) =>
    value.replace(/[০-৯]/g, (digit) => String('০১২৩৪৫৬৭৮৯'.indexOf(digit)));

  const normalizeAnswer = (value: string): CorrectAnswer | null => {
    const answer = normalizeHeader(value).replace(/[().:：]/g, '');
    if (['a', 'optiona', 'optionক', 'অপশনক', 'অপশনa', 'ক', 'উত্তরক', '1', '১'].includes(answer)) return 'A';
    if (['b', 'optionb', 'optionখ', 'অপশনখ', 'অপশনb', 'খ', 'উত্তরখ', '2', '২'].includes(answer)) return 'B';
    if (['c', 'optionc', 'optionগ', 'অপশনগ', 'অপশনc', 'গ', 'উত্তরগ', '3', '৩'].includes(answer)) return 'C';
    if (['d', 'optiond', 'optionঘ', 'অপশনঘ', 'অপশনd', 'ঘ', 'উত্তরঘ', '4', '৪'].includes(answer)) return 'D';
    return null;
  };

  const rowsToObjects = (
    headers: string[],
    rows: Array<{ rowNumber: number; cells: string[]; errors: string[] }>
  ) => rows.map((record) => {
    const row: Record<string, unknown> = { __rowNumber: record.rowNumber, __errors: record.errors };
    headers.forEach((header, index) => { row[header] = record.cells[index] ?? ''; });
    return row;
  });

  // Parse raw row data from the shared CSV parser or SheetJS worksheet data.
  const processRawObjects = (rawList: any[]) => {
    const processed: ParsedQuestionRow[] = [];

    rawList.forEach((row, idx) => {
      const rowNum = Number(row.__rowNumber) || idx + 2;
      const errors: string[] = Array.isArray(row.__errors) ? [...row.__errors] : [];

      const question = getCellStr(row, ['question', 'প্রশ্ন', 'question_title', 'mcq']);
      const optA = getCellStr(row, ['optionA', 'option_a', 'option 1', 'অপশন ক', 'অপশন A', 'ক', 'A', 'opt_a']);
      const optB = getCellStr(row, ['optionB', 'option_b', 'option 2', 'অপশন খ', 'অপশন B', 'খ', 'B', 'opt_b']);
      const optC = getCellStr(row, ['optionC', 'option_c', 'option 3', 'অপশন গ', 'অপশন C', 'গ', 'C', 'opt_c']);
      const optD = getCellStr(row, ['optionD', 'option_d', 'option 4', 'অপশন ঘ', 'অপশন D', 'ঘ', 'D', 'opt_d']);

      const rawAns = getCellStr(row, [
        'correctAnswer',
        'correct_answer',
        'correct',
        'সঠিক উত্তর',
        'উত্তর',
        'ans',
        'answer',
      ]);
      const ans = normalizeAnswer(rawAns) || 'A';
      if (!normalizeAnswer(rawAns)) {
        errors.push(`সঠিক উত্তর অস্পষ্ট বা ভুল ("${rawAns || 'খালি'}"), মান A, B, C অথবা D হতে হবে`);
      }

      if (!question) errors.push('প্রশ্নের বিবরণ (Question) খালি');
      if (!optA) errors.push('অপশন ক / A খালি');
      if (!optB) errors.push('অপশন খ / B খালি');
      if (!optC) errors.push('অপশন গ / C খালি');
      if (!optD) errors.push('অপশন ঘ / D খালি');

      const explanation = getCellStr(row, ['explanation', 'ব্যাখ্যা', 'বিবরণ', 'notes']);
      const examName = getCellStr(row, ['examName', 'exam_name', 'পরীক্ষার নাম', 'পরীক্ষা']);
      const rawYear = getCellStr(row, ['examYear', 'exam_year', 'সাল', 'বছর', 'year']);
      const normalizedYear = toAsciiDigits(rawYear).trim();
      const examYear = normalizedYear ? Number(normalizedYear) : undefined;
      if (normalizedYear && (!/^\d{4}$/.test(normalizedYear) || !Number.isInteger(examYear) || (examYear as number) < 1800 || (examYear as number) > new Date().getFullYear() + 1)) {
        errors.push('পরীক্ষার সাল ১৮০০ থেকে আগামী বছরের মধ্যে চার অঙ্কের হতে হবে');
      }

      const rawDiff = getCellStr(row, ['difficulty', 'কাঠিন্য', 'মান']).toLocaleLowerCase();
      let difficulty: QuestionDifficulty = 'medium';
      if (rawDiff && (rawDiff.includes('easy') || rawDiff.includes('সহজ'))) difficulty = 'easy';
      else if (rawDiff && (rawDiff.includes('medium') || rawDiff.includes('মাঝারি'))) difficulty = 'medium';
      else if (rawDiff && (rawDiff.includes('hard') || rawDiff.includes('কঠিন'))) difficulty = 'hard';
      else if (rawDiff) errors.push(`অজানা difficulty: ${rawDiff}`);

      const rawTags = getCellStr(row, ['tags', 'ট্যাগ']);
      const tags = rawTags
        ? rawTags
            .split(/[,،;]/)
            .map((t) => t.trim())
            .filter(Boolean)
        : [];

      const source = getCellStr(row, ['source', 'উৎস']);
      const subject = getCellStr(row, ['subject', 'বিষয়', 'বিষয়']);
      const topic = getCellStr(row, ['topic', 'টপিক', 'অধ্যায়', 'অধ্যায়']);
      const subtopic = getCellStr(row, ['subtopic', 'সাবটপিক', 'উপবিষয়', 'উপবিষয়']);

      processed.push({
        rowNumber: rowNum,
        question,
        options: { A: optA, B: optB, C: optC, D: optD },
        correctAnswer: ans,
        explanation,
        difficulty,
        examName,
        examYear,
        source,
        tags,
        subject,
        topic,
        subtopic,
        isValid: errors.length === 0,
        errors,
        warnings: [],
      });
    });

    const fingerprintRows = new Map<string, number[]>();
    for (const row of processed) {
      const fingerprint = [row.question, row.options.A, row.options.B, row.options.C, row.options.D]
        .map(normalizeQuestionText)
        .join('\u001f');
      if (!fingerprint.replace(/\u001f/g, '')) continue;
      const matches = fingerprintRows.get(fingerprint) || [];
      matches.push(row.rowNumber);
      fingerprintRows.set(fingerprint, matches);
    }
    for (const row of processed) {
      const fingerprint = [row.question, row.options.A, row.options.B, row.options.C, row.options.D]
        .map(normalizeQuestionText)
        .join('\u001f');
      const matches = fingerprintRows.get(fingerprint) || [];
      if (matches.length > 1) row.warnings.push(`এই CSV-তে একই প্রশ্ন ও অপশন একাধিকবার আছে (সারি ${matches.join(', ')}); ডুপ্লিকেটগুলো বাদ দেওয়া হবে না।`);
    }

    setParsedRows(processed);
    setImportIdempotencyKey('');
    setParserMessage('');
  };

  const getTargetErrors = (row: ParsedQuestionRow): string[] => {
    const selectedSubject = subjects.find((subject) => subject.id === selectedSubjectId);
    const selectedTopic = topics.find((topic) => topic.id === selectedTopicId);
    const selectedSubtopic = subtopics.find((subtopic) => subtopic.id === selectedSubtopicId);
    const matchesTarget = (value: string, id?: string, name?: string) => {
      if (!value.trim()) return true;
      const normalized = normalizeQuestionText(value);
      return normalized === normalizeQuestionText(id || '') || normalized === normalizeQuestionText(name || '');
    };
    const errors: string[] = [];
    if (row.subject && !matchesTarget(row.subject, selectedSubject?.id, selectedSubject?.name)) {
      errors.push('CSV-এর subject নির্বাচিত Subject-এর সাথে মেলে না।');
    }
    if (row.topic && !matchesTarget(row.topic, selectedTopic?.id, selectedTopic?.name)) {
      errors.push('CSV-এর topic নির্বাচিত Topic-এর সাথে মেলে না।');
    }
    if (row.subtopic && !matchesTarget(row.subtopic, selectedSubtopic?.id, selectedSubtopic?.name)) {
      errors.push('CSV-এর subtopic নির্বাচিত Subtopic-এর সাথে মেলে না।');
    }
    return errors;
  };

  // Handle Excel (.xlsx, .xls) and UTF-8 CSV uploads.
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 20 * 1024 * 1024) {
      setParserMessage('ফাইলটি ২০ MB-এর বেশি। ছোট CSV/XLSX ফাইল দিয়ে চেষ্টা করুন।');
      e.target.value = '';
      return;
    }

    setFileName(file.name);
    setIsParsing(true);
    setImportResult(null);
    setParserMessage('');
    setParsedRows([]);

    try {
      const extension = file.name.split('.').pop()?.toLocaleLowerCase();
      if (extension === 'csv') {
        const text = await file.text();
        const table = parseCsvTable(text, detectCsvDelimiter(text));
        if (table.headers.length === 0) {
          setParserMessage(table.errors.join(' '));
          return;
        }
        if (table.rows.length === 0) {
          setParserMessage('ফাইলে হেডারের পরে কোনো প্রশ্নের সারি পাওয়া যায়নি।');
          return;
        }
        if (table.rows.length > 100000) {
          setParserMessage('একটি আমদানিতে সর্বোচ্চ ১০০,০০০টি সারি নেওয়া যাবে।');
          return;
        }
        const rows = rowsToObjects(table.headers, table.rows).map((row) => ({
          ...row,
          __errors: [...(row.__errors as string[]), ...table.errors],
        }));
        processRawObjects(rows);
        if (table.errors.length) setParserMessage(table.errors.join(' '));
      } else {
        const XLSX = await import('xlsx');
        const workbook = XLSX.read(await file.arrayBuffer(), {
          type: 'array',
          codepage: 65001,
          // Only the first worksheet is consumed below; avoid parsing unused sheets,
          // formula text, or HTML while importing untrusted workbook files.
          sheets: 0,
          sheetRows: 100001,
          cellFormula: false,
          cellHTML: false,
        });
        const firstSheetName = workbook.SheetNames[0];
        if (!firstSheetName) {
          setParserMessage('ফাইলে কোনো worksheet পাওয়া যায়নি।');
          return;
        }
        const worksheet = workbook.Sheets[firstSheetName];
        const matrix = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
          header: 1,
          defval: '',
          blankrows: false,
        });
        if (!matrix.length || !matrix[0]?.length) {
          setParserMessage('ফাইলটিতে কোনো হেডার বা ডাটা পাওয়া যায়নি।');
          return;
        }
        if (matrix.length - 1 > 100000) {
          setParserMessage('একটি আমদানিতে সর্বোচ্চ ১০০,০০০টি সারি নেওয়া যাবে।');
          return;
        }
        const headers = matrix[0].map((value) => String(value ?? '').trim());
        const rows = matrix.slice(1).map((cells, index) => ({
          rowNumber: index + 2,
          cells: cells.map((value) => String(value ?? '')),
          errors: cells.length !== headers.length
            ? [`Expected ${headers.length} columns but found ${cells.length}.`]
            : [],
        }));
        processRawObjects(rowsToObjects(headers, rows));
      }
    } catch (err: any) {
      console.error('File parse error:', err);
      setParserMessage(`ফাইল পড়তে ত্রুটি হয়েছে: ${err?.message || 'অনুগ্রহ করে সঠিক ফাইল নির্বাচন করুন'}`);
    } finally {
      setIsParsing(false);
      e.target.value = '';
    }
  };

  // Handle CSV/TSV pasted text
  const handleParsePastedText = () => {
    if (!pastedText.trim()) return;
    if (pastedText.length > 20 * 1024 * 1024) {
      setParserMessage('পেস্ট করা ডেটা ২০ MB-এর বেশি। ছোট ফাইল আপলোড করে চেষ্টা করুন।');
      return;
    }

    setIsParsing(true);
    setImportResult(null);
    setParserMessage('');

    try {
      const table = parseCsvTable(pastedText, detectCsvDelimiter(pastedText));
      if (table.headers.length === 0 || table.rows.length === 0) {
        setParserMessage(table.errors[0] || 'কমপক্ষে হেডার লাইন এবং ১টি প্রশ্নের ডাটা প্রদান করুন');
        return;
      }
      if (table.rows.length > 100000) {
        setParserMessage('একটি আমদানিতে সর্বোচ্চ ১০০,০০০টি সারি নেওয়া যাবে।');
        return;
      }
      const rows = rowsToObjects(table.headers, table.rows).map((row) => ({
        ...row,
        __errors: [...(row.__errors as string[]), ...table.errors],
      }));
      processRawObjects(rows);
      if (table.errors.length) setParserMessage(table.errors.join(' '));
    } catch (err: any) {
      setParserMessage(`টেক্সট পার্স করতে ব্যর্থ: ${err?.message || 'CSV format error'}`);
    } finally {
      setIsParsing(false);
    }
  };

  // Download Sample Excel (.xlsx) Template
  const handleDownloadExcelTemplate = async () => {
    const sampleRows = [
      {
        'প্রশ্ন': 'চর্যাপদের আদি কবি বা প্রথম পদ রচয়িতা কে?',
        'অপশন ক': 'লুইপা',
        'অপশন খ': 'ভুসুকুপা',
        'অপশন গ': 'কাহ্নপা',
        'অপশন ঘ': 'শবরপা',
        'সঠিক উত্তর': 'A',
        'ব্যাখ্যা': 'চর্যাপদের প্রথম পদটি রচনা করেন লুইপা ("কাআ তরুবর পাঞ্চ বি ডাল")।',
        'পরীক্ষার নাম': '৪১তম বিসিএস প্রিলিমিনারি',
        'সাল': 2021,
        'কাঠিন্য': 'easy',
        'ট্যাগ': 'চর্যাপদ, পদকর্তা, লুইপা',
      },
      {
        'প্রশ্ন': 'রবীন্দ্রনাথ ঠাকুর কত সালে সাহিত্যে নোবেল পুরস্কার পান?',
        'অপশন ক': '১৯১১ সালে',
        'অপশন খ': '১৯১২ সালে',
        'অপশন গ': '১৯১৩ সালে',
        'অপশন ঘ': '১৯১৪ সালে',
        'সঠিক উত্তর': 'C',
        'ব্যাখ্যা': 'গীতাঞ্জলির ইংরেজি অনুবাদ "Song Offerings"-এর জন্য ১৯১৩ সালে তিনি নোবেল পান।',
        'পরীক্ষার নাম': '৪৪তম বিসিএস প্রিলিমিনারি',
        'সাল': 2022,
        'কাঠিন্য': 'easy',
        'ট্যাগ': 'রবীন্দ্রনাথ, নোবেল পুরস্কার',
      },
      {
        'প্রশ্ন': '"গায়ক" শব্দের সঠিক সন্ধি বিচ্ছেদ কোনটি?',
        'অপশন ক': 'গা + অক',
        'অপশন খ': 'গে + অক',
        'অপশন গ': 'গৈ + অক',
        'অপশন ঘ': 'গো + অক',
        'সঠিক উত্তর': 'C',
        'ব্যাখ্যা': 'ঐ-কার + অ মিলে আয়্ হয়, তাই গৈ + অক = গায়ক।',
        'পরীক্ষার নাম': '৪৩তম বিসিএস',
        'সাল': 2021,
        'কাঠিন্য': 'medium',
        'ট্যাগ': 'সন্ধি, ব্যাকরণ',
      },
    ];

    try {
      const XLSX = await import('xlsx');
      const worksheet = XLSX.utils.json_to_sheet(sampleRows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'প্রশ্নব্যাংক টেমপ্লেট');

    // Column widths
      worksheet['!cols'] = [
        { wch: 45 }, // প্রশ্ন
        { wch: 18 }, // অপশন ক
        { wch: 18 }, // অপশন খ
        { wch: 18 }, // অপশন গ
        { wch: 18 }, // অপশন ঘ
        { wch: 12 }, // সঠিক উত্তর
        { wch: 45 }, // ব্যাখ্যা
        { wch: 25 }, // পরীক্ষার নাম
        { wch: 10 }, // সাল
        { wch: 12 }, // কাঠিন্য
        { wch: 25 }, // ট্যাগ
      ];

      XLSX.writeFile(workbook, 'ShafinBD_Question_Bank_Template.xlsx');
    } catch (err: any) {
      console.error('Excel template generation error:', err);
      setParserMessage(`Excel টেমপ্লেট তৈরি করা যায়নি: ${err?.message || 'অনুগ্রহ করে আবার চেষ্টা করুন'}`);
    }
  };

  // Download Sample CSV Template (with UTF-8 BOM)
  const handleDownloadCsvTemplate = () => {
    const rows = [
      ['প্রশ্ন', 'অপশন ক', 'অপশন খ', 'অপশন গ', 'অপশন ঘ', 'সঠিক উত্তর', 'ব্যাখ্যা', 'পরীক্ষার নাম', 'সাল', 'কাঠিন্য', 'উৎস', 'ট্যাগ'],
      ['চর্যাপদের আদি কবি কে?', 'লুইপা', 'ভুসুকুপা', 'কাহ্নপা', 'শবরপা', 'A', 'চর্যাপদের প্রথম পদটি রচনা করেন লুইপা।', '৪১তম বিসিএস', '2021', 'easy', 'Live MCQ sample', 'চর্যাপদ; পদকর্তা'],
      ['রবীন্দ্রনাথ ঠাকুর কত সালে নোবেল পুরস্কার পান?', '১৯১১', '১৯১২', '১৯১৩', '১৯১৪', 'গ', 'Song Offerings এর জন্য ১৯১৩ সালে নোবেল লাভ করেন।', '৪৪তম বিসিএস', '২০২২', 'easy', 'Live MCQ sample', 'রবীন্দ্রনাথ; নোবেল'],
      ['"উপশহর" শব্দটি কোন সমাসের উদাহরণ?', 'কর্মধারয় সমাস', 'অব্যয়ীভাব সমাস', 'তৎপুরুষ সমাস', 'দ্বিগু সমাস', 'B', 'শহরের সদৃশ = উপশহর (অব্যয়ীভাব সমাস)', '৪০তম বিসিএস', '2019', 'medium', 'Live MCQ sample', 'সমাস; ব্যাকরণ'],
    ];
    const csvContent = '\uFEFF' + rows
      .map((row) => row.map((value) => `"${value.replace(/"/g, '""')}"`).join(','))
      .join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'ShafinBD_Questions_Template.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Execute Batch Import
  const handleExecuteImport = async () => {
    const validatedRows = parsedRows.map((row) => {
      const errors = [...row.errors, ...getTargetErrors(row)];
      return { ...row, errors, isValid: errors.length === 0 };
    });
    const validRows = validatedRows.filter((r) => r.isValid);

    if (validRows.length === 0) {
      setParserMessage('ইমপোর্ট করার মতো কোনো বৈধ প্রশ্ন নেই। নির্বাচিত Subject → Topic → Subtopic এবং CSV-এর optional category values মিলিয়ে দেখুন।');
      return;
    }

    const selectedSubject = subjects.find((subject) => subject.id === selectedSubjectId);
    const selectedTopic = topics.find((topic) => topic.id === selectedTopicId);
    const selectedSubtopic = selectedSubtopicId
      ? subtopics.find((subtopic) => subtopic.id === selectedSubtopicId)
      : null;
    if (!selectedSubject || !selectedTopic || selectedTopic.subjectId !== selectedSubject.id ||
        (selectedSubtopicId && (!selectedSubtopic || selectedSubtopic.topicId !== selectedTopic.id || selectedSubtopic.subjectId !== selectedSubject.id))) {
      setParserMessage('অনুগ্রহ করে সঠিক Subject → Topic → Subtopic নির্বাচন করুন।');
      return;
    }

    const duplicateRows = validRows.filter((row) => row.warnings.length > 0).length;
    if (duplicateRows > 0 && !window.confirm(`${duplicateRows}টি সারিতে একই CSV-এর ডুপ্লিকেট প্রশ্নের সতর্কতা আছে। ডুপ্লিকেটগুলো বাদ না দিয়ে রাখা হবে। এগুলোসহ ইমপোর্ট করবেন?`)) return;

    setIsImporting(true);
    setImportProgress(10);
    setParserMessage('');

    const questionsInput: CreateQuestionInput[] = validRows.map((r) => ({
      subjectId: selectedSubjectId,
      topicId: selectedTopicId,
      subtopicId: selectedSubtopicId || null,
      question: r.question,
      options: r.options,
      correctAnswer: r.correctAnswer,
      explanation: r.explanation,
      difficulty: r.difficulty,
      source: r.source,
      examName: r.examName,
      examYear: r.examYear,
      tags: r.tags,
      isActive: true,
    }));

    try {
      setImportProgress(30);
      const idempotencyKey = importIdempotencyKey || crypto.randomUUID();
      if (!importIdempotencyKey) setImportIdempotencyKey(idempotencyKey);
      const res = await batchImportQuestions({
        fileName: fileName || 'bulk-upload.xlsx',
        subjectId: selectedSubjectId,
        topicId: selectedTopicId,
        subtopicId: selectedSubtopicId || null,
        questions: questionsInput,
        rowNumbers: validRows.map((row) => row.rowNumber),
        rowErrors: validatedRows
          .filter((row) => !row.isValid)
          .map((row) => ({ rowNumber: row.rowNumber, messages: row.errors })),
        idempotencyKey,
        totalRows: validatedRows.length,
        parsedValidRows: validRows.length,
        parsedInvalidRows: validatedRows.length - validRows.length,
        onProgress: (progress) => setImportProgress(30 + Math.round(progress * 0.7)),
      });

      setImportProgress(100);
      setImportResult({
        success: res.status === 'completed',
        totalRows: res.totalRows,
        validRows: res.validRows,
        invalidRows: res.invalidRows,
        importedCount: res.totalImported,
        failedRows: res.failedRows,
        duplicateRows: res.duplicateRows,
        message: res.status === 'completed'
          ? 'ইমপোর্ট প্রক্রিয়া শেষ হয়েছে। সারসংক্ষেপ নিচে দেখুন।'
          : `কিছু সারি ইমপোর্ট হয়নি: ${res.errorMessage || 'আবার চেষ্টা করুন।'}`,
      });

      if (res.status === 'completed' && onSuccess) onSuccess();
    } catch (err: any) {
      console.error('Import error:', err);
      const partial = err instanceof BatchImportError ? err.result : null;
      setImportResult({
        success: false,
        totalRows: partial?.totalRows ?? validatedRows.length,
        validRows: partial?.validRows ?? validRows.length,
        invalidRows: partial?.invalidRows ?? (validatedRows.length - validRows.length),
        importedCount: partial?.totalImported ?? 0,
        failedRows: partial?.failedRows ?? validRows.length,
        duplicateRows: partial?.duplicateRows ?? duplicateRows,
        message: partial?.totalImported
          ? `কিছু সারি সংরক্ষিত হয়েছে, বাকিগুলো সম্পন্ন হয়নি। একই ফাইল ও আমদানি প্রচেষ্টা পুনরায় চালালে নিরাপদে চালিয়ে যাবে। ${err?.message || ''}`
          : `ইমপোর্ট প্রক্রিয়ায় ত্রুটি ঘটেছে: ${err?.message || 'পুনরায় চেষ্টা করুন'}`,
      });
    } finally {
      setIsImporting(false);
    }
  };

  // 1-Click Bangla Question Bank Seed
  const handleQuickSeedBanglaQuestions = async () => {
    if (!window.confirm('আপনি কি বাংলা বিষয়ের জন্য প্রাক-প্রস্তুতকৃত ২৫+ অথেনটিক বিসিএস প্রশ্ন ডাটাবেজে সিঙ্ক করতে চান?')) {
      return;
    }

    setIsSeedingBangla(true);
    try {
      const result = await seedBanglaQuestionBank();
      alert(`বাংলা প্রশ্ন সিড সম্পন্ন: ${result.inserted}টি নতুন প্রশ্ন, ${result.duplicates}টি আগে থেকেই ছিল; মোট ${result.total}টি।`);
      if (onSuccess) onSuccess();
    } catch (err: any) {
      console.error('Quick seed error:', err);
      alert(`সীড করার সময় ত্রুটি ঘটেছে: ${err?.message}`);
    } finally {
      setIsSeedingBangla(false);
    }
  };

  // Filter preview rows
  const filteredPreviewRows = parsedRows.filter((r) => {
    const isValid = r.isValid && getTargetErrors(r).length === 0;
    if (filterPreview === 'valid' && !isValid) return false;
    if (filterPreview === 'invalid' && isValid) return false;
    if (previewSearch.trim()) {
      const q = previewSearch.toLowerCase().trim();
      return (
        r.question.toLowerCase().includes(q) ||
        r.options.A.toLowerCase().includes(q) ||
        r.options.B.toLowerCase().includes(q) ||
        r.options.C.toLowerCase().includes(q) ||
        r.options.D.toLowerCase().includes(q) ||
        r.examName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const validCount = parsedRows.filter((row) => row.isValid && getTargetErrors(row).length === 0).length;
  const invalidCount = parsedRows.length - validCount;
  const duplicateWarningCount = parsedRows.filter((row) => row.warnings.length > 0).length;

  return (
    <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-md space-y-6">
      {/* Top Banner & Title */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                বাল্ক প্রশ্ন ইমপোর্ট ইঞ্জিন (Excel & CSV Bulk Question Importer)
                <span className="text-[10px] font-extrabold uppercase bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full">
                  v2.0 Advanced
                </span>
              </h3>
              <p className="text-xs text-slate-500">
                একসাথে শত শত প্রশ্ন Excel (.xlsx/.xls) অথবা CSV ফাইল থেকে ড্রপ করে নিমিষেই ডাটাবেজে আপলোড করুন।
              </p>
            </div>
          </div>
        </div>

        {/* Action Buttons: Download Templates & 1-Click Bangla Seed */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadExcelTemplate}
            className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs"
            title="Excel টেমপ্লেট ডাউনলোড করুন"
          >
            <Download className="w-4 h-4 text-emerald-600" />
            <span>Excel (.xlsx) টেমপ্লেট</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadCsvTemplate}
            className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs"
            title="CSV টেমপ্লেট ডাউনলোড করুন"
          >
            <Download className="w-4 h-4 text-indigo-600" />
            <span>CSV টেমপ্লেট</span>
          </button>

          <button
            type="button"
            onClick={handleQuickSeedBanglaQuestions}
            disabled={isSeedingBangla}
            className="px-3.5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-black rounded-xl flex items-center gap-1.5 transition-all cursor-pointer shadow-md disabled:opacity-50"
            title="বাংলা বিষয়ের প্রাক-প্রস্তুতকৃত ২৫+ অথেনটিক বিসিএস প্রশ্ন এক ক্লিকে সিঙ্ক করুন"
          >
            <Sparkles className="w-4 h-4 text-amber-300" />
            <span>{isSeedingBangla ? 'সিঙ্ক হচ্ছে...' : 'বাংলা প্রশ্নব্যাংক অটো-সীড'}</span>
          </button>
        </div>
      </div>

      {/* Target Hierarchy Configuration: Subject -> Topic -> Subtopic */}
      <div className="bg-slate-50/80 rounded-2xl p-4 sm:p-5 border border-slate-200 space-y-3">
        <div className="flex items-center gap-2 text-xs font-black text-slate-800">
          <Layers className="w-4 h-4 text-indigo-600" />
          <span>১. টার্গেট ক্যাটাগরি ও অধ্যায় নির্ধারণ করুন (Target Hierarchy)</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Subject Dropdown */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              মূল বিষয় (Subject) <span className="text-rose-500">*</span>
            </label>
            <select
              value={selectedSubjectId}
              onChange={(e) => {
                setSelectedSubjectId(e.target.value);
                setSelectedTopicId('');
                setSelectedSubtopicId('');
                setImportIdempotencyKey('');
              }}
              className="w-full px-3 py-2 bg-white rounded-xl border border-slate-200 text-xs font-bold text-slate-900 focus:outline-indigo-500"
            >
              <option value="">বিষয় নির্বাচন করুন...</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          {/* Topic Dropdown */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              অধ্যায় / টপিক (Topic) <span className="text-rose-500">*</span>
            </label>
            <select
              value={selectedTopicId}
              onChange={(e) => {
                setSelectedTopicId(e.target.value);
                setSelectedSubtopicId('');
                setImportIdempotencyKey('');
              }}
              disabled={!selectedSubjectId || topics.length === 0}
              className="w-full px-3 py-2 bg-white rounded-xl border border-slate-200 text-xs font-bold text-slate-900 focus:outline-indigo-500 disabled:opacity-50"
            >
              <option value="">অধ্যায় নির্বাচন করুন...</option>
              {topics.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          {/* Subtopic Dropdown */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              সাবটপিক / বিষয়বস্তু (Subtopic - ঐচ্ছিক)
            </label>
            <select
              value={selectedSubtopicId}
              onChange={(e) => {
                setSelectedSubtopicId(e.target.value);
                setImportIdempotencyKey('');
              }}
              disabled={!selectedTopicId}
              className="w-full px-3 py-2 bg-white rounded-xl border border-slate-200 text-xs font-bold text-slate-900 focus:outline-indigo-500 disabled:opacity-50"
            >
              <option value="">
                {subtopics.length > 0 ? 'সাবটপিক নির্বাচন করুন (ঐচ্ছিক)...' : 'সাবটপিক নেই (পুরো টপিকে যুক্ত হবে)'}
              </option>
              {subtopics.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {selectedSubjectId === 'subject-bangla' && (
          <div className="pt-1 flex items-center gap-1.5 text-[11px] text-indigo-700 font-medium">
            <Info className="w-3.5 h-3.5" />
            <span>
              টিপস: বাংলা বিষয়ের সাহিত্য (প্রাচীন যুগ, মধ্যযুগ, আধুনিক যুগ) এবং ব্যাকরণ (ধ্বনিতত্ত্ব, সমাস, কারক)-এর সুনির্দিষ্ট সাবটপিকে স্বয়ংক্রিয়ভাবে প্রশ্ন সংযুক্ত হবে।
            </span>
          </div>
        )}
      </div>

      {parserMessage && (
        <div role="status" aria-live="polite" className="p-3 rounded-xl border border-amber-200 bg-amber-50 text-xs font-semibold text-amber-900">
          {parserMessage}
        </div>
      )}

      {/* Input Mode Selector: Excel File Upload vs Paste Text */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
          <button
            type="button"
            onClick={() => setImportMode('excel')}
            className={`px-4 py-2 text-xs font-black rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${
              importMode === 'excel'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Excel / CSV ফাইল আপলোড (.xlsx, .xls, .csv)</span>
          </button>

          <button
            type="button"
            onClick={() => setImportMode('paste')}
            className={`px-4 py-2 text-xs font-black rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${
              importMode === 'paste'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>CSV টেক্সট কপি-পেস্ট মোড</span>
          </button>
        </div>

        {/* MODE A: EXCEL DRAG & DROP FILE UPLOAD */}
        {importMode === 'excel' && (
          <div
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-indigo-200 hover:border-indigo-400 bg-indigo-50/20 hover:bg-indigo-50/40 rounded-3xl p-8 text-center cursor-pointer transition-all space-y-3"
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileUpload}
              accept=".xlsx,.xls,.csv"
              className="hidden"
            />
            <div className="w-14 h-14 rounded-2xl bg-indigo-100 text-indigo-600 flex items-center justify-center mx-auto shadow-inner">
              <FileSpreadsheet className="w-7 h-7" />
            </div>

            <div className="space-y-1">
              <p className="text-sm font-black text-slate-900">
                {fileName ? (
                  <span className="text-indigo-600 flex items-center justify-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    নির্বাচিত ফাইল: {fileName}
                  </span>
                ) : (
                  'কম্পিউটার থেকে Excel (.xlsx, .xls) অথবা CSV ফাইল নির্বাচন করুন বা এখানে ড্রপ করুন'
                )}
              </p>
              <p className="text-xs text-slate-500">
                স্বয়ংক্রিয়ভাবে বাংলা কলাম হেডার (প্রশ্ন, অপশন ক, খ, গ, ঘ, সঠিক উত্তর) শনাক্ত করা হবে
              </p>
            </div>

            <button
              type="button"
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-xs transition-all pointer-events-none inline-flex items-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>ফাইল ব্রাউজ করুন</span>
            </button>
          </div>
        )}

        {/* MODE B: DIRECT TEXT PASTE */}
        {importMode === 'paste' && (
          <div className="space-y-3">
            <textarea
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              rows={8}
              placeholder={`প্রশ্ন,অপশন ক,অপশন খ,অপশন গ,অপশন ঘ,সঠিক উত্তর,ব্যাখ্যা,পরীক্ষার নাম\nচর্যাপদের আদি কবি কে?,লুইপা,ভুসুকুপা,কাহ্নপা,শবরপা,A,চর্যাপদের প্রথম পদ লুইপার।,বিসিএস\nবাংলা ভাষার মূল উৎস কোনটি?,বৈদিক,পালি,প্রাকৃত,অপভ্রংশ,C,প্রাকৃত থেকে উৎপত্তি।,প্রাথমিক নিয়োগ`}
              className="w-full p-4 bg-slate-50 rounded-2xl border border-slate-200 font-mono text-xs text-slate-900 focus:outline-indigo-500"
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleParsePastedText}
                disabled={isParsing || !pastedText.trim()}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-black rounded-xl transition-all cursor-pointer shadow-xs disabled:opacity-50"
              >
                {isParsing ? 'যাচাই হচ্ছে...' : 'পেস্টকৃত ডাটা যাচাই করুন (Parse)'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Parse Results, Validation & Preview Table */}
      {parsedRows.length > 0 && (
        <div className="space-y-4 pt-2">
          {/* Summary Chips & Filter Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-200">
            <div className="flex items-center gap-2">
              <span className="text-xs font-black text-slate-800">মোট প্রশ্ন: {parsedRows.length}টি</span>
              <button
                type="button"
                onClick={() => setFilterPreview('valid')}
                className={`px-2.5 py-1 text-[11px] font-black rounded-lg transition-all cursor-pointer ${
                  filterPreview === 'valid'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                }`}
              >
                ✓ বৈধ: {validCount}টি
              </button>
              {invalidCount > 0 && (
                <button
                  type="button"
                  onClick={() => setFilterPreview('invalid')}
                  className={`px-2.5 py-1 text-[11px] font-black rounded-lg transition-all cursor-pointer ${
                    filterPreview === 'invalid'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                  }`}
                >
                  ⚠ ত্রুটিযুক্ত: {invalidCount}টি
                </button>
              )}
              {duplicateWarningCount > 0 && (
                <span className="px-2.5 py-1 text-[11px] font-black rounded-lg bg-amber-50 text-amber-800 border border-amber-200">
                  ডুপ্লিকেট সতর্কতা: {duplicateWarningCount}টি সারি
                </span>
              )}
              {filterPreview !== 'all' && (
                <button
                  type="button"
                  onClick={() => setFilterPreview('all')}
                  className="text-[11px] font-bold text-slate-500 hover:text-slate-800 underline cursor-pointer ml-1"
                >
                  সবগুলো দেখুন
                </button>
              )}
            </div>

            {/* Search Input in Preview */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={previewSearch}
                onChange={(e) => setPreviewSearch(e.target.value)}
                placeholder="প্রিভিউতে খুঁজুন..."
                className="pl-8 pr-3 py-1.5 bg-white rounded-xl border border-slate-200 text-xs font-medium text-slate-800 focus:outline-indigo-500 w-48 sm:w-56"
              />
            </div>
          </div>

          {/* Table / List Preview */}
          <div className="max-h-80 overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50/50 p-2 space-y-2">
            {filteredPreviewRows.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                কোনো প্রশ্ন পাওয়া যায়নি
              </div>
            ) : (
              filteredPreviewRows.map((r, i) => {
                const rowErrors = [...r.errors, ...getTargetErrors(r)];
                const isRowValid = rowErrors.length === 0;
                return <div
                  key={`${r.rowNumber}-${i}`}
                  className={`p-3.5 rounded-xl border transition-all space-y-2 text-xs ${
                    isRowValid
                      ? 'bg-white border-slate-200/80 shadow-2xs'
                      : 'bg-rose-50/60 border-rose-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2">
                      <span className="font-extrabold text-slate-400">#{r.rowNumber}</span>
                      <p className="font-bold text-slate-900 leading-snug">{r.question}</p>
                    </div>

                    <div>
                      {isRowValid ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <Check className="w-3 h-3" />
                          উত্তর: {r.correctAnswer}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-rose-100 text-rose-700 border border-rose-200">
                          <XCircle className="w-3 h-3" />
                          ত্রুটি
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Options Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px] text-slate-600 bg-slate-50 p-2 rounded-lg">
                    <span className={r.correctAnswer === 'A' ? 'font-bold text-emerald-700' : ''}>
                      ক: {r.options.A || '<খালি>'}
                    </span>
                    <span className={r.correctAnswer === 'B' ? 'font-bold text-emerald-700' : ''}>
                      খ: {r.options.B || '<খালি>'}
                    </span>
                    <span className={r.correctAnswer === 'C' ? 'font-bold text-emerald-700' : ''}>
                      গ: {r.options.C || '<খালি>'}
                    </span>
                    <span className={r.correctAnswer === 'D' ? 'font-bold text-emerald-700' : ''}>
                      ঘ: {r.options.D || '<খালি>'}
                    </span>
                  </div>

                  {/* Errors / Explanation */}
                  {rowErrors.length > 0 ? (
                    <div className="text-[11px] font-bold text-rose-600 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{rowErrors.join(' • ')}</span>
                    </div>
                  ) : (
                    r.explanation && (
                      <p className="text-[11px] text-slate-500 line-clamp-1 italic">
                        ব্যাখ্যা: {r.explanation}
                      </p>
                    )
                  )}
                  {r.warnings.map((warning) => (
                    <div key={warning} className="text-[11px] font-semibold text-amber-800 flex items-start gap-1.5">
                      <Info className="w-3.5 h-3.5 shrink-0" />
                      <span>{warning}</span>
                    </div>
                  ))}
                </div>
              })
            )}
          </div>

          {/* Import Execution Button & Progress */}
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-100">
            <div className="text-xs text-slate-500 font-medium">
              {validCount > 0 ? (
                <span>
                  টার্গেট অধ্যায়ে <strong className="text-slate-900">{validCount}টি</strong> বৈধ প্রশ্ন যুক্ত হবে
                </span>
              ) : (
                <span className="text-rose-500">ডাটাবেজে যুক্ত করার মতো কোনো বৈধ প্রশ্ন নেই</span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setParsedRows([]);
                  setFileName('');
                  setPastedText('');
                  setImportIdempotencyKey('');
                  setImportResult(null);
                }}
                className="px-4 py-2.5 text-xs font-bold text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer"
              >
                বাতিল করুন
              </button>

              <button
                type="button"
                onClick={handleExecuteImport}
                disabled={isImporting || validCount === 0 || !selectedSubjectId || !selectedTopicId}
                className="px-6 py-2.5 bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 text-white font-black text-xs rounded-xl shadow-lg transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isImporting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>ইমপোর্ট হচ্ছে ({importProgress}%)...</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4" />
                    <span>{validCount}টি প্রশ্ন ইমপোর্ট সম্পন্ন করুন</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Result Notice */}
      {importResult && (
        <div
          className={`p-4 rounded-2xl flex items-center gap-3 text-xs font-bold ${
            importResult.success
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          {importResult.success ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
          )}
          <div className="space-y-1">
            <div>{importResult.message}</div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 font-semibold">
              <span>মোট: {importResult.totalRows}</span>
              <span>বৈধ: {importResult.validRows}</span>
              <span>অবৈধ: {importResult.invalidRows}</span>
              <span>সফলভাবে সংরক্ষিত: {importResult.importedCount}</span>
              <span>ব্যর্থ: {importResult.failedRows}</span>
              <span>ডুপ্লিকেট সতর্কতা: {importResult.duplicateRows}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
