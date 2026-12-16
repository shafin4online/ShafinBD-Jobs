-- ShafinBD Jobs — PostgreSQL Master Schema (Migration 001)
-- Designed for 1,000,000+ MCQ questions, recursive multi-level Topic Guru taxonomy,
-- Bangla/English Smart Search (pg_trgm), Firebase Auth UID identity, OMR Random Quiz,
-- and community Question Analytics.

CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Schema migration ledger
CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Users (Identity anchored strictly to Firebase Authentication UID — no Firestore needed)
CREATE TABLE IF NOT EXISTS users (
  firebase_uid TEXT PRIMARY KEY,
  email TEXT,
  full_name TEXT,
  phone TEXT,
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'editor', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Unified Recursive Taxonomy Tree (Subjects -> Branches -> Topics -> Subtopics)
CREATE TABLE IF NOT EXISTS taxonomy_nodes (
  id TEXT PRIMARY KEY,
  parent_id TEXT REFERENCES taxonomy_nodes(id) ON DELETE CASCADE,
  ancestor_ids TEXT[] NOT NULL DEFAULT '{}',
  depth SMALLINT NOT NULL DEFAULT 0,
  track_group TEXT NOT NULL DEFAULT 'core-subject' CHECK (track_group IN ('core-subject', 'exam-track')),
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  direct_child_count INTEGER NOT NULL DEFAULT 0,
  total_descendant_count INTEGER NOT NULL DEFAULT 0,
  question_count INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_taxonomy_parent_sort ON taxonomy_nodes (parent_id, sort_order) WHERE is_active = TRUE;
CREATE INDEX IF NOT EXISTS idx_taxonomy_slug ON taxonomy_nodes (slug);
CREATE INDEX IF NOT EXISTS idx_taxonomy_ancestors_gin ON taxonomy_nodes USING GIN (ancestor_ids);

-- 4. Master Questions Table
-- Note: `correct_answer` and `explanation` live in DB but are NEVER returned by public list/quiz-start endpoints.
CREATE TABLE IF NOT EXISTS questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  external_uid TEXT UNIQUE,
  primary_node_id TEXT REFERENCES taxonomy_nodes(id) ON DELETE SET NULL,
  question_text TEXT NOT NULL,
  option_a TEXT NOT NULL,
  option_b TEXT NOT NULL,
  option_c TEXT NOT NULL,
  option_d TEXT NOT NULL,
  option_e TEXT,
  correct_answer CHAR(1) NOT NULL CHECK (correct_answer IN ('A', 'B', 'C', 'D', 'E')),
  explanation TEXT NOT NULL DEFAULT '',
  source_citation TEXT NOT NULL DEFAULT '',
  exam_name TEXT NOT NULL DEFAULT '',
  exam_year SMALLINT,
  difficulty TEXT NOT NULL DEFAULT 'medium' CHECK (difficulty IN ('easy', 'medium', 'hard')),
  tags TEXT[] NOT NULL DEFAULT '{}',
  search_text TEXT NOT NULL DEFAULT '',
  random_key DOUBLE PRECISION NOT NULL DEFAULT random(),
  duplicate_hash TEXT NOT NULL UNIQUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_questions_active_created ON questions (is_active, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_questions_active_random ON questions (is_active, random_key ASC);
CREATE INDEX IF NOT EXISTS idx_questions_exam_year ON questions (exam_year DESC) WHERE is_active = TRUE;
CREATE INDEX IF NOT EXISTS idx_questions_difficulty ON questions (difficulty) WHERE is_active = TRUE;
CREATE INDEX IF NOT EXISTS idx_questions_primary_node ON questions (primary_node_id) WHERE is_active = TRUE;
CREATE INDEX IF NOT EXISTS idx_questions_search_trgm ON questions USING GIN (search_text gin_trgm_ops);

-- 5. Many-to-Many Taxonomy Links (Allows 1 public exam question under BCS + Bank + Primary + all ancestor nodes!)
CREATE TABLE IF NOT EXISTS question_taxonomy_links (
  question_id UUID NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  node_id TEXT NOT NULL REFERENCES taxonomy_nodes(id) ON DELETE CASCADE,
  is_direct BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (question_id, node_id)
);

CREATE INDEX IF NOT EXISTS idx_qtl_node_question ON question_taxonomy_links (node_id, question_id);

-- 6. Many-to-Many Exam Categories (11 standard categories: BCS, BANK, NTRCA, PRIMARY, BJS, BAR, etc.)
CREATE TABLE IF NOT EXISTS question_exam_categories (
  question_id UUID NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  category_code TEXT NOT NULL,
  PRIMARY KEY (question_id, category_code)
);

CREATE INDEX IF NOT EXISTS idx_qec_category ON question_exam_categories (category_code, question_id);

-- 7. Per-User Question Progress, Read Checkbox, Favorites & Personal Notes
CREATE TABLE IF NOT EXISTS user_question_progress (
  user_id TEXT NOT NULL,
  question_id UUID NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
  answered BOOLEAN NOT NULL DEFAULT FALSE,
  last_selected_answer CHAR(1) CHECK (last_selected_answer IN ('A', 'B', 'C', 'D', 'E')),
  is_correct BOOLEAN,
  wrong_count INTEGER NOT NULL DEFAULT 0,
  note_text TEXT NOT NULL DEFAULT '',
  read_at TIMESTAMPTZ,
  answered_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, question_id)
);

CREATE INDEX IF NOT EXISTS idx_uqp_user_read ON user_question_progress (user_id, is_read) WHERE is_read = TRUE;
CREATE INDEX IF NOT EXISTS idx_uqp_user_fav ON user_question_progress (user_id, is_favorite) WHERE is_favorite = TRUE;
CREATE INDEX IF NOT EXISTS idx_uqp_user_wrong ON user_question_progress (user_id, is_correct) WHERE answered = TRUE AND is_correct = FALSE;

-- 8. Community Question Analytics (Pie Chart + Option Distribution)
CREATE TABLE IF NOT EXISTS question_stats (
  question_id UUID PRIMARY KEY REFERENCES questions(id) ON DELETE CASCADE,
  total_respondents INTEGER NOT NULL DEFAULT 0,
  correct_count INTEGER NOT NULL DEFAULT 0,
  wrong_count INTEGER NOT NULL DEFAULT 0,
  unanswered_count INTEGER NOT NULL DEFAULT 0,
  opt_a_count INTEGER NOT NULL DEFAULT 0,
  opt_b_count INTEGER NOT NULL DEFAULT 0,
  opt_c_count INTEGER NOT NULL DEFAULT 0,
  opt_d_count INTEGER NOT NULL DEFAULT 0,
  opt_e_count INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Quiz Attempts & Server-Authoritative Snapshots
CREATE TABLE IF NOT EXISTS quiz_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  node_id TEXT REFERENCES taxonomy_nodes(id) ON DELETE SET NULL,
  pool_filter TEXT NOT NULL DEFAULT 'all',
  total_questions INTEGER NOT NULL,
  answered_count INTEGER NOT NULL DEFAULT 0,
  correct_answers INTEGER NOT NULL DEFAULT 0,
  wrong_answers INTEGER NOT NULL DEFAULT 0,
  skipped_answers INTEGER NOT NULL DEFAULT 0,
  score NUMERIC(8,2) NOT NULL DEFAULT 0,
  percentage SMALLINT NOT NULL DEFAULT 0,
  negative_marking NUMERIC(4,2) NOT NULL DEFAULT 0.50,
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  time_taken_seconds INTEGER NOT NULL DEFAULT 0,
  lock_on_select BOOLEAN NOT NULL DEFAULT TRUE,
  layout_mode TEXT NOT NULL DEFAULT 'scrollable',
  status TEXT NOT NULL DEFAULT 'in-progress' CHECK (status IN ('in-progress', 'completed', 'abandoned', 'timed-out')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_quiz_attempts_user_started ON quiz_attempts (user_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_user_status ON quiz_attempts (user_id, status);

CREATE TABLE IF NOT EXISTS quiz_attempt_questions (
  attempt_id UUID NOT NULL REFERENCES quiz_attempts(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  question_order INTEGER NOT NULL,
  selected_answer CHAR(1) CHECK (selected_answer IN ('A', 'B', 'C', 'D', 'E')),
  is_correct BOOLEAN,
  time_spent_seconds INTEGER NOT NULL DEFAULT 0,
  is_marked BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (attempt_id, question_id)
);

CREATE INDEX IF NOT EXISTS idx_qaq_attempt_order ON quiz_attempt_questions (attempt_id, question_order ASC);

-- 10. Question Error Reports (Admin QA Queue)
CREATE TABLE IF NOT EXISTS question_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id UUID NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  reason TEXT NOT NULL CHECK (reason IN ('wrong_answer', 'typo', 'wrong_topic', 'missing_explanation', 'duplicate', 'other')),
  details TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_reports_status ON question_reports (status, created_at DESC);

-- 11. Bulk Import Audit Log (JSONL / CSV / Excel pipelines)
CREATE TABLE IF NOT EXISTS import_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_name TEXT NOT NULL,
  imported_by TEXT NOT NULL DEFAULT 'cli',
  total_rows INTEGER NOT NULL DEFAULT 0,
  inserted_rows INTEGER NOT NULL DEFAULT 0,
  updated_rows INTEGER NOT NULL DEFAULT 0,
  duplicate_rows INTEGER NOT NULL DEFAULT 0,
  invalid_rows INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'completed',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
