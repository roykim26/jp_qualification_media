import assert from 'node:assert/strict';
import test from 'node:test';
import { spawnSync } from 'node:child_process';
import {
  buildCoverageMatrix,
  evaluateMvpCoverage,
  evaluateMvpCoverageDetailed,
  mvpGapKey,
  renderCoverageMatrixMarkdown,
  splitGapsAgainstBaseline,
} from './mvp-coverage.mjs';

function fact(overrides = {}) {
  return {
    qualificationSlug: 'bookkeeping',
    examYear: 2026,
    examLevelId: 'bookkeeping:2',
    deliveryMode: 'unified',
    factKey: 'fee',
    sourceUrl: 'https://example.test/official',
    provenanceStatus: 'verified',
    officialVerifiedAt: '2026-11-10T00:00:00Z',
    ...overrides,
  };
}

test('empty conditional scopes remain visible as MVP gaps', () => {
  const gaps = evaluateMvpCoverage([], 2026);
  for (const qualificationSlug of ['it-passport', 'fundamental-it-engineer']) {
    assert.ok(
      gaps.some(
        (gap) =>
          gap.qualificationSlug === qualificationSlug && gap.field === 'fee',
      ),
    );
  }
});

test('one bookkeeping level cannot satisfy a different level', () => {
  const gaps = evaluateMvpCoverage([fact()], 2026).filter(
    (gap) => gap.qualificationSlug === 'bookkeeping' && gap.field === 'fee',
  );
  assert.equal(
    gaps.some(
      (gap) =>
        gap.dimensions.examLevelId === 'bookkeeping:2' &&
        gap.dimensions.deliveryMode === 'unified',
    ),
    false,
  );
  assert.ok(gaps.some((gap) => gap.dimensions.examLevelId === 'bookkeeping:3'));
  assert.ok(gaps.some((gap) => gap.dimensions.deliveryMode === 'network'));
});

test('FP checks each launched provider, level and component without expanding the launch scope', () => {
  const gaps = evaluateMvpCoverage([], 2026).filter(
    (gap) => gap.qualificationSlug === 'fp',
  );
  assert.ok(
    gaps.some(
      (gap) =>
        gap.dimensions.providerId === 'jafp' &&
        gap.dimensions.examLevelId === 'fp:3' &&
        gap.dimensions.examComponent === 'practical:asset-design',
    ),
  );
  assert.equal(
    gaps.some(
      (gap) =>
        gap.dimensions.providerId === 'kinzai' &&
        gap.dimensions.examLevelId === 'fp:2',
    ),
    false,
  );
  assert.equal(
    gaps.some(
      (gap) =>
        gap.dimensions.providerId === 'jafp' &&
        gap.dimensions.examLevelId === 'fp:1',
    ),
    false,
  );
});

for (const component of ['a', 'b']) {
  test(`FE subject ${component} keys satisfy only their own explicitly scoped component`, () => {
    const other = component === 'a' ? 'b' : 'a';
    const gaps = evaluateMvpCoverage(
      ['time', 'question_count', 'format'].map((suffix) =>
        fact({
          qualificationSlug: 'fundamental-it-engineer',
          examLevelId: null,
          deliveryMode: 'cbt',
          examComponent: `subject-${component}`,
          factKey: `exam_subject_${component}_${suffix}`,
        }),
      ),
      2026,
    ).filter((gap) => gap.qualificationSlug === 'fundamental-it-engineer');
    for (const field of ['exam_time', 'question_count', 'question_format']) {
      assert.equal(
        gaps.some(
          (gap) =>
            gap.field === field &&
            gap.dimensions.examComponent === `subject-${component}`,
        ),
        false,
      );
      assert.ok(
        gaps.some(
          (gap) =>
            gap.field === field &&
            gap.dimensions.examComponent === `subject-${other}`,
        ),
      );
    }
  });
}

test('unscoped FE subject keys do not satisfy an explicitly scoped component', () => {
  const gaps = evaluateMvpCoverage(
    [
      fact({
        qualificationSlug: 'fundamental-it-engineer',
        examLevelId: null,
        deliveryMode: 'cbt',
        examComponent: null,
        factKey: 'exam_subject_a_format',
      }),
    ],
    2026,
  );
  assert.ok(
    gaps.some(
      (gap) =>
        gap.qualificationSlug === 'fundamental-it-engineer' &&
        gap.field === 'question_format' &&
        gap.dimensions.examComponent === 'subject-a',
    ),
  );
});

test('past-year facts cannot satisfy the release year', () => {
  const gaps = evaluateMvpCoverage([fact()], 2027);
  assert.ok(
    gaps.some(
      (gap) =>
        gap.qualificationSlug === 'bookkeeping' &&
        gap.field === 'fee' &&
        gap.dimensions.examLevelId === 'bookkeeping:2' &&
        gap.dimensions.deliveryMode === 'unified',
    ),
  );
});

test('fixture metadata never counts as official verification', () => {
  const gaps = evaluateMvpCoverage(
    [fact({ provenanceStatus: 'fixture' })],
    2026,
  ).filter(
    (gap) =>
      gap.qualificationSlug === 'bookkeeping' &&
      gap.dimensions.examLevelId === 'bookkeeping:2' &&
      gap.dimensions.deliveryMode === 'unified',
  );
  assert.ok(gaps.some((gap) => gap.field === 'source_url'));
  assert.ok(gaps.some((gap) => gap.field === 'official_verified_at'));
});

test('optional history and unpublished CBT dates do not block the core MVP', () => {
  const gaps = evaluateMvpCoverage([], 2026);
  assert.equal(
    gaps.some((gap) => gap.field === 'pass_rate'),
    false,
  );
  assert.equal(
    gaps.some(
      (gap) =>
        gap.qualificationSlug === 'it-passport' && gap.field === 'exam_date',
    ),
    false,
  );
  assert.ok(
    gaps.some(
      (gap) =>
        gap.qualificationSlug === 'takken' &&
        gap.field === 'payment_deadline' &&
        gap.dimensions.paymentMethod === 'pay_easy',
    ),
  );
});

test('a gap whose fact exists with an unlabelled dimension is a labelling problem', () => {
  const gaps = evaluateMvpCoverage(
    [
      fact({
        qualificationSlug: 'it-passport',
        examLevelId: null,
        deliveryMode: null,
        factKey: 'fee',
      }),
    ],
    2026,
  ).filter((gap) => gap.qualificationSlug === 'it-passport');
  assert.ok(
    gaps.some((gap) => gap.field === 'fee' && gap.dimensionMismatch === true),
  );
  assert.ok(
    gaps.some(
      (gap) => gap.field === 'exam_method' && gap.dimensionMismatch === false,
    ),
  );
});

test('a fact belonging to a different dimension value is not a labelling problem', () => {
  // bookkeeping:1 fee is a real, separately scoped fact. It must never be read
  // as evidence for the bookkeeping:3 gap.
  const gaps = evaluateMvpCoverage(
    [
      fact({
        qualificationSlug: 'bookkeeping',
        examLevelId: 'bookkeeping:1',
        deliveryMode: 'unified',
        factKey: 'fee',
      }),
    ],
    2026,
  ).filter(
    (gap) => gap.qualificationSlug === 'bookkeeping' && gap.field === 'fee',
  );
  for (const gap of gaps) {
    assert.equal(
      gap.dimensionMismatch,
      false,
      `bookkeeping:1 must not label the ${JSON.stringify(gap.dimensions)} gap`,
    );
  }
});

test('question_count launches on the published child components, not the parent', () => {
  const gaps = evaluateMvpCoverage(
    [
      fact({
        qualificationSlug: 'fp',
        providerId: 'kinzai',
        examLevelId: 'fp:1',
        examComponent: 'academic:basic',
        deliveryMode: 'pbt',
        factKey: 'question_count',
      }),
    ],
    2026,
  ).filter(
    (gap) =>
      gap.qualificationSlug === 'fp' &&
      gap.field === 'question_count' &&
      gap.dimensions.providerId === 'kinzai' &&
      gap.dimensions.examLevelId === 'fp:1',
  );
  // The owner-approved split removed question_count from the parent academic
  // requirement; only the still-missing 応用編 child may report a gap.
  assert.deepEqual(
    gaps.map((gap) => gap.dimensions.examComponent),
    ['academic:applied'],
  );
  assert.equal(gaps[0].dimensionMismatch, false);
});

function matrixRow(matrix, slug, field, dimensions = {}) {
  return matrix.rows.find(
    (row) =>
      row.qualificationSlug === slug &&
      row.field === field &&
      Object.entries(dimensions).every(([key, value]) => row[key] === value),
  );
}

test('coverage matrix expands every contract cell with its own status', () => {
  const matrix = buildCoverageMatrix({
    facts: [],
    pendingFacts: [],
    examYear: 2026,
  });
  assert.ok(matrix.summary.rows > 0);
  assert.equal(
    matrix.summary.rows,
    Object.values(matrix.summary.byStatus).reduce(
      (sum, count) => sum + count,
      0,
    ),
  );
  // The three required families must be visible, not collapsed into "gaps".
  assert.ok(matrix.summary.byStatus.missing_required > 0);
  assert.ok(matrix.summary.byStatus.missing_conditional > 0);
  assert.ok(matrix.summary.byStatus.not_applicable > 0);
  assert.ok(matrix.summary.byStatus.post_event_skipped > 0);
  assert.equal(matrix.summary.byStatus.pending_review, 0);

  const fee = matrixRow(matrix, 'bookkeeping', 'fee', {
    examLevelId: 'bookkeeping:2',
    deliveryMode: 'unified',
  });
  assert.equal(fee.status, 'missing_required');
  assert.equal(fee.requiredLevel, 'required');

  // The matrix must expand the same detail evaluation, not a second opinion.
  const detailed = evaluateMvpCoverageDetailed([], 2026);
  assert.equal(
    matrix.summary.byStatus.missing_required +
      matrix.summary.byStatus.missing_conditional,
    detailed.gaps.length,
  );
});

test('coverage matrix marks an approved fact as satisfied', () => {
  const matrix = buildCoverageMatrix({
    facts: [fact()],
    pendingFacts: [],
    examYear: 2026,
  });
  const row = matrixRow(matrix, 'bookkeeping', 'fee', {
    examLevelId: 'bookkeeping:2',
    deliveryMode: 'unified',
  });
  assert.equal(row.status, 'satisfied');
});

test('coverage matrix keeps pending candidates separate from missing facts', () => {
  const matrix = buildCoverageMatrix({
    facts: [],
    pendingFacts: [
      {
        qualificationSlug: 'takken',
        examYear: 2026,
        paymentMethod: 'convenience_store',
        factKey: 'payment_deadline',
      },
    ],
    examYear: 2026,
  });
  const pending = matrixRow(matrix, 'takken', 'payment_deadline', {
    paymentMethod: 'convenience_store',
  });
  const stillMissing = matrixRow(matrix, 'takken', 'payment_deadline', {
    paymentMethod: 'pay_easy',
  });
  assert.equal(pending.status, 'pending_review');
  assert.equal(stillMissing.status, 'missing_conditional');
});

test('coverage matrix reports not_applicable and post_event_skipped explicitly', () => {
  const matrix = buildCoverageMatrix({ facts: [], examYear: 2026 });
  const notApplicable = matrixRow(
    matrix,
    'fundamental-it-engineer',
    'application_rule',
    { deliveryMode: 'cbt' },
  );
  assert.equal(notApplicable.status, 'not_applicable');
  assert.equal(notApplicable.requiredLevel, 'not_applicable');

  const postEvent = matrixRow(matrix, 'takken', 'pass_rate');
  assert.equal(postEvent.status, 'post_event_skipped');
  assert.equal(postEvent.requiredLevel, 'post_event');
});

test('coverage matrix markdown renders status totals and per-row axes', () => {
  const markdown = renderCoverageMatrixMarkdown(
    buildCoverageMatrix({ facts: [], examYear: 2026 }),
  );
  assert.ok(markdown.includes('# 数据覆盖矩阵 2026'));
  assert.ok(markdown.includes('## 状态统计'));
  assert.ok(markdown.includes('| pending_review | 0 |'));
  assert.ok(markdown.includes('### bookkeeping'));
  assert.ok(markdown.includes('| field | requiredLevel | status |'));
});

test('coverage matrix CLI without a database reports not_run', () => {
  const result = spawnSync(process.execPath, ['scripts/mvp-coverage.mjs'], {
    cwd: new URL('..', import.meta.url),
    encoding: 'utf8',
    env: { ...process.env, DATABASE_URL: '' },
  });
  assert.equal(result.status, 0);
  assert.equal(JSON.parse(result.stdout).status, 'not_run');
});

test('a fact from another qualification or year never counts as a labelling problem', () => {
  // Both halves have to be exercised separately: a case that changes the
  // qualification AND the year at once cannot tell which half the code ignores.
  const cases = [
    { label: 'another qualification', fact: { qualificationSlug: 'takken' } },
    {
      label: 'another year',
      fact: { qualificationSlug: 'it-passport', examYear: 2025 },
    },
  ];
  for (const { label, fact: overrides } of cases) {
    const gaps = evaluateMvpCoverage(
      [fact({ deliveryMode: null, factKey: 'fee', ...overrides })],
      2026,
    ).filter(
      (gap) => gap.qualificationSlug === 'it-passport' && gap.field === 'fee',
    );
    assert.ok(gaps.length > 0);
    for (const gap of gaps)
      assert.equal(
        gap.dimensionMismatch,
        false,
        `a fact from ${label} must not label this gap`,
      );
  }
});

test('MVP audit without a database reports not_run with a non-success exit code', () => {
  const result = spawnSync(process.execPath, ['scripts/audit-mvp.mjs'], {
    cwd: new URL('..', import.meta.url),
    encoding: 'utf8',
    env: { ...process.env, DATABASE_URL: '' },
  });
  assert.equal(result.status, 2);
  assert.equal(JSON.parse(result.stdout).status, 'not_run');
});

test('MVP audit rejects malformed year arguments before connecting', () => {
  for (const argument of ['--year=NaN', '--year=1999', '--unknown']) {
    const result = spawnSync(
      process.execPath,
      ['scripts/audit-mvp.mjs', argument],
      {
        cwd: new URL('..', import.meta.url),
        encoding: 'utf8',
        env: { ...process.env, DATABASE_URL: '' },
      },
    );
    assert.equal(result.status, 2);
    assert.match(result.stderr, /Usage:/);
  }
});

test('gap keys are year-independent and dimension-order-stable', () => {
  const gap = {
    qualificationSlug: 'bookkeeping',
    examYear: 2026,
    field: 'fee',
    dimensions: { unified: 'x', examLevelId: 'bookkeeping:2' },
  };
  assert.equal(
    mvpGapKey(gap),
    'bookkeeping|fee|examLevelId=bookkeeping:2|unified=x',
  );
  assert.equal(
    mvpGapKey({
      ...gap,
      examYear: 2027,
      dimensions: { unified: 'x', examLevelId: 'bookkeeping:2' },
    }),
    mvpGapKey(gap),
  );
  assert.equal(
    mvpGapKey({ qualificationSlug: 'fp', field: 'fee', dimensions: {} }),
    'fp|fee',
  );
});

test('the soft gate splits known gaps from new ones', () => {
  const gaps = [
    { qualificationSlug: 'fp', field: 'fee', dimensions: {} },
    { qualificationSlug: 'takken', field: 'fee', dimensions: {} },
  ];
  const baseline = { gapKeys: ['fp|fee'] };
  const { knownGaps, newGaps } = splitGapsAgainstBaseline(gaps, baseline);
  assert.deepEqual(
    knownGaps.map((gap) => gap.qualificationSlug),
    ['fp'],
  );
  assert.deepEqual(
    newGaps.map((gap) => gap.qualificationSlug),
    ['takken'],
  );
  const withoutBaseline = splitGapsAgainstBaseline(gaps, null);
  assert.equal(withoutBaseline.knownGaps.length, 0);
  assert.equal(withoutBaseline.newGaps.length, 2);
});
