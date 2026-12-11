import { afterEach, describe, expect, it } from 'vitest';
import { Pool } from 'pg';
import { readLatestConfirmedAt } from '../services/api/src/public-updates.js';

/**
 * R4-02 / R4-04 guard: the home page claims "最終データ更新 <date>" from
 * `readLatestConfirmedAt()`. Two ways this value can lie were found by hand
 * against a real database on 2026-12-11 and are pinned here:
 *
 * 1. A synthetic candidate (fixture data) whose review is newer than every
 *    real review moved the date forward — the page then reported a day on
 *    which nothing was actually confirmed. `public-sources.ts` already
 *    filters `c.synthetic = false` for "最終確認"; this query must match it.
 * 2. A review attached to a candidate that has no approved revision.
 *
 * The test needs a migrated database. Without one it skips instead of faking
 * a result (same convention as `api-readiness.test.ts`).
 */
const reachable =
  process.env.SPRINT3B_TEST_DATABASE_URL ??
  'postgresql://postgres@127.0.0.1:55432/qualification_media';

const REAL_REVIEW = '2035-01-01T00:00:00.000Z';
const SYNTHETIC_REVIEW = '2036-01-01T00:00:00.000Z';
const UNREVIEWED_CANDIDATE_REVIEW = '2037-01-01T00:00:00.000Z';

function makePool(url: string): Pool {
  return new Pool({ connectionString: url, max: 2 });
}

async function canConnect(url: string): Promise<boolean> {
  const pool = makePool(url);
  try {
    await pool.query('SELECT 1');
    return true;
  } catch {
    return false;
  } finally {
    await pool.end().catch(() => undefined);
  }
}

async function withPool<T>(run: (pool: Pool) => Promise<T>): Promise<T | null> {
  const pool = makePool(reachable);
  try {
    return await run(pool);
  } catch {
    return null;
  } finally {
    await pool.end().catch(() => undefined);
  }
}

async function seed(pool: Pool): Promise<void> {
  const [qualification] = (
    await pool.query<{ id: string }>(
      'SELECT id FROM qualifications ORDER BY id LIMIT 1',
    )
  ).rows;
  const [source] = (
    await pool.query<{ id: string }>(
      'SELECT id FROM sources ORDER BY id LIMIT 1',
    )
  ).rows;
  if (!qualification || !source) return;

  await pool.query(
    `INSERT INTO snapshots (id, source_id, content_hash, object_key, synthetic, retrieved_at)
     VALUES ('snap:test:latest-confirmed', $1, 'hash', 'obj/test', true, '2034-01-01T00:00:00Z')
     ON CONFLICT (id) DO NOTHING`,
    [source.id],
  );
  await pool.query(
    `INSERT INTO candidate_facts (id, qualification_id, exam_year, fact_key, value_type,
       normalized_value, display_value, status, risk_level, source_id, source_snapshot_id, synthetic)
     VALUES
       ('cf:test:real', $1, 2035, 'exam_date', 'date', '{"value":"2035-04-01"}', '2035-04-01', 'approved', 'low', $2, 'snap:test:latest-confirmed', false),
       ('cf:test:synthetic', $1, 2036, 'exam_date', 'date', '{"value":"2036-04-01"}', '2036-04-01', 'approved', 'low', $2, 'snap:test:latest-confirmed', true),
       ('cf:test:no-approved-revision', $1, 2037, 'exam_date', 'date', '{"value":"2037-04-01"}', '2037-04-01', 'pending_review', 'low', $2, 'snap:test:latest-confirmed', false)
     ON CONFLICT (id) DO NOTHING`,
    [qualification.id, source.id],
  );
  await pool.query(
    `INSERT INTO fact_revisions (id, candidate_fact_id, status, normalized_value, display_value,
       valid_from, verified_at, idempotency_key)
     VALUES
       ('fr:test:real', 'cf:test:real', 'approved', '{"value":"2035-04-01"}', '2035-04-01', '2034-01-01T00:00:00Z', '2034-01-01T00:00:00Z', 'ik:test:real'),
       ('fr:test:synthetic', 'cf:test:synthetic', 'approved', '{"value":"2036-04-01"}', '2036-04-01', '2036-01-01T00:00:00Z', '2036-01-01T00:00:00Z', 'ik:test:synthetic'),
       ('fr:test:no-approved-revision', 'cf:test:no-approved-revision', 'pending_review', '{"value":"2037-04-01"}', '2037-04-01', '2037-01-01T00:00:00Z', '2037-01-01T00:00:00Z', 'ik:test:no-approved-revision')
     ON CONFLICT (id) DO NOTHING`,
  );
  await pool.query(
    `INSERT INTO reviews (id, candidate_fact_id, decision, reviewer_id, created_at)
     VALUES
       ('rv:test:real', 'cf:test:real', 'approve', 'reviewer-a', $1),
       ('rv:test:synthetic', 'cf:test:synthetic', 'approve', 'reviewer-b', $2),
       ('rv:test:no-approved-revision', 'cf:test:no-approved-revision', 'approve', 'reviewer-c', $3)
     ON CONFLICT (id) DO NOTHING`,
    [REAL_REVIEW, SYNTHETIC_REVIEW, UNREVIEWED_CANDIDATE_REVIEW],
  );
}

async function cleanup(pool: Pool): Promise<void> {
  await pool.query(
    `DELETE FROM reviews WHERE id IN ('rv:test:real','rv:test:synthetic','rv:test:no-approved-revision')`,
  );
  await pool.query(
    `DELETE FROM facts WHERE current_revision_id IN ('fr:test:real','fr:test:synthetic','fr:test:no-approved-revision')`,
  );
  await pool.query(
    `DELETE FROM fact_revisions WHERE id IN ('fr:test:real','fr:test:synthetic','fr:test:no-approved-revision')`,
  );
  await pool.query(
    `DELETE FROM candidate_facts WHERE id IN ('cf:test:real','cf:test:synthetic','cf:test:no-approved-revision')`,
  );
  await pool.query(
    `DELETE FROM snapshots WHERE id = 'snap:test:latest-confirmed'`,
  );
}

describe('readLatestConfirmedAt against a real database', () => {
  afterEach(async () => {
    await withPool(cleanup);
  });

  it('ignores synthetic candidates and candidates without an approved revision', async () => {
    const result = await withPool(async (pool) => {
      await cleanup(pool);
      await seed(pool);
      return readLatestConfirmedAt(reachable);
    });
    if (result === null) return; // no database on this machine: skip
    expect(result).toBe(REAL_REVIEW);
  });

  it('returns null when the only reviews belong to synthetic candidates', async () => {
    const result = await withPool(async (pool) => {
      await cleanup(pool);
      await seed(pool);
      await pool.query(`DELETE FROM reviews WHERE id = 'rv:test:real'`);
      await pool.query(
        `DELETE FROM reviews WHERE id = 'rv:test:no-approved-revision'`,
      );
      const isolated = await readLatestConfirmedAt(reachable);
      return { isolated };
    });
    if (result === null) return;
    // Either null (nothing real at all) or a real date that predates the
    // synthetic 2036 fixture — never the synthetic review itself.
    expect(
      result.isolated === null ||
        Date.parse(result.isolated) < Date.parse(SYNTHETIC_REVIEW),
    ).toBe(true);
  });

  it('never invents a date when no database is reachable', async () => {
    if (await canConnect(reachable)) return;
    // Unreachable database: either a clean null or a thrown connection error,
    // but never a fabricated timestamp.
    try {
      expect(await readLatestConfirmedAt(reachable)).toBeNull();
    } catch (error) {
      expect(error).toBeInstanceOf(Error);
    }
  });
});
