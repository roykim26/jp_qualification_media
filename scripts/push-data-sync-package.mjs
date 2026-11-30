#!/usr/bin/env node
/**
 * 把数据同步包推送到生产服务器（本机编排，生产库端口不对外发布）。
 *
 * 默认只做 dry-run：把包送进 db 容器，在单事务内执行后 ROLLBACK。
 * 真正落库必须同时提供：
 *   --target=production --apply --confirm=APPLY_DATA_SYNC_PACKAGE
 *   DATA_SYNC_APPLY_CONFIRM=APPLY_DATA_SYNC_PACKAGE
 *
 * 生产执行属于独立授权动作；本脚本只在本机运行，不修改本地数据库。
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';

const APPLY_CONFIRM = 'APPLY_DATA_SYNC_PACKAGE';
const DEFAULT_HOST = 'root@47.79.87.163';
const DB_CONTAINER = 'deploy-db-1';
const DB_USER = 'qualification_prod';
const DB_NAME = 'qualification_media';
const REMOTE_WORK = '/tmp/jpqm-data-sync';
const REMOTE_BACKUPS = '/opt/jpqm/var/backups';
const REMOTE_SNAPSHOTS = '/opt/jpqm/var/official-snapshots';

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
if (argValue('--target') !== 'production')
  fail('--target=production is required (no other target is supported).');
const host = argValue('--host') ?? DEFAULT_HOST;
if (host !== DEFAULT_HOST && process.env.DATA_SYNC_ALLOW_ANY_HOST !== 'YES')
  fail(`Refusing non-default host ${host}.`);
const sshKey = argValue('--key') ?? path.join(homedir(), '.ssh', 'jpqm_deploy');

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

const packageDir = path.resolve(packageArg);
function sha256(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

const manifest = JSON.parse(
  await readFile(path.join(packageDir, 'manifest.json'), 'utf8'),
);
if (
  manifest.kind !== 'jpqm-production-data-sync' ||
  manifest.packageVersion !== 1
)
  fail(`Unsupported package: ${manifest.kind} v${manifest.packageVersion}`);
for (const [relative, expected] of Object.entries(manifest.files ?? {})) {
  const actual = sha256(await readFile(path.join(packageDir, relative)));
  if (actual !== expected) fail(`Package checksum mismatch: ${relative}`);
}

const sshOptions = [
  '-i',
  sshKey,
  '-o',
  'BatchMode=yes',
  '-o',
  'StrictHostKeyChecking=accept-new',
];
function ssh(command) {
  return execFileSync('ssh', [...sshOptions, host, command], {
    encoding: 'utf8',
  });
}
function scp(localPaths, remotePath) {
  execFileSync('scp', [
    '-q',
    ...sshOptions,
    ...localPaths,
    `${host}:${remotePath}`,
  ]);
}

function psqlFile(remoteFile) {
  return ssh(
    `docker exec ${DB_CONTAINER} psql -U ${DB_USER} -d ${DB_NAME} -q -t -A -f ${remoteFile}`,
  );
}

function allJson(output) {
  return output
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.startsWith('{'))
    .map((line) => JSON.parse(line));
}

function lastJson(output) {
  const values = allJson(output);
  if (values.length === 0)
    throw new Error(`No JSON report in psql output: ${output.slice(0, 400)}`);
  return values.at(-1);
}

const stamp = new Date()
  .toISOString()
  .replace(/[-:]/g, '')
  .replace(/\.\d{3}Z$/, 'Z');
const staging = await mkdtemp(path.join(tmpdir(), 'jpqm-data-sync-'));

try {
  // 目标快照哈希清单（只读）。
  await writeFile(
    path.join(staging, 'inventory.sql'),
    'SELECT content_hash FROM snapshots;\n',
    'utf8',
  );
  scp([path.join(staging, 'inventory.sql')], '/tmp/jpqm-inventory.sql');
  ssh(
    `docker cp /tmp/jpqm-inventory.sql ${DB_CONTAINER}:/tmp/jpqm-inventory.sql`,
  );
  const targetHashes = new Set(
    psqlFile('/tmp/jpqm-inventory.sql')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean),
  );

  const requiredSnapshots = manifest.snapshots.filter(
    (snapshot) => !targetHashes.has(snapshot.contentHash),
  );
  const missingObjects = requiredSnapshots.filter(
    (snapshot) => !snapshot.archivePath,
  );
  if (missingObjects.length > 0)
    fail(
      `Target lacks ${missingObjects.length} snapshot object(s) that the package ` +
        `could not include: ${JSON.stringify(missingObjects.slice(0, 5))}`,
    );
  const neededSnapshots = requiredSnapshots.filter(
    (snapshot) => snapshot.archivePath,
  );

  // 上传 data.sql 与事务包装。
  await mkdir(path.join(staging, 'payload'), { recursive: true });
  await copyFile(
    path.join(packageDir, 'data.sql'),
    path.join(staging, 'payload', 'data.sql'),
  );
  const applyBody = [
    '\\set ON_ERROR_STOP on',
    'BEGIN;',
    `\\i ${REMOTE_WORK}/data.sql`,
    'COMMIT;',
    "SELECT json_build_object('factsApproved', (SELECT count(*) FROM facts WHERE status = 'approved'), 'qualifications', (SELECT count(*) FROM qualifications)) AS verify;",
    '',
  ].join('\n');
  const dryRunBody = [
    '\\set ON_ERROR_STOP on',
    'BEGIN;',
    `\\i ${REMOTE_WORK}/data.sql`,
    'ROLLBACK;',
    '',
  ].join('\n');
  await writeFile(
    path.join(staging, 'payload', 'apply.sql'),
    applyBody,
    'utf8',
  );
  await writeFile(
    path.join(staging, 'payload', 'dryrun.sql'),
    dryRunBody,
    'utf8',
  );

  ssh(`rm -rf ${REMOTE_WORK} && mkdir -p ${REMOTE_WORK}`);
  for (const file of ['data.sql', 'apply.sql', 'dryrun.sql'])
    scp([path.join(staging, 'payload', file)], `${REMOTE_WORK}/${file}`);
  ssh(
    `docker exec ${DB_CONTAINER} rm -rf ${REMOTE_WORK} && ` +
      `docker cp ${REMOTE_WORK} ${DB_CONTAINER}:${REMOTE_WORK}`,
  );

  console.log(
    JSON.stringify(
      {
        target: host,
        package: path.basename(packageDir),
        generatedAt: manifest.generatedAt,
        snapshotObjectsToUpload: neededSnapshots.length,
        targetSnapshotHashes: targetHashes.size,
      },
      null,
      2,
    ),
  );

  const dryRunOutput = psqlFile(`${REMOTE_WORK}/dryrun.sql`);
  console.log(
    JSON.stringify(
      { mode: 'dry_run', report: lastJson(dryRunOutput) },
      null,
      2,
    ),
  );

  if (!apply) {
    console.log('Dry-run only. Re-run with --apply and both confirmations.');
  } else {
    // 备份：先 pg_dump，再校验可读。
    ssh(`mkdir -p ${REMOTE_BACKUPS}`);
    const dumpName = `pre-data-sync-${stamp}.dump`;
    ssh(
      `docker exec ${DB_CONTAINER} pg_dump -U ${DB_USER} -d ${DB_NAME} -Fc -f /tmp/${dumpName}`,
    );
    ssh(
      `docker cp ${DB_CONTAINER}:/tmp/${dumpName} ${REMOTE_BACKUPS}/${dumpName} && ` +
        `ls -l ${REMOTE_BACKUPS}/${dumpName}`,
    );
    const listEntries = ssh(
      `docker exec ${DB_CONTAINER} pg_restore --list /tmp/${dumpName} | wc -l`,
    ).trim();
    if (!Number(listEntries) || Number(listEntries) <= 0)
      fail(
        'Backup verification failed: pg_restore --list returned no entries.',
      );

    // 快照对象：只上传目标缺失的 content_hash。
    if (neededSnapshots.length > 0) {
      const snapshotStage = path.join(staging, 'snapshots');
      const checksums = [];
      for (const snapshot of neededSnapshots) {
        if (!snapshot.archiveSlug)
          fail(`Snapshot ${snapshot.id} has no archive slug.`);
        const extension = path.extname(snapshot.archivePath);
        const relative = `${snapshot.archiveSlug}/${snapshot.contentHash}${extension}`;
        const destination = path.join(snapshotStage, relative);
        await mkdir(path.dirname(destination), { recursive: true });
        await copyFile(
          path.join(packageDir, snapshot.archivePath),
          destination,
        );
        checksums.push(`${snapshot.contentHash}  ${relative}`);
      }
      const tarPath = path.join(staging, 'snapshots.tar.gz');
      execFileSync('tar', ['-czf', tarPath, '-C', snapshotStage, '.']);
      scp([tarPath], `/tmp/jpqm-snapshots-${stamp}.tar.gz`);
      ssh(
        `mkdir -p ${REMOTE_SNAPSHOTS} && tar -xzf /tmp/jpqm-snapshots-${stamp}.tar.gz -C ${REMOTE_SNAPSHOTS}`,
      );
      await writeFile(
        path.join(staging, 'snapshot-checksums.txt'),
        `${checksums.join('\n')}\n`,
        'utf8',
      );
      scp(
        [path.join(staging, 'snapshot-checksums.txt')],
        `/tmp/jpqm-snapshot-checksums-${stamp}.txt`,
      );
      ssh(
        `cd ${REMOTE_SNAPSHOTS} && sha256sum -c /tmp/jpqm-snapshot-checksums-${stamp}.txt`,
      );
    }

    const applyOutput = psqlFile(`${REMOTE_WORK}/apply.sql`);
    const applyJson = allJson(applyOutput);
    console.log(
      JSON.stringify(
        {
          mode: 'applied',
          backup: `${REMOTE_BACKUPS}/${dumpName}`,
          report: applyJson[0] ?? null,
          verify: applyJson.length > 1 ? applyJson.at(-1) : null,
        },
        null,
        2,
      ),
    );
  }
} finally {
  await rm(staging, { recursive: true, force: true }).catch(() => {});
  try {
    ssh(`rm -rf ${REMOTE_WORK} /tmp/jpqm-inventory.sql`);
  } catch {
    // 清理失败不改变已完成的导入结果。
  }
}
