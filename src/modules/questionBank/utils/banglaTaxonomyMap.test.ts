import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BANGLA_CATEGORY_FLAT_LIST, BANGLA_CATEGORY_BY_ID_MAP } from '../data/banglaCategoryList.js';
import {
  BANGLA_NODE_TO_FIRESTORE_MAP,
  resolveBanglaNodeQuestionCount,
  resolveBanglaTaxonomyTarget,
} from './banglaTaxonomyMap.js';

test('every non-root Bangla category tree node maps to a valid Firestore taxonomy target', () => {
  const unmapped = BANGLA_CATEGORY_FLAT_LIST
    .filter((node) => node.id !== 'bangla')
    .filter((node) => !BANGLA_NODE_TO_FIRESTORE_MAP[node.id]);

  assert.deepEqual(unmapped, []);
});

test('charyapada leaf nodes map to Firestore ancient literature topic and subtopics', () => {
  const charyapada = BANGLA_CATEGORY_BY_ID_MAP['charyapada'];
  const poets = BANGLA_CATEGORY_BY_ID_MAP['charyapada-kobigon'];

  assert.deepEqual(resolveBanglaTaxonomyTarget(charyapada), {
    topicId: 'topic-bangla-ancient-lit',
    subtopicId: 'subtopic-charyapada-origins',
  });
  assert.deepEqual(resolveBanglaTaxonomyTarget(poets), {
    topicId: 'topic-bangla-ancient-lit',
    subtopicId: 'subtopic-charyapada-poets',
  });
});

test('branch and subtopic counts aggregate from Firestore topics and subtopics', () => {
  const topics: any[] = [
    { id: 'topic-bangla-ancient-lit', questionCount: 5 },
    { id: 'topic-bangla-medieval-lit', questionCount: 7 },
    { id: 'topic-bangla-phonetics-sandhi', questionCount: 11 },
  ];
  const subtopicsByTopic: Record<string, any[]> = {
    'topic-bangla-ancient-lit': [
      { id: 'subtopic-charyapada-origins', questionCount: 3 },
      { id: 'subtopic-charyapada-poets', questionCount: 2 },
    ],
  };

  assert.equal(
    resolveBanglaNodeQuestionCount(BANGLA_CATEGORY_BY_ID_MAP['bangla-sahitya'], 29, topics, subtopicsByTopic),
    12
  );
  assert.equal(
    resolveBanglaNodeQuestionCount(BANGLA_CATEGORY_BY_ID_MAP['bangla-bhasha-o-byakoron'], 29, topics, subtopicsByTopic),
    11
  );
  assert.equal(
    resolveBanglaNodeQuestionCount(BANGLA_CATEGORY_BY_ID_MAP['charyapada-kobigon'], 29, topics, subtopicsByTopic),
    2
  );
});
