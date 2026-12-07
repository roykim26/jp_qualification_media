import { Pool } from 'pg';
import type { PublicSourceRow } from '../../../packages/schema/src/sources.js';
import {
  launchQualificationIdentities,
  launchQualificationSlugs,
} from '../../../packages/schema/src/qualification-manifest.js';
import { resolveDatabaseUrl } from './database-config.js';

let pool: Pool | undefined;

function databasePool(databaseUrl: string): Pool {
  pool ??= new Pool({
    connectionString: databaseUrl,
    connectionTimeoutMillis: 5000,
  });
  return pool;
}

type AggregateRow = {
  qualification_slug: string;
  institution_name: string | null;
  official_url: string | null;
  reference_date: Date | null;
  last_confirmed_at: Date | null;
};

/**
 * R3: the source ledger is built from the same approved facts as every other
 * public page. `institution_name` and `official_url` come from the newest
 * captured source that actually produced an approved fact; the two dates are
 * the newest capture time and the newest review time, never `verified_at`
 * (which carries placeholder values).
 */
async function readAggregates(
  databaseUrl: string,
): Promise<Map<string, AggregateRow>> {
  const result = await databasePool(databaseUrl).query(`
    SELECT q.slug AS qualification_slug,
      (array_agg(inst.name_ja ORDER BY s.retrieved_at DESC, rv.created_at DESC))[1] AS institution_name,
      (array_agg(src.canonical_url ORDER BY s.retrieved_at DESC, rv.created_at DESC))[1] AS official_url,
      max(s.retrieved_at) AS reference_date,
      max(rv.created_at) AS last_confirmed_at
    FROM facts f
    JOIN fact_revisions fr ON fr.id = f.current_revision_id
    JOIN candidate_facts c ON c.id = fr.candidate_fact_id
    JOIN qualifications q ON q.id = f.qualification_id
    JOIN snapshots s ON s.id = c.source_snapshot_id
    JOIN sources src ON src.id = c.source_id
    JOIN institutions inst ON inst.id = src.institution_id
    LEFT JOIN LATERAL (
      SELECT created_at FROM reviews r
      WHERE r.candidate_fact_id = c.id
      ORDER BY created_at DESC, r.id DESC LIMIT 1
    ) rv ON true
    WHERE f.status = 'approved'
      AND fr.status = 'approved'
      AND c.status = 'approved'
      AND c.synthetic = false
    GROUP BY q.slug
  `);
  return new Map(
    (result.rows as AggregateRow[]).map((row) => [row.qualification_slug, row]),
  );
}

function iso(value: Date | null): string | null {
  return value ? new Date(value).toISOString() : null;
}

export async function readPublicSources(
  databaseUrl?: string,
): Promise<PublicSourceRow[]> {
  const configuredUrl = resolveDatabaseUrl(databaseUrl, process.env.NODE_ENV);
  const aggregates = configuredUrl
    ? await readAggregates(configuredUrl)
    : new Map<string, AggregateRow>();
  // All 22 qualifications are always listed, in the manifest's display order,
  // even when a qualification has no approved fact yet. "No data" is a useful
  // answer for a trust page; a silently shorter list is not.
  return launchQualificationSlugs.map((slug) => {
    const identity = launchQualificationIdentities[slug];
    const aggregate = aggregates.get(slug);
    return {
      qualificationSlug: slug,
      qualificationName: identity.officialNameJa,
      field: identity.field,
      category: identity.category,
      institutionName: aggregate?.institution_name ?? null,
      officialUrl: aggregate?.official_url ?? null,
      referenceDate: iso(aggregate?.reference_date ?? null),
      lastConfirmedAt: iso(aggregate?.last_confirmed_at ?? null),
    };
  });
}
