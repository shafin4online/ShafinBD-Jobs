import { QuestionBankSubject } from '../../../types/questionBank';

/**
 * Default 20-track Bangladesh Job Preparation Taxonomy Catalog
 * (12 Core Academic Subjects + 8 Job/Exam Preparation Tracks).
 * Merged with live Firestore `subjects` so `/question-bank/topic` always displays
 * the complete structured curriculum while hydrating real Firestore counts & IDs.
 */
export const DEFAULT_TOPIC_GURU_SUBJECTS: QuestionBankSubject[] = [
  {
    id: 'subject-bangla',
    name: 'বাংলা সাহিত্য ও ব্যাকরণ',
    slug: 'bangla',
    description: 'বিসিএস, ব্যাংক, প্রাইমারি ও সরকারি চাকরির সম্পূর্ণ বাংলা সাহিত্য (প্রাচীন, মধ্য, আধুনিক যুগ) ও ব্যাকরণ।',
    questionCount: 0,
    topicCount: 15,
    sortOrder: 1,
    isActive: true,
    createdAt: null as any,
    updatedAt: null as any,
  },
  {
    id: 'subject-english-literature',
    name: 'English Literature',
    slug: 'english-literature',
    description: 'Periods of English Literature, Famous Writers, Quotations & Literary Terms.',
    questionCount: 0,
    topicCount: 12,
    sortOrder: 2,
    isActive: true,
    createdAt: null as any,
    updatedAt: null as any,
  },
  {
    id: 'subject-english-language',
    name: 'English Language',
    slug: 'english-language',
    description: 'Parts of Speech, Grammar, Idioms & Phrases, Vocabulary, Corrections & Comprehension.',
    questionCount: 0,
    topicCount: 18,
    sortOrder: 3,
    isActive: true,
    createdAt: null as any,
    updatedAt: null as any,
  },
  {
    id: 'subject-bangladesh-affairs',
    name: 'বাংলাদেশ বিষয়াবলি',
    slug: 'bangladesh-affairs',
    description: 'বাংলাদেশের ইতিহাস, মুক্তিযুদ্ধ, সংবিধান, অর্থনীতি, ভৌগোলিক অবস্থান ও জাতীয় অর্জন।',
    questionCount: 0,
    topicCount: 14,
    sortOrder: 4,
    isActive: true,
    createdAt: null as any,
    updatedAt: null as any,
  },
  {
    id: 'subject-international-affairs',
    name: 'আন্তর্জাতিক বিষয়াবলি',
    slug: 'international-affairs',
    description: 'বৈশ্বিক ইতিহাস, ভূ-রাজনীতি, আন্তর্জাতিক সংস্থা, চুক্তি ও সাম্প্রতিক বিশ্ব।',
    questionCount: 0,
    topicCount: 10,
    sortOrder: 5,
    isActive: true,
    createdAt: null as any,
    updatedAt: null as any,
  },
  {
    id: 'subject-geography',
    name: 'ভূগোল ও দুর্যোগ ব্যবস্থাপনা',
    slug: 'geography-disaster-management',
    description: 'বাংলাদেশ ও বিশ্ব ভূগোল, পরিবেশ, জলবায়ু পরিবর্তন ও দুর্যোগ ব্যবস্থাপনা।',
    questionCount: 0,
    topicCount: 8,
    sortOrder: 6,
    isActive: true,
    createdAt: null as any,
    updatedAt: null as any,
  },
  {
    id: 'subject-ethics',
    name: 'নৈতিকতা, মূল্যবোধ ও সুশাসন',
    slug: 'ethics-values-governance',
    description: 'সুশাসন, নৈতিকতা, মূল্যবোধ, নাগরিক দায়িত্ব ও জনপ্রশাসন।',
    questionCount: 0,
    topicCount: 5,
    sortOrder: 7,
    isActive: true,
    createdAt: null as any,
    updatedAt: null as any,
  },
  {
    id: 'subject-general-science',
    name: 'সাধারণ বিজ্ঞান',
    slug: 'general-science',
    description: 'ভৌত বিজ্ঞান, জীববিজ্ঞান ও আধুনিক বিজ্ঞান।',
    questionCount: 0,
    topicCount: 15,
    sortOrder: 8,
    isActive: true,
    createdAt: null as any,
    updatedAt: null as any,
  },
  {
    id: 'subject-ict',
    name: 'কম্পিউটার ও তথ্যপ্রযুক্তি',
    slug: 'computer-ict',
    description: 'কম্পিউটার হার্ডওয়্যার, সফটওয়্যার, নেটওয়ার্কিং, ইন্টারনেট ও সাইবার নিরাপত্তা।',
    questionCount: 0,
    topicCount: 12,
    sortOrder: 9,
    isActive: true,
    createdAt: null as any,
    updatedAt: null as any,
  },
  {
    id: 'subject-math',
    name: 'গাণিতিক যুক্তি',
    slug: 'mathematical-reasoning',
    description: 'পাটিগণিত, বীজগণিত, জ্যামিতি, ত্রিকোণমিতি ও সম্ভাব্যতা।',
    questionCount: 0,
    topicCount: 16,
    sortOrder: 10,
    isActive: true,
    createdAt: null as any,
    updatedAt: null as any,
  },
  {
    id: 'subject-mental-ability',
    name: 'মানসিক দক্ষতা',
    slug: 'mental-ability',
    description: 'ভাষাগত যৌক্তিক বিচার, সমস্যা সমাধান, বানান ও ভাষা, যান্ত্রিক ও সংখ্যাগত দক্ষতা।',
    questionCount: 0,
    topicCount: 7,
    sortOrder: 11,
    isActive: true,
    createdAt: null as any,
    updatedAt: null as any,
  },
  {
    id: 'subject-bank-preparation',
    name: 'Bank Preparation',
    slug: 'bank-preparation',
    description: 'Combined Bank, Bangladesh Bank AD/Officer — Banking, Financial Knowledge, Math, English & ICT.',
    questionCount: 0,
    topicCount: 9,
    sortOrder: 12,
    isActive: true,
    createdAt: null as any,
    updatedAt: null as any,
  },
  {
    id: 'subject-ntrca',
    name: 'শিক্ষক নিবন্ধন (NTRCA) প্রস্তুতি',
    slug: 'ntrca-preparation',
    description: 'স্কুল, স্কুল-২ ও কলেজ পর্যায়ের শিক্ষক নিবন্ধন প্রিলিমিনারি প্রস্তুতি।',
    questionCount: 0,
    topicCount: 10,
    sortOrder: 13,
    isActive: true,
    createdAt: null as any,
    updatedAt: null as any,
  },
  {
    id: 'subject-primary',
    name: 'প্রাইমারি শিক্ষক নিয়োগ প্রস্তুতি',
    slug: 'primary-teacher-preparation',
    description: 'সরকারি প্রাথমিক বিদ্যালয় সহকারী শিক্ষক নিয়োগ প্রস্তুতি (বাংলা, ইংরেজি, গণিত, সাধারণ জ্ঞান)।',
    questionCount: 0,
    topicCount: 10,
    sortOrder: 14,
    isActive: true,
    createdAt: null as any,
    updatedAt: null as any,
  },
  {
    id: 'subject-grade-9-13',
    name: '৯ম - ১৩তম গ্রেড পরীক্ষার প্রস্তুতি',
    slug: 'grade-9-13-preparation',
    description: 'পিএসসি নন-ক্যাডার ও বিভিন্ন মন্ত্রণালয়ের ৯ম থেকে ১৩তম গ্রেডের চাকরির প্রস্তুতি।',
    questionCount: 0,
    topicCount: 10,
    sortOrder: 15,
    isActive: true,
    createdAt: null as any,
    updatedAt: null as any,
  },
  {
    id: 'subject-grade-14-20',
    name: '১৪তম - ২০তম গ্রেড পরীক্ষার প্রস্তুতি',
    slug: 'grade-14-20-preparation',
    description: 'মন্ত্রণালয়, অধিদপ্তর ও অফিস সহায়ক / কম্পিউটার অপারেটর নিয়োগ প্রস্তুতি।',
    questionCount: 0,
    topicCount: 10,
    sortOrder: 16,
    isActive: true,
    createdAt: null as any,
    updatedAt: null as any,
  },
  {
    id: 'subject-iba',
    name: 'IBA ফ্যাকাল্টি ভিত্তিক প্রস্তুতি',
    slug: 'iba-faculty-preparation',
    description: 'IBA (DU) ফ্যাকাল্টি পরিচালিত ব্যাংক ও সরকারি চাকরির বিশেষ প্রস্তুতি।',
    questionCount: 0,
    topicCount: 8,
    sortOrder: 17,
    isActive: true,
    createdAt: null as any,
    updatedAt: null as any,
  },
  {
    id: 'subject-common-important',
    name: 'সকল চাকরির পরীক্ষার জন্য গুরুত্বপূর্ণ ও কমন টপিক',
    slug: 'common-important-topics',
    description: 'বারবার আসা গুরুত্বপূর্ণ প্রশ্ন ও কমন টপিকসমূহ।',
    questionCount: 0,
    topicCount: 4,
    sortOrder: 18,
    isActive: true,
    createdAt: null as any,
    updatedAt: null as any,
  },
  {
    id: 'subject-technical',
    name: 'টেকনিক্যাল বিষয়সমূহ',
    slug: 'technical-subjects',
    description: 'ইঞ্জিনিয়ারিং, মেডিকেল, নার্সিং ও বিশেষায়িত টেকনিক্যাল ক্যাডার প্রস্তুতি।',
    questionCount: 0,
    topicCount: 4,
    sortOrder: 19,
    isActive: true,
    createdAt: null as any,
    updatedAt: null as any,
  },
];

/**
 * Merges live Firestore subjects with the default Topic Guru catalog so live
 * Firestore records take precedence while ensuring the complete structured
 * Bangladesh Job Prep catalog is always visible and navigable.
 */
export function mergeSubjectsWithTopicGuruCatalog(
  firestoreSubjects: QuestionBankSubject[]
): QuestionBankSubject[] {
  if (!firestoreSubjects || firestoreSubjects.length === 0) {
    return DEFAULT_TOPIC_GURU_SUBJECTS;
  }

  const result: QuestionBankSubject[] = [...firestoreSubjects];
  const existingIds = new Set(firestoreSubjects.map((s) => s.id.toLowerCase()));
  const existingSlugs = new Set(firestoreSubjects.map((s) => (s.slug || '').toLowerCase()));
  const existingNames = new Set(firestoreSubjects.map((s) => s.name.trim().toLowerCase()));

  for (const fallback of DEFAULT_TOPIC_GURU_SUBJECTS) {
    const isBanglaAlreadyPresent =
      fallback.id === 'subject-bangla' &&
      firestoreSubjects.some((s) => s.id === 'subject-bangla' || s.name.includes('বাংলা'));

    if (
      isBanglaAlreadyPresent ||
      existingIds.has(fallback.id.toLowerCase()) ||
      existingSlugs.has(fallback.slug.toLowerCase()) ||
      existingNames.has(fallback.name.trim().toLowerCase())
    ) {
      continue;
    }
    result.push(fallback);
  }

  return result.sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
}
