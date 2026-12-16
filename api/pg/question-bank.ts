import express from 'express';
import { verifyFirebaseRequest } from '../_lib/firebaseAdmin.js';
import {
  getPgPool,
  isPostgresEnabled,
  normalizeUnicodeText,
  pingPostgres,
  withPgTransaction,
} from '../_lib/postgres.js';

const router = express.Router();

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_SERIAL_LOOKUP = 250;

export type PgQuestionSort =
  | 'serial_desc'
  | 'serial_asc'
  | 'difficulty_asc'
  | 'difficulty_desc'
  | 'year_desc';

/**
 * Parses comma-separated serial numbers and optional inclusive ranges (e.g. "1,25,100-105" or [1, 25])
 * into an ordered, deduplicated list of positive integers (capped at MAX_SERIAL_LOOKUP).
 */
export function parseSerialNumbers(input: unknown, maxCount = MAX_SERIAL_LOOKUP): number[] {
  const out: number[] = [];
  const seen = new Set<number>();

  const pushOne = (n: number) => {
    if (!Number.isSafeInteger(n) || n <= 0 || seen.has(n) || out.length >= maxCount) return;
    seen.add(n);
    out.push(n);
  };

  const tokens: string[] = Array.isArray(input)
    ? input.map((v) => String(v ?? '').trim())
    : typeof input === 'string' || typeof input === 'number'
    ? String(input).split(/[,\s]+/)
    : [];

  for (const raw of tokens) {
    if (!raw || out.length >= maxCount) continue;
    const cleaned = raw.replace(/^#/, '');
    const rangeMatch = cleaned.match(/^(\d+)-(\d+)$/);
    if (rangeMatch) {
      const start = Number(rangeMatch[1]);
      const end = Number(rangeMatch[2]);
      if (Number.isSafeInteger(start) && Number.isSafeInteger(end) && start > 0 && end > 0) {
        const step = start <= end ? 1 : -1;
        const span = Math.abs(end - start);
        if (span <= maxCount) {
          for (let v = start; step > 0 ? v <= end : v >= end; v += step) {
            pushOne(v);
            if (out.length >= maxCount) break;
          }
        }
      }
      continue;
    }
    if (/^\d+$/.test(cleaned)) {
      pushOne(Number(cleaned));
    }
  }
  return out;
}

export function normalizeQuestionSort(raw: unknown): PgQuestionSort {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'serial_asc' || val === 'oldest' || val === 'asc') return 'serial_asc';
  if (val === 'difficulty_asc') return 'difficulty_asc';
  if (val === 'difficulty_desc') return 'difficulty_desc';
  if (val === 'year_desc') return 'year_desc';
  return 'serial_desc';
}

function getOrderBySql(sort: PgQuestionSort): string {
  switch (sort) {
    case 'serial_asc':
      return 'q.serial_no ASC';
    case 'difficulty_asc':
      return "CASE q.difficulty WHEN 'easy' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END ASC, q.serial_no ASC";
    case 'difficulty_desc':
      return "CASE q.difficulty WHEN 'hard' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END ASC, q.serial_no DESC";
    case 'year_desc':
      return 'q.exam_year DESC NULLS LAST, q.serial_no DESC';
    case 'serial_desc':
    default:
      return 'q.serial_no DESC';
  }
}

function mapPublicQuestionRow(r: any) {
  return {
    id: r.id,
    serialNo: Number(r.serial_no),
    externalUid: r.external_uid || null,
    primaryNodeId: r.primary_node_id,
    question: r.question_text,
    options: {
      A: r.option_a,
      B: r.option_b,
      C: r.option_c,
      D: r.option_d,
      ...(r.option_e ? { E: r.option_e } : {}),
    },
    source: r.source_citation,
    examName: r.exam_name,
    examYear: r.exam_year,
    difficulty: r.difficulty,
    tags: r.tags || [],
    userState: {
      isRead: Boolean(r.is_read),
      isFavorite: Boolean(r.is_favorite),
      hasNote: Boolean(r.note_text),
      noteText: r.note_text || '',
    },
  };
}

async function getOptionalUid(req: express.Request): Promise<string | null> {
  const authHeader = String(req.headers.authorization || '');
  if (!authHeader.startsWith('Bearer ')) return null;
  try {
    const decoded = await verifyFirebaseRequest(req);
    return decoded.uid;
  } catch {
    return null;
  }
}

async function ensureUserRow(uid: string, email?: string, name?: string) {
  await getPgPool().query(
    `INSERT INTO users (firebase_uid, email, full_name)
     VALUES ($1, $2, $3)
     ON CONFLICT (firebase_uid) DO UPDATE SET
       email = COALESCE(EXCLUDED.email, users.email),
       updated_at = NOW()`,
    [uid, email || null, name || null]
  );
}

// 1. Health & Global Counter
router.get('/health', async (_req, res) => {
  const ping = await pingPostgres();
  if (!ping.ok) {
    return res.status(503).json({ success: false, postgres: ping });
  }
  const counts = await getPgPool().query(`
    SELECT
      (SELECT COUNT(*)::int FROM questions WHERE is_active = TRUE) AS total_questions,
      (SELECT COUNT(DISTINCT question_id)::int FROM question_taxonomy_links) AS tagged_questions,
      (SELECT COALESCE(MAX(serial_no), 0)::int FROM questions WHERE is_active = TRUE) AS max_serial_no,
      (SELECT COUNT(*)::int FROM taxonomy_nodes WHERE is_active = TRUE) AS total_nodes
  `);
  return res.json({
    success: true,
    postgres: ping,
    stats: counts.rows[0],
  });
});

// 2. Taxonomy Tree (with O(1) user readCount, favoriteCount & accuracy hydration!)
router.get('/taxonomy', async (req, res) => {
  if (!isPostgresEnabled()) {
    return res.status(503).json({ success: false, error: 'PostgreSQL DATABASE_URL is not configured.' });
  }
  try {
    const loadAll = req.query.all === 'true';
    const parentId = req.query.parentId ? String(req.query.parentId) : null;
    const uid = await getOptionalUid(req);
    const pool = getPgPool();

    const [globalRes, nodesRes] = await Promise.all([
      pool.query(`
        SELECT
          (SELECT COUNT(*)::int FROM questions WHERE is_active = TRUE) AS total_questions,
          (SELECT COUNT(DISTINCT question_id)::int FROM question_taxonomy_links) AS tagged_questions
      `),
      loadAll
        ? pool.query(`SELECT * FROM taxonomy_nodes WHERE is_active = TRUE ORDER BY depth ASC, sort_order ASC, name ASC`)
        : parentId
        ? pool.query(
            `SELECT * FROM taxonomy_nodes WHERE parent_id = $1 AND is_active = TRUE ORDER BY sort_order ASC, name ASC`,
            [parentId]
          )
        : pool.query(
            `SELECT * FROM taxonomy_nodes WHERE parent_id IS NULL AND is_active = TRUE ORDER BY sort_order ASC, name ASC`
          ),
    ]);

    const userStatsByNode: Record<string, { readCount: number; favoriteCount: number; answeredCount: number; correctCount: number }> = {};
    if (uid && nodesRes.rows.length > 0) {
      const nodeIds = nodesRes.rows.map((r) => String(r.id));
      const statRes = await pool.query(
        `
        SELECT
          qtl.node_id,
          COUNT(DISTINCT qtl.question_id) FILTER (WHERE uqp.is_read = TRUE)::int AS read_count,
          COUNT(DISTINCT qtl.question_id) FILTER (WHERE uqp.is_favorite = TRUE)::int AS favorite_count,
          COUNT(DISTINCT qtl.question_id) FILTER (WHERE uqp.answered = TRUE)::int AS answered_count,
          COUNT(DISTINCT qtl.question_id) FILTER (WHERE uqp.is_correct = TRUE)::int AS correct_count
        FROM question_taxonomy_links qtl
        JOIN user_question_progress uqp
          ON uqp.question_id = qtl.question_id AND uqp.user_id = $1
        WHERE qtl.node_id = ANY($2::text[])
        GROUP BY qtl.node_id
        `,
        [uid, nodeIds]
      );
      for (const row of statRes.rows) {
        userStatsByNode[String(row.node_id)] = {
          readCount: Number(row.read_count || 0),
          favoriteCount: Number(row.favorite_count || 0),
          answeredCount: Number(row.answered_count || 0),
          correctCount: Number(row.correct_count || 0),
        };
      }
    }

    const nodes = nodesRes.rows.map((r) => {
      const us = userStatsByNode[String(r.id)] || {
        readCount: 0,
        favoriteCount: 0,
        answeredCount: 0,
        correctCount: 0,
      };
      return {
        id: r.id,
        parentId: r.parent_id,
        ancestorIds: r.ancestor_ids || [],
        depth: r.depth,
        trackGroup: r.track_group,
        name: r.name,
        slug: r.slug,
        description: r.description,
        sortOrder: r.sort_order,
        directChildCount: r.direct_child_count,
        subtopicCount: r.total_descendant_count,
        questionCount: r.question_count,
        userStats: {
          ...us,
          accuracy: us.answeredCount > 0 ? Math.round((us.correctCount / us.answeredCount) * 100) : null,
        },
      };
    });

    return res.json({
      success: true,
      globalStats: {
        totalQuestions: Number(globalRes.rows[0]?.total_questions || 0),
        taggedQuestions: Number(globalRes.rows[0]?.tagged_questions || 0),
      },
      nodes,
    });
  } catch (error: any) {
    console.error('[pg/taxonomy] error:', error);
    return res.status(500).json({ success: false, error: 'Could not load taxonomy.' });
  }
});

// 3. Paginated Questions + Smart Search (`pg_trgm`) + Deterministic Sorting + Serial Lookup (NEVER leaks correct_answer!)
router.get('/questions', async (req, res) => {
  if (!isPostgresEnabled()) {
    return res.status(503).json({ success: false, error: 'PostgreSQL DATABASE_URL is not configured.' });
  }
  try {
    const uid = await getOptionalUid(req);
    const nodeId = req.query.nodeId ? String(req.query.nodeId) : null;
    const examCategory = req.query.examCategory ? normalizeUnicodeText(req.query.examCategory).toUpperCase() : null;
    const examYear = req.query.examYear && req.query.examYear !== 'all' ? Number(req.query.examYear) : null;
    const difficulty = req.query.difficulty && req.query.difficulty !== 'all' ? String(req.query.difficulty).toLowerCase() : null;
    const status = String(req.query.status || 'all').toLowerCase(); // all | unread | read | favorite | wrong
    const search = normalizeUnicodeText(req.query.search || '').toLowerCase();
    const hasExplicitSort = Boolean(req.query.sort && String(req.query.sort).trim());
    const sort = normalizeQuestionSort(req.query.sort);
    const serials = req.query.serials ? parseSerialNumbers(String(req.query.serials)) : [];
    const page = Math.max(1, Number(req.query.page || 1));
    const maxPageSize = serials.length > 0 ? MAX_SERIAL_LOOKUP : 100;
    const pageSize = Math.min(maxPageSize, Math.max(1, Number(req.query.pageSize || (serials.length > 0 ? serials.length : 50))));
    const offset = (page - 1) * pageSize;

    const joins: string[] = [];
    const where: string[] = ['q.is_active = TRUE'];
    const params: any[] = [];
    let serialsParamIndex: number | null = null;

    if (nodeId) {
      params.push(nodeId);
      joins.push(`JOIN question_taxonomy_links qtl ON qtl.question_id = q.id AND qtl.node_id = $${params.length}`);
    }
    if (examCategory && examCategory !== 'ALL') {
      params.push(examCategory);
      joins.push(`JOIN question_exam_categories qec ON qec.question_id = q.id AND qec.category_code = $${params.length}`);
    }
    if (uid) {
      params.push(uid);
      joins.push(`LEFT JOIN user_question_progress uqp ON uqp.question_id = q.id AND uqp.user_id = $${params.length}`);
    }

    if (serials.length > 0) {
      params.push(serials);
      serialsParamIndex = params.length;
      where.push(`q.serial_no = ANY($${serialsParamIndex}::bigint[])`);
    }
    if (examYear && Number.isInteger(examYear)) {
      params.push(examYear);
      where.push(`q.exam_year = $${params.length}`);
    }
    if (difficulty && ['easy', 'medium', 'hard'].includes(difficulty)) {
      params.push(difficulty);
      where.push(`q.difficulty = $${params.length}`);
    }
    if (search) {
      const cleanedSerial = search.replace(/^#/, '');
      if (/^\d+$/.test(cleanedSerial) && Number.isSafeInteger(Number(cleanedSerial)) && Number(cleanedSerial) > 0) {
        params.push(Number(cleanedSerial));
        const serialIdx = params.length;
        params.push(`%${search}%`);
        const likeIdx = params.length;
        where.push(`(q.serial_no = $${serialIdx} OR q.search_text ILIKE $${likeIdx})`);
      } else {
        params.push(`%${search}%`);
        where.push(`q.search_text ILIKE $${params.length}`);
      }
    }
    if (uid) {
      if (status === 'read') where.push('uqp.is_read = TRUE');
      else if (status === 'unread') where.push('COALESCE(uqp.is_read, FALSE) = FALSE');
      else if (status === 'favorite') where.push('uqp.is_favorite = TRUE');
      else if (status === 'wrong') where.push('uqp.answered = TRUE AND uqp.is_correct = FALSE');
    }

    const fromClause = `FROM questions q ${joins.join(' ')} WHERE ${where.join(' AND ')}`;
    const pool = getPgPool();

    const countRes = await pool.query(`SELECT COUNT(DISTINCT q.id)::int AS total ${fromClause}`, params);
    const totalCount = Number(countRes.rows[0]?.total || 0);

    const dataParams = [...params, pageSize, offset];
    const selectUserCols = uid
      ? `, COALESCE(uqp.is_read, FALSE) AS is_read, COALESCE(uqp.is_favorite, FALSE) AS is_favorite, COALESCE(uqp.note_text, '') AS note_text`
      : `, FALSE AS is_read, FALSE AS is_favorite, '' AS note_text`;

    const orderBySql =
      serialsParamIndex !== null && !hasExplicitSort
        ? `array_position($${serialsParamIndex}::bigint[], q.serial_no) ASC`
        : getOrderBySql(sort);

    const rowsRes = await pool.query(
      `
      SELECT
        q.id, q.serial_no, q.external_uid, q.primary_node_id, q.question_text,
        q.option_a, q.option_b, q.option_c, q.option_d, q.option_e,
        q.source_citation, q.exam_name, q.exam_year, q.difficulty, q.tags, q.created_at
        ${selectUserCols}
      ${fromClause}
      ORDER BY ${orderBySql}
      LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}
      `,
      dataParams
    );

    const questions = rowsRes.rows.map(mapPublicQuestionRow);

    return res.json({
      success: true,
      questions,
      totalCount,
      page,
      pageSize,
      sort,
      totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
    });
  } catch (error: any) {
    console.error('[pg/questions] error:', error);
    return res.status(500).json({ success: false, error: 'Could not query questions.' });
  }
});

// 3b. Direct Single Question Lookup by Permanent Serial Number (e.g. /api/pg/questions/by-serial/5007)
router.get('/questions/by-serial/:serialNo', async (req, res) => {
  if (!isPostgresEnabled()) {
    return res.status(503).json({ success: false, error: 'PostgreSQL DATABASE_URL is not configured.' });
  }
  try {
    const raw = String(req.params.serialNo || '').trim().replace(/^#/, '');
    if (!/^\d+$/.test(raw) || Number(raw) <= 0) {
      return res.status(400).json({ success: false, error: 'Valid positive integer serialNo is required.' });
    }
    const serialNo = Number(raw);
    const uid = await getOptionalUid(req);
    const pool = getPgPool();

    const r = await pool.query(
      uid
        ? `
          SELECT
            q.id, q.serial_no, q.external_uid, q.primary_node_id, q.question_text,
            q.option_a, q.option_b, q.option_c, q.option_d, q.option_e,
            q.source_citation, q.exam_name, q.exam_year, q.difficulty, q.tags, q.created_at,
            COALESCE(uqp.is_read, FALSE) AS is_read,
            COALESCE(uqp.is_favorite, FALSE) AS is_favorite,
            COALESCE(uqp.note_text, '') AS note_text
          FROM questions q
          LEFT JOIN user_question_progress uqp ON uqp.question_id = q.id AND uqp.user_id = $2
          WHERE q.serial_no = $1 AND q.is_active = TRUE
          LIMIT 1
        `
        : `
          SELECT
            q.id, q.serial_no, q.external_uid, q.primary_node_id, q.question_text,
            q.option_a, q.option_b, q.option_c, q.option_d, q.option_e,
            q.source_citation, q.exam_name, q.exam_year, q.difficulty, q.tags, q.created_at,
            FALSE AS is_read, FALSE AS is_favorite, '' AS note_text
          FROM questions q
          WHERE q.serial_no = $1 AND q.is_active = TRUE
          LIMIT 1
        `,
      uid ? [serialNo, uid] : [serialNo]
    );

    if (r.rowCount === 0) {
      return res.status(404).json({ success: false, error: `Question #${serialNo} not found.` });
    }
    return res.json({ success: true, question: mapPublicQuestionRow(r.rows[0]) });
  } catch (error: any) {
    console.error('[pg/questions/by-serial] error:', error);
    return res.status(500).json({ success: false, error: 'Could not load question by serial number.' });
  }
});

// 3c. Batch Lookup by Permanent Serial Numbers (for Model Test Builder & Custom Sets — preserves requested order!)
router.post('/questions/by-serials', async (req, res) => {
  if (!isPostgresEnabled()) {
    return res.status(503).json({ success: false, error: 'PostgreSQL DATABASE_URL is not configured.' });
  }
  try {
    const serials = parseSerialNumbers(req.body?.serials);
    if (serials.length === 0) {
      return res.status(400).json({ success: false, error: 'Provide at least one valid positive integer serial number.' });
    }
    const preserveOrder = req.body?.preserveOrder !== false;
    const uid = await getOptionalUid(req);
    const pool = getPgPool();

    const orderClause = preserveOrder
      ? 'array_position($1::bigint[], q.serial_no) ASC'
      : 'q.serial_no ASC';

    const r = await pool.query(
      uid
        ? `
          SELECT
            q.id, q.serial_no, q.external_uid, q.primary_node_id, q.question_text,
            q.option_a, q.option_b, q.option_c, q.option_d, q.option_e,
            q.source_citation, q.exam_name, q.exam_year, q.difficulty, q.tags, q.created_at,
            COALESCE(uqp.is_read, FALSE) AS is_read,
            COALESCE(uqp.is_favorite, FALSE) AS is_favorite,
            COALESCE(uqp.note_text, '') AS note_text
          FROM questions q
          LEFT JOIN user_question_progress uqp ON uqp.question_id = q.id AND uqp.user_id = $2
          WHERE q.serial_no = ANY($1::bigint[]) AND q.is_active = TRUE
          ORDER BY ${orderClause}
        `
        : `
          SELECT
            q.id, q.serial_no, q.external_uid, q.primary_node_id, q.question_text,
            q.option_a, q.option_b, q.option_c, q.option_d, q.option_e,
            q.source_citation, q.exam_name, q.exam_year, q.difficulty, q.tags, q.created_at,
            FALSE AS is_read, FALSE AS is_favorite, '' AS note_text
          FROM questions q
          WHERE q.serial_no = ANY($1::bigint[]) AND q.is_active = TRUE
          ORDER BY ${orderClause}
        `,
      uid ? [serials, uid] : [serials]
    );

    const questions = r.rows.map(mapPublicQuestionRow);
    const foundSet = new Set(questions.map((q) => q.serialNo));
    const missingSerials = serials.filter((s) => !foundSet.has(s));

    return res.json({
      success: true,
      requestedCount: serials.length,
      foundCount: questions.length,
      missingSerials,
      questions,
    });
  } catch (error: any) {
    console.error('[pg/questions/by-serials] error:', error);
    return res.status(500).json({ success: false, error: 'Could not load questions by serial numbers.' });
  }
});

// 4. Mark Read (single or bulk 50-question "Mark all as read")
router.post('/mark-read', async (req, res) => {
  try {
    const user = await verifyFirebaseRequest(req);
    await ensureUserRow(user.uid, user.email);
    const rawIds: unknown[] = Array.isArray(req.body?.questionIds) ? req.body.questionIds : [];
    const ids = [...new Set(rawIds.map(String).filter((id) => UUID_RE.test(id)))].slice(0, 60);
    const isRead = req.body?.read !== false;
    if (ids.length === 0) return res.status(400).json({ success: false, error: 'Valid questionIds required.' });

    await getPgPool().query(
      `
      INSERT INTO user_question_progress (user_id, question_id, is_read, read_at, updated_at)
      SELECT $1, unnest($2::uuid[]), $3, CASE WHEN $3 THEN NOW() ELSE NULL END, NOW()
      ON CONFLICT (user_id, question_id) DO UPDATE SET
        is_read = EXCLUDED.is_read,
        read_at = COALESCE(EXCLUDED.read_at, user_question_progress.read_at),
        updated_at = NOW();
      `,
      [user.uid, ids, isRead]
    );
    return res.json({ success: true, count: ids.length, read: isRead });
  } catch (error: any) {
    return res.status(Number(error?.statusCode) || 500).json({ success: false, error: error?.message || 'Failed.' });
  }
});

// 5. Toggle Favorite
router.post('/favorite', async (req, res) => {
  try {
    const user = await verifyFirebaseRequest(req);
    await ensureUserRow(user.uid, user.email);
    const questionId = String(req.body?.questionId || '');
    if (!UUID_RE.test(questionId)) return res.status(400).json({ success: false, error: 'Valid questionId required.' });

    const r = await getPgPool().query(
      `
      INSERT INTO user_question_progress (user_id, question_id, is_favorite, updated_at)
      VALUES ($1, $2, TRUE, NOW())
      ON CONFLICT (user_id, question_id) DO UPDATE SET
        is_favorite = NOT user_question_progress.is_favorite,
        updated_at = NOW()
      RETURNING is_favorite;
      `,
      [user.uid, questionId]
    );
    return res.json({ success: true, isFavorite: Boolean(r.rows[0]?.is_favorite) });
  } catch (error: any) {
    return res.status(Number(error?.statusCode) || 500).json({ success: false, error: error?.message || 'Failed.' });
  }
});

// 6. Reveal Answer & Explanation (single or batch, with anti-cheat active-quiz lock!)
router.post('/reveal', async (req, res) => {
  try {
    const user = await verifyFirebaseRequest(req);
    const rawIds: unknown[] = Array.isArray(req.body?.questionIds)
      ? req.body.questionIds
      : req.body?.questionId
      ? [req.body.questionId]
      : [];
    const ids = [...new Set(rawIds.map(String).filter((id) => UUID_RE.test(id)))].slice(0, 60);
    if (ids.length === 0) return res.status(400).json({ success: false, error: 'Valid questionIds required.' });

    const pool = getPgPool();
    // Anti-cheat guard: block revealing questions inside an active in-progress quiz
    const lockedRes = await pool.query(
      `
      SELECT DISTINCT qaq.question_id
      FROM quiz_attempt_questions qaq
      JOIN quiz_attempts qa ON qa.id = qaq.attempt_id
      WHERE qa.user_id = $1 AND qa.status = 'in-progress' AND qaq.question_id = ANY($2::uuid[])
      `,
      [user.uid, ids]
    );
    const lockedSet = new Set(lockedRes.rows.map((r) => String(r.question_id)));
    const allowedIds = ids.filter((id) => !lockedSet.has(id));

    if (allowedIds.length === 0) {
      return res.status(409).json({ success: false, error: 'Review answers after submitting the active quiz.' });
    }

    const ansRes = await pool.query(
      `SELECT id, correct_answer, explanation, source_citation FROM questions WHERE id = ANY($1::uuid[]) AND is_active = TRUE`,
      [allowedIds]
    );
    const solutions: Record<string, { correctAnswer: string; explanation: string; source: string }> = {};
    for (const row of ansRes.rows) {
      solutions[String(row.id)] = {
        correctAnswer: String(row.correct_answer).trim(),
        explanation: row.explanation || '',
        source: row.source_citation || '',
      };
    }
    return res.json({ success: true, solutions, lockedCount: lockedSet.size });
  } catch (error: any) {
    return res.status(Number(error?.statusCode) || 500).json({ success: false, error: error?.message || 'Failed.' });
  }
});

// 7. Community Question Analytics (Pie Chart)
router.get('/analytics/:questionId', async (req, res) => {
  try {
    const questionId = String(req.params.questionId || '');
    if (!UUID_RE.test(questionId)) return res.status(400).json({ success: false, error: 'Valid questionId required.' });
    const r = await getPgPool().query('SELECT * FROM question_stats WHERE question_id = $1', [questionId]);
    const row = r.rows[0];
    return res.json({
      success: true,
      stats: {
        questionId,
        totalRespondents: Number(row?.total_respondents || 0),
        correctCount: Number(row?.correct_count || 0),
        wrongCount: Number(row?.wrong_count || 0),
        unansweredCount: Number(row?.unanswered_count || 0),
        optionCounts: {
          A: Number(row?.opt_a_count || 0),
          B: Number(row?.opt_b_count || 0),
          C: Number(row?.opt_c_count || 0),
          D: Number(row?.opt_d_count || 0),
          E: Number(row?.opt_e_count || 0),
        },
      },
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: 'Could not load question analytics.' });
  }
});

// 8. Personal Note & Report Error
router.post('/notes', async (req, res) => {
  try {
    const user = await verifyFirebaseRequest(req);
    await ensureUserRow(user.uid, user.email);
    const questionId = String(req.body?.questionId || '');
    const noteText = String(req.body?.noteText || '').trim().slice(0, 2000);
    if (!UUID_RE.test(questionId)) return res.status(400).json({ success: false, error: 'Valid questionId required.' });

    await getPgPool().query(
      `
      INSERT INTO user_question_progress (user_id, question_id, note_text, updated_at)
      VALUES ($1, $2, $3, NOW())
      ON CONFLICT (user_id, question_id) DO UPDATE SET note_text = EXCLUDED.note_text, updated_at = NOW();
      `,
      [user.uid, questionId, noteText]
    );
    return res.json({ success: true, noteText });
  } catch (error: any) {
    return res.status(Number(error?.statusCode) || 500).json({ success: false, error: error?.message || 'Failed.' });
  }
});

router.post('/report', async (req, res) => {
  try {
    const user = await verifyFirebaseRequest(req);
    await ensureUserRow(user.uid, user.email);
    const questionId = String(req.body?.questionId || '');
    const reason = String(req.body?.reason || 'other');
    const details = String(req.body?.details || '').trim().slice(0, 1500);
    if (!UUID_RE.test(questionId)) return res.status(400).json({ success: false, error: 'Valid questionId required.' });

    const r = await getPgPool().query(
      `INSERT INTO question_reports (question_id, user_id, reason, details) VALUES ($1, $2, $3, $4) RETURNING id`,
      [questionId, user.uid, reason, details]
    );
    return res.status(201).json({ success: true, reportId: r.rows[0].id });
  } catch (error: any) {
    return res.status(Number(error?.statusCode) || 500).json({ success: false, error: error?.message || 'Failed.' });
  }
});

// 9. Scoped Random Quiz Start (Native SQL sampling with Unread/Read/Favorite/Wrong support!)
router.post('/quiz/start', async (req, res) => {
  try {
    const user = await verifyFirebaseRequest(req);
    await ensureUserRow(user.uid, user.email);
    const body = req.body || {};
    const nodeId = body.nodeId ? String(body.nodeId) : null;
    const poolFilter = String(body.poolFilter || 'all').toLowerCase();
    const explicitSerials = body.serials ? parseSerialNumbers(body.serials, 200) : [];
    const count = Math.min(200, Math.max(1, Number(body.questionCount || (explicitSerials.length > 0 ? explicitSerials.length : 20))));
    const durationMinutes = Math.min(180, Math.max(0, Number(body.durationMinutes ?? 10)));
    const negativeMarking = [0, 0.25, 0.5].includes(Number(body.negativeMarking)) ? Number(body.negativeMarking) : 0.5;
    const lockOnSelect = body.lockOnSelect !== false;
    const layoutMode = body.layoutMode === 'single' ? 'single' : 'scrollable';
    const title = String(body.title || 'Random Quiz').slice(0, 200);

    const joins: string[] = [];
    const where: string[] = ['q.is_active = TRUE'];
    const params: any[] = [user.uid];

    if (explicitSerials.length === 0 && nodeId) {
      params.push(nodeId);
      joins.push(`JOIN question_taxonomy_links qtl ON qtl.question_id = q.id AND qtl.node_id = $${params.length}`);
    }
    joins.push(`LEFT JOIN user_question_progress uqp ON uqp.question_id = q.id AND uqp.user_id = $1`);

    if (explicitSerials.length > 0) {
      params.push(explicitSerials);
      where.push(`q.serial_no = ANY($${params.length}::bigint[])`);
    } else {
      if (poolFilter === 'read') where.push('uqp.is_read = TRUE');
      else if (poolFilter === 'unread') where.push('COALESCE(uqp.is_read, FALSE) = FALSE');
      else if (poolFilter === 'favorite') where.push('uqp.is_favorite = TRUE');
      else if (poolFilter === 'wrong') where.push('uqp.answered = TRUE AND uqp.is_correct = FALSE');
    }

    const seed = Math.random();
    if (explicitSerials.length === 0) {
      params.push(seed, count);
    }

    const result = await withPgTransaction(async (client) => {
      const sampled = await client.query(
        explicitSerials.length > 0
          ? `
            SELECT q.id, q.serial_no, q.question_text, q.option_a, q.option_b, q.option_c, q.option_d, q.option_e,
              q.difficulty, q.exam_name, q.exam_year, q.source_citation
            FROM questions q
            ${joins.join(' ')}
            WHERE ${where.join(' AND ')}
            ORDER BY array_position($${params.length}::bigint[], q.serial_no) ASC
          `
          : `
            SELECT DISTINCT q.id, q.serial_no, q.question_text, q.option_a, q.option_b, q.option_c, q.option_d, q.option_e,
              q.difficulty, q.exam_name, q.exam_year, q.source_citation, q.random_key
            FROM questions q
            ${joins.join(' ')}
            WHERE ${where.join(' AND ')}
            ORDER BY (q.random_key >= $${params.length - 1}) DESC, q.random_key ASC
            LIMIT $${params.length}
          `,
        params
      );

      if (sampled.rows.length === 0) {
        throw Object.assign(new Error('No questions available for the selected topic and filter.'), { statusCode: 404 });
      }

      const attemptRes = await client.query(
        `
        INSERT INTO quiz_attempts (
          user_id, title, node_id, pool_filter, total_questions,
          negative_marking, duration_seconds, lock_on_select, layout_mode
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING *;
        `,
        [
          user.uid,
          title,
          nodeId,
          poolFilter,
          sampled.rows.length,
          negativeMarking,
          durationMinutes * 60,
          lockOnSelect,
          layoutMode,
        ]
      );
      const attempt = attemptRes.rows[0];

      for (let idx = 0; idx < sampled.rows.length; idx++) {
        await client.query(
          `INSERT INTO quiz_attempt_questions (attempt_id, question_id, question_order) VALUES ($1, $2, $3)`,
          [attempt.id, sampled.rows[idx].id, idx]
        );
      }

      return {
        attempt,
        questions: sampled.rows.map((r, order) => ({
          id: r.id,
          serialNo: Number(r.serial_no),
          order,
          question: r.question_text,
          options: {
            A: r.option_a,
            B: r.option_b,
            C: r.option_c,
            D: r.option_d,
            ...(r.option_e ? { E: r.option_e } : {}),
          },
          difficulty: r.difficulty,
          examName: r.exam_name,
          examYear: r.exam_year,
          source: r.source_citation,
        })),
      };
    });

    return res.status(201).json({ success: true, ...result });
  } catch (error: any) {
    return res.status(Number(error?.statusCode) || 500).json({ success: false, error: error?.message || 'Could not start quiz.' });
  }
});

// 10. Server-Authoritative Quiz Submit (Grades in SQL + updates user progress + community question_stats!)
router.post('/quiz/submit', async (req, res) => {
  try {
    const user = await verifyFirebaseRequest(req);
    const attemptId = String(req.body?.attemptId || '');
    const submittedAnswers = (req.body?.answers || {}) as Record<string, { selectedAnswer?: string | null; timeSpentSeconds?: number }>;
    if (!UUID_RE.test(attemptId)) return res.status(400).json({ success: false, error: 'Valid attemptId required.' });

    const payload = await withPgTransaction(async (client) => {
      const attRes = await client.query(
        `SELECT * FROM quiz_attempts WHERE id = $1 AND user_id = $2 FOR UPDATE`,
        [attemptId, user.uid]
      );
      if (attRes.rowCount === 0) throw Object.assign(new Error('Quiz attempt not found.'), { statusCode: 404 });
      const attempt = attRes.rows[0];

      const qRes = await client.query(
        `
        SELECT qaq.question_id, qaq.question_order, q.question_text,
          q.option_a, q.option_b, q.option_c, q.option_d, q.option_e,
          q.correct_answer, q.explanation, q.source_citation
        FROM quiz_attempt_questions qaq
        JOIN questions q ON q.id = qaq.question_id
        WHERE qaq.attempt_id = $1
        ORDER BY qaq.question_order ASC
        `,
        [attemptId]
      );

      if (attempt.status !== 'in-progress') {
        return { attempt, questions: qRes.rows, isIdempotent: true };
      }

      let correctCount = 0;
      let wrongCount = 0;
      let skippedCount = 0;
      const neg = Number(attempt.negative_marking || 0);

      for (const row of qRes.rows) {
        const qid = String(row.question_id);
        const rawSel = submittedAnswers[qid]?.selectedAnswer;
        const selected = rawSel && ['A', 'B', 'C', 'D', 'E'].includes(String(rawSel).toUpperCase())
          ? String(rawSel).toUpperCase()
          : null;
        const trueAns = String(row.correct_answer).trim().toUpperCase();
        const isCorrect = selected !== null && selected === trueAns;

        if (!selected) skippedCount += 1;
        else if (isCorrect) correctCount += 1;
        else wrongCount += 1;

        await client.query(
          `UPDATE quiz_attempt_questions SET selected_answer = $1, is_correct = $2, time_spent_seconds = $3 WHERE attempt_id = $4 AND question_id = $5`,
          [selected, selected ? isCorrect : null, Math.max(0, Number(submittedAnswers[qid]?.timeSpentSeconds || 0)), attemptId, qid]
        );

        await client.query(
          `
          INSERT INTO user_question_progress (user_id, question_id, is_read, answered, last_selected_answer, is_correct, wrong_count, read_at, answered_at, updated_at)
          VALUES ($1, $2, TRUE, $3, $4, $5, CASE WHEN $3 AND NOT $5 THEN 1 ELSE 0 END, NOW(), CASE WHEN $3 THEN NOW() ELSE NULL END, NOW())
          ON CONFLICT (user_id, question_id) DO UPDATE SET
            is_read = TRUE,
            answered = user_question_progress.answered OR EXCLUDED.answered,
            last_selected_answer = COALESCE(EXCLUDED.last_selected_answer, user_question_progress.last_selected_answer),
            is_correct = COALESCE(EXCLUDED.is_correct, user_question_progress.is_correct),
            wrong_count = user_question_progress.wrong_count + (CASE WHEN EXCLUDED.answered AND NOT EXCLUDED.is_correct THEN 1 ELSE 0 END),
            answered_at = COALESCE(EXCLUDED.answered_at, user_question_progress.answered_at),
            updated_at = NOW();
          `,
          [user.uid, qid, selected !== null, selected, isCorrect]
        );

        // Update community question_stats
        await client.query(
          `
          INSERT INTO question_stats (
            question_id, total_respondents, correct_count, wrong_count, unanswered_count,
            opt_a_count, opt_b_count, opt_c_count, opt_d_count, opt_e_count, updated_at
          )
          VALUES (
            $1, 1,
            CASE WHEN $2 THEN 1 ELSE 0 END,
            CASE WHEN $3 THEN 1 ELSE 0 END,
            CASE WHEN $4 THEN 1 ELSE 0 END,
            CASE WHEN $5 = 'A' THEN 1 ELSE 0 END,
            CASE WHEN $5 = 'B' THEN 1 ELSE 0 END,
            CASE WHEN $5 = 'C' THEN 1 ELSE 0 END,
            CASE WHEN $5 = 'D' THEN 1 ELSE 0 END,
            CASE WHEN $5 = 'E' THEN 1 ELSE 0 END,
            NOW()
          )
          ON CONFLICT (question_id) DO UPDATE SET
            total_respondents = question_stats.total_respondents + 1,
            correct_count = question_stats.correct_count + EXCLUDED.correct_count,
            wrong_count = question_stats.wrong_count + EXCLUDED.wrong_count,
            unanswered_count = question_stats.unanswered_count + EXCLUDED.unanswered_count,
            opt_a_count = question_stats.opt_a_count + EXCLUDED.opt_a_count,
            opt_b_count = question_stats.opt_b_count + EXCLUDED.opt_b_count,
            opt_c_count = question_stats.opt_c_count + EXCLUDED.opt_c_count,
            opt_d_count = question_stats.opt_d_count + EXCLUDED.opt_d_count,
            opt_e_count = question_stats.opt_e_count + EXCLUDED.opt_e_count,
            updated_at = NOW();
          `,
          [qid, isCorrect, selected !== null && !isCorrect, selected === null, selected]
        );
      }

      const total = qRes.rows.length || 1;
      const score = Math.max(0, Number((correctCount - wrongCount * neg).toFixed(2)));
      const percentage = Math.round((correctCount / total) * 100);
      const elapsedSec = Math.max(
        0,
        Math.floor((Date.now() - new Date(attempt.started_at).getTime()) / 1000)
      );

      const updatedAtt = await client.query(
        `
        UPDATE quiz_attempts SET
          answered_count = $1, correct_answers = $2, wrong_answers = $3, skipped_answers = $4,
          score = $5, percentage = $6, time_taken_seconds = $7, status = 'completed', completed_at = NOW()
        WHERE id = $8
        RETURNING *;
        `,
        [correctCount + wrongCount, correctCount, wrongCount, skippedCount, score, percentage, elapsedSec, attemptId]
      );

      return { attempt: updatedAtt.rows[0], questions: qRes.rows, isIdempotent: false };
    });

    return res.json({ success: true, ...payload });
  } catch (error: any) {
    return res.status(Number(error?.statusCode) || 500).json({ success: false, error: error?.message || 'Could not submit quiz.' });
  }
});

// 11. Unified My Section Summary & Weak Topics Radar
router.get('/my-section', async (req, res) => {
  try {
    const user = await verifyFirebaseRequest(req);
    const pool = getPgPool();

    const [summaryRes, weakRes] = await Promise.all([
      pool.query(
        `
        SELECT
          COUNT(*)::int AS total_quizzes,
          COALESCE(SUM(answered_count), 0)::int AS total_attempted,
          COALESCE(SUM(correct_answers), 0)::int AS total_correct,
          COALESCE(SUM(wrong_answers), 0)::int AS total_wrong,
          COALESCE(SUM(time_taken_seconds), 0)::int AS total_seconds
        FROM quiz_attempts
        WHERE user_id = $1 AND status IN ('completed', 'timed-out')
        `,
        [user.uid]
      ),
      pool.query(
        `
        SELECT
          n.id AS node_id, n.name AS node_name,
          COUNT(*)::int AS attempted,
          COUNT(*) FILTER (WHERE uqp.is_correct = TRUE)::int AS correct,
          ROUND(100.0 * COUNT(*) FILTER (WHERE uqp.is_correct = TRUE) / GREATEST(COUNT(*), 1))::int AS accuracy
        FROM user_question_progress uqp
        JOIN question_taxonomy_links qtl ON qtl.question_id = uqp.question_id AND qtl.is_direct = TRUE
        JOIN taxonomy_nodes n ON n.id = qtl.node_id
        WHERE uqp.user_id = $1 AND uqp.answered = TRUE
        GROUP BY n.id, n.name
        HAVING COUNT(*) >= 3 AND (100.0 * COUNT(*) FILTER (WHERE uqp.is_correct = TRUE) / COUNT(*)) < 60
        ORDER BY accuracy ASC, attempted DESC
        LIMIT 8
        `,
        [user.uid]
      ),
    ]);

    return res.json({
      success: true,
      summary: summaryRes.rows[0],
      weakTopics: weakRes.rows,
    });
  } catch (error: any) {
    return res.status(Number(error?.statusCode) || 500).json({ success: false, error: error?.message || 'Failed.' });
  }
});

export default router;
