import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import {
  buildQuestionSearchText,
  closePgPool,
  computeQuestionDuplicateHash,
  getPgPool,
  normalizeUnicodeText,
} from '../api/_lib/postgres.js';

/**
 * Category-wise JSONL Bulk Question Importer for PostgreSQL
 *
 * Usage:
 *   npm run db:import -- dataset/sample/bangla-literature/charyapada.jsonl
 *   npm run db:import -- dataset/sample
 *
 * Streams line-by-line (handles 1,000,000+ rows with minimal RAM),
 * deduplicates via SHA-256 `duplicate_hash`, links all taxonomy ancestors automatically,
 * and recalculates `taxonomy_nodes.question_count` at the end.
 */

interface JsonlQuestionRecord {
  uid?: string;
  taxonomy_ids?: string[];
  taxonomy_slugs?: string[];
  exam_categories?: string[];
  exam_name?: string;
  exam_year?: number;
  difficulty?: 'easy' | 'medium' | 'hard';
  question: string;
  options: { A: string; B: string; C: string; D: string; E?: string };
  correct_answer: string;
  explanation?: string;
  source?: string;
  tags?: string[];
}

function collectJsonlFiles(targetPath: string): string[] {
  const abs = path.resolve(targetPath);
  if (!fs.existsSync(abs)) {
    throw new Error(`Path not found: ${abs}`);
  }
  const stat = fs.statSync(abs);
  if (stat.isFile()) return [abs];
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.jsonl')) files.push(full);
    }
  };
  walk(abs);
  return files.sort();
}

async function importJsonlTarget(targetPath: string) {
  const files = collectJsonlFiles(targetPath);
  if (files.length === 0) {
    console.log('No .jsonl files found to import.');
    return;
  }

  const pool = getPgPool();

  // Preload taxonomy slug/id -> { id, ancestor_ids } map for O(1) resolution
  const taxRes = await pool.query('SELECT id, slug, ancestor_ids FROM taxonomy_nodes WHERE is_active = TRUE');
  const nodeById = new Map<string, { id: string; ancestorIds: string[] }>();
  const nodeBySlug = new Map<string, { id: string; ancestorIds: string[] }>();
  for (const row of taxRes.rows) {
    const item = { id: String(row.id), ancestorIds: (row.ancestor_ids || []) as string[] };
    nodeById.set(item.id.toLowerCase(), item);
    nodeBySlug.set(String(row.slug).toLowerCase(), item);
  }

  let totalRows = 0;
  let insertedRows = 0;
  let updatedRows = 0;
  let duplicateRows = 0;
  let invalidRows = 0;

  for (const file of files) {
    console.log(`📥 Streaming ${path.relative(process.cwd(), file)} ...`);
    const rl = readline.createInterface({
      input: fs.createReadStream(file, { encoding: 'utf8' }),
      crlfDelay: Infinity,
    });

    let lineNo = 0;
    for await (const rawLine of rl) {
      lineNo += 1;
      const line = rawLine.trim();
      if (!line || line.startsWith('#') || line.startsWith('//')) continue;
      totalRows += 1;

      let rec: JsonlQuestionRecord;
      try {
        rec = JSON.parse(line);
      } catch {
        invalidRows += 1;
        console.warn(`  ⚠️ Line ${lineNo}: invalid JSON`);
        continue;
      }

      const questionText = normalizeUnicodeText(rec.question);
      const optA = normalizeUnicodeText(rec.options?.A);
      const optB = normalizeUnicodeText(rec.options?.B);
      const optC = normalizeUnicodeText(rec.options?.C);
      const optD = normalizeUnicodeText(rec.options?.D);
      const optE = rec.options?.E ? normalizeUnicodeText(rec.options.E) : null;
      const correct = String(rec.correct_answer || '').trim().toUpperCase();

      if (!questionText || !optA || !optB || !optC || !optD || !['A', 'B', 'C', 'D', 'E'].includes(correct)) {
        invalidRows += 1;
        console.warn(`  ⚠️ Line ${lineNo}: missing question/options or invalid correct_answer`);
        continue;
      }

      const difficulty = ['easy', 'medium', 'hard'].includes(String(rec.difficulty || '').toLowerCase())
        ? String(rec.difficulty).toLowerCase()
        : 'medium';
      const examYear = Number.isInteger(Number(rec.exam_year)) ? Number(rec.exam_year) : null;
      const examName = normalizeUnicodeText(rec.exam_name || '');
      const sourceCitation = normalizeUnicodeText(rec.source || '');
      const explanation = String(rec.explanation || '').trim();
      const tags = Array.isArray(rec.tags) ? rec.tags.map((t) => normalizeUnicodeText(t)).filter(Boolean) : [];

      // Resolve taxonomy nodes + all their ancestors
      const directNodeIds: string[] = [];
      const allNodeIds = new Set<string>();
      for (const ref of [...(rec.taxonomy_ids || []), ...(rec.taxonomy_slugs || [])]) {
        const key = String(ref).trim().toLowerCase();
        const found = nodeById.get(key) || nodeBySlug.get(key);
        if (found) {
          directNodeIds.push(found.id);
          allNodeIds.add(found.id);
          for (const anc of found.ancestorIds) allNodeIds.add(anc);
        }
      }
      const primaryNodeId = directNodeIds[directNodeIds.length - 1] || null;

      const optionsObj = { A: optA, B: optB, C: optC, D: optD, ...(optE ? { E: optE } : {}) };
      const duplicateHash = computeQuestionDuplicateHash(questionText, optionsObj);
      const searchText = buildQuestionSearchText({
        question: questionText,
        options: optionsObj,
        examName,
        sourceCitation,
        tags,
      });

      const upsertRes = await pool.query(
        `
        INSERT INTO questions (
          external_uid, primary_node_id, question_text,
          option_a, option_b, option_c, option_d, option_e,
          correct_answer, explanation, source_citation,
          exam_name, exam_year, difficulty, tags, search_text, duplicate_hash
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
        ON CONFLICT (duplicate_hash) DO UPDATE SET
          explanation = CASE WHEN LENGTH(EXCLUDED.explanation) > LENGTH(questions.explanation) THEN EXCLUDED.explanation ELSE questions.explanation END,
          source_citation = CASE WHEN EXCLUDED.source_citation <> '' THEN EXCLUDED.source_citation ELSE questions.source_citation END,
          primary_node_id = COALESCE(EXCLUDED.primary_node_id, questions.primary_node_id),
          updated_at = NOW()
        RETURNING id, (xmax = 0) AS was_inserted;
        `,
        [
          rec.uid || null,
          primaryNodeId,
          questionText,
          optA,
          optB,
          optC,
          optD,
          optE,
          correct,
          explanation,
          sourceCitation,
          examName,
          examYear,
          difficulty,
          tags,
          searchText,
          duplicateHash,
        ]
      );

      const qId = String(upsertRes.rows[0].id);
      if (upsertRes.rows[0].was_inserted) insertedRows += 1;
      else duplicateRows += 1;

      // Link all taxonomy nodes (direct + ancestors)
      for (const nid of allNodeIds) {
        await pool.query(
          `INSERT INTO question_taxonomy_links (question_id, node_id, is_direct)
           VALUES ($1, $2, $3)
           ON CONFLICT (question_id, node_id) DO UPDATE SET is_direct = question_taxonomy_links.is_direct OR EXCLUDED.is_direct`,
          [qId, nid, directNodeIds.includes(nid)]
        );
      }

      // Link exam categories
      for (const cat of rec.exam_categories || []) {
        const code = normalizeUnicodeText(cat).toUpperCase();
        if (!code) continue;
        await pool.query(
          `INSERT INTO question_exam_categories (question_id, category_code)
           VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [qId, code]
        );
      }
    }
  }

  // Refresh question_count on every taxonomy node in one SQL pass
  await pool.query(`
    UPDATE taxonomy_nodes n
    SET question_count = (
      SELECT COUNT(DISTINCT qtl.question_id)::int
      FROM question_taxonomy_links qtl
      JOIN questions q ON q.id = qtl.question_id AND q.is_active = TRUE
      WHERE qtl.node_id = n.id
    ),
    updated_at = NOW();
  `);

  await pool.query(
    `INSERT INTO import_batches (source_name, imported_by, total_rows, inserted_rows, updated_rows, duplicate_rows, invalid_rows)
     VALUES ($1, 'cli', $2, $3, $4, $5, $6)`,
    [path.basename(targetPath), totalRows, insertedRows, updatedRows, duplicateRows, invalidRows]
  );

  console.log(
    `✅ Import complete — Total: ${totalRows}, Inserted: ${insertedRows}, Duplicates merged: ${duplicateRows}, Invalid: ${invalidRows}`
  );
}

const targetArg = process.argv[2];
if (!targetArg) {
  console.error('Usage: npm run db:import -- <path-to-file.jsonl-or-folder>');
  process.exit(1);
}

importJsonlTarget(targetArg)
  .catch((err) => {
    console.error('❌ Import failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePgPool();
  });
