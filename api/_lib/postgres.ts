import crypto from 'node:crypto';
import { Pool, type PoolClient } from 'pg';

let pool: Pool | null = null;

export function isPostgresEnabled(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0);
}

export function getPgPool(): Pool {
  if (!isPostgresEnabled()) {
    throw Object.assign(
      new Error('DATABASE_URL is not configured. Set DATABASE_URL to connect PostgreSQL.'),
      { statusCode: 503 }
    );
  }
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: Number(process.env.PG_POOL_MAX || 20),
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
      ssl: process.env.PG_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
    });
  }
  return pool;
}

export async function withPgTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await getPgPool().connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

export async function pingPostgres(): Promise<{ ok: boolean; serverTime?: string; error?: string }> {
  if (!isPostgresEnabled()) {
    return { ok: false, error: 'DATABASE_URL not configured' };
  }
  try {
    const res = await getPgPool().query('SELECT NOW()::text AS now');
    return { ok: true, serverTime: res.rows[0]?.now };
  } catch (error: any) {
    return { ok: false, error: error?.message || 'PostgreSQL connection failed' };
  }
}

export async function closePgPool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

export function normalizeUnicodeText(value: unknown): string {
  return String(value ?? '')
    .normalize('NFKC')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildQuestionSearchText(input: {
  question: string;
  options: { A: string; B: string; C: string; D: string; E?: string };
  examName?: string;
  sourceCitation?: string;
  tags?: string[];
}): string {
  return normalizeUnicodeText(
    [
      input.question,
      input.options.A,
      input.options.B,
      input.options.C,
      input.options.D,
      input.options.E || '',
      input.examName || '',
      input.sourceCitation || '',
      ...(input.tags || []),
    ]
      .filter(Boolean)
      .join(' ')
  ).toLowerCase();
}

export function computeQuestionDuplicateHash(
  question: string,
  options: { A: string; B: string; C: string; D: string; E?: string }
): string {
  const canonical = [
    normalizeUnicodeText(question).toLowerCase(),
    normalizeUnicodeText(options.A).toLowerCase(),
    normalizeUnicodeText(options.B).toLowerCase(),
    normalizeUnicodeText(options.C).toLowerCase(),
    normalizeUnicodeText(options.D).toLowerCase(),
    normalizeUnicodeText(options.E || '').toLowerCase(),
  ].join('|');
  return crypto.createHash('sha256').update(canonical, 'utf8').digest('hex');
}
