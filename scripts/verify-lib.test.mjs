import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluateCoverage,
  evaluatePublicPage,
  evaluateSitemapRoutes,
  expectedCoverageStatus,
  launchGate,
  qualificationWebRoutes,
} from './verify-lib.mjs';
import baseline from '../config/release-gate-baseline.json' with { type: 'json' };
import coverageContract from '../config/data-coverage-contract.json' with { type: 'json' };

test('launch gate contains twenty-two unique qualifications with positive fact baselines', () => {
  assert.equal(launchGate.length, 22);
  assert.equal(new Set(launchGate.map((item) => item.slug)).size, 22);
  assert.deepEqual(
    launchGate.map((item) => item.slug),
    [
      'takken',
      'gyoseishoshi',
      'it-passport',
      'fundamental-it-engineer',
      'bookkeeping',
      'fp',
      'kashikin-shuninsha',
      'chintai-kanrishi',
      'kanri-gyomu-shuninsha',
      'mansion-kanrishi',
      'kaigo-fukushishi',
      'information-security-management',
      'hisho-kentei',
      'business-law-kentei',
      'tsukanshi',
      'information-security-specialist',
      'electrician-second',
      'health-supervisor-first',
      'kikenbutsu-otsu-4',
      'doboku-2',
      'kenchiku-2',
      'hoikushi',
    ],
  );
  assert.ok(
    launchGate.every(
      (item) => Number.isInteger(item.expectedFacts) && item.expectedFacts > 0,
    ),
  );
  assert.ok(launchGate.every((item) => item.pageContains.length > 0));
  assert.equal(qualificationWebRoutes.length, 5);
  assert.equal(launchGate.length * qualificationWebRoutes.length, 110);
  assert.equal(baseline.version, 1);
  assert.deepEqual(launchGate, baseline.qualifications);
});

test('coverage gate reports field and dimension gaps even when fact counts are high', () => {
  const gaps = evaluateCoverage(
    'bookkeeping',
    [
      {
        examYear: 2026,
        factKey: 'exam_method',
        examLevelId: 'bookkeeping:2',
        deliveryMode: 'network',
      },
      {
        examYear: 2026,
        factKey: 'fee',
        examLevelId: 'bookkeeping:2',
        deliveryMode: 'network',
      },
    ],
    2026,
  );
  assert.ok(
    gaps.some(
      (gap) =>
        gap.field === 'exam_time' && gap.dimensions.deliveryMode === 'network',
    ),
  );
  assert.ok(gaps.some((gap) => gap.dimensions.deliveryMode === 'unified'));
});

test('only_when_officially_published fields do not gap before publication', () => {
  // A CBT qualification has facts for the conditional scope, which previously
  // woke the whole requirement up and demanded annual application/exam dates
  // the official source does not publish.  The condition now stays per-field.
  const facts = [
    { examYear: 2026, deliveryMode: 'cbt', factKey: 'fee' },
    {
      examYear: 2026,
      deliveryMode: 'cbt',
      factKey: 'application_open_2026_may_sessions',
    },
  ];
  const gaps = evaluateCoverage('it-passport', facts, 2026);
  assert.deepEqual(
    gaps.filter((gap) =>
      ['application_deadline', 'exam_date', 'result_date'].includes(gap.field),
    ),
    [],
  );
  // Other required fields are still reported, so the condition does not mute
  // the whole scope.
  assert.ok(gaps.some((gap) => gap.field === 'booking_window'));
});

test('FE subject facts satisfy component-scoped coverage without renaming', () => {
  const base = {
    examYear: 2026,
    providerId: null,
    examLevelId: null,
    paymentMethod: null,
    deliveryMode: 'cbt',
    sourceUrl: 'https://www.ipa.go.jp/x',
    provenanceStatus: 'verified',
    officialVerifiedAt: '2026-11-10T00:00:00.000Z',
  };
  const facts = [
    ['exam_method', null],
    ['exam_schedule', null],
    ['fee', null],
    ['suspension_period', null],
    ['exam_subject_a_time', 'subject-a'],
    ['exam_subject_a_format', 'subject-a'],
    ['exam_subject_a_question_count', 'subject-a'],
    ['exam_subject_b_time', 'subject-b'],
    ['exam_subject_b_format', 'subject-b'],
    ['exam_subject_b_question_count', 'subject-b'],
  ].map(([factKey, examComponent]) => ({ ...base, factKey, examComponent }));

  const gaps = evaluateCoverage('fundamental-it-engineer', facts, 2026);
  assert.deepEqual(
    gaps.map((gap) => gap.field).sort(),
    ['eligibility', 'passing_standard', 'scoring_method'].sort(),
  );

  const misnamed = facts.map((fact) => ({
    ...fact,
    factKey: fact.factKey.replace('exam_subject_', 'subject_'),
  }));
  const scopedGaps = evaluateCoverage(
    'fundamental-it-engineer',
    misnamed,
    2026,
  );
  assert.ok(scopedGaps.some((gap) => gap.field === 'exam_time'));
});

test('coverage gaps require the partial public status', () => {
  assert.equal(expectedCoverageStatus([]), 'verified');
  assert.equal(
    expectedCoverageStatus([{ field: 'fee' }]),
    'partially_announced',
  );
});

test('empty section pages are accepted only as noindex empty states', () => {
  const page = evaluatePublicPage({
    suffix: 'pass-rate/',
    html: '<meta name="robots" content="noindex,follow"><h2>合格率・合格基準：公開できる公式情報はありません</h2><p>宅地建物取引士</p><p>合格率・合格基準</p>',
    statusLabel: '一部発表済み',
    pageContains: '宅地建物取引士',
    marker: '合格率・合格基準',
  });
  assert.deepEqual(page, { indexable: false, errors: [] });

  const missingMessage = evaluatePublicPage({
    suffix: 'pass-rate/',
    html: '<meta name="robots" content="noindex,follow">宅地建物取引士 合格率・合格基準',
    statusLabel: '一部発表済み',
    pageContains: '宅地建物取引士',
    marker: '合格率・合格基準',
  });
  assert.equal(missingMessage.indexable, false);
  assert.ok(
    missingMessage.errors.some((error) => error.includes('empty-section')),
  );
});

test('overview pages stay indexable and keep the publication status', () => {
  const page = evaluatePublicPage({
    suffix: '',
    html: '<meta name="robots" content="noindex,follow">宅地建物取引士',
    statusLabel: '公式確認済み',
    pageContains: '宅地建物取引士',
  });
  assert.equal(page.indexable, false);
  assert.ok(page.errors.includes('Web overview must stay indexable'));
  assert.ok(page.errors.some((error) => error.includes('公式確認済み')));
});

test('sitemap lists section pages if and only if they are indexable', () => {
  const sitemapXml =
    '<urlset><url><loc>https://example.test/shikaku/takken/</loc></url><url><loc>https://example.test/shikaku/takken/application/</loc></url></urlset>';
  assert.deepEqual(
    evaluateSitemapRoutes({
      routes: [
        { path: '/shikaku/takken/', indexable: true },
        { path: '/shikaku/takken/application/', indexable: true },
        { path: '/shikaku/takken/pass-rate/', indexable: false },
      ],
      sitemapXml,
    }),
    [],
  );
  assert.deepEqual(
    evaluateSitemapRoutes({
      routes: [
        { path: '/shikaku/takken/', indexable: false },
        { path: '/shikaku/takken/pass-rate/', indexable: true },
      ],
      sitemapXml,
    }),
    [
      'Sitemap lists the noindex /shikaku/takken/ page',
      'Sitemap missing the indexable /shikaku/takken/pass-rate/ page',
    ],
  );
  assert.deepEqual(
    evaluateSitemapRoutes({
      routes: [{ path: '/shikaku/takken/', indexable: true }],
      sitemapXml:
        '<urlset><url><loc>https://example.test/shikaku/takken/application/</loc></url></urlset>',
    }),
    ['Sitemap missing the indexable /shikaku/takken/ page'],
  );
  assert.deepEqual(
    evaluateSitemapRoutes({
      routes: [],
      sitemapXml: `${sitemapXml}?year=2026`,
    }),
    ['Sitemap lists a parameter-filtered page'],
  );
  // G-02: sorting parameters are parameter variants too, so they must never
  // reach sitemap.xml either.
  assert.deepEqual(
    evaluateSitemapRoutes({
      routes: [],
      sitemapXml: `${sitemapXml}?sort=pass_rate&order=desc`,
    }),
    ['Sitemap lists a parameter-filtered page'],
  );
  assert.deepEqual(
    evaluateSitemapRoutes({
      routes: [],
      sitemapXml: `${sitemapXml}?order=asc`,
    }),
    ['Sitemap lists a parameter-filtered page'],
  );
  // ADR 0002 §7: the update list stays in the sitemap, per-fact entry pages do
  // not.
  assert.deepEqual(
    evaluateSitemapRoutes({
      routes: [],
      sitemapXml:
        '<urlset><url><loc>https://example.test/updates/</loc></url></urlset>',
    }),
    [],
  );
  assert.deepEqual(
    evaluateSitemapRoutes({
      routes: [],
      sitemapXml:
        '<urlset><url><loc>https://example.test/updates/change%3Aabc/</loc></url></urlset>',
    }),
    ['Sitemap lists the noindex /updates/change%3Aabc/ page'],
  );
});

test('coverage gate fails after a required fact is removed and ignores duplicate noise', () => {
  const facts = [
    { examYear: 2026, factKey: 'exam_method' },
    { examYear: 2026, factKey: 'eligibility' },
    { examYear: 2026, factKey: 'fee' },
    { examYear: 2026, factKey: 'passing_standard' },
  ];
  assert.equal(evaluateCoverage('takken', facts, 2026).length > 0, true);
  const withoutFee = facts.filter((fact) => fact.factKey !== 'fee');
  withoutFee.push(
    ...Array.from({ length: 20 }, () => ({
      examYear: 2026,
      factKey: 'description',
    })),
  );
  const gaps = evaluateCoverage('takken', withoutFee, 2026);
  assert.ok(gaps.some((gap) => gap.field === 'fee'));
});

test('payment deadlines remain isolated by payment method', () => {
  // Both payment_deadline requirements are `conditional` since the 2026 rules
  // were superseded (owner decision 2026-11-26): a slot is only assessed once
  // some fact carries that payment method for the coverage year. The pay_easy
  // slot is activated here by a fee fact, and the convenience_store deadline
  // must not satisfy it.
  const gaps = evaluateCoverage(
    'takken',
    [
      {
        examYear: 2026,
        factKey: 'payment_deadline',
        paymentMethod: 'convenience_store',
      },
      {
        examYear: 2026,
        factKey: 'fee',
        paymentMethod: 'pay_easy',
      },
    ],
    2026,
  );
  assert.equal(
    gaps.some(
      (gap) =>
        gap.field === 'payment_deadline' &&
        gap.dimensions.paymentMethod === 'convenience_store',
    ),
    false,
  );
  assert.equal(
    gaps.some(
      (gap) =>
        gap.field === 'payment_deadline' &&
        gap.dimensions.paymentMethod === 'pay_easy',
    ),
    true,
  );
});

test('exam_dates satisfies the frozen exam_date coverage requirement', () => {
  const qualification = coverageContract.qualifications.find(
    (item) => item.slug === 'fp',
  );
  const requirement = qualification.requirements.find(
    (item) =>
      item.dimensions.providerId === 'kinzai' &&
      item.dimensions.examComponent === 'practical:asset-consulting',
  );
  const facts = requirement.fields.map((factKey) => ({
    examYear: 2026,
    factKey: factKey === 'exam_date' ? 'exam_dates' : factKey,
    sourceUrl: 'https://www.kinzai.or.jp/fp/nittei-fp/48581.html',
    provenanceStatus: 'fixture',
    ...requirement.dimensions,
  }));
  const gaps = evaluateCoverage('fp', facts, 2026).filter(
    (gap) => gap.dimensions.examComponent === 'practical:asset-consulting',
  );
  assert.equal(
    gaps.some((gap) => gap.field === 'exam_date'),
    false,
  );
});

test('fixture provenance blocks the verified status without hiding business coverage', () => {
  const qualification = coverageContract.qualifications.find(
    (item) => item.slug === 'takken',
  );
  const facts = qualification.requirements
    .filter((requirement) => requirement.requiredLevel === 'required')
    .flatMap((requirement) =>
      requirement.fields
        .filter(
          (field) => field !== 'source_url' && field !== 'official_verified_at',
        )
        .map((factKey) => ({
          examYear: 2026,
          factKey,
          sourceUrl: 'https://www.retio.or.jp/exam/',
          provenanceStatus: 'fixture',
          ...requirement.dimensions,
        })),
    );
  const gaps = evaluateCoverage('takken', facts, 2026);
  assert.equal(
    gaps.some(
      (gap) =>
        gap.field === 'official_verified_at' &&
        gap.reason === 'missing approved provenance',
    ),
    true,
  );
  assert.equal(
    gaps.filter(
      (gap) =>
        gap.field !== 'source_url' && gap.field !== 'official_verified_at',
    ).length,
    0,
  );
  assert.equal(expectedCoverageStatus(gaps), 'partially_announced');
});

test('year-agnostic stable fields cover a future schedule year', () => {
  const dims = {
    providerId: 'jafp',
    examLevelId: 'fp:2',
    examComponent: 'academic',
    deliveryMode: 'cbt',
  };
  const provenance = {
    sourceUrl: 'https://www.jafp.or.jp/exam/outline/',
    provenanceStatus: 'verified',
    officialVerifiedAt: '2026-11-01T00:00:00.000Z',
  };
  const stable = [
    'eligibility',
    'fee',
    'exam_method',
    'exam_time',
    'question_count',
    'question_format',
    'passing_standard',
    'application_open_rule',
    'application_deadline_rule',
  ].map((factKey) => ({ examYear: 2026, factKey, ...dims, ...provenance }));
  const schedule = ['exam_dates', 'exam_schedule', 'result_date'].map(
    (factKey) => ({ examYear: 2027, factKey, ...dims, ...provenance }),
  );
  assert.deepEqual(evaluateCoverage('fp', [...stable, ...schedule], 2027), []);
});

test('a conditional scope with no coverage-year fact stays skipped', () => {
  const dims = {
    providerId: 'kinzai',
    examLevelId: 'fp:1',
    examComponent: 'academic',
    deliveryMode: 'pbt',
  };
  const stable = ['eligibility', 'fee', 'exam_method'].map((factKey) => ({
    examYear: 2026,
    factKey,
    ...dims,
    sourceUrl: 'https://www.kinzai.or.jp/x',
    provenanceStatus: 'verified',
    officialVerifiedAt: '2026-11-01T00:00:00.000Z',
  }));
  const gaps = evaluateCoverage('fp', stable, 2027).filter(
    (gap) => gap.dimensions.providerId === 'kinzai',
  );
  assert.deepEqual(gaps, []);
});

test('a per-year field missing at the coverage year still gaps', () => {
  const dims = {
    providerId: 'jafp',
    examLevelId: 'fp:2',
    examComponent: 'academic',
    deliveryMode: 'cbt',
  };
  const provenance = {
    sourceUrl: 'https://www.jafp.or.jp/exam/outline/',
    provenanceStatus: 'verified',
    officialVerifiedAt: '2026-11-01T00:00:00.000Z',
  };
  const stable = [
    'eligibility',
    'fee',
    'exam_method',
    'exam_time',
    'question_count',
    'question_format',
    'passing_standard',
    'application_open_rule',
    'application_deadline_rule',
  ].map((factKey) => ({ examYear: 2026, factKey, ...dims, ...provenance }));
  const partial = [
    { examYear: 2027, factKey: 'exam_dates', ...dims, ...provenance },
  ];
  const gaps = evaluateCoverage('fp', [...stable, ...partial], 2027);
  assert.ok(gaps.some((gap) => gap.field === 'result_date'));
  assert.ok(gaps.some((gap) => gap.field === 'exam_schedule'));
});

// D1 pre-check: the three lifecycle semantics must be expressed by existing
// requiredLevel values, not by placeholder facts or new enums.
test('unpublished post-event fields never become placeholder gaps', () => {
  const fields = new Set(
    evaluateCoverage('takken', [], 2026).map((gap) => gap.field),
  );
  for (const field of [
    'applicants',
    'examinees',
    'passed',
    'pass_rate',
    'statistics_methodology',
    'scoring_method',
    'passing_standard',
  ]) {
    assert.ok(
      !fields.has(field),
      `${field} must stay out of the gate until the official result is published`,
    );
  }
  // The rest of the scope is still assessed; skipping post_event does not mute
  // the whole qualification.
  assert.ok(fields.has('fee'));
});

test('not_applicable requirements need no fact and never gap', () => {
  const fpScoring = coverageContract.qualifications
    .find((item) => item.slug === 'fp')
    .requirements.filter((requirement) =>
      requirement.fields.includes('scoring_method'),
    );
  assert.ok(fpScoring.length > 0);
  assert.ok(
    fpScoring.every(
      (requirement) => requirement.requiredLevel === 'not_applicable',
    ),
  );
  // FP's other requirements are conditional (skipped without a coverage-year
  // fact) or post_event, so an empty scope yields no gap and no placeholder.
  assert.deepEqual(evaluateCoverage('fp', [], 2026), []);
});

test('officially withheld required fields remain gaps instead of being downgraded', () => {
  const gaps = evaluateCoverage(
    'takken',
    [{ examYear: 2026, factKey: 'exam_date' }],
    2026,
  );
  const feeGap = gaps.find((gap) => gap.field === 'fee');
  assert.ok(feeGap);
  assert.equal(feeGap.reason, 'missing approved fact');
  const feeLevels = new Set(
    coverageContract.qualifications
      .find((item) => item.slug === 'takken')
      .requirements.filter((requirement) => requirement.fields.includes('fee'))
      .map((requirement) => requirement.requiredLevel),
  );
  assert.ok(feeLevels.has('required'));
  assert.ok(!feeLevels.has('optional'));
  assert.ok(!feeLevels.has('not_applicable'));
});

test('the pass-rate gate marker holds for both statistics and standards-only pages', () => {
  // SC-03: pages without statistics no longer promise 合格率 in their title or
  // headings, but they still publish the passing standard, so the gate marker
  // must match the standards-only variant too. It stays a substring of the
  // statistics variant, which keeps the check meaningful for both.
  const marker = qualificationWebRoutes.find(
    (route) => route.suffix === 'pass-rate/',
  ).marker;
  const withStatistics = '<h2>日商簿記の合格率・合格基準</h2>';
  const standardsOnly = '<h2>行政書士の合格基準</h2>';
  assert.ok(withStatistics.includes(marker));
  assert.ok(standardsOnly.includes(marker));
});

test('the gate refuses a pass-rate page that promises statistics it hides', () => {
  // SC-03: the marker alone only proves the hero rendered. A page whose meta
  // description still advertises 合格率・申込者数・受験者数・合格者数 has to render
  // the history tables, otherwise the commit ships an unkept promise green.
  const base = {
    suffix: 'pass-rate/',
    statusLabel: '確認済み',
    pageContains: '日商簿記',
    marker: '合格基準',
  };
  const description =
    '<meta name="description" content="日商簿記の合格率、申込者数、受験者数、合格者数を年度別に確認できます。">';
  const body = '<body><p>日商簿記 合格基準 確認済み</p>';
  const promised = evaluatePublicPage({
    ...base,
    html: `<html><head>${description}</head>${body}</body></html>`,
  });
  assert.ok(
    promised.errors.some((error) => error.includes('promises statistics')),
    promised.errors.join('\n'),
  );
  const kept = evaluatePublicPage({
    ...base,
    html: `<html><head>${description}</head>${body}<h2>受験者数・合格者数・合格率の年次推移</h2></body></html>`,
  });
  assert.deepEqual(kept.errors, []);
  const standardsOnlyPage = evaluatePublicPage({
    ...base,
    html: '<html><body><p>日商簿記 合格基準 確認済み</p></body></html>',
  });
  assert.deepEqual(standardsOnlyPage.errors, []);
});
