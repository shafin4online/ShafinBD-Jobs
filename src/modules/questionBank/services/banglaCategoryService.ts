import {
  collection,
  doc,
  getDocs,
  writeBatch,
  query,
  where,
  Timestamp,
} from 'firebase/firestore';
import { db } from '../../../lib/firebase';
import {
  BANGLA_CATEGORY_TREE,
  BANGLA_CATEGORY_FLAT_LIST,
  BanglaCategoryNode,
} from '../data/banglaCategoryList';
import { QuestionBankTopic, QuestionBankSubtopic } from '../../../types/questionBank';

export interface SeedBanglaHierarchyResult {
  success: boolean;
  subjectCreated: boolean;
  topicsCreated: number;
  subtopicsCreated: number;
  message: string;
}

/**
 * বাংলা মাস্টার হায়ারার্কির টপিক ও সাবটপিক ডেফিনেশন
 * যা Firestore-এর Subject → Topic → Subtopic স্কিমার সাথে শতভাগ সামঞ্জস্যপূর্ণ
 */
export interface BanglaTopicDefinition {
  id: string;
  subjectId: string;
  name: string;
  slug: string;
  branch: 'সাহিত্য' | 'ভাষা ও ব্যাকরণ';
  description: string;
  sortOrder: number;
  subtopics: {
    id: string;
    name: string;
    slug: string;
    description: string;
    sortOrder: number;
  }[];
}

/**
 * বাংলা সাহিত্যের ও ব্যাকরণের স্ট্যান্ডার্ড টপিক ও সাবটপিক ম্যাপিং
 * (Derived from BANGLA_CATEGORY_TREE)
 */
export const BANGLA_TOPICS_AND_SUBTOPICS_DEFINITIONS: BanglaTopicDefinition[] = [
  // --- ১. বাংলা সাহিত্য ---
  {
    id: 'topic-bangla-ancient-lit',
    subjectId: 'subject-bangla',
    name: 'বাংলা সাহিত্যের প্রাচীন যুগ (চর্যাপদ)',
    slug: 'bangla-ancient-literature',
    branch: 'সাহিত্য',
    description: 'চর্যাপদের আবিষ্কার, রচনাকাল, রচয়িতা ও পদকর্তাগণ, ভাষা ও ভাববস্তু।',
    sortOrder: 1,
    subtopics: [
      {
        id: 'subtopic-charyapada-origins',
        name: 'চর্যাপদ ও এর পটভূমি',
        slug: 'charyapada-origins',
        description: 'চর্যাপদের পুঁথি আবিষ্কার, মহামহোপাধ্যায় হরপ্রসাদ শাস্ত্রী ও তিব্বতি অনুবাদ।',
        sortOrder: 1,
      },
      {
        id: 'subtopic-charyapada-poets',
        name: 'চর্যাপদের পদকর্তা ও কবিগণ',
        slug: 'charyapada-poets',
        description: 'লুইপা, কাহ্নপা, ভুসুকুপা, শবরপা, কুক্কুরীপা ও অন্যান্য পদকর্তা।',
        sortOrder: 2,
      },
    ],
  },
  {
    id: 'topic-bangla-medieval-lit',
    subjectId: 'subject-bangla',
    name: 'বাংলা সাহিত্যের মধ্যযুগ',
    slug: 'bangla-medieval-literature',
    branch: 'সাহিত্য',
    description: 'মঙ্গলকাব্য, বৈষ্ণব পদাবলী, লোকসাহিত্য, রোমান্টিক প্রণয়োপাখ্যান ও মধ্যযুগের গুরুত্বপূর্ণ সাহিত্যিক।',
    sortOrder: 2,
    subtopics: [
      {
        id: 'subtopic-mangalkavya',
        name: 'মঙ্গলকাব্য',
        slug: 'mangalkavya',
        description: 'মনসামঙ্গল, চণ্ডীমঙ্গল, অন্নদামঙ্গল ও ধর্মমঙ্গল কাব্য।',
        sortOrder: 1,
      },
      {
        id: 'subtopic-vaishnava-padavali',
        name: 'বৈষ্ণব পদাবলী ও শ্রীকৃষ্ণকীর্তন',
        slug: 'vaishnava-padavali',
        description: 'বড়ু চণ্ডীদাস, বিদ্যাপতি, জ্ঞানদাস, গোবিন্দদাস ও চৈতন্য সাহিত্য।',
        sortOrder: 2,
      },
      {
        id: 'subtopic-folk-literature',
        name: 'লোকসাহিত্য ও ধাঁধা-প্রবাদ',
        slug: 'folk-literature',
        description: 'লোকগাথা, রূপকথা, ছড়া, প্রবাদ-প্রবচন ও লোকগীতির ইতিহাস।',
        sortOrder: 3,
      },
      {
        id: 'subtopic-gitika',
        name: 'গীতিকা (ময়মনসিংহ ও পূর্ববঙ্গ গীতিকা)',
        slug: 'gitika-ballads',
        description: 'মহুয়া, মলুয়া, দেওয়ানা মদিনা ও ড. দীনেশচন্দ্র সেনের সংকলন।',
        sortOrder: 4,
      },
      {
        id: 'subtopic-medieval-authors',
        name: 'মধ্যযুগের গুরুত্বপূর্ণ লেখক ও অনুবাদ সাহিত্য',
        slug: 'medieval-important-authors',
        description: 'আলাওল, দৌলত কাজী, কাশীরাম দাস, কৃত্তিবাস ও শাহ মুহম্মদ সগীর।',
        sortOrder: 5,
      },
    ],
  },
  {
    id: 'topic-bangla-modern-psc11',
    subjectId: 'subject-bangla',
    name: 'পিএসসির ১১ জন বিশিষ্ট সাহিত্যিক',
    slug: 'psc-11-eminent-writers',
    branch: 'সাহিত্য',
    description: 'বিসিএস ও সরকারি চাকরির সবচেয়ে গুরুত্বপূর্ণ ১১ জন প্রধান লেখক ও সাহিত্যিক।',
    sortOrder: 3,
    subtopics: [
      {
        id: 'subtopic-rabindranath-tagore',
        name: 'রবীন্দ্রনাথ ঠাকুর ও রবীন্দ্রযুগ',
        slug: 'rabindranath-tagore',
        description: 'গীতাঞ্জলি, নোবেল পুরস্কার, উপন্যাস, কাব্য, নাটক ও ছোটগল্প।',
        sortOrder: 1,
      },
      {
        id: 'subtopic-kazi-nazrul-islam',
        name: 'কাজী নজরুল ইসলাম (জাতীয় কবি)',
        slug: 'kazi-nazrul-islam',
        description: 'অগ্নিবীণা, বিষের বাঁশী, বিদ্রোহী, বাঁধনহারা ও সাম্যবাদী সাহিত্যধারা।',
        sortOrder: 2,
      },
      {
        id: 'subtopic-michael-madhusudan',
        name: 'মাইকেল মধুসূদন দত্ত',
        slug: 'michael-madhusudan-dutt',
        description: 'মেঘনাদবধ কাব্য, বাংলা সনেট ও অমিত্রাক্ষর ছন্দের প্রবর্তক।',
        sortOrder: 3,
      },
      {
        id: 'subtopic-ishwar-chandra-vidyasagar',
        name: 'ঈশ্বরচন্দ্র বিদ্যাসাগর',
        slug: 'ishwar-chandra-vidyasagar',
        description: 'বাংলা গদ্যের জনক, বেতাল পঞ্চবিংশতি ও সমাজ সংস্কার।',
        sortOrder: 4,
      },
      {
        id: 'subtopic-bankim-chandra',
        name: 'বঙ্কিমচন্দ্র চট্টোপাধ্যায়',
        slug: 'bankim-chandra-chattopadhyay',
        description: 'সাহিত্য সম্রাট, দুর্গেশনন্দিনী, কপালকুণ্ডলা ও আনন্দমঠ।',
        sortOrder: 5,
      },
      {
        id: 'subtopic-mir-mosharraf',
        name: 'মীর মশাররফ হোসেন',
        slug: 'mir-mosharraf-hossain',
        description: 'বিষাদ-সিন্ধু, জমিদার দর্পণ ও মুসলিম সাহিত্যধারার অগ্রদূত।',
        sortOrder: 6,
      },
      {
        id: 'subtopic-jasim-uddin',
        name: 'পল্লীকবি জসীমউদ্দীন',
        slug: 'jasim-uddin',
        description: 'নকশী কাঁথার মাঠ, সোজন বাদিয়ার ঘাট ও কবর কবিতা।',
        sortOrder: 7,
      },
      {
        id: 'subtopic-dinabandhu-farrukh-kaikobad',
        name: 'দীনবন্ধু মিত্র, ফররুখ আহমদ ও কায়কোবাদ',
        slug: 'dinabandhu-farrukh-kaikobad',
        description: 'নীলদর্পণ, সাত সাগরের মাঝি ও মহাশ্মশান মহাকাব্য।',
        sortOrder: 8,
      },
    ],
  },
  {
    id: 'topic-bangla-kallol-panchapandav',
    subjectId: 'subject-bangla',
    name: 'কল্লোল যুগ ও বাংলা সাহিত্যের পঞ্চপাণ্ডব',
    slug: 'kallol-era-panchapandav',
    branch: 'সাহিত্য',
    description: 'তিরিশের আধুনিক আধুনিকতাবাদী কবিতা ও পঞ্চপাণ্ডব কবিগণ।',
    sortOrder: 4,
    subtopics: [
      {
        id: 'subtopic-jibanananda-das',
        name: 'জীবনানন্দ দাশ (রূপসী বাংলার কবি)',
        slug: 'jibanananda-das',
        description: 'বনলতা সেন, রূপসী বাংলা, ধূসর পাণ্ডুলিপি ও ঝরা পালক।',
        sortOrder: 1,
      },
      {
        id: 'subtopic-panchapandav-others',
        name: 'বুদ্ধদেব বসু, অমিয় চক্রবর্তী, সুধীন্দ্রনাথ দত্ত ও বিষ্ণু দে',
        slug: 'panchapandav-other-poets',
        description: 'আধুনিক বাংলা কবিতার দিকপাল ও কল্লোল পত্রিকার বিশিষ্ট রচয়িতা।',
        sortOrder: 2,
      },
    ],
  },
  {
    id: 'topic-bangla-prose-development',
    subjectId: 'subject-bangla',
    name: 'গদ্য সাহিত্যের বিকাশ (গল্প, উপন্যাস ও নাটক)',
    slug: 'bangla-prose-novels-drama',
    branch: 'সাহিত্য',
    description: 'শরৎচন্দ্র, প্রমথ চৌধুরী, মানিক বন্দ্যোপাধ্যায়, জহির রায়হান ও হুমায়ূন আহমেদ।',
    sortOrder: 5,
    subtopics: [
      {
        id: 'subtopic-sharat-chandra',
        name: 'শরৎচন্দ্র চট্টোপাধ্যায় (অপরাজেয় কথাশিল্পী)',
        slug: 'sharat-chandra',
        description: 'দেবদাস, শ্রীকান্ত, চরিত্রহীন ও গৃহদাহ।',
        sortOrder: 1,
      },
      {
        id: 'subtopic-promotho-choudhury',
        name: 'প্রমথ চৌধুরী (বীরবল)',
        slug: 'promotho-choudhury',
        description: 'সবুজপত্র পত্রিকা ও চলিত রীতির প্রবর্তন।',
        sortOrder: 2,
      },
      {
        id: 'subtopic-manik-bandopadhyay',
        name: 'মানিক বন্দ্যোপাধ্যায়',
        slug: 'manik-bandopadhyay',
        description: 'পদ্মানদীর মাঝি ও পুতুলনাচের ইতিকথা।',
        sortOrder: 3,
      },
      {
        id: 'subtopic-zahir-raihan',
        name: 'জহির রায়হান',
        slug: 'zahir-raihan',
        description: 'হাজার বছর ধরে, আরেক ফাল্গুন ও বরফ গলা নদী।',
        sortOrder: 4,
      },
      {
        id: 'subtopic-humayun-ahmed-azad',
        name: 'হুমায়ূন আহমেদ ও হুমায়ুন আজাদ',
        slug: 'humayun-ahmed-humayun-azad',
        description: 'জনপ্রিয় আধুনিক কথাসাহিত্য ও ভাষাবিজ্ঞানমূলক গবেষণা।',
        sortOrder: 5,
      },
    ],
  },
  {
    id: 'topic-bangla-female-writers',
    subjectId: 'subject-bangla',
    name: 'বাংলা সাহিত্যের বিশিষ্ট নারী সাহিত্যিক',
    slug: 'bangla-female-writers',
    branch: 'সাহিত্য',
    description: 'বেগম রোকেয়া, কবি সুফিয়া কামাল, সেলিনা হোসেন ও অন্যান্য নারী লেখক।',
    sortOrder: 6,
    subtopics: [
      {
        id: 'subtopic-begum-rokeya',
        name: 'বেগম রোকেয়া সাখাওয়াত হোসেন',
        slug: 'begum-rokeya',
        description: 'অবরোধবাসিনী, সুলতানাস ড্রিম ও মতিচূর।',
        sortOrder: 1,
      },
      {
        id: 'subtopic-sufia-kamal-selina',
        name: 'সুফিয়া কামাল ও সেলিনা হোসেন',
        slug: 'sufia-kamal-selina-hossain',
        description: 'সাঁঝের মায়া, ইতল বিতল, হাঙর নদী গ্রেনেড ও যাপিত জীবন।',
        sortOrder: 2,
      },
    ],
  },
  {
    id: 'topic-bangla-liberation-war-lit',
    subjectId: 'subject-bangla',
    name: 'ভাষা আন্দোলন ও মুক্তিযুদ্ধভিত্তিক সাহিত্য',
    slug: 'language-movement-liberation-literature',
    branch: 'সাহিত্য',
    description: 'একুশের কবিতা, নাটক, মুক্তিযুদ্ধভিত্তিক কালজয়ী উপন্যাস ও স্মৃতিকথা।',
    sortOrder: 7,
    subtopics: [
      {
        id: 'subtopic-language-movement-works',
        name: 'ভাষা আন্দোলনভিত্তিক সাহিত্যকর্ম',
        slug: 'language-movement-works',
        description: 'আরেক ফাল্গুন, কবর নাটক ও একুশের গান (আমার ভাইয়ের রক্তে রাঙানো)।',
        sortOrder: 1,
      },
      {
        id: 'subtopic-liberation-war-novels',
        name: 'মুক্তিযুদ্ধভিত্তিক উপন্যাস ও নাটক',
        slug: 'liberation-war-novels-drama',
        description: 'রাইফেল রোটি আওরাত, জলাঙ্গী, পায়ের আওয়াজ পাওয়া যায় ও একাত্তরের দিনগুলি।',
        sortOrder: 2,
      },
    ],
  },
  {
    id: 'topic-bangla-periodicals-pseudonyms',
    subjectId: 'subject-bangla',
    name: 'সাহিত্যিকদের ছদ্মনাম, উপাধি ও পত্রিকা',
    slug: 'pseudonyms-titles-periodicals',
    branch: 'সাহিত্য',
    description: 'গুরুত্বপূর্ণ ছদ্মনাম ও উপাধি, বিখ্যাত পত্রিকা ও তাদের সম্পাদক।',
    sortOrder: 8,
    subtopics: [
      {
        id: 'subtopic-pseudonyms-titles',
        name: 'সাহিত্যিক ছদ্মনাম ও উপাধি',
        slug: 'pseudonyms-and-titles',
        description: 'ভানুসিংহ, যাযাবর, টেকচাঁদ ঠাকুর, দৃষ্টিহীন ও বনফুল।',
        sortOrder: 1,
      },
      {
        id: 'subtopic-famous-periodicals',
        name: 'বাংলা সাময়িকপত্র ও পত্রিকা',
        slug: 'famous-periodicals',
        description: 'দিকদর্শন, সমাচার দর্পণ, তত্ত্ববোধিনী, বঙ্গদর্শন, সবুজপত্র ও সওগাত।',
        sortOrder: 2,
      },
    ],
  },
  {
    id: 'topic-bangla-quotes-characters',
    subjectId: 'subject-bangla',
    name: 'চরিত্র, বিখ্যাত উক্তি ও পঙক্তি',
    slug: 'characters-famous-quotes',
    branch: 'সাহিত্য',
    description: 'বাংলা সাহিত্যের অমর চরিত্র এবং বিভিন্ন কবিতার বিখ্যাত পঙক্তি ও উক্তি।',
    sortOrder: 9,
    subtopics: [
      {
        id: 'subtopic-quotes-and-lines',
        name: 'বিখ্যাত উক্তি ও চরণ',
        slug: 'famous-quotes-and-lines',
        description: 'পরীক্ষায় বারবার আসা কবি ও সাহিত্যিকদের কালজয়ী পঙক্তি।',
        sortOrder: 1,
      },
    ],
  },

  // --- ২. বাংলা ভাষা ও ব্যাকরণ ---
  {
    id: 'topic-bangla-language-grammar-intro',
    subjectId: 'subject-bangla',
    name: 'বাংলা ভাষা ও ব্যাকরণের আলোচ্য বিষয়',
    slug: 'bangla-language-grammar-intro',
    branch: 'ভাষা ও ব্যাকরণ',
    description: 'ভাষা, সাধু ও চলিত রীতি, উপভাষা এবং ব্যাকরণের প্রধান ৪টি আলোচ্য অঙ্গ।',
    sortOrder: 10,
    subtopics: [
      {
        id: 'subtopic-language-dialects',
        name: 'ভাষা ও বাংলা ভাষারীতি',
        slug: 'language-and-dialects',
        description: 'সাধু, চলিত ও আঞ্চলিক ভাষার বৈশিষ্ট্য এবং পার্থক্য।',
        sortOrder: 1,
      },
      {
        id: 'subtopic-grammar-branches',
        name: 'ব্যাকরণ ও এর আলোচ্য বিষয়',
        slug: 'grammar-branches',
        description: 'ধ্বনিতত্ত্ব, রূপতত্ত্ব (শব্দতত্ত্ব), বাক্যতত্ত্ব ও অর্থতত্ত্ব।',
        sortOrder: 2,
      },
    ],
  },
  {
    id: 'topic-bangla-phonetics-sandhi',
    subjectId: 'subject-bangla',
    name: 'ধ্বনিতত্ত্ব, ণত্ব-ষত্ব বিধান ও সন্ধি',
    slug: 'phonetics-natwa-shatwa-sandhi',
    branch: 'ভাষা ও ব্যাকরণ',
    description: 'ধ্বনি, বর্ণ, উচ্চারণ স্থান, ধ্বনি পরিবর্তন, ণত্ব-ষত্ব বিধান ও সন্ধি।',
    sortOrder: 11,
    subtopics: [
      {
        id: 'subtopic-phonetics-letters',
        name: 'ধ্বনি ও বর্ণ প্রকরণ',
        slug: 'phonetics-and-letters',
        description: 'স্বরধ্বনি, ব্যঞ্জনধ্বনি, উচ্চারণ স্থান ও মাত্রা।',
        sortOrder: 1,
      },
      {
        id: 'subtopic-phonetic-shifts',
        name: 'ধ্বনি পরিবর্তন ও উচ্চারণ রীতি',
        slug: 'phonetic-shifts-pronunciation',
        description: 'অপিনিহিতি, অভিশ্রুতি, অসমীকরণ ও সমীভবন।',
        sortOrder: 2,
      },
      {
        id: 'subtopic-natwa-shatwa',
        name: 'ণত্ব ও ষত্ব বিধান',
        slug: 'natwa-shatwa-rules',
        description: 'স্বাভাবিক ও নিয়মানুযায়ী ণ এবং ষ ব্যবহারের বিধান ও ব্যতিক্রম।',
        sortOrder: 3,
      },
      {
        id: 'subtopic-sandhi',
        name: 'সন্ধি (স্বরসন্ধি, ব্যঞ্জনসন্ধি ও বিসর্গ সন্ধি)',
        slug: 'sandhi-rules',
        description: 'সন্ধির সূত্র, নিপাতনে সিদ্ধ সন্ধি ও বিশেষ সন্ধি।',
        sortOrder: 4,
      },
    ],
  },
  {
    id: 'topic-bangla-morphology-samas',
    subjectId: 'subject-bangla',
    name: 'শব্দ প্রকরণ, প্রত্যয় ও সমাস',
    slug: 'words-affixes-samas',
    branch: 'ভাষা ও ব্যাকরণ',
    description: 'শব্দের উৎস ও গঠন, কৃৎ ও তদ্ধিত প্রত্যয়, সমাস এবং উপসর্গ।',
    sortOrder: 12,
    subtopics: [
      {
        id: 'subtopic-word-classification',
        name: 'শব্দের শ্রেণিবিভাগ ও উৎস',
        slug: 'word-classification-origin',
        description: 'তৎসম, তদ্ভব, অর্ধ-তৎসম, দেশি, বিদেশি ও মিশ্র শব্দ।',
        sortOrder: 1,
      },
      {
        id: 'subtopic-dhatu-prattoy',
        name: 'ধাতু ও প্রত্যয় (কৃৎ ও তদ্ধিত)',
        slug: 'dhatu-and-affixes',
        description: 'ধাতুর প্রকারভেদ এবং কৃৎ ও তদ্ধিত প্রত্যয়ের রূপান্তর।',
        sortOrder: 2,
      },
      {
        id: 'subtopic-samas',
        name: 'সমাস ও এর প্রকারভেদ',
        slug: 'samas-all-types',
        description: 'দ্বন্দ্ব, দ্বিগু, কর্মধারয়, তৎপুরুষ, বহুব্রীহি ও অব্যয়ীভাব সমাস।',
        sortOrder: 3,
      },
      {
        id: 'subtopic-gender-number-words',
        name: 'লিঙ্গ, বচন, দ্বিরুক্ত ও পদাশ্রিত নির্দেশক',
        slug: 'gender-number-reduplication',
        description: 'পুংলিঙ্গ-স্ত্রীলিঙ্গ, একবচন-বহুবচন, দ্বিরুক্ত শব্দ ও টা, টি, খানা, খানি।',
        sortOrder: 4,
      },
      {
        id: 'subtopic-prefixes',
        name: 'উপসর্গ (বাংলা, সংস্কৃত ও বিদেশি)',
        slug: 'prefixes-upasarga',
        description: 'উপসর্গের অর্থবাচকতা ও অর্থদ্যোতকতা।',
        sortOrder: 5,
      },
    ],
  },
  {
    id: 'topic-bangla-parts-of-speech',
    subjectId: 'subject-bangla',
    name: 'পদ প্রকরণ ও ক্রিয়ার কাল',
    slug: 'parts-of-speech-and-tense',
    branch: 'ভাষা ও ব্যাকরণ',
    description: 'বিশেষ্য, বিশেষণ, সর্বনাম, অব্যয়, ক্রিয়াপদ এবং অনুসর্গ।',
    sortOrder: 13,
    subtopics: [
      {
        id: 'subtopic-parts-of-speech-types',
        name: 'পদের শ্রেণিবিভাগ (বিশেষ্য, বিশেষণ, সর্বনাম ও অব্যয়)',
        slug: 'parts-of-speech-classification',
        description: 'পদের গঠন, রূপ ও বাক্যে সঠিক ব্যবহারের নিয়ম।',
        sortOrder: 1,
      },
      {
        id: 'subtopic-verbs-and-tense',
        name: 'ক্রিয়াপদ ও ক্রিয়ার কাল',
        slug: 'verbs-and-tense',
        description: 'সমাপিকা, অসমাপিকা, প্রযোজক ক্রিয়া ও কালের প্রয়োগ।',
        sortOrder: 2,
      },
    ],
  },
  {
    id: 'topic-bangla-syntax-karak-spelling',
    subjectId: 'subject-bangla',
    name: 'বাক্য প্রকরণ, কারক-বিভক্তি ও শুদ্ধিকরণ',
    slug: 'syntax-karak-spelling-correction',
    branch: 'ভাষা ও ব্যাকরণ',
    description: 'বাক্যের গঠন, কারক ও বিভক্তি, বাচ্য, বিরামচিহ্ন এবং বানান ও বাক্যশুদ্ধি।',
    sortOrder: 14,
    subtopics: [
      {
        id: 'subtopic-sentence-structure',
        name: 'বাক্য ও বাক্যের রূপান্তর',
        slug: 'sentence-structure-transformation',
        description: 'সরল, জটিল ও যৌগিক বাক্য এবং উক্তি পরিবর্তন।',
        sortOrder: 1,
      },
      {
        id: 'subtopic-karak-vibhakti',
        name: 'কারক ও বিভক্তি',
        slug: 'karak-and-vibhakti',
        description: 'কর্তা, কর্ম, করণ, সম্প্রদান, অপাদান ও অধিকরণ কারক।',
        sortOrder: 2,
      },
      {
        id: 'subtopic-voice-punctuation',
        name: 'বাচ্য ও যতিচিহ্নের ব্যবহার',
        slug: 'voice-and-punctuation',
        description: 'বাচ্য পরিবর্তন এবং কমা, সেমিকোলন, ড্যাশ ও কোলনের সঠিক ব্যবহার।',
        sortOrder: 3,
      },
      {
        id: 'subtopic-spelling-correction',
        name: 'বানান ও বাক্যশুদ্ধি (প্রয়োগ-অপপ্রয়োগ)',
        slug: 'spelling-and-sentence-correction',
        description: 'বাংলা একাডেমির প্রমিত বানানরীতি ও ভুল বাক্যের সংশোধন।',
        sortOrder: 4,
      },
    ],
  },
  {
    id: 'topic-bangla-semantics-vocabulary',
    subjectId: 'subject-bangla',
    name: 'অর্থতত্ত্ব, বাগধারা, সমার্থক শব্দ ও পরিভাষা',
    slug: 'semantics-idioms-vocabulary',
    branch: 'ভাষা ও ব্যাকরণ',
    description: 'বাগধারা, প্রবাদ-প্রবচন, সমার্থক ও বিপরীতার্থক শব্দ, এক কথায় প্রকাশ এবং পরিভাষা।',
    sortOrder: 15,
    subtopics: [
      {
        id: 'subtopic-idioms-proverbs',
        name: 'বাগধারা ও প্রবাদ-প্রবচন',
        slug: 'idioms-and-proverbs',
        description: 'পরীক্ষায় সচরাচর আসা গুরুত্বপূর্ণ বাগধারা ও প্রবচন।',
        sortOrder: 1,
      },
      {
        id: 'subtopic-synonyms-antonyms',
        name: 'সমার্থক ও বিপরীতার্থক শব্দ',
        slug: 'synonyms-and-antonyms',
        description: 'গুরুত্বপূর্ণ প্রতিশব্দ এবং বিপরীত শব্দসম্ভার।',
        sortOrder: 2,
      },
      {
        id: 'subtopic-one-word-substitution',
        name: 'এক কথায় প্রকাশ (বাক্য সংক্ষেপ)',
        slug: 'one-word-substitution',
        description: 'বিসিএস ও নিয়োগ পরীক্ষার সর্বাধিক পরিচিত বাক্য সংক্ষেপ।',
        sortOrder: 3,
      },
      {
        id: 'subtopic-terminology',
        name: 'পারিভাষিক শব্দ (Terminology)',
        slug: 'paribhashik-shobdo',
        description: 'বাংলা একাডেমির অফিসিয়াল ও দাপ্তরিক পরিভাষা।',
        sortOrder: 4,
      },
    ],
  },
];

/**
 * Firestore-এ সম্পূর্ণ বাংলা বিষয়ের হায়ারার্কি সিঙ্ক করার এক-ক্লিক মেথড (One-Click Firestore Seed/Sync)
 * এটি subjects, topics, subtopics কালেকশন এবং category_trees-এ ডাটা প্রোপাগেট করে।
 */
export async function seedBanglaHierarchyToFirestore(): Promise<SeedBanglaHierarchyResult> {
  try {
    const now = Timestamp.now();
    let topicsCount = 0;
    let subtopicsCount = 0;

    // ১. Subject সংরক্ষণ / আপডেট (subject-bangla)
    const subjectBatch = writeBatch(db);
    const subjectRef = doc(db, 'subjects', 'subject-bangla');
    
    subjectBatch.set(
      subjectRef,
      {
        name: 'বাংলা ভাষা ও সাহিত্য',
        slug: 'bangla-language-and-literature',
        description: 'বিসিএস, ব্যাংক, প্রাথমিক শিক্ষক ও সরকারি চাকরির জন্য সম্পূর্ণ বাংলা সাহিত্য ও ব্যাকরণ মাস্টার ক্যাটাগরি।',
        icon: 'BookOpen',
        sortOrder: 1,
        topicCount: BANGLA_TOPICS_AND_SUBTOPICS_DEFINITIONS.length,
        isActive: true,
        updatedAt: now,
      },
      { merge: true }
    );
    await subjectBatch.commit();

    // ২. Topics ব্যাচ রাইট (প্রতি ব্যাচে ৫০টি পর্যন্ত)
    const topicBatch = writeBatch(db);
    for (const tDef of BANGLA_TOPICS_AND_SUBTOPICS_DEFINITIONS) {
      const topRef = doc(db, 'topics', tDef.id);
      topicBatch.set(
        topRef,
        {
          subjectId: tDef.subjectId,
          name: tDef.name,
          slug: tDef.slug,
          branch: tDef.branch,
          description: tDef.description,
          sortOrder: tDef.sortOrder,
          subtopicCount: tDef.subtopics.length,
          isActive: true,
          updatedAt: now,
        },
        { merge: true }
      );
      topicsCount++;
    }
    await topicBatch.commit();

    // ৩. Subtopics ব্যাচ রাইট
    const subtopicBatch = writeBatch(db);
    for (const tDef of BANGLA_TOPICS_AND_SUBTOPICS_DEFINITIONS) {
      for (const stDef of tDef.subtopics) {
        const subtopicRef = doc(db, 'subtopics', stDef.id);
        subtopicBatch.set(
          subtopicRef,
          {
            subjectId: tDef.subjectId,
            topicId: tDef.id,
            name: stDef.name,
            slug: stDef.slug,
            description: stDef.description,
            sortOrder: stDef.sortOrder,
            isActive: true,
            updatedAt: now,
          },
          { merge: true }
        );
        subtopicsCount++;
      }
    }
    await subtopicBatch.commit();

    // ৪. সম্পূর্ণ ক্যাটাগরি ট্রির কপি ক্যাশে সংরক্ষণ (category_trees/bangla_master)
    try {
      const treeBatch = writeBatch(db);
      const treeRef = doc(db, 'category_trees', 'bangla_master');
      treeBatch.set(
        treeRef,
        {
          id: 'bangla_master',
          title: 'বাংলা বিষয়ের মাস্টার ক্যাটাগরি ও সাব-ক্যাটাগরি ট্রি',
          tree: BANGLA_CATEGORY_TREE,
          flatListSummary: BANGLA_CATEGORY_FLAT_LIST.map((item) => ({
            id: item.id,
            name: item.name,
            level: item.level,
            parentId: item.parentId,
            path: item.path,
          })),
          updatedAt: now,
        },
        { merge: true }
      );
      await treeBatch.commit();
    } catch {
      // Non-blocking if tree doc fails
    }

    return {
      success: true,
      subjectCreated: true,
      topicsCreated: topicsCount,
      subtopicsCreated: subtopicsCount,
      message: `সফলভাবে বাংলা বিষয়ের ১টি সাবজেক্ট, ${topicsCount}টি টপিক এবং ${subtopicsCount}টি সাব-টপিক ডাটাবেজে সিঙ্ক হয়েছে!`,
    };
  } catch (error: any) {
    console.error('Error seeding Bangla hierarchy to Firestore:', error);
    return {
      success: false,
      subjectCreated: false,
      topicsCreated: 0,
      subtopicsCreated: 0,
      message: error?.message || 'ডাটাবেজে সিঙ্ক করার সময় কোনো সমস্যা দেখা দিয়েছে।',
    };
  }
}

/**
 * বাংলা টপিকস লিস্ট রিটার্ন করে (লোকাল ও অফলাইন ফলব্যাক সাপোর্টেড)
 */
export function getLocalBanglaTopics(): QuestionBankTopic[] {
  return BANGLA_TOPICS_AND_SUBTOPICS_DEFINITIONS.map((def) => ({
    id: def.id,
    subjectId: def.subjectId,
    name: def.name,
    slug: def.slug,
    description: def.description,
    questionCount: 0,
    subtopicCount: def.subtopics.length,
    sortOrder: def.sortOrder,
    isActive: true,
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
  }));
}

/**
 * কোনো নির্দিষ্ট টপিকের সাবটপিকস লিস্ট রিটার্ন করে
 */
export function getLocalBanglaSubtopics(topicId: string): QuestionBankSubtopic[] {
  const found = BANGLA_TOPICS_AND_SUBTOPICS_DEFINITIONS.find((t) => t.id === topicId);
  if (!found) return [];
  return found.subtopics.map((st) => ({
    id: st.id,
    subjectId: found.subjectId,
    topicId: found.id,
    name: st.name,
    slug: st.slug,
    description: st.description,
    questionCount: 0,
    sortOrder: st.sortOrder,
    isActive: true,
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
  }));
}
