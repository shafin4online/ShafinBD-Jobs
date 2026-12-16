import type {
  QuestionBankTopic,
  QuestionBankSubtopic,
} from '../../../types/questionBank.js';
import type { BanglaCategoryNode } from '../data/banglaCategoryList.js';

export interface BanglaTaxonomyTarget {
  topicId?: string;
  topicIds?: string[];
  subtopicId?: string;
}

const LITERATURE_TOPIC_IDS = [
  'topic-bangla-ancient-lit',
  'topic-bangla-medieval-lit',
  'topic-bangla-modern-psc11',
  'topic-bangla-kallol-panchapandav',
  'topic-bangla-prose-development',
  'topic-bangla-female-writers',
  'topic-bangla-liberation-war-lit',
  'topic-bangla-periodicals-pseudonyms',
  'topic-bangla-quotes-characters',
];

const MODERN_LITERATURE_TOPIC_IDS = [
  'topic-bangla-modern-psc11',
  'topic-bangla-kallol-panchapandav',
  'topic-bangla-prose-development',
  'topic-bangla-female-writers',
  'topic-bangla-liberation-war-lit',
  'topic-bangla-periodicals-pseudonyms',
  'topic-bangla-quotes-characters',
];

const GRAMMAR_TOPIC_IDS = [
  'topic-bangla-language-grammar-intro',
  'topic-bangla-phonetics-sandhi',
  'topic-bangla-morphology-samas',
  'topic-bangla-parts-of-speech',
  'topic-bangla-syntax-karak-spelling',
  'topic-bangla-semantics-vocabulary',
];

/**
 * Maps static Bangla UI tree node IDs (banglaCategoryList.ts) to Firestore
 * Question Bank topic/subtopic IDs (banglaCategoryService.ts / banglaQuestionsData.ts).
 */
export const BANGLA_NODE_TO_FIRESTORE_MAP: Record<string, BanglaTaxonomyTarget> = {
  // Level 2 branches
  'bangla-sahitya': { topicIds: LITERATURE_TOPIC_IDS },
  'bangla-bhasha-o-byakoron': { topicIds: GRAMMAR_TOPIC_IDS },

  // Literature — Ancient Era
  'bangla-sahitya-prachin-yug': { topicId: 'topic-bangla-ancient-lit' },
  charyapada: { topicId: 'topic-bangla-ancient-lit', subtopicId: 'subtopic-charyapada-origins' },
  'charyapada-kobigon': { topicId: 'topic-bangla-ancient-lit', subtopicId: 'subtopic-charyapada-poets' },

  // Literature — Medieval Era
  'bangla-sahitya-moddho-yug': { topicId: 'topic-bangla-medieval-lit' },
  mongolkabbo: { topicId: 'topic-bangla-medieval-lit', subtopicId: 'subtopic-mangalkavya' },
  'boishnob-podaboli': { topicId: 'topic-bangla-medieval-lit', subtopicId: 'subtopic-vaishnava-padavali' },
  'loko-sahitya': { topicId: 'topic-bangla-medieval-lit', subtopicId: 'subtopic-folk-literature' },
  gitika: { topicId: 'topic-bangla-medieval-lit', subtopicId: 'subtopic-gitika' },
  'moddho-yuger-lekhokgon': { topicId: 'topic-bangla-medieval-lit', subtopicId: 'subtopic-medieval-authors' },

  // Literature — Modern Era
  'bangla-sahitya-adhunik-yug': { topicIds: MODERN_LITERATURE_TOPIC_IDS },
  'psc-11-kobi-o-sahittik': { topicId: 'topic-bangla-modern-psc11' },
  'psc-rabindranath': { topicId: 'topic-bangla-modern-psc11', subtopicId: 'subtopic-rabindranath-tagore' },
  'psc-madhusudan': { topicId: 'topic-bangla-modern-psc11', subtopicId: 'subtopic-michael-madhusudan' },
  'psc-nazrul': { topicId: 'topic-bangla-modern-psc11', subtopicId: 'subtopic-kazi-nazrul-islam' },
  'psc-vidyasagar': { topicId: 'topic-bangla-modern-psc11', subtopicId: 'subtopic-ishwar-chandra-vidyasagar' },
  'psc-bankimchandra': { topicId: 'topic-bangla-modern-psc11', subtopicId: 'subtopic-bankim-chandra' },
  'psc-mir-mosharraf': { topicId: 'topic-bangla-modern-psc11', subtopicId: 'subtopic-mir-mosharraf' },
  'psc-jasimuddin': { topicId: 'topic-bangla-modern-psc11', subtopicId: 'subtopic-jasim-uddin' },
  'psc-dinabandhu-farrukh-kaikobad': { topicId: 'topic-bangla-modern-psc11', subtopicId: 'subtopic-dinabandhu-farrukh-kaikobad' },

  'kollol-panchapandav': { topicId: 'topic-bangla-kallol-panchapandav' },
  'panchapandav-jibanananda': { topicId: 'topic-bangla-kallol-panchapandav', subtopicId: 'subtopic-jibanananda-das' },
  'panchapandav-others': { topicId: 'topic-bangla-kallol-panchapandav', subtopicId: 'subtopic-panchapandav-others' },

  'goddo-sahitter-bikash': { topicId: 'topic-bangla-prose-development' },
  'prose-sharat-chandra': { topicId: 'topic-bangla-prose-development', subtopicId: 'subtopic-sharat-chandra' },
  'prose-promotho-choudhury': { topicId: 'topic-bangla-prose-development', subtopicId: 'subtopic-promotho-choudhury' },
  'prose-manik-bandyopadhyay': { topicId: 'topic-bangla-prose-development', subtopicId: 'subtopic-manik-bandopadhyay' },
  'prose-zahir-raihan': { topicId: 'topic-bangla-prose-development', subtopicId: 'subtopic-zahir-raihan' },
  'prose-shamsur-rahman': { topicId: 'topic-bangla-prose-development' },
  'prose-humayun-ahmed-azad': { topicId: 'topic-bangla-prose-development', subtopicId: 'subtopic-humayun-ahmed-azad' },

  'nari-lekhok': { topicId: 'topic-bangla-female-writers' },
  'women-begum-rokeya': { topicId: 'topic-bangla-female-writers', subtopicId: 'subtopic-begum-rokeya' },
  'women-sufia-kamal-selina-hossain': { topicId: 'topic-bangla-female-writers', subtopicId: 'subtopic-sufia-kamal-selina' },
  'women-others': { topicId: 'topic-bangla-female-writers' },

  'poshchimbongo-lekhok': { topicId: 'topic-bangla-prose-development' },
  'choddonaam-upadhi-potrika': { topicId: 'topic-bangla-periodicals-pseudonyms' },
  'bhasha-andolon-muktijuddho-sahitya': { topicId: 'topic-bangla-liberation-war-lit' },
  'choritro-ukti-songlap': { topicId: 'topic-bangla-quotes-characters', subtopicId: 'subtopic-quotes-and-lines' },
  'adhunik-yuger-onnanobor': { topicId: 'topic-bangla-prose-development' },
  'uttor-adhunik-o-shomosamoyik': { topicId: 'topic-bangla-prose-development' },

  // Grammar — Bangla Language Intro
  'bangla-bhasha-intro': { topicId: 'topic-bangla-language-grammar-intro' },
  'bhasha-o-bhashariti': { topicId: 'topic-bangla-language-grammar-intro', subtopicId: 'subtopic-language-dialects' },
  'byakoron-o-alochyo-bishoy': { topicId: 'topic-bangla-language-grammar-intro', subtopicId: 'subtopic-grammar-branches' },

  // Grammar — Phonetics & Sandhi
  dhwonitotto: { topicId: 'topic-bangla-phonetics-sandhi' },
  'dhwoni-o-borno-prokoron': { topicId: 'topic-bangla-phonetics-sandhi', subtopicId: 'subtopic-phonetics-letters' },
  'dhwonir-uchharon-bidhi': { topicId: 'topic-bangla-phonetics-sandhi', subtopicId: 'subtopic-phonetic-shifts' },
  'dhwoni-poriborton': { topicId: 'topic-bangla-phonetics-sandhi', subtopicId: 'subtopic-phonetic-shifts' },
  'notwo-o-shotwo-bidhan': { topicId: 'topic-bangla-phonetics-sandhi', subtopicId: 'subtopic-natwa-shatwa' },
  shondhi: { topicId: 'topic-bangla-phonetics-sandhi', subtopicId: 'subtopic-sandhi' },
  'shondhi-sworo': { topicId: 'topic-bangla-phonetics-sandhi', subtopicId: 'subtopic-sandhi' },
  'shondhi-byanjon': { topicId: 'topic-bangla-phonetics-sandhi', subtopicId: 'subtopic-sandhi' },
  'shondhi-bisorgo': { topicId: 'topic-bangla-phonetics-sandhi', subtopicId: 'subtopic-sandhi' },

  // Grammar — Morphology & Samas
  'shobdo-prokoron': { topicId: 'topic-bangla-morphology-samas' },
  'shobder-shrenibibhag': { topicId: 'topic-bangla-morphology-samas', subtopicId: 'subtopic-word-classification' },
  'shobdo-gothonmulok': { topicId: 'topic-bangla-morphology-samas', subtopicId: 'subtopic-word-classification' },
  'shobdo-orthomulok': { topicId: 'topic-bangla-morphology-samas', subtopicId: 'subtopic-word-classification' },
  'shobdo-utshomulok': { topicId: 'topic-bangla-morphology-samas', subtopicId: 'subtopic-word-classification' },
  'shobder-utsho-mul': { topicId: 'topic-bangla-morphology-samas', subtopicId: 'subtopic-word-classification' },
  'dhatu-o-prottoy': { topicId: 'topic-bangla-morphology-samas', subtopicId: 'subtopic-dhatu-prattoy' },
  'prottoy-krit': { topicId: 'topic-bangla-morphology-samas', subtopicId: 'subtopic-dhatu-prattoy' },
  'prottoy-toddhit': { topicId: 'topic-bangla-morphology-samas', subtopicId: 'subtopic-dhatu-prattoy' },
  'lingo-gender': { topicId: 'topic-bangla-morphology-samas', subtopicId: 'subtopic-gender-number-words' },
  'songkhyabachok-shobdo': { topicId: 'topic-bangla-morphology-samas', subtopicId: 'subtopic-gender-number-words' },
  'dwirukto-bachok-shobdo': { topicId: 'topic-bangla-morphology-samas', subtopicId: 'subtopic-gender-number-words' },
  'bochon-numbers': { topicId: 'topic-bangla-morphology-samas', subtopicId: 'subtopic-gender-number-words' },
  'podashrito-nirdeshok': { topicId: 'topic-bangla-morphology-samas', subtopicId: 'subtopic-gender-number-words' },
  shomash: { topicId: 'topic-bangla-morphology-samas', subtopicId: 'subtopic-samas' },
  'shomash-dwondwo': { topicId: 'topic-bangla-morphology-samas', subtopicId: 'subtopic-samas' },
  'shomash-digu': { topicId: 'topic-bangla-morphology-samas', subtopicId: 'subtopic-samas' },
  'shomash-kormodharoy': { topicId: 'topic-bangla-morphology-samas', subtopicId: 'subtopic-samas' },
  'shomash-totpurush': { topicId: 'topic-bangla-morphology-samas', subtopicId: 'subtopic-samas' },
  'shomash-bohubrihi': { topicId: 'topic-bangla-morphology-samas', subtopicId: 'subtopic-samas' },
  'shomash-obboyibhab': { topicId: 'topic-bangla-morphology-samas', subtopicId: 'subtopic-samas' },
  'shomash-onnyanno': { topicId: 'topic-bangla-morphology-samas', subtopicId: 'subtopic-samas' },
  uposorgo: { topicId: 'topic-bangla-morphology-samas', subtopicId: 'subtopic-prefixes' },
  'shobdo-bibidh': { topicId: 'topic-bangla-morphology-samas' },

  // Grammar — Parts of Speech
  'pod-prokoron': { topicId: 'topic-bangla-parts-of-speech' },
  'pod-o-shrenibibhag': { topicId: 'topic-bangla-parts-of-speech', subtopicId: 'subtopic-parts-of-speech-types' },
  'bisheshyo-bisheson-shorbonam-obboy': { topicId: 'topic-bangla-parts-of-speech', subtopicId: 'subtopic-parts-of-speech-types' },
  kriyapod: { topicId: 'topic-bangla-parts-of-speech', subtopicId: 'subtopic-verbs-and-tense' },
  'kriyar-kal-o-proyog': { topicId: 'topic-bangla-parts-of-speech', subtopicId: 'subtopic-verbs-and-tense' },
  onushargo: { topicId: 'topic-bangla-parts-of-speech', subtopicId: 'subtopic-parts-of-speech-types' },
  'pod-bibidh': { topicId: 'topic-bangla-parts-of-speech', subtopicId: 'subtopic-parts-of-speech-types' },

  // Grammar — Syntax, Karak & Spelling
  'bakyo-prokoron': { topicId: 'topic-bangla-syntax-karak-spelling' },
  'bakyo-intro': { topicId: 'topic-bangla-syntax-karak-spelling', subtopicId: 'subtopic-sentence-structure' },
  'bakyer-prokarbhed': { topicId: 'topic-bangla-syntax-karak-spelling', subtopicId: 'subtopic-sentence-structure' },
  'bakyo-shorol': { topicId: 'topic-bangla-syntax-karak-spelling', subtopicId: 'subtopic-sentence-structure' },
  'bakyo-jotil': { topicId: 'topic-bangla-syntax-karak-spelling', subtopicId: 'subtopic-sentence-structure' },
  'bakyo-jougik': { topicId: 'topic-bangla-syntax-karak-spelling', subtopicId: 'subtopic-sentence-structure' },
  'bakyo-ostibachok-netibachok': { topicId: 'topic-bangla-syntax-karak-spelling', subtopicId: 'subtopic-sentence-structure' },
  'bakyo-o-uktir-poriborton': { topicId: 'topic-bangla-syntax-karak-spelling', subtopicId: 'subtopic-sentence-structure' },
  'karok-o-bibhokti': { topicId: 'topic-bangla-syntax-karak-spelling', subtopicId: 'subtopic-karak-vibhakti' },
  'bachyo-o-bachyer-poriborton': { topicId: 'topic-bangla-syntax-karak-spelling', subtopicId: 'subtopic-voice-punctuation' },
  'jotichinho-biramchinho': { topicId: 'topic-bangla-syntax-karak-spelling', subtopicId: 'subtopic-voice-punctuation' },
  'proyog-o-opoproyog': { topicId: 'topic-bangla-syntax-karak-spelling', subtopicId: 'subtopic-spelling-correction' },
  'banan-o-bakyoshuddhi': { topicId: 'topic-bangla-syntax-karak-spelling', subtopicId: 'subtopic-spelling-correction' },
  'chhondo-o-olongkar': { topicId: 'topic-bangla-syntax-karak-spelling' },
  'bakyo-bibidh': { topicId: 'topic-bangla-syntax-karak-spelling' },

  // Grammar — Semantics & Vocabulary
  orthototto: { topicId: 'topic-bangla-semantics-vocabulary' },
  'bagdhara-o-probader-bichon': { topicId: 'topic-bangla-semantics-vocabulary', subtopicId: 'subtopic-idioms-proverbs' },
  'shomarthok-shobdo': { topicId: 'topic-bangla-semantics-vocabulary', subtopicId: 'subtopic-synonyms-antonyms' },
  'biporitarthok-shobdo': { topicId: 'topic-bangla-semantics-vocabulary', subtopicId: 'subtopic-synonyms-antonyms' },
  'shobdojor-o-somochharito': { topicId: 'topic-bangla-semantics-vocabulary', subtopicId: 'subtopic-synonyms-antonyms' },
  'ek-kothay-prokash': { topicId: 'topic-bangla-semantics-vocabulary', subtopicId: 'subtopic-one-word-substitution' },
  'poribhasha-o-paribhashik': { topicId: 'topic-bangla-semantics-vocabulary', subtopicId: 'subtopic-terminology' },
};

export function resolveBanglaTaxonomyTarget(node: BanglaCategoryNode): BanglaTaxonomyTarget | null {
  if (node.id === 'bangla') return {};
  return BANGLA_NODE_TO_FIRESTORE_MAP[node.id] ?? null;
}

export function resolveBanglaNodeQuestionCount(
  node: BanglaCategoryNode,
  subjectQuestionCount: number,
  topics: QuestionBankTopic[],
  subtopicsByTopic: Record<string, QuestionBankSubtopic[]>
): number | null {
  if (node.id === 'bangla') return subjectQuestionCount;

  const target = resolveBanglaTaxonomyTarget(node);
  if (target) {
    if (target.subtopicId && target.topicId) {
      const subtopics = subtopicsByTopic[target.topicId] || [];
      const matchedSubtopic = subtopics.find((item) => item.id === target.subtopicId);
      if (matchedSubtopic) return matchedSubtopic.questionCount;
      // If subtopics aren't loaded or don't contain this subtopic yet, don't misreport topic count as subtopic count
      return null;
    }

    if (target.topicId) {
      const matchedTopic = topics.find((item) => item.id === target.topicId);
      if (matchedTopic) return matchedTopic.questionCount;
      return null;
    }

    if (target.topicIds && target.topicIds.length > 0) {
      const matchedTopics = topics.filter((item) => target.topicIds!.includes(item.id));
      if (matchedTopics.length > 0) {
        return matchedTopics.reduce((sum, item) => sum + (item.questionCount || 0), 0);
      }
      return null;
    }
  }

  // Fallback direct match by id/slug/name
  const directTopic = topics.find(
    (candidate) => candidate.id === node.id || candidate.slug === node.slug || candidate.name === node.name
  );
  if (directTopic) return directTopic.questionCount;

  const allSubtopics = topics.flatMap((candidate) => subtopicsByTopic[candidate.id] || []);
  const directSubtopic = allSubtopics.find(
    (candidate) => candidate.id === node.id || candidate.slug === node.slug || candidate.name === node.name
  );
  return directSubtopic?.questionCount ?? null;
}
