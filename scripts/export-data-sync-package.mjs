#!/usr/bin/env node
/**
 * 从本机导出「受控生产数据同步包」。
 *
 * 只允许 localhost 数据库；只读取已批准事实链，不写任何数据库。
 * 包内包含 approved facts / fact_revisions / candidate_facts / reviews /
 * change_events / snapshots / capture_runs，以及可定位的真实快照对象。
 *
 * 用法：
 *   node scripts/export-data-sync-package.mjs \
 *     --confirm=EXPORT_DATA_SYNC_PACKAGE \
 *     [--out=var/data-sync/<dir>] \
 *     [--include-slugs=a,b] [--exclude-slugs=c,d] \
 *     [--allow-missing-files]
 *
 * 双重确认：--confirm=EXPORT_DATA_SYNC_PACKAGE 且
 * DATA_SYNC_EXPORT_CONFIRM=EXPORT_DATA_SYNC_PACKAGE。
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFile,
  mkdir,
  readFile,
  readdir,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { Client } from 'pg';

const CONFIRM = 'EXPORT_DATA_SYNC_PACKAGE';
const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);

function fail(message) {
  console.error(message);
  process.exit(2);
}

function argValue(name) {
  const prefix = `${name}=`;
  const match = args.find((arg) => arg.startsWith(prefix));
  return match ? match.slice(prefix.length) : undefined;
}

function parseSlugs(raw) {
  if (!raw) return null;
  const slugs = raw
    .split(',')
    .map((slug) => slug.trim())
    .filter(Boolean);
  return slugs.length > 0 ? slugs : null;
}

if (
  !args.includes(`--confirm=${CONFIRM}`) ||
  process.env.DATA_SYNC_EXPORT_CONFIRM !== CONFIRM
) {
  fail(
    `Refusing export. Require both --confirm=${CONFIRM} and DATA_SYNC_EXPORT_CONFIRM=${CONFIRM}.`,
  );
}
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) fail('DATABASE_URL is required.');
let parsedUrl;
try {
  parsedUrl = new URL(databaseUrl);
} catch {
  fail('DATABASE_URL is not a valid URL.');
}
if (!['localhost', '127.0.0.1'].includes(parsedUrl.hostname)) {
  fail('Data sync export only permits a localhost database.');
}
const includeSlugs = parseSlugs(argValue('--include-slugs'));
const excludeSlugs = parseSlugs(argValue('--exclude-slugs'));
if (includeSlugs && excludeSlugs)
  fail('Use only one of --include-slugs or --exclude-slugs.');
const allowMissingFiles = args.includes('--allow-missing-files');

const timestamp = new Date()
  .toISOString()
  .replace(/[-:]/g, '')
  .replace(/\.\d{3}Z$/, 'Z');
const outDir = path.resolve(
  argValue('--out') ?? path.join(repoRoot, 'var', 'data-sync', timestamp),
);
const tempDir = `${outDir}.tmp-${process.pid}`;

const scopeSql = `($1::text[] IS NULL OR q.slug = ANY($1))
  AND ($2::text[] IS NULL OR NOT (q.slug = ANY($2)))`;

// ---------------------------------------------------------------------------
// 读取数据库
// ---------------------------------------------------------------------------
const client = new Client({
  connectionString: databaseUrl,
  connectionTimeoutMillis: 5000,
});
await client.connect();

let serverVersion;
let gitHead = 'unknown';
let facts = [];
let revisions = [];
let candidates = [];
let snapshots = [];
let captureRuns = [];
let reviews = [];
let changeEvents = [];
try {
  await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  serverVersion = (await client.query('SHOW server_version')).rows[0]
    .server_version;

  const pending = await client.query(
    `SELECT q.slug, count(*)::int AS count
       FROM candidate_facts c
       JOIN qualifications q ON q.id = c.qualification_id
      WHERE c.status = 'pending_review' AND c.synthetic = false AND ${scopeSql}
      GROUP BY q.slug
      ORDER BY q.slug`,
    [includeSlugs, excludeSlugs],
  );
  if (pending.rowCount > 0)
    throw new Error(
      `official candidates pending review: ${JSON.stringify(pending.rows)}`,
    );

  const broken = await client.query(
    `SELECT f.id,
        CASE
          WHEN fr.id IS NULL THEN 'missing_revision'
          WHEN fr.status <> 'approved' THEN 'revision_not_approved'
          WHEN c.id IS NULL THEN 'missing_candidate'
          WHEN c.status <> 'approved' THEN 'candidate_not_approved'
          WHEN c.synthetic THEN 'synthetic_candidate'
          WHEN s.id IS NULL THEN 'missing_snapshot'
          WHEN s.synthetic THEN 'synthetic_snapshot'
          WHEN s.object_key LIKE 'ci://%' THEN 'ci_snapshot'
          WHEN NOT EXISTS (
            SELECT 1 FROM reviews r
             WHERE r.candidate_fact_id = c.id AND r.decision = 'approve'
          ) THEN 'missing_approve_review'
          ELSE NULL
        END AS issue
       FROM facts f
       JOIN qualifications q ON q.id = f.qualification_id
       LEFT JOIN fact_revisions fr ON fr.id = f.current_revision_id
       LEFT JOIN candidate_facts c ON c.id = fr.candidate_fact_id
       LEFT JOIN snapshots s ON s.id = c.source_snapshot_id
      WHERE f.status = 'approved' AND ${scopeSql}`,
    [includeSlugs, excludeSlugs],
  );
  const brokenRows = broken.rows.filter((row) => row.issue);
  if (brokenRows.length > 0)
    throw new Error(
      `approved fact chain is incomplete: ${JSON.stringify(brokenRows.slice(0, 10))}`,
    );

  facts = (
    await client.query(
      `SELECT f.id, f.qualification_id, f.provider_id, f.exam_level_id,
              f.exam_component, f.delivery_mode, f.payment_method, f.exam_session,
              f.exam_year, f.fact_key, f.current_revision_id, f.status
         FROM facts f
         JOIN qualifications q ON q.id = f.qualification_id
        WHERE f.status = 'approved' AND ${scopeSql}
        ORDER BY f.id`,
      [includeSlugs, excludeSlugs],
    )
  ).rows;

  revisions = (
    await client.query(
      `SELECT fr.id, fr.candidate_fact_id, fr.status, fr.normalized_value,
              fr.display_value, fr.valid_from, fr.valid_to, fr.verified_at,
              fr.idempotency_key, fr.verified_by, fr.verification_note
         FROM facts f
         JOIN qualifications q ON q.id = f.qualification_id
         JOIN fact_revisions fr ON fr.id = f.current_revision_id
        WHERE f.status = 'approved' AND ${scopeSql}
        ORDER BY fr.id`,
      [includeSlugs, excludeSlugs],
    )
  ).rows;

  candidates = (
    await client.query(
      `SELECT c.id, c.qualification_id, c.provider_id, c.exam_level_id,
              c.exam_component, c.delivery_mode, c.payment_method, c.exam_session,
              c.exam_year, c.fact_key, c.value_type, c.normalized_value,
              c.display_value, c.evidence_text, c.status, c.risk_level,
              c.source_id, c.source_snapshot_id, c.synthetic, c.created_at
         FROM facts f
         JOIN qualifications q ON q.id = f.qualification_id
         JOIN fact_revisions fr ON fr.id = f.current_revision_id
         JOIN candidate_facts c ON c.id = fr.candidate_fact_id
        WHERE f.status = 'approved' AND ${scopeSql}
        ORDER BY c.id`,
      [includeSlugs, excludeSlugs],
    )
  ).rows;

  snapshots = (
    await client.query(
      `SELECT s.id, s.source_id, s.content_hash, s.object_key, s.synthetic,
              s.retrieved_at, s.capture_run_id, s.original_url, s.final_url,
              s.http_status, s.retrieved_at_jst, s.title, s.etag, s.last_modified,
              s.response_headers, s.text_version, s.collector_version,
              array_agg(DISTINCT q.slug ORDER BY q.slug) AS qualification_slugs
         FROM facts f
         JOIN qualifications q ON q.id = f.qualification_id
         JOIN fact_revisions fr ON fr.id = f.current_revision_id
         JOIN candidate_facts c ON c.id = fr.candidate_fact_id
         JOIN snapshots s ON s.id = c.source_snapshot_id
        WHERE f.status = 'approved' AND ${scopeSql}
        GROUP BY s.id, s.source_id, s.content_hash, s.object_key, s.synthetic,
                 s.retrieved_at, s.capture_run_id, s.original_url, s.final_url,
                 s.http_status, s.retrieved_at_jst, s.title, s.etag,
                 s.last_modified, s.response_headers, s.text_version,
                 s.collector_version
        ORDER BY s.id`,
      [includeSlugs, excludeSlugs],
    )
  ).rows;

  captureRuns = (
    await client.query(
      `SELECT DISTINCT r.id, r.started_at, r.finished_at, r.status,
              r.request_count, r.error_type, r.error_message,
              r.collector_version, r.created_at
         FROM facts f
         JOIN qualifications q ON q.id = f.qualification_id
         JOIN fact_revisions fr ON fr.id = f.current_revision_id
         JOIN candidate_facts c ON c.id = fr.candidate_fact_id
         JOIN snapshots s ON s.id = c.source_snapshot_id
         JOIN capture_runs r ON r.id = s.capture_run_id
        WHERE f.status = 'approved' AND ${scopeSql}
        ORDER BY r.id`,
      [includeSlugs, excludeSlugs],
    )
  ).rows;

  reviews = (
    await client.query(
      `SELECT DISTINCT r.id, r.candidate_fact_id, r.decision, r.reviewer_id,
              r.reason, r.created_at
         FROM facts f
         JOIN qualifications q ON q.id = f.qualification_id
         JOIN fact_revisions fr ON fr.id = f.current_revision_id
         JOIN candidate_facts c ON c.id = fr.candidate_fact_id
         JOIN reviews r ON r.candidate_fact_id = c.id
        WHERE f.status = 'approved' AND ${scopeSql}
        ORDER BY r.id`,
      [includeSlugs, excludeSlugs],
    )
  ).rows;

  changeEvents = (
    await client.query(
      `SELECT DISTINCT e.id, e.fact_id, e.event_type, e.previous_revision_id,
              e.new_revision_id, e.affected_pages, e.created_at,
              e.operator_id, e.reason
         FROM facts f
         JOIN qualifications q ON q.id = f.qualification_id
         JOIN change_events e ON e.fact_id = f.id
        WHERE f.status = 'approved' AND ${scopeSql}
        ORDER BY e.id`,
      [includeSlugs, excludeSlugs],
    )
  ).rows;

  await client.query('COMMIT');
} catch (error) {
  await client.query('ROLLBACK').catch(() => {});
  throw error;
} finally {
  await client.end();
}

try {
  gitHead = execFileSync('git', ['rev-parse', 'HEAD'], {
    cwd: repoRoot,
    encoding: 'utf8',
  }).trim();
} catch {
  gitHead = 'unknown';
}

// ---------------------------------------------------------------------------
// 定位真实快照对象（按 content_hash）
// ---------------------------------------------------------------------------
async function listFiles(dir) {
  const files = [];
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return files;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await listFiles(full)));
    else if (entry.isFile()) files.push(full);
  }
  return files;
}

function sha256(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

const hashIndex = new Map();
for (const root of [
  path.join(repoRoot, 'var', 'official-snapshots'),
  path.join(repoRoot, 'services', 'collector', 'var'),
]) {
  for (const file of await listFiles(root)) {
    const hash = sha256(await readFile(file));
    if (!hashIndex.has(hash)) hashIndex.set(hash, file);
  }
}

try {
  await mkdir(path.dirname(outDir), { recursive: true });
  await mkdir(path.join(tempDir, 'snapshots'), { recursive: true });

  const fileRecords = [];
  const missingFiles = [];
  const copied = new Map();
  for (const snapshot of snapshots) {
    const sourcePath = hashIndex.get(snapshot.content_hash);
    if (!sourcePath) {
      missingFiles.push({
        id: snapshot.id,
        sourceId: snapshot.source_id,
        contentHash: snapshot.content_hash,
        objectKey: snapshot.object_key,
        qualificationSlugs: snapshot.qualification_slugs,
      });
      continue;
    }
    const extension = path.extname(sourcePath) || '.bin';
    const archivePath = `snapshots/${snapshot.content_hash}${extension}`;
    if (!copied.has(snapshot.content_hash)) {
      await copyFile(sourcePath, path.join(tempDir, archivePath));
      const copiedHash = sha256(
        await readFile(path.join(tempDir, archivePath)),
      );
      if (copiedHash !== snapshot.content_hash)
        throw new Error(`snapshot copy hash mismatch: ${snapshot.id}`);
      copied.set(snapshot.content_hash, {
        archivePath,
        bytes: (await readFile(sourcePath)).length,
      });
      fileRecords.push({
        path: archivePath,
        sha256: snapshot.content_hash,
      });
    }
    snapshot.archivePath = archivePath;
    snapshot.archiveSlug = snapshot.qualification_slugs[0];
  }

  if (missingFiles.length > 0 && !allowMissingFiles) {
    throw new Error(
      `missing local snapshot object(s) for ${missingFiles.length} snapshot(s); ` +
        `re-run with --allow-missing-files only when the target already holds them: ` +
        JSON.stringify(missingFiles.slice(0, 5)),
    );
  }

  // -------------------------------------------------------------------------
  // data.sql
  // -------------------------------------------------------------------------
  const TABLE_SPECS = {
    capture_runs: {
      columns: [
        'id',
        'started_at',
        'finished_at',
        'status',
        'request_count',
        'error_type',
        'error_message',
        'collector_version',
        'created_at',
      ],
      types: {
        started_at: 'timestamptz',
        finished_at: 'timestamptz',
        request_count: 'integer',
        created_at: 'timestamptz',
      },
    },
    snapshots: {
      columns: [
        'id',
        'source_id',
        'content_hash',
        'object_key',
        'synthetic',
        'retrieved_at',
        'capture_run_id',
        'original_url',
        'final_url',
        'http_status',
        'retrieved_at_jst',
        'title',
        'etag',
        'last_modified',
        'response_headers',
        'text_version',
        'collector_version',
      ],
      types: {
        synthetic: 'boolean',
        retrieved_at: 'timestamptz',
        http_status: 'integer',
        retrieved_at_jst: 'timestamptz',
        response_headers: 'jsonb',
      },
    },
    candidate_facts: {
      columns: [
        'id',
        'qualification_id',
        'provider_id',
        'exam_level_id',
        'exam_component',
        'delivery_mode',
        'payment_method',
        'exam_session',
        'exam_year',
        'fact_key',
        'value_type',
        'normalized_value',
        'display_value',
        'evidence_text',
        'status',
        'risk_level',
        'source_id',
        'source_snapshot_id',
        'synthetic',
        'created_at',
      ],
      types: {
        exam_year: 'integer',
        value_type: 'enum',
        normalized_value: 'jsonb',
        status: 'enum',
        risk_level: 'enum',
        synthetic: 'boolean',
        created_at: 'timestamptz',
      },
    },
    fact_revisions: {
      columns: [
        'id',
        'candidate_fact_id',
        'status',
        'normalized_value',
        'display_value',
        'valid_from',
        'valid_to',
        'verified_at',
        'idempotency_key',
        'verified_by',
        'verification_note',
      ],
      types: {
        status: 'enum',
        normalized_value: 'jsonb',
        valid_from: 'timestamptz',
        valid_to: 'timestamptz',
        verified_at: 'timestamptz',
      },
    },
    facts: {
      columns: [
        'id',
        'qualification_id',
        'provider_id',
        'exam_level_id',
        'exam_component',
        'delivery_mode',
        'payment_method',
        'exam_session',
        'exam_year',
        'fact_key',
        'current_revision_id',
        'status',
      ],
      types: {
        exam_year: 'integer',
        status: 'enum',
      },
    },
    reviews: {
      columns: [
        'id',
        'candidate_fact_id',
        'decision',
        'reviewer_id',
        'reason',
        'created_at',
      ],
      types: { created_at: 'timestamptz' },
    },
    change_events: {
      columns: [
        'id',
        'fact_id',
        'event_type',
        'previous_revision_id',
        'new_revision_id',
        'affected_pages',
        'created_at',
        'operator_id',
        'reason',
      ],
      types: {
        event_type: 'enum',
        affected_pages: 'jsonb',
        created_at: 'timestamptz',
      },
    },
  };

  function literal(value, type) {
    if (value === null || value === undefined) return 'NULL';
    if (type === 'boolean') return value ? 'true' : 'false';
    if (type === 'integer') return String(Number(value));
    if (type === 'jsonb')
      return `'${JSON.stringify(value).replaceAll("'", "''")}'::jsonb`;
    if (type === 'timestamptz') {
      const text = value instanceof Date ? value.toISOString() : String(value);
      return `'${text.replaceAll("'", "''")}'::timestamptz`;
    }
    if (type === 'enum') return `'${String(value).replaceAll("'", "''")}'`;
    return `'${String(value).replaceAll("'", "''")}'`;
  }

  const payloadRows = {
    capture_runs: captureRuns,
    snapshots,
    candidate_facts: candidates,
    fact_revisions: revisions,
    facts,
    reviews,
    change_events: changeEvents,
  };

  const sqlLines = [
    '-- Generated by scripts/export-data-sync-package.mjs. Do not edit by hand.',
    `-- package ${timestamp}; git ${gitHead}`,
    '-- Run inside a transaction; the caller decides COMMIT or ROLLBACK.',
  ];
  for (const [table, rows] of Object.entries(payloadRows)) {
    const spec = TABLE_SPECS[table];
    sqlLines.push(
      `CREATE TEMP TABLE sync_payload_${table} (LIKE ${table}) ON COMMIT DROP;`,
    );
    for (let offset = 0; offset < rows.length; offset += 200) {
      const chunk = rows.slice(offset, offset + 200);
      sqlLines.push(
        `INSERT INTO sync_payload_${table} (${spec.columns.join(',')}) VALUES`,
        chunk
          .map(
            (row) =>
              `(${spec.columns
                .map((column) => literal(row[column], spec.types[column]))
                .join(',')})`,
          )
          .join(',\n') + ';',
      );
    }
  }
  sqlLines.push(
    (
      await readFile(
        path.join(repoRoot, 'scripts', 'data-sync-apply.sql'),
        'utf8',
      )
    ).replace(/^\uFEFF/, ''),
  );
  await writeFile(
    path.join(tempDir, 'data.sql'),
    `${sqlLines.join('\n')}\n`,
    'utf8',
  );

  // -------------------------------------------------------------------------
  // manifest / checksums
  // -------------------------------------------------------------------------
  const dataSql = await readFile(path.join(tempDir, 'data.sql'));
  const files = {
    'data.sql': sha256(dataSql),
    ...Object.fromEntries(
      fileRecords.map((record) => [record.path, record.sha256]),
    ),
  };
  const manifest = {
    packageVersion: 1,
    kind: 'jpqm-production-data-sync',
    generatedAt: new Date().toISOString(),
    gitHead,
    source: {
      host: parsedUrl.hostname,
      database: parsedUrl.pathname.replace(/^\//, ''),
      serverVersion,
    },
    scope: { includeSlugs, excludeSlugs },
    rowCounts: Object.fromEntries(
      Object.entries(payloadRows).map(([table, rows]) => [table, rows.length]),
    ),
    snapshots: snapshots.map((snapshot) => ({
      id: snapshot.id,
      sourceId: snapshot.source_id,
      contentHash: snapshot.content_hash,
      objectKey: snapshot.object_key,
      qualificationSlugs: snapshot.qualification_slugs,
      archivePath: snapshot.archivePath ?? null,
      archiveSlug: snapshot.archiveSlug ?? null,
      bytes: copied.get(snapshot.content_hash)?.bytes ?? null,
    })),
    missingFiles,
    files,
  };
  await writeFile(
    path.join(tempDir, 'manifest.json'),
    `${JSON.stringify(manifest, null, 2)}\n`,
    'utf8',
  );
  await writeFile(
    path.join(tempDir, 'checksums.sha256'),
    Object.entries(files)
      .map(([file, hash]) => `${hash}  ${file}`)
      .join('\n') + '\n',
    'utf8',
  );

  await rename(tempDir, outDir);
  const counts = Object.fromEntries(
    Object.entries(payloadRows).map(([table, rows]) => [table, rows.length]),
  );
  console.log(
    JSON.stringify(
      {
        status: 'exported',
        target: outDir,
        gitHead,
        counts,
        snapshotObjects: fileRecords.length,
        missingSnapshotObjects: missingFiles.length,
      },
      null,
      2,
    ),
  );
} catch (error) {
  await rm(tempDir, { recursive: true, force: true }).catch(() => {});
  throw error;
}
