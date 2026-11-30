#!/usr/bin/env node
/**
 * 把已导出的数据同步包应用到 localhost 数据库（用于临时库演练）。
 *
 * 默认 dry-run：在事务内执行完整 data.sql 后 ROLLBACK，并输出将新增的行数。
 * 真正落库必须同时提供 --apply、--confirm=APPLY_DATA_SYNC_PACKAGE 和
 * DATA_SYNC_APPLY_CONFIRM=APPLY_DATA_SYNC_PACKAGE。
 *
 * 生产库无法从本脚本直连（数据库端口未发布）；生产推送走
 * scripts/push-data-sync-package.mjs，且需单独授权。
 */
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { Client } from 'pg';

const APPLY_CONFIRM = 'APPLY_DATA_SYNC_PACKAGE';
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

const packageArg = argValue('--package');
if (!packageArg) fail('--package=<dir> is required.');
const packageDir = path.resolve(packageArg);
const apply = args.includes('--apply');
if (
  apply &&
  (!args.includes(`--confirm=${APPLY_CONFIRM}`) ||
    process.env.DATA_SYNC_APPLY_CONFIRM !== APPLY_CONFIRM)
) {
  fail(
    `Refusing to apply. Require --confirm=${APPLY_CONFIRM} and ` +
      `DATA_SYNC_APPLY_CONFIRM=${APPLY_CONFIRM} in addition to --apply.`,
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
  fail(
    'This importer only permits a localhost database. ' +
      'Use scripts/push-data-sync-package.mjs for the production server.',
  );
}

function sha256(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

const manifest = JSON.parse(
  await readFile(path.join(packageDir, 'manifest.json'), 'utf8'),
);
if (
  manifest.kind !== 'jpqm-production-data-sync' ||
  manifest.packageVersion !== 1
) {
  fail(`Unsupported package: ${manifest.kind} v${manifest.packageVersion}`);
}
const files = manifest.files ?? {};
if (!files['data.sql']) fail('Package manifest is missing data.sql.');
for (const [relative, expected] of Object.entries(files)) {
  const absolute = path.join(packageDir, relative);
  const actual = sha256(await readFile(absolute));
  if (actual !== expected) fail(`Package checksum mismatch: ${relative}`);
}

const dataSql = await readFile(path.join(packageDir, 'data.sql'), 'utf8');
const client = new Client({
  connectionString: databaseUrl,
  connectionTimeoutMillis: 5000,
});
await client.connect();

let report = null;
let committed = false;
try {
  await client.query('BEGIN');
  await client.query("SET LOCAL statement_timeout = '10min'");
  const results = await client.query(dataSql);
  const list = Array.isArray(results) ? results : [results];
  for (const result of list) {
    if (result?.rows?.length && result.rows[0]?.report)
      report = result.rows[0].report;
  }
  if (!report) throw new Error('data.sql did not return a report row.');
  if (apply) {
    await client.query('COMMIT');
    committed = true;
  } else {
    await client.query('ROLLBACK');
  }
} catch (error) {
  await client.query('ROLLBACK').catch(() => {});
  throw error;
} finally {
  await client.end();
}

console.log(
  JSON.stringify(
    {
      status: committed ? 'applied' : 'dry_run',
      package: path.basename(packageDir),
      packageGeneratedAt: manifest.generatedAt,
      gitHead: manifest.gitHead,
      target: {
        host: parsedUrl.hostname,
        database: parsedUrl.pathname.replace(/^\//, ''),
      },
      report,
    },
    null,
    2,
  ),
);
