import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';
import contract from '../config/data-coverage-contract.json' with { type: 'json' };

export const limitedLaunchScopes = {
  bookkeeping: [
    { examLevelId: 'bookkeeping:1', deliveryMode: 'unified' },
    { examLevelId: 'bookkeeping:2', deliveryMode: 'unified' },
    { examLevelId: 'bookkeeping:3', deliveryMode: 'unified' },
    { examLevelId: 'bookkeeping:2', deliveryMode: 'network' },
    { examLevelId: 'bookkeeping:3', deliveryMode: 'network' },
  ],
  fp: [
    ...['fp:2', 'fp:3'].flatMap((examLevelId) =>
      ['academic', 'practical:asset-design'].map((examComponent) => ({
        providerId: 'jafp',
        examLevelId,
        examComponent,
        deliveryMode: 'cbt',
      })),
    ),
    // The 1級 PBT 学科 page publishes 基礎編/応用編 separately and never a
    // combined academic total, so question_count/question_format launch under
    // the two published sub-components.  Every other academic field stays on
    // the parent component.
    ...['academic', 'academic:basic', 'academic:applied'].map(
      (examComponent) => ({
        providerId: 'kinzai',
        examLevelId: 'fp:1',
        examComponent,
        deliveryMode: 'pbt',
      }),
    ),
    {
      providerId: 'kinzai',
      examLevelId: 'fp:1',
      examComponent: 'practical:asset-consulting',
      deliveryMode: 'interview',
    },
  ],
};

function expandDimensions(dimensions) {
  return Object.entries(dimensions).reduce(
    (groups, [key, value]) =>
      groups.flatMap((group) =>
        (Array.isArray(value) ? value : [value]).map((item) => ({
          ...group,
          [key]: item,
        })),
      ),
    [{}],
  );
}

function matchesDimensions(fact, dimensions) {
  return Object.entries(dimensions).every(
    ([key, value]) => fact[key] === value,
  );
}

/**
 * True when `fact` sits in the requested scope except that one or more required
 * dimensions are unlabelled (null/undefined) rather than different.
 *
 * The distinction is load-bearing. Ignoring dimensions outright would call a
 * `bookkeeping:1` fact evidence for a `bookkeeping:3` gap, and a
 * `fp academic:basic` fact evidence for an `fp academic` gap — both are real,
 * separately scoped facts, not mislabelled ones. Only a null dimension means
 * "this fact belongs to the requested scope but was never tagged".
 */
function isUnlabelled(fact, dimensions) {
  return Object.entries(dimensions).every(
    ([key, value]) => fact[key] === value || fact[key] == null,
  );
}

function matchesField(
  fact,
  field,
  dimensions,
  { requireProvenance = true } = {},
) {
  if (field === 'source_url') {
    if (!requireProvenance) return false;
    return Boolean(fact.sourceUrl) && fact.provenanceStatus === 'verified';
  }
  if (field === 'official_verified_at') {
    if (!requireProvenance) return false;
    return (
      fact.provenanceStatus === 'verified' && Boolean(fact.officialVerifiedAt)
    );
  }
  const component = dimensions.examComponent?.match(/^subject-([ab])$/)?.[1];
  if (
    component &&
    ['exam_time', 'question_count', 'question_format'].includes(field)
  ) {
    const suffix = {
      exam_time: 'time',
      question_count: 'question_count',
      question_format: 'format',
    }[field];
    if (fact.factKey === `exam_subject_${component}_${suffix}`) return true;
  }
  return (
    fact.factKey === field ||
    fact.factKey.startsWith(`${field}_`) ||
    (field === 'exam_date' && fact.factKey === 'exam_dates')
  );
}

export function evaluateMvpCoverageDetailed(facts, examYear) {
  const gaps = [];
  let expected = 0;
  let satisfied = 0;
  let notApplicable = 0;
  for (const qualification of contract.qualifications) {
    const launchScopes = limitedLaunchScopes[qualification.slug];
    // Same qualification and year, dimensions ignored. This is used only to tell
    // a labelling problem from a missing fact: see isUnlabelled() below.
    const sameScope = facts.filter(
      (fact) =>
        fact.qualificationSlug === qualification.slug &&
        fact.examYear === examYear,
    );
    for (const requirement of qualification.requirements) {
      const included =
        ['required', 'conditional'].includes(requirement.requiredLevel) &&
        !requirement.conditions?.includes('only_when_officially_published');
      for (const dimensions of expandDimensions(requirement.dimensions)) {
        const inLaunchScope =
          !launchScopes ||
          launchScopes.some((scope) => matchesDimensions(scope, dimensions));
        const scoped =
          included && inLaunchScope
            ? facts.filter(
                (fact) =>
                  fact.qualificationSlug === qualification.slug &&
                  fact.examYear === examYear &&
                  matchesDimensions(fact, dimensions),
              )
            : [];
        for (const field of requirement.fields) {
          if (!included || !inLaunchScope) {
            notApplicable += 1;
            continue;
          }
          expected += 1;
          if (scoped.some((fact) => matchesField(fact, field, dimensions))) {
            satisfied += 1;
            continue;
          }
          gaps.push({
            qualificationSlug: qualification.slug,
            examYear,
            dimensions,
            field,
            dimensionMismatch: sameScope.some(
              (fact) =>
                isUnlabelled(fact, dimensions) &&
                matchesField(fact, field, dimensions),
            ),
            reason: ['source_url', 'official_verified_at'].includes(field)
              ? 'missing approved provenance'
              : 'missing approved fact',
          });
        }
      }
    }
  }
  return { gaps, expected, satisfied, notApplicable };
}

export function evaluateMvpCoverage(facts, examYear) {
  return evaluateMvpCoverageDetailed(facts, examYear).gaps;
}

/**
 * Decision #6 (audit V2 G-15/T17): the MVP audit runs as a *soft* gate. A gap
 * is identified by slug + field + its dimension set, deliberately excluding
 * examYear so the baseline survives a year rollover.
 */
export function mvpGapKey(gap) {
  const dimensions = Object.entries(gap.dimensions ?? {})
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([name, value]) => `${name}=${value}`)
    .join('|');
  return `${gap.qualificationSlug}|${gap.field}${dimensions ? `|${dimensions}` : ''}`;
}

export function splitGapsAgainstBaseline(gaps, baseline) {
  const known = new Set(baseline?.gapKeys ?? []);
  const knownGaps = [];
  const newGaps = [];
  for (const gap of gaps) {
    (known.has(mvpGapKey(gap)) ? knownGaps : newGaps).push(gap);
  }
  return { knownGaps, newGaps };
}

// ---------------------------------------------------------------------------
// T13 coverage matrix
//
// The MVP audit answers "how many contract cells are missing" in one number.
// That number cannot say *which* qualification/year/level/component/delivery/
// payment row is missing what. The matrix expands the same contract into one
// row per dimension set × field, so a reader can see the gap instead of a total.
//
// Status vocabulary (fixed by the audit brief):
//   satisfied / missing_required / missing_conditional / not_applicable /
//   post_event_skipped / pending_review
// ---------------------------------------------------------------------------

export const COVERAGE_MATRIX_STATUSES = [
  'satisfied',
  'missing_required',
  'missing_conditional',
  'not_applicable',
  'post_event_skipped',
  'pending_review',
];

// Lower wins when two contract requirements describe the same cell. A cell that
// is satisfied by an approved fact beats a second requirement calling it
// not_applicable; a required gap beats a conditional or post-event view.
const statusPriority = {
  satisfied: 0,
  pending_review: 1,
  missing_required: 2,
  missing_conditional: 3,
  not_applicable: 4,
  post_event_skipped: 5,
};
const levelPriority = {
  required: 0,
  conditional: 1,
  post_event: 2,
  optional: 3,
  not_applicable: 4,
};

function matrixDimensions(dimensions) {
  return {
    providerId: dimensions.providerId ?? null,
    examLevelId: dimensions.examLevelId ?? null,
    examComponent: dimensions.examComponent ?? null,
    deliveryMode: dimensions.deliveryMode ?? null,
    paymentMethod: dimensions.paymentMethod ?? null,
  };
}

function matrixRowKey(row) {
  return [
    row.qualificationSlug,
    row.providerId ?? '',
    row.examLevelId ?? '',
    row.examComponent ?? '',
    row.deliveryMode ?? '',
    row.paymentMethod ?? '',
    row.field,
  ].join('|');
}

function mergeMatrixRow(existing, incoming) {
  if (!existing) return incoming;
  const winner =
    statusPriority[incoming.status] < statusPriority[existing.status]
      ? incoming
      : existing;
  const loser = winner === incoming ? existing : incoming;
  return {
    ...winner,
    requiredLevel:
      levelPriority[incoming.requiredLevel] <
      levelPriority[existing.requiredLevel]
        ? incoming.requiredLevel
        : existing.requiredLevel,
    dimensionMismatch:
      existing.dimensionMismatch === true ||
      incoming.dimensionMismatch === true,
    // Keep both requirement reasons so a merged cell can be traced back.
    requirements: [
      ...(loser.requirements ?? []),
      ...(winner.requirements ?? []),
    ],
  };
}

function emptyStatusCounts() {
  return Object.fromEntries(
    COVERAGE_MATRIX_STATUSES.map((status) => [status, 0]),
  );
}

/**
 * Build the coverage matrix. Pure: the caller supplies approved facts (in the
 * same shape audit-mvp.mjs builds) and pending candidates.
 */
export function buildCoverageMatrix({
  facts = [],
  pendingFacts = [],
  examYear,
} = {}) {
  const rows = new Map();
  const sameScopeByQualification = new Map();
  for (const qualification of contract.qualifications) {
    sameScopeByQualification.set(
      qualification.slug,
      facts.filter(
        (fact) =>
          fact.qualificationSlug === qualification.slug &&
          fact.examYear === examYear,
      ),
    );
  }

  for (const qualification of contract.qualifications) {
    const launchScopes = limitedLaunchScopes[qualification.slug];
    const sameScope = sameScopeByQualification.get(qualification.slug) ?? [];
    for (const requirement of qualification.requirements) {
      const onlyWhenPublished = Boolean(
        requirement.conditions?.includes('only_when_officially_published'),
      );
      const isGated =
        ['required', 'conditional'].includes(requirement.requiredLevel) &&
        !onlyWhenPublished;
      for (const dimensions of expandDimensions(requirement.dimensions)) {
        const inLaunchScope =
          !launchScopes ||
          launchScopes.some((scope) => matchesDimensions(scope, dimensions));
        const scopedApproved = facts.filter(
          (fact) =>
            fact.qualificationSlug === qualification.slug &&
            fact.examYear === examYear &&
            matchesDimensions(fact, dimensions),
        );
        const scopedPending = isGated
          ? pendingFacts.filter(
              (fact) =>
                fact.qualificationSlug === qualification.slug &&
                fact.examYear === examYear &&
                matchesDimensions(fact, dimensions),
            )
          : [];

        for (const field of requirement.fields) {
          let status;
          if (requirement.requiredLevel === 'post_event') {
            status = scopedApproved.some((fact) =>
              matchesField(fact, field, dimensions),
            )
              ? 'satisfied'
              : 'post_event_skipped';
          } else if (!isGated || !inLaunchScope) {
            status = 'not_applicable';
          } else if (
            scopedApproved.some((fact) => matchesField(fact, field, dimensions))
          ) {
            status = 'satisfied';
          } else if (
            scopedPending.some((fact) =>
              matchesField(fact, field, dimensions, {
                requireProvenance: false,
              }),
            )
          ) {
            status = 'pending_review';
          } else if (requirement.requiredLevel === 'required') {
            status = 'missing_required';
          } else {
            status = 'missing_conditional';
          }

          const row = {
            qualificationSlug: qualification.slug,
            examYear,
            ...matrixDimensions(dimensions),
            field,
            requiredLevel: requirement.requiredLevel,
            status,
            dimensionMismatch:
              status.startsWith('missing') &&
              sameScope.some(
                (fact) =>
                  isUnlabelled(fact, dimensions) &&
                  matchesField(fact, field, dimensions),
              ),
            requirements: [
              {
                requiredLevel: requirement.requiredLevel,
                conditions: requirement.conditions ?? [],
                status,
              },
            ],
          };
          const key = matrixRowKey(row);
          rows.set(key, mergeMatrixRow(rows.get(key), row));
        }
      }
    }
  }

  const qualificationOrder = new Map(
    contract.qualifications.map((qualification, index) => [
      qualification.slug,
      index,
    ]),
  );
  const list = [...rows.values()].sort(
    (left, right) =>
      qualificationOrder.get(left.qualificationSlug) -
        qualificationOrder.get(right.qualificationSlug) ||
      left.field.localeCompare(right.field) ||
      matrixRowKey(left).localeCompare(matrixRowKey(right)),
  );

  const byStatus = emptyStatusCounts();
  const byField = {};
  const byQualification = {};
  for (const row of list) {
    byStatus[row.status] += 1;
    const field = (byField[row.field] ??= {
      total: 0,
      ...emptyStatusCounts(),
    });
    field.total += 1;
    field[row.status] += 1;
    const qualification = (byQualification[row.qualificationSlug] ??= {
      total: 0,
      ...emptyStatusCounts(),
    });
    qualification.total += 1;
    qualification[row.status] += 1;
  }

  return {
    version: 1,
    source: 'config/data-coverage-contract.json',
    contractVersion: contract.version,
    examYear,
    generatedAt: new Date().toISOString(),
    summary: {
      rows: list.length,
      byStatus,
      byField,
      byQualification,
    },
    rows: list,
  };
}

function renderMatrixCell(value) {
  return value == null || value === '' ? '-' : String(value);
}

export function renderCoverageMatrixMarkdown(matrix) {
  const lines = [];
  lines.push(`# 数据覆盖矩阵 ${matrix.examYear}`);
  lines.push('');
  lines.push(`- 生成时间：${matrix.generatedAt}`);
  lines.push(`- 契约版本：v${matrix.contractVersion}`);
  lines.push(`- 契约文件：${matrix.source}`);
  lines.push(`- 行数：${matrix.summary.rows}`);
  lines.push('');
  lines.push('## 状态统计');
  lines.push('');
  lines.push('| 状态 | 行数 |');
  lines.push('| --- | --- |');
  for (const status of COVERAGE_MATRIX_STATUSES) {
    lines.push(`| ${status} | ${matrix.summary.byStatus[status]} |`);
  }
  lines.push('');
  lines.push('## 按资格');
  lines.push('');
  lines.push(
    '| 资格 | 合计 | satisfied | missing_required | missing_conditional | not_applicable | post_event_skipped | pending_review |',
  );
  lines.push('| --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const [slug, counts] of Object.entries(matrix.summary.byQualification)) {
    lines.push(
      `| ${slug} | ${counts.total} | ${counts.satisfied} | ${counts.missing_required} | ${counts.missing_conditional} | ${counts.not_applicable} | ${counts.post_event_skipped} | ${counts.pending_review} |`,
    );
  }
  lines.push('');
  lines.push('## 明细');
  for (const slug of Object.keys(matrix.summary.byQualification)) {
    const rows = matrix.rows.filter((row) => row.qualificationSlug === slug);
    lines.push('');
    lines.push(`### ${slug}`);
    lines.push('');
    lines.push(
      '| provider | level | component | delivery | payment | field | requiredLevel | status |',
    );
    lines.push('| --- | --- | --- | --- | --- | --- | --- | --- |');
    for (const row of rows) {
      lines.push(
        `| ${renderMatrixCell(row.providerId)} | ${renderMatrixCell(row.examLevelId)} | ${renderMatrixCell(row.examComponent)} | ${renderMatrixCell(row.deliveryMode)} | ${renderMatrixCell(row.paymentMethod)} | ${row.field} | ${row.requiredLevel} | ${row.status} |`,
      );
    }
  }
  lines.push('');
  return lines.join('\n');
}

function parseMatrixArgs(argv) {
  const options = { examYear: undefined, outDir: undefined };
  for (const arg of argv) {
    if (arg.startsWith('--year=')) {
      const raw = arg.slice('--year='.length).trim();
      const value = Number(raw);
      if (!Number.isInteger(value) || value < 2000 || value > 2100) {
        throw new Error(
          `--year must be an integer between 2000 and 2100: ${raw}`,
        );
      }
      options.examYear = value;
    } else if (arg.startsWith('--out=')) {
      const value = arg.slice('--out='.length).trim();
      if (!value) throw new Error('--out requires a value');
      options.outDir = value;
    } else {
      throw new Error(`unknown option: ${arg}`);
    }
  }
  return options;
}

async function runCoverageMatrixCli() {
  let options;
  try {
    options = parseMatrixArgs(process.argv.slice(2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    console.error(
      'Usage: node scripts/mvp-coverage.mjs [--year=YYYY] [--out=DIR]',
    );
    process.exitCode = 2;
    return;
  }

  const examYear =
    options.examYear ??
    Number(
      new Intl.DateTimeFormat('en', {
        timeZone: 'Asia/Tokyo',
        year: 'numeric',
      }).format(new Date()),
    );

  if (!process.env.DATABASE_URL) {
    console.log(
      JSON.stringify({
        status: 'not_run',
        reason: 'DATABASE_URL is required for the coverage matrix',
      }),
    );
    process.exitCode = 0;
    return;
  }

  const { Client } = await import('pg');
  const { auditProvenanceRow, isSanitizedCiFixture } =
    await import('./provenance-audit-lib.mjs');
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 5000,
  });

  try {
    await client.connect();
    await client.query('BEGIN READ ONLY');
    const approved = await client.query(
      `
      SELECT f.id AS fact_id, q.slug AS qualification_slug,
        c.provider_id, c.exam_level_id, c.exam_component, c.delivery_mode,
        c.payment_method, c.exam_year, c.exam_session, c.fact_key,
        fr.display_value, c.value_type, fr.normalized_value,
        c.source_id, c.source_snapshot_id, s.id AS snapshot_id,
        src.canonical_url, src.allowed_domain,
        s.source_id AS snapshot_source_id, s.synthetic AS snapshot_synthetic,
        s.content_hash, s.object_key, s.retrieved_at AS snapshot_retrieved_at,
        latest_review.decision AS latest_review_decision,
        latest_review.created_at AS latest_review_at
      FROM facts f
      JOIN fact_revisions fr ON fr.id=f.current_revision_id
      JOIN candidate_facts c ON c.id=fr.candidate_fact_id
      JOIN qualifications q ON q.id=f.qualification_id
      LEFT JOIN snapshots s ON s.id=c.source_snapshot_id
      LEFT JOIN sources src ON src.id=c.source_id
      LEFT JOIN LATERAL (
        SELECT decision, created_at FROM reviews r
        WHERE r.candidate_fact_id=c.id
        ORDER BY r.created_at DESC, r.id DESC LIMIT 1
      ) latest_review ON true
      WHERE f.status='approved' AND fr.status='approved'
        AND c.status='approved' AND c.synthetic=false
        AND c.exam_year=$1
      ORDER BY q.slug, c.fact_key, f.id
    `,
      [examYear],
    );
    const pending = await client.query(
      `
      SELECT q.slug AS qualification_slug,
        c.provider_id, c.exam_level_id, c.exam_component, c.delivery_mode,
        c.payment_method, c.exam_year, c.fact_key
      FROM candidate_facts c
      JOIN qualifications q ON q.id=c.qualification_id
      WHERE c.status='pending_review' AND c.synthetic=false
        AND c.exam_year=$1
      ORDER BY q.slug, c.fact_key
    `,
      [examYear],
    );
    await client.query('COMMIT');

    const sanitizedCiFixture = isSanitizedCiFixture(approved.rows);
    const sanitizationArtifacts = new Set([
      'snapshot_not_real',
      'final_review_not_approved',
      'review_timestamp_missing',
    ]);
    const facts = approved.rows.map((row) => {
      const issues = auditProvenanceRow(row).issues;
      const verified = sanitizedCiFixture
        ? issues.every((issue) => sanitizationArtifacts.has(issue))
        : issues.length === 0;
      return {
        qualificationSlug: row.qualification_slug,
        providerId: row.provider_id,
        examLevelId: row.exam_level_id,
        examComponent: row.exam_component,
        deliveryMode: row.delivery_mode,
        paymentMethod: row.payment_method,
        examYear: row.exam_year,
        factKey: row.fact_key,
        sourceUrl: row.canonical_url,
        provenanceStatus: verified ? 'verified' : 'incomplete',
        officialVerifiedAt: verified
          ? (row.latest_review_at ??
            (sanitizedCiFixture ? row.snapshot_retrieved_at : undefined))
          : undefined,
      };
    });
    const pendingFacts = pending.rows.map((row) => ({
      qualificationSlug: row.qualification_slug,
      providerId: row.provider_id,
      examLevelId: row.exam_level_id,
      examComponent: row.exam_component,
      deliveryMode: row.delivery_mode,
      paymentMethod: row.payment_method,
      examYear: row.exam_year,
      factKey: row.fact_key,
    }));

    const matrix = buildCoverageMatrix({
      facts,
      pendingFacts,
      examYear,
    });
    const detailed = evaluateMvpCoverageDetailed(facts, examYear);
    matrix.approvedFacts = facts.length;
    matrix.pendingFacts = pendingFacts.length;
    matrix.sanitizedCiFixture = sanitizedCiFixture;
    // Cross-check: the matrix is an expansion of the same detail evaluation, so
    // the gated gap rows must add up to evaluateMvpCoverageDetailed().gaps.
    matrix.detailedCoverage = {
      expected: detailed.expected,
      satisfied: detailed.satisfied,
      notApplicable: detailed.notApplicable,
      gaps: detailed.gaps.length,
      matrixGaps:
        matrix.summary.byStatus.missing_required +
        matrix.summary.byStatus.missing_conditional,
    };

    const jstDate = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Tokyo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
    const outputDir = path.resolve(
      options.outDir ?? process.env.COVERAGE_OUT_DIR ?? 'var/coverage',
    );
    mkdirSync(outputDir, { recursive: true });
    const json = `${JSON.stringify(matrix, null, 2)}\n`;
    const markdown = renderCoverageMatrixMarkdown(matrix);
    for (const name of [`coverage-matrix-${jstDate}.json`, 'latest.json']) {
      writeFileSync(path.join(outputDir, name), json, 'utf8');
    }
    for (const name of [`coverage-matrix-${jstDate}.md`, 'latest.md']) {
      writeFileSync(path.join(outputDir, name), markdown, 'utf8');
    }

    console.log(
      JSON.stringify(
        {
          status: 'ok',
          examYear,
          approvedFacts: facts.length,
          pendingFacts: pendingFacts.length,
          rows: matrix.summary.rows,
          byStatus: matrix.summary.byStatus,
          outputDir: path
            .relative(process.cwd(), outputDir)
            .split(path.sep)
            .join('/'),
        },
        null,
        2,
      ),
    );
  } catch (error) {
    console.error(
      JSON.stringify({
        status: 'error',
        reason: 'coverage matrix could not read the database',
        message: error instanceof Error ? error.message : String(error),
        code: error?.code ?? 'UNKNOWN',
      }),
    );
    process.exitCode = 2;
  } finally {
    await client.end();
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  await runCoverageMatrixCli();
}
