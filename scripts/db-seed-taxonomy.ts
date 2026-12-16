import 'dotenv/config';
import { closePgPool, withPgTransaction } from '../api/_lib/postgres.js';
import { DEFAULT_TOPIC_GURU_SUBJECTS } from '../src/modules/questionBank/data/topicGuruCatalog.js';
import {
  BANGLA_CATEGORY_TREE,
  type BanglaCategoryNode,
} from '../src/modules/questionBank/data/banglaCategoryList.js';

interface FlatNodeRow {
  id: string;
  parentId: string | null;
  ancestorIds: string[];
  depth: number;
  trackGroup: 'core-subject' | 'exam-track';
  name: string;
  slug: string;
  description: string;
  sortOrder: number;
}

const EXAM_TRACK_IDS = new Set([
  'subject-bank-preparation',
  'subject-ntrca',
  'subject-primary',
  'subject-grade-9-13',
  'subject-grade-14-20',
  'subject-iba',
  'subject-common-important',
  'subject-technical',
]);

function flattenBanglaTree(
  node: BanglaCategoryNode,
  parentId: string | null,
  ancestors: string[],
  depth: number,
  out: FlatNodeRow[]
) {
  // Root of BANGLA_CATEGORY_TREE maps to 'subject-bangla'
  const id = node.id === 'bangla' ? 'subject-bangla' : node.id;
  if (id !== 'subject-bangla') {
    out.push({
      id,
      parentId,
      ancestorIds: ancestors,
      depth,
      trackGroup: 'core-subject',
      name: node.name,
      slug: node.slug,
      description: node.description || '',
      sortOrder: node.sortOrder,
    });
  }
  const nextAncestors = [...ancestors, id];
  for (const child of node.children || []) {
    flattenBanglaTree(child, id, nextAncestors, depth + 1, out);
  }
}

async function seedTaxonomy() {
  const rows: FlatNodeRow[] = [];

  // 1. Seed all 19 top-level Bangladesh Job Prep Subjects & Exam Tracks
  for (const sub of DEFAULT_TOPIC_GURU_SUBJECTS) {
    rows.push({
      id: sub.id,
      parentId: null,
      ancestorIds: [],
      depth: 0,
      trackGroup: EXAM_TRACK_IDS.has(sub.id) ? 'exam-track' : 'core-subject',
      name: sub.name,
      slug: sub.slug,
      description: sub.description || '',
      sortOrder: sub.sortOrder,
    });
  }

  // 2. Seed full multi-level Bangla curriculum under subject-bangla
  flattenBanglaTree(BANGLA_CATEGORY_TREE, null, [], 0, rows);

  await withPgTransaction(async (client) => {
    for (const row of rows) {
      await client.query(
        `
        INSERT INTO taxonomy_nodes (id, parent_id, ancestor_ids, depth, track_group, name, slug, description, sort_order, is_active, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, TRUE, NOW())
        ON CONFLICT (id) DO UPDATE SET
          parent_id = EXCLUDED.parent_id,
          ancestor_ids = EXCLUDED.ancestor_ids,
          depth = EXCLUDED.depth,
          track_group = EXCLUDED.track_group,
          name = EXCLUDED.name,
          slug = EXCLUDED.slug,
          description = EXCLUDED.description,
          sort_order = EXCLUDED.sort_order,
          updated_at = NOW();
        `,
        [
          row.id,
          row.parentId,
          row.ancestorIds,
          row.depth,
          row.trackGroup,
          row.name,
          row.slug,
          row.description,
          row.sortOrder,
        ]
      );
    }

    // 3. Recompute direct_child_count and total_descendant_count atomically
    await client.query(`
      UPDATE taxonomy_nodes n
      SET
        direct_child_count = (
          SELECT COUNT(*)::int FROM taxonomy_nodes c
          WHERE c.parent_id = n.id AND c.is_active = TRUE
        ),
        total_descendant_count = (
          SELECT COUNT(*)::int FROM taxonomy_nodes d
          WHERE n.id = ANY(d.ancestor_ids) AND d.is_active = TRUE
        ),
        updated_at = NOW();
    `);
  });

  console.log(`✅ Seeded ${rows.length} taxonomy nodes into PostgreSQL (with descendant roll-ups).`);
}

seedTaxonomy()
  .catch((err) => {
    console.error('❌ Taxonomy seed failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePgPool();
  });
