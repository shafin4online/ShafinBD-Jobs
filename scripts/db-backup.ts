import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { closePgPool, getPgPool } from '../api/_lib/postgres.js';

/**
 * Portable PostgreSQL Backup Script
 * - Prefers native `pg_dump` when available on PATH (creates timestamped `.sql`)
 * - Falls back cleanly to a portable streaming JSONL export directly from PostgreSQL
 */
async function runBackup() {
  const backupDir = path.join(process.cwd(), 'backups');
  fs.mkdirSync(backupDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);

  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) {
    throw new Error('DATABASE_URL is required to run backup.');
  }

  // Try native pg_dump first
  try {
    const sqlPath = path.join(backupDir, `shafinbd-${stamp}.sql`);
    execFileSync('pg_dump', ['--no-owner', '--no-privileges', '--file', sqlPath, dbUrl], {
      stdio: 'inherit',
    });
    console.log(`✅ PostgreSQL SQL backup created: ${sqlPath}`);
    return;
  } catch {
    console.log('ℹ️ pg_dump not found on PATH; exporting portable JSONL backup via Node pg...');
  }

  const jsonlPath = path.join(backupDir, `shafinbd-questions-${stamp}.jsonl`);
  const stream = fs.createWriteStream(jsonlPath, { encoding: 'utf8' });
  const pool = getPgPool();

  const res = await pool.query(`
    SELECT
      q.serial_no,
      q.external_uid AS uid,
      q.question_text AS question,
      q.option_a, q.option_b, q.option_c, q.option_d, q.option_e,
      q.correct_answer, q.explanation, q.source_citation AS source,
      q.exam_name, q.exam_year, q.difficulty, q.tags,
      COALESCE(ARRAY_AGG(DISTINCT qtl.node_id) FILTER (WHERE qtl.is_direct), '{}') AS taxonomy_ids,
      COALESCE(ARRAY_AGG(DISTINCT qec.category_code) FILTER (WHERE qec.category_code IS NOT NULL), '{}') AS exam_categories
    FROM questions q
    LEFT JOIN question_taxonomy_links qtl ON qtl.question_id = q.id
    LEFT JOIN question_exam_categories qec ON qec.question_id = q.id
    WHERE q.is_active = TRUE
    GROUP BY q.id
    ORDER BY q.serial_no ASC;
  `);

  for (const row of res.rows) {
    const record = {
      ...(row.serial_no ? { serial_no: Number(row.serial_no) } : {}),
      ...(row.uid ? { uid: row.uid } : {}),
      taxonomy_ids: row.taxonomy_ids,
      exam_categories: row.exam_categories,
      exam_name: row.exam_name || '',
      ...(row.exam_year ? { exam_year: row.exam_year } : {}),
      difficulty: row.difficulty,
      question: row.question,
      options: {
        A: row.option_a,
        B: row.option_b,
        C: row.option_c,
        D: row.option_d,
        ...(row.option_e ? { E: row.option_e } : {}),
      },
      correct_answer: row.correct_answer,
      explanation: row.explanation || '',
      source: row.source || '',
      tags: row.tags || [],
    };
    stream.write(`${JSON.stringify(record)}\n`);
  }

  await new Promise<void>((resolve, reject) => {
    stream.end(() => resolve());
    stream.on('error', reject);
  });

  console.log(`✅ Portable JSONL backup created (${res.rowCount} questions): ${jsonlPath}`);
}

runBackup()
  .catch((err) => {
    console.error('❌ Backup failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePgPool();
  });
