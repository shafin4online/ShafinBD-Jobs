-- ShafinBD Jobs — PostgreSQL Migration 002: Permanent Question Serial Number (`serial_no`) & Deterministic Sorting
-- Assigns every existing question a permanent, contiguous integer serial number (1, 2, 3, ...)
-- in deterministic chronological order without modifying existing UUIDs or foreign keys,
-- and auto-assigns sequential serial numbers to all future questions for direct Model Test lookup.

-- 1. Add nullable serial_no column first for deterministic backfill
ALTER TABLE questions
  ADD COLUMN IF NOT EXISTS serial_no BIGINT;

-- 2. Create sequence owned by questions.serial_no
CREATE SEQUENCE IF NOT EXISTS questions_serial_no_seq AS BIGINT START WITH 1 INCREMENT BY 1 NO MINVALUE NO MAXVALUE CACHE 1;
ALTER SEQUENCE questions_serial_no_seq OWNED BY questions.serial_no;

-- 3. Deterministic backfill for any existing rows without serial_no
WITH max_existing AS (
  SELECT COALESCE(MAX(serial_no), 0) AS base_val FROM questions
),
ordered AS (
  SELECT
    q.id,
    (SELECT base_val FROM max_existing) + ROW_NUMBER() OVER (
      ORDER BY q.created_at ASC, q.external_uid ASC NULLS LAST, q.id ASC
    ) AS assigned_serial
  FROM questions q
  WHERE q.serial_no IS NULL
)
UPDATE questions q
SET serial_no = ordered.assigned_serial
FROM ordered
WHERE q.id = ordered.id;

-- 4. Sync sequence to the current maximum serial_no (or 1 unused if table is empty)
SELECT setval(
  'questions_serial_no_seq',
  GREATEST(COALESCE((SELECT MAX(serial_no) FROM questions), 0), 1),
  EXISTS (SELECT 1 FROM questions)
);

-- 5. Enforce default, NOT NULL, uniqueness, and high-speed sorting indexes
ALTER TABLE questions
  ALTER COLUMN serial_no SET DEFAULT nextval('questions_serial_no_seq'),
  ALTER COLUMN serial_no SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_questions_serial_no ON questions (serial_no);
CREATE INDEX IF NOT EXISTS idx_questions_active_serial_desc ON questions (is_active, serial_no DESC);
CREATE INDEX IF NOT EXISTS idx_questions_active_serial_asc ON questions (is_active, serial_no ASC);
