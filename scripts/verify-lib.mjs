import { spawn } from 'node:child_process';
import process from 'node:process';
import { Client } from 'pg';
import baseline from '../config/release-gate-baseline.json' with { type: 'json' };
import dataCoverageContract from '../config/data-coverage-contract.json' with { type: 'json' };

export const launchGate = baseline.qualifications;
// Work package A freezes this input for the coverage gate introduced in work package C.
// Keep it separate from the legacy count baseline until the gate semantics migrate.
export const coverageGateContract = dataCoverageContract;
export const qualificationWebRoutes = [
  { suffix: '', marker: '概要' },
  { suffix: '2026/', marker: '2026年試験日程' },
  { suffix: 'application/', marker: '申込み・受験資格' },
  { suffix: 'exam-content/', marker: '試験内容' },
  // SC-03: the pass-rate page only promises 合格率 for qualifications that have
  // statistics; every variant (statistics, standards-only, empty state) still
  // carries 合格基準, so that is the marker the gate can require of all of them.
  { suffix: 'pass-rate/', marker: '合格基準' },
];

function matchesCoverageDimensions(fact, dimensions) {
  return Object.entries(dimensions).every(([key, expected]) => {
    const values = Array.isArray(expected) ? expected : [expected];
    return values.includes(fact[key]);
  });
}

function validCanonicalHttpsUrl(url, allowedDomain) {
  try {
    const parsed = new URL(String(url));
    return parsed.protocol === 'https:' &&
      parsed.hostname.toLowerCase() === String(allowedDomain).toLowerCase()
      ? parsed.toString()
      : undefined;
  } catch {
    return undefined;
  }
}

const provenanceCoverageFields = ['source_url', 'official_verified_at'];

const componentFieldSuffixes = {
  exam_time: 'time',
  question_count: 'question_count',
  question_format: 'format',
};

// Stable fields do not change by exam year: an approved fact at any year covers
// the coverage year. Only genuinely per-year fields (exam dates, schedule,
// result/application windows) must be dated to the coverage year. Keep in step
// with services/api/src/public-view.ts.
const yearAgnosticFactKeys = new Set([
  'eligibility',
  'exam_method',
  'exam_subjects',
  'exam_time',
  'question_count',
  'question_format',
  'passing_standard',
  'scoring_method',
  'application_method',
  'practical_subject',
  'interview_count',
  'fee',
  'statistics_methodology',
]);

function isYearAgnosticFact(factKey) {
  return (
    factKey.endsWith('_rule') ||
    factKey.startsWith('exam_subject_') ||
    yearAgnosticFactKeys.has(factKey)
  );
}

function satisfiesCoverageField(fact, field, dimensions = {}) {
  if (field === 'source_url')
    return Boolean(fact.sourceUrl) && fact.provenanceStatus === 'verified';
  if (field === 'official_verified_at') return Boolean(fact.officialVerifiedAt);
  const suffix = componentFieldSuffixes[field];
  if (suffix) {
    // FE names subject facts exam_subject_{a|b}_time rather than exam_time_subject_a.
    const components = Array.isArray(dimensions.examComponent)
      ? dimensions.examComponent
      : [dimensions.examComponent];
    for (const component of components) {
      const match = /^subject-([ab])$/.exec(component ?? '');
      if (match && fact.factKey === `exam_subject_${match[1]}_${suffix}`)
        return true;
    }
  }
  const factKey = fact.factKey;
  return (
    factKey === field ||
    factKey.startsWith(`${field}_`) ||
    (field === 'exam_date' && factKey === 'exam_dates')
  );
}

/** Returns coverage gaps under official-verification rules; fact counts are intentionally not an input. */
export function evaluateCoverage(slug, facts, examYear) {
  const qualification = coverageGateContract.qualifications.find(
    (item) => item.slug === slug,
  );
  if (!qualification)
    return [{ field: '*', dimensions: {}, reason: 'unknown qualification' }];
  const gaps = [];
  for (const requirement of qualification.requirements) {
    if (
      ['post_event', 'optional', 'not_applicable'].includes(
        requirement.requiredLevel,
      )
    )
      continue;
    const inDimensions = (fact) =>
      matchesCoverageDimensions(fact, requirement.dimensions);
    // A conditional scope is assessed only once it has a fact dated to the
    // coverage year; year-agnostic facts alone must not drag an unpublished
    // future year into the gate.
    const presentThisYear = facts.some(
      (fact) => fact.examYear === examYear && inDimensions(fact),
    );
    if (requirement.requiredLevel === 'conditional' && !presentThisYear)
      continue;
    const scoped = facts.filter(
      (fact) =>
        (fact.examYear === examYear || isYearAgnosticFact(fact.factKey)) &&
        inDimensions(fact),
    );
    // `only_when_officially_published` means the field is optional until the
    // official source actually publishes it.  The gate cannot know publication
    // independently of the collected facts, so a field with no approved fact is
    // left out instead of being reported as missing.  Once a fact exists, the
    // normal coverage check applies.
    const onlyWhenPublished =
      requirement.conditions?.includes('only_when_officially_published') ??
      false;
    for (const field of requirement.fields) {
      if (
        onlyWhenPublished &&
        !facts.some((fact) =>
          satisfiesCoverageField(fact, field, requirement.dimensions),
        )
      )
        continue;
      if (
        !scoped.some((fact) =>
          satisfiesCoverageField(fact, field, requirement.dimensions),
        )
      )
        gaps.push({
          field,
          dimensions: requirement.dimensions,
          reason:
            field === 'source_url' || field === 'official_verified_at'
              ? 'missing approved provenance'
              : 'missing approved fact',
        });
    }
  }
  return gaps;
}

export function expectedCoverageStatus(coverageGaps) {
  return coverageGaps.length ? 'partially_announced' : 'verified';
}

const emptySectionMessage = '公開できる公式情報はありません';
// SC-03: a pass-rate page may only promise statistics if it actually renders the
// history tables. Without this the gate passes as long as the hero mentions 合格基準,
// so a page whose description advertises 合格率・申込者数・受験者数・合格者数 while
// the body carries none of them would ship green.
const passRateStatisticsPromise = '合格率、申込者数、受験者数、合格者数';
const historyTableHeading = '受験者数・合格者数・合格率の年次推移';

export function evaluatePublicPage({
  suffix,
  html,
  statusLabel,
  pageContains,
  marker,
}) {
  const errors = [];
  const label = suffix || 'overview';
  const indexable = !html.includes(
    '<meta name="robots" content="noindex,follow">',
  );
  if (!suffix) {
    if (!indexable) errors.push('Web overview must stay indexable');
    if (!html.includes(statusLabel))
      errors.push(`Web overview status ${statusLabel} missing`);
  } else if (!indexable) {
    // Sections without approved facts are reachable but must not be indexed.
    if (!html.includes(emptySectionMessage))
      errors.push(`Web ${suffix} noindex page missing empty-section message`);
  } else if (!html.includes(statusLabel)) {
    errors.push(`Web ${suffix} status ${statusLabel} missing`);
  }
  if (!html.includes(pageContains))
    errors.push(`Web ${label} missing ${pageContains}`);
  if (marker && !html.includes(marker))
    errors.push(`Web ${suffix} missing ${marker}`);
  if (
    (suffix ?? '').includes('pass-rate') &&
    html.includes(passRateStatisticsPromise) &&
    !html.includes(historyTableHeading)
  )
    errors.push(`Web ${suffix} promises statistics it does not render`);
  return { indexable, errors };
}

export function evaluateSitemapRoutes({ routes, sitemapXml }) {
  const errors = [];
  // ADR 0002 §1: parameter variants are never indexable, so no parameterised
  // URL may appear in sitemap.xml (?year= filters, ?sort=/?order= sorting).
  if (/\?(?:year|sort|order)=/.test(sitemapXml))
    errors.push('Sitemap lists a parameter-filtered page');
  const locs = new Set(
    [...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => {
      try {
        return new URL(match[1]).pathname;
      } catch {
        return match[1];
      }
    }),
  );
  // ADR 0002 §7: per-fact change records are noindex, so their unbounded
  // history must not be advertised in the sitemap.
  for (const path of locs) {
    if (/^\/updates\/[^/]+\/$/.test(path))
      errors.push(`Sitemap lists the noindex ${path} page`);
  }
  for (const route of routes) {
    const listed = locs.has(route.path);
    if (route.indexable && !listed)
      errors.push(`Sitemap missing the indexable ${route.path} page`);
    if (!route.indexable && listed)
      errors.push(`Sitemap lists the noindex ${route.path} page`);
  }
  return errors;
}

export function createRuntime(databaseUrl) {
  const apiPort = Number(process.env.VERIFY_API_PORT ?? 4191);
  const webPort = Number(process.env.VERIFY_WEB_PORT ?? 3091);
  const children = [];
  const start = (args, env) => {
    const child = spawn(process.execPath, args, {
      env: { ...process.env, ...env },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    children.push(child);
    child.stdout.on('data', () => {});
    child.stderr.on('data', (chunk) => process.stderr.write(chunk));
  };
  return {
    apiPort,
    webPort,
    start() {
      start(['dist/services/api/src/server.js'], {
        API_PORT: String(apiPort),
        DATABASE_URL: databaseUrl,
      });
      start(['dist/apps/web/src/server.js'], {
        WEB_PORT: String(webPort),
        API_BASE_URL: `http://127.0.0.1:${apiPort}`,
      });
    },
    stop() {
      for (const child of children) child.kill();
    },
  };
}

export async function waitFor(url, attempts = 40) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const response = await fetch(url);
      if (response.ok) return response;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`service did not become ready: ${url}`);
}

export async function verifyQualification(
  databaseUrl,
  runtime,
  gate,
  { requireNoOfficialPending = false } = {},
) {
  const client = new Client({
    connectionString: databaseUrl,
    connectionTimeoutMillis: 5000,
  });
  await client.connect();
  const result = await client.query(
    `SELECT
      count(1) FILTER (WHERE c.status='pending_review' AND c.synthetic=false)::int AS pending_official,
      count(1) FILTER (WHERE c.status='pending_review' AND c.synthetic=true)::int AS pending_synthetic
     FROM candidate_facts c JOIN qualifications q ON q.id=c.qualification_id WHERE q.slug=$1`,
    [gate.slug],
  );
  const approvedFacts = await client.query(
    `SELECT c.provider_id AS "providerId", c.exam_level_id AS "examLevelId",
      c.exam_component AS "examComponent", c.delivery_mode AS "deliveryMode",
      c.payment_method AS "paymentMethod",
      c.exam_year AS "examYear", c.fact_key AS "factKey",
      c.source_id AS "sourceId",
      src.canonical_url AS "sourceUrl", src.allowed_domain AS "allowedDomain",
      s.source_id AS "snapshotSourceId", s.synthetic AS "snapshotSynthetic",
      s.content_hash AS "contentHash", s.object_key AS "objectKey",
      latest_review.decision AS "latestReviewDecision",
      latest_review.created_at AS "latestReviewAt"
     FROM facts f
     JOIN fact_revisions fr ON fr.id=f.current_revision_id
     JOIN candidate_facts c ON c.id=fr.candidate_fact_id
     JOIN snapshots s ON s.id=c.source_snapshot_id
     JOIN sources src ON src.id=c.source_id
     JOIN qualifications q ON q.id=f.qualification_id
     LEFT JOIN LATERAL (
       SELECT decision, created_at FROM reviews r
       WHERE r.candidate_fact_id=c.id
       ORDER BY r.created_at DESC, r.id DESC LIMIT 1
     ) latest_review ON true
     WHERE q.slug=$1 AND f.status='approved' AND fr.status='approved'
       AND c.status='approved' AND c.synthetic=false`,
    [gate.slug],
  );
  await client.end();
  const withProvenance = approvedFacts.rows.map((fact) => {
    const sourceUrl = validCanonicalHttpsUrl(
      fact.sourceUrl,
      fact.allowedDomain,
    );
    const fixture = String(fact.objectKey ?? '').startsWith('ci://');
    const verified =
      Boolean(sourceUrl) &&
      !fixture &&
      !fact.snapshotSynthetic &&
      fact.snapshotSourceId === fact.sourceId &&
      Boolean(fact.contentHash) &&
      fact.latestReviewDecision === 'approve' &&
      Boolean(fact.latestReviewAt);
    return {
      ...fact,
      sourceUrl,
      provenanceStatus: verified
        ? 'verified'
        : fixture
          ? 'fixture'
          : 'incomplete',
      officialVerifiedAt: verified
        ? new Date(fact.latestReviewAt).toISOString()
        : undefined,
    };
  });
  const database = {
    ...result.rows[0],
    // A fact may have several approved candidate revisions.  The release
    // baseline is a count of current public facts, not of review history.
    approved_official: approvedFacts.rowCount,
  };
  const errors = [];
  if (database.approved_official < gate.expectedFacts)
    errors.push(
      `approved official ${database.approved_official} below regression floor ${gate.expectedFacts}`,
    );
  if (requireNoOfficialPending && database.pending_official !== 0)
    errors.push(`official pending ${database.pending_official} != 0`);
  const coverageYear = withProvenance.reduce(
    (latest, fact) => Math.max(latest, fact.examYear),
    new Date().getFullYear(),
  );
  const fixtureProvenance =
    withProvenance.length > 0 &&
    withProvenance.every((fact) => fact.provenanceStatus === 'fixture');
  const strictCoverageGaps = evaluateCoverage(
    gate.slug,
    withProvenance,
    coverageYear,
  );
  const coverageGaps = fixtureProvenance
    ? strictCoverageGaps.filter(
        (gap) => !provenanceCoverageFields.includes(gap.field),
      )
    : strictCoverageGaps;
  for (const gap of coverageGaps)
    errors.push(
      `coverage gap field=${gap.field} year=${coverageYear} dimensions=${JSON.stringify(gap.dimensions)}`,
    );
  // The public API never promotes ci:// fixtures to official verification, so
  // its status expectation stays on the strict evaluation.
  const expectedStatus = expectedCoverageStatus(strictCoverageGaps);

  const apiResponse = await waitFor(
    `http://127.0.0.1:${runtime.apiPort}/api/v1/qualifications/${gate.slug}`,
  );
  const api = await apiResponse.json();
  if (
    api.status !== expectedStatus ||
    api.facts?.length < gate.expectedFacts ||
    api.facts.some((fact) => fact.status !== 'approved' || fact.synthetic)
  )
    errors.push(
      `API status=${api.status} expected=${expectedStatus}, facts=${api.facts?.length}, regression floor=${gate.expectedFacts}`,
    );
  const webPages = [];
  const sitemapRoutes = [];
  for (const route of qualificationWebRoutes) {
    const webResponse = await waitFor(
      `http://127.0.0.1:${runtime.webPort}/shikaku/${gate.slug}/${route.suffix}`,
    );
    const html = await webResponse.text();
    const statusLabel =
      expectedStatus === 'verified' ? '公式確認済み' : '一部発表済み';
    const path = `/shikaku/${gate.slug}/${route.suffix}`;
    const page = evaluatePublicPage({
      suffix: route.suffix,
      html,
      statusLabel,
      pageContains: gate.pageContains,
      marker: route.marker,
    });
    errors.push(...page.errors);
    sitemapRoutes.push({ path, indexable: page.indexable });
    webPages.push({ path, status: webResponse.status });
  }
  // The per-year history presentation from work package G-1 is bookkeeping-only
  // (it is the sole launch qualification with a multi-year statistics series),
  // so we assert the ?year= filter here rather than expanding the shared route
  // list.  The year is picked from the facts we just loaded to stay data-driven.
  if (gate.slug === 'bookkeeping') {
    const historyYears = withProvenance
      .filter((fact) => fact.factKey === 'pass_rate')
      .map((fact) => fact.examYear)
      .filter((value) => Number.isInteger(value));
    const probeYear = historyYears.length
      ? Math.max(...historyYears)
      : coverageYear;
    const yearResponse = await waitFor(
      `http://127.0.0.1:${runtime.webPort}/shikaku/bookkeeping/pass-rate/?year=${probeYear}`,
    );
    const yearHtml = await yearResponse.text();
    if (!yearHtml.includes('受験者数・合格者数・合格率の年次推移'))
      errors.push(
        `Web pass-rate/?year=${probeYear} missing history year tables`,
      );
    if (!yearHtml.includes(`aria-current="page">${probeYear}年`))
      errors.push(
        `Web pass-rate/?year=${probeYear} current-year link not marked`,
      );
    if (!yearHtml.includes('<meta name="robots" content="noindex,follow">'))
      errors.push(
        `Web pass-rate/?year=${probeYear} parameter page not marked noindex`,
      );
    webPages.push({
      path: `/shikaku/bookkeeping/pass-rate/?year=${probeYear}`,
      status: yearResponse.status,
    });
    // ADR 0002 §2: only "?year= with four digits" is honoured on this route.
    // ?sort= renders exactly the bare section, so it is a parameter variant of
    // it and must be noindex with the canonical still on the bare section.
    const sectionSortedResponse = await waitFor(
      `http://127.0.0.1:${runtime.webPort}/shikaku/bookkeeping/pass-rate/?sort=pass_rate&order=desc`,
    );
    const sectionSortedHtml = await sectionSortedResponse.text();
    if (
      !sectionSortedHtml.includes(
        '<meta name="robots" content="noindex,follow">',
      )
    )
      errors.push(
        'Web section pass-rate/?sort= parameter page not marked noindex',
      );
    if (
      !/<link rel="canonical" href="[^"]*\/shikaku\/bookkeeping\/pass-rate\/">/.test(
        sectionSortedHtml,
      )
    )
      errors.push(
        'Web section pass-rate/?sort= canonical is not the bare section',
      );
    webPages.push({
      path: '/shikaku/bookkeeping/pass-rate/?sort=pass_rate&order=desc',
      status: sectionSortedResponse.status,
    });
  }
  // G-02 / ADR 0002 §2: the /pass-rate/ table is indexable, but every
  // ?sort=/?order= variant is a parameter duplicate and must be noindex while
  // keeping the canonical on /pass-rate/.  These routes are qualification
  // independent, so probe them once instead of once per gate.
  if (gate.slug === launchGate[0].slug) {
    const passRateResponse = await waitFor(
      `http://127.0.0.1:${runtime.webPort}/pass-rate/`,
    );
    const passRateHtml = await passRateResponse.text();
    const noindexMeta = '<meta name="robots" content="noindex,follow">';
    // canonicalHref() prefixes SITE_ORIGIN when it is configured, so match the
    // path suffix rather than the whole attribute value.
    const canonicalPassRate =
      /<link rel="canonical" href="[^"]*\/pass-rate\/">/;
    if (passRateHtml.includes(noindexMeta))
      errors.push('Web /pass-rate/ base page must stay indexable');
    if (!canonicalPassRate.test(passRateHtml))
      errors.push('Web /pass-rate/ base page canonical is not /pass-rate/');
    if (passRateHtml.includes('/shikaku/') && passRateHtml.includes('?year='))
      errors.push('Web /pass-rate/ table links a noindex ?year= variant');
    webPages.push({ path: '/pass-rate/', status: passRateResponse.status });
    sitemapRoutes.push({ path: '/pass-rate/', indexable: true });

    const sortedResponse = await waitFor(
      `http://127.0.0.1:${runtime.webPort}/pass-rate/?sort=pass_rate&order=desc`,
    );
    const sortedHtml = await sortedResponse.text();
    if (!sortedHtml.includes(noindexMeta))
      errors.push('Web /pass-rate/?sort= parameter page not marked noindex');
    if (!canonicalPassRate.test(sortedHtml))
      errors.push('Web /pass-rate/?sort= canonical is not /pass-rate/');
    webPages.push({
      path: '/pass-rate/?sort=pass_rate&order=desc',
      status: sortedResponse.status,
    });
  }
  // The filtered year page keeps its canonical on /pass-rate/, so sitemap.xml
  // must carry the canonical page only and never the ?year= variant.  Sections
  // without approved facts render noindex empty states, so each section must be
  // listed if and only if its page is indexable.
  const sitemapResponse = await waitFor(
    `http://127.0.0.1:${runtime.webPort}/sitemap.xml`,
  );
  const sitemapXml = await sitemapResponse.text();
  errors.push(...evaluateSitemapRoutes({ routes: sitemapRoutes, sitemapXml }));
  webPages.push({
    path: '/sitemap.xml',
    status: sitemapResponse.status,
  });
  return {
    slug: gate.slug,
    passed: errors.length === 0,
    database: { ...database, coverageYear, coverageGaps },
    api: { status: api.status, expectedStatus, facts: api.facts?.length },
    web: { status: expectedStatus, pages: webPages },
    errors,
  };
}
