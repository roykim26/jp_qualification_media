import {
  mkdirSync,
  readFileSync,
  statSync,
  writeFileSync,
  existsSync,
} from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { Client } from 'pg';
import baseline from '../config/release-gate-baseline.json' with { type: 'json' };
import sourceOps from '../config/source-ops.json' with { type: 'json' };
import { STALENESS_QUERY, computeStaleness } from './staleness-lib.mjs';
import {
  buildDailyReport,
  buildFactsVsBaseline,
  buildFreshness,
  buildNotificationHealth,
  buildSourceHealth,
  computeApprovedToPublicLag,
  computeCoverageGap,
  computePendingAge,
  groupChecksBySource,
  parseDeliveryLog,
  renderMarkdown,
} from './ops-daily-lib.mjs';

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  console.log(
    JSON.stringify(
      {
        status: 'not_run',
        reason: 'DATABASE_URL is required for the read-only daily report',
      },
      null,
      2,
    ),
  );
  process.exit(0);
}

const now = new Date();
const client = new Client({
  connectionString: databaseUrl,
  connectionTimeoutMillis: 5000,
});

await client.connect();
try {
  await client.query('BEGIN READ ONLY');
  const sources = await client.query(`
    SELECT s.id, s.canonical_url, q.slug AS qualification
    FROM sources s
    LEFT JOIN qualifications q ON q.id=s.qualification_id
    ORDER BY s.id
  `);
  const checks = await client.query(`
    SELECT source_id, checked_at, status, http_status
    FROM source_checks
    ORDER BY source_id, checked_at DESC, id DESC
  `);
  const stalenessRows = await client.query(STALENESS_QUERY);
  const pending = await client.query(`
    SELECT q.slug, count(*)::int AS pending, min(c.created_at) AS oldest
    FROM candidate_facts c
    JOIN qualifications q ON q.id=c.qualification_id
    WHERE c.status='pending_review' AND c.synthetic=false
    GROUP BY q.slug
    ORDER BY q.slug
  `);
  // T15: approved -> public lag. Approval is the earliest approve review on the
  // fact's current revision; publication is the first change event recorded for
  // the fact. Both are read-only and no assumption is made that publication
  // equals approval (that is precisely the number this measures).
  const lagRows = await client.query(`
    WITH approvals AS (
      SELECT f.id AS fact_id, min(r.created_at) AS approved_at
      FROM facts f
      JOIN fact_revisions fr ON fr.id=f.current_revision_id
      JOIN reviews r ON r.candidate_fact_id=fr.candidate_fact_id
        AND r.decision IN ('approve', 'approved')
      WHERE f.status='approved' AND fr.status='approved'
      GROUP BY f.id
    ), publications AS (
      SELECT fact_id, min(created_at) AS published_at
      FROM change_events
      GROUP BY fact_id
    )
    SELECT a.approved_at, p.published_at
    FROM approvals a
    JOIN publications p ON p.fact_id=a.fact_id
  `);
  const approved = await client.query(`
    SELECT q.slug, count(*)::int AS approved
    FROM facts f
    JOIN fact_revisions fr ON fr.id=f.current_revision_id
    JOIN candidate_facts c ON c.id=fr.candidate_fact_id
    JOIN qualifications q ON q.id=f.qualification_id
    WHERE f.status='approved' AND fr.status='approved'
      AND c.status='approved' AND c.synthetic=false
    GROUP BY q.slug
    ORDER BY q.slug
  `);
  await client.query('COMMIT');

  const registryPath = path.resolve('var/patrol/registry.json');
  let coverageGap;
  if (existsSync(registryPath)) {
    const registry = JSON.parse(readFileSync(registryPath, 'utf8'));
    coverageGap = computeCoverageGap(
      sources.rows.map((row) => row.id),
      registry,
    );
  } else {
    coverageGap = {
      status: 'not_run',
      reason: 'var/patrol/registry.json missing; run patrol once first',
    };
  }

  // The alert channel is judged from the local delivery log, never by probing
  // the webhook: this report is a read-only database inspection and makes no
  // outbound requests (docs/runbook.md, "人工日检").
  const deliveryLogPath = path.resolve(
    process.env.FEISHU_DELIVERY_LOG ?? 'var/notifications/feishu.log',
  );
  let notificationChannel;
  if (existsSync(deliveryLogPath)) {
    const { records, skipped } = parseDeliveryLog(
      readFileSync(deliveryLogPath, 'utf8'),
    );
    notificationChannel = buildNotificationHealth({
      records,
      now,
      config: sourceOps,
    });
    notificationChannel.skippedLines = skipped;
  } else {
    notificationChannel = buildNotificationHealth({
      records: [],
      now,
      config: sourceOps,
      reason: `${path.relative(process.cwd(), deliveryLogPath).split(path.sep).join('/')} missing; the notifier has never run here`,
    });
  }

  // T08/T15: the freshness clock is read from the host files the patrol/sync
  // chain writes. They are optional: a missing file is reported as
  // "not available", never as "fresh".
  const registryMtime = existsSync(registryPath)
    ? statSync(registryPath).mtime.toISOString()
    : null;
  const patrolReportPath = path.resolve(
    process.env.PATROL_REPORT ?? 'var/patrol/patrol-report.json',
  );
  let patrolReport = null;
  if (existsSync(patrolReportPath)) {
    try {
      patrolReport = JSON.parse(readFileSync(patrolReportPath, 'utf8'));
    } catch {
      patrolReport = null;
    }
  }
  const manifestPath = path.resolve(
    process.env.DATA_SYNC_MANIFEST ?? 'var/data-sync/production/manifest.json',
  );
  let dataSyncManifestTime = null;
  if (existsSync(manifestPath)) {
    try {
      const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
      dataSyncManifestTime =
        manifest.generatedAt ?? manifest.generated_at ?? null;
    } catch {
      dataSyncManifestTime = null;
    }
  }
  const freshness = buildFreshness({
    now,
    config: sourceOps,
    registryMtime,
    patrolReport,
    dataSyncManifestTime,
  });
  const pendingAge = computePendingAge({
    rows: pending.rows,
    now,
    config: sourceOps,
  });
  const approvedToPublicLag = computeApprovedToPublicLag({
    rows: lagRows.rows,
    config: sourceOps,
  });

  const report = buildDailyReport({
    now,
    config: sourceOps,
    sourceHealth: buildSourceHealth(
      sources.rows,
      groupChecksBySource(checks.rows),
      now,
      sourceOps,
    ),
    staleness: computeStaleness(stalenessRows.rows, now),
    pendingReview: pending.rows,
    factsVsBaseline: buildFactsVsBaseline(approved.rows, baseline),
    coverageGap,
    notificationChannel,
    freshness,
    pendingAge,
    approvedToPublicLag,
  });

  const jstDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  const outputDir = path.resolve('var/ops-reports');
  mkdirSync(outputDir, { recursive: true });
  writeFileSync(
    path.join(outputDir, `${jstDate}.json`),
    JSON.stringify(report, null, 2) + '\n',
    'utf8',
  );
  writeFileSync(
    path.join(outputDir, `${jstDate}.md`),
    renderMarkdown(report),
    'utf8',
  );

  console.log(JSON.stringify(report, null, 2));
  if (report.hasCritical) process.exitCode = 1;
} catch (error) {
  console.error(
    JSON.stringify({
      status: 'error',
      message: error instanceof Error ? error.message : String(error),
    }),
  );
  process.exitCode = 1;
} finally {
  await client.end();
}
