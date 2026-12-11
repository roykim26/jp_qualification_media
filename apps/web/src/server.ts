import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from 'node:http';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import {
  launchSlugs,
  renderComparePage,
  renderEditorialPage,
  renderErrorPage,
  renderGuideIndex,
  renderHomePage,
  renderNotFoundPage,
  parsePassRateIndexQuery,
  buildPassRateRows,
  buildPassRateHistoryRows,
  renderPassRateIndex,
  renderQualificationDirectory,
  renderQualificationSectionPage,
  renderSchedulePage,
  renderUpdatesPage,
  qualificationSectionHasContent,
  qualificationSitemapContent,
  qualificationSitemapLastmod,
  type PublicQualificationView,
  type QualificationSection,
} from './render.js';
import { siteCss, siteCssPath } from './assets.js';
import { cspHeadersForHtml } from './csp.js';
import { v2PreviewFile } from './v2-preview.js';
import { v2PageEnabled, type V2PageKey } from './design-v2.js';
import {
  normalizeFieldKey,
  renderV2AboutPage,
  renderV2EditorialPage,
  renderV2GuideIndex,
  renderV2ComparePage,
  renderV2HomePage,
  renderV2PassRatePage,
  renderV2QualificationPage,
  renderV2SchedulePage,
  renderV2ShikakuDirectory,
  renderV2UpdatesPage,
} from './render-v2.js';
import {
  editorialAboutPage,
  editorialAboutSlugs,
  editorialComparisonPage,
  editorialComparisonSlugs,
  editorialGuideEntries,
  editorialGuidePage,
  editorialGuideSlugs,
} from './editorial.js';
import {
  launchQualifications,
  searchQualifications,
} from '../../../packages/schema/src/qualifications.js';
import { sitemapQualificationEntries, type SitemapEntry } from './sitemap.js';
import { buildSourcesJson, renderSourcesPage } from './sources-page.js';
import { renderPassRateHistoryPage } from './pass-rate-history-page.js';
import { buildUpdatesRss } from './updates-feed.js';
import { renderUpdateEntryPage } from './update-entry-page.js';
import { buildPassRateCsv } from '../../../packages/schema/src/pass-rate-assets.js';
import { loadWebConfig, parseSiteOrigin, type WebConfig } from './config.js';
import type { PublicFact } from '../../../packages/schema/src/index.js';
import type { PublicCalendarEvent } from '../../../packages/schema/src/calendar.js';
import type { PublicQualificationComparison } from '../../../packages/schema/src/compare.js';
import type { PublicUpdateEvent } from '../../../packages/schema/src/updates.js';
import type { PublicSourceRow } from '../../../packages/schema/src/sources.js';

const launchSlugSet = new Set<string>(launchSlugs);

/**
 * T04/T10: every page key `v2PageEnabled()` understands. `/version` reports
 * the resolved state per page so an operator can answer "is production really
 * running V2 everywhere?" without reading the container environment.
 */
const V2_PAGE_KEYS: readonly V2PageKey[] = [
  'home',
  'shikaku',
  'schedule',
  'compare',
  'pass-rate',
  'detail',
  'guide',
  'guide-detail',
  'comparison-guide',
  'updates',
  'about',
];

type VersionPayload = {
  buildSha: string;
  uiV2Page: string;
  v2All: boolean;
  v2Pages: Record<V2PageKey, boolean>;
};

function versionPayload(): VersionPayload {
  const uiV2Page = process.env.UI_V2_PAGE?.trim() ?? '';
  const tokens = uiV2Page
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  return {
    buildSha: process.env.BUILD_SHA?.trim() || 'unknown',
    uiV2Page,
    v2All: tokens.includes('all'),
    v2Pages: Object.fromEntries(
      V2_PAGE_KEYS.map((page) => [page, v2PageEnabled(page)]),
    ) as Record<V2PageKey, boolean>,
  };
}

/**
 * Sprint 3C: resolve and validate the web process configuration once, at
 * module load, so a wrong deployment fails at startup instead of degrading
 * into "users see 503 while `/` still answers 200 for the healthcheck".
 * `NODE_ENV=test` and an unset `NODE_ENV` keep today's behaviour.
 */
const webConfig: WebConfig = loadWebConfig();

const port = webConfig.port;
const apiBaseUrl = webConfig.apiBaseUrl;
const updatesPageSize = 20;

/**
 * Hard ceiling for one upstream API request (Sprint 3A / G-10).
 *
 * Before this constant existed, `fetch()` had no deadline: a TCP connection
 * that was accepted but never answered held the request (and the browser, and
 * the crawler) open indefinitely, so neither the 503 outage path nor
 * `Retry-After` ever fired.  A hanging upstream is the same fact as a refused
 * one — "we do not know the truth right now" — so it must fail on the same
 * clock and land on the same 503 path.
 *
 * 5000 ms is chosen because:
 *   - it matches the only other timeout already in this codebase
 *     (`connectionTimeoutMillis: 5000` in services/api/src/public-facts.ts and
 *     public-updates.ts), so one number describes "the source did not answer";
 *   - the upstream is a sibling container on the same Docker network running a
 *     single indexed SQL query, so a healthy answer is milliseconds, not
 *     seconds; 5 s is ~3 orders of magnitude of headroom, not a tight budget;
 *   - it keeps the fan-out routes bounded: `/`, `/pass-rate/` and
 *     `/sitemap.xml` fetch their qualifications in parallel, so the wall time
 *     is one timeout rather than N, and the worst case stays inside the
 *     deploy/docker-compose.prod.yml web healthcheck window.
 *
 * `UPSTREAM_TIMEOUT_MS` exists so the timeout can be exercised by a test
 * without sleeping for the production value; it is not a tuning knob for
 * production, which keeps the default.
 */
const upstreamTimeoutMs = webConfig.upstreamTimeoutMs;

/**
 * `AbortSignal.timeout()` rejects with a `TimeoutError` DOMException; an
 * aborted body stream rejects with `AbortError`.  Both mean the deadline we
 * set was reached, not that the payload was malformed.
 */
function isAbortOrTimeout(error: unknown): boolean {
  const name = (error as { name?: unknown } | null | undefined)?.name;
  return name === 'TimeoutError' || name === 'AbortError';
}

function siteOrigin(): string {
  // Sprint 3C: shared parser with layout.ts so both paths agree on what a
  // valid SITE_ORIGIN is.  The production throw is a second line of defence:
  // loadWebConfig() above already refuses to start without the variable.
  const origin = parseSiteOrigin(process.env.SITE_ORIGIN);
  if (origin) return origin;
  if (process.env.NODE_ENV === 'production')
    throw new Error('SITE_ORIGIN is required in production');
  return `http://127.0.0.1:${port}`;
}

/**
 * T17: the legacy renderer already emits absolute canonical URLs when
 * SITE_ORIGIN is configured, but several V2 renderers currently emit a
 * root-relative path (`/compare/`, `/pass-rate/`, …). The index policy needs
 * one origin and one trailing-slash shape, so normalise only the relative form
 * here. When SITE_ORIGIN is unset (local development/tests) the document is
 * left byte-for-byte unchanged, matching the legacy behaviour.
 */
function normalizeCanonicalOrigin(html: string): string {
  const origin = parseSiteOrigin(process.env.SITE_ORIGIN);
  if (!origin) return html;
  return html.replace(
    /(<link rel="canonical" href=")(\/[^"]*)(")/g,
    (_match, prefix: string, path: string, suffix: string) =>
      `${prefix}${origin}${path}${suffix}`,
  );
}

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function renderSitemap(
  origin: string,
  entries: readonly SitemapEntry[],
): string {
  const urls = entries
    .map(
      (entry) =>
        `<url><loc>${escapeXml(`${origin}${entry.path}`)}</loc>${entry.lastmod ? `<lastmod>${escapeXml(entry.lastmod)}</lastmod>` : ''}</url>`,
    )
    .join('');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`;
}

/**
 * Sprint 3A / Task B: a failed sitemap must fail *as a sitemap*.
 *
 * Sprint 2B answered 503 correctly but reused the HTML outage page, so a
 * crawler that had already parsed the response as XML got an HTML document
 * with a `text/html` content type.  The status was right and the payload was
 * unreadable.  This keeps the status and the `Retry-After` contract and makes
 * the body valid XML that deliberately carries no `<urlset>`: an empty
 * `<urlset>` would be a *successful* sitemap claiming the site has no pages,
 * which is exactly the misreading the 503 exists to prevent.
 */
function renderSitemapError(): string {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<error xmlns="http://shikakucheck.com/ns/sitemap-error"><message>temporarily unavailable</message><retryAfterSeconds>60</retryAfterSeconds></error>`;
}

/**
 * Raised when the upstream official-information API cannot be used: either the
 * request itself failed (connection refused, DNS, reset) or it answered with a
 * non-2xx status.  Both mean "we do not know the truth right now", which is
 * different from a successful response that legitimately carries no data.
 *
 * The distinction matters for HTTP status: a 2xx with `facts: []` is a real
 * page (200, indexable, listed in sitemap.xml); an unusable upstream is a
 * temporary outage (503, noindex, never listed).  Rendering an empty page with
 * 200 for the latter would publish a page that claims a qualification has no
 * official data when in fact we simply could not reach the source.
 */
export class UpstreamUnavailableError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'UpstreamUnavailableError';
  }
}

async function fetchUpstream(input: string): Promise<Response> {
  let response: Response;
  try {
    // The signal also covers reading the body: if the upstream sends headers
    // and then stalls mid-payload, `response.json()` rejects once the same
    // deadline expires, so a half-sent answer can never be parsed as data.
    response = await fetch(input, {
      signal: AbortSignal.timeout(upstreamTimeoutMs),
    });
  } catch (error) {
    throw new UpstreamUnavailableError(
      isAbortOrTimeout(error)
        ? `API request timed out after ${upstreamTimeoutMs}ms`
        : `API request failed: ${(error as Error).message}`,
    );
  }
  if (!response.ok)
    throw new UpstreamUnavailableError(
      `API returned ${response.status}`,
      response.status,
    );
  return response;
}

/**
 * Sprint 3K: an upstream that answers 200 with something we cannot render is
 * an unusable upstream, not data. Classifying it here keeps the failure in the
 * 503 lane; letting it through means the route writes `200` and *then* the
 * renderer throws, which used to take the whole process down (see the catch at
 * the bottom of `handleRequest`).
 *
 * The checks stay deliberately shallow -- "is it an object, is the field I am
 * about to iterate an array". Anything deeper belongs to the API's own schema
 * tests, and a stricter web would just break whenever the API grows a field.
 */
async function readJson<T>(
  response: Response,
  label: string,
  isUsable: (value: unknown) => boolean,
): Promise<T> {
  let parsed: unknown;
  try {
    parsed = await response.json();
  } catch (error) {
    throw new UpstreamUnavailableError(
      `${label}: response body was not JSON (${(error as Error).message})`,
    );
  }
  if (!isUsable(parsed))
    throw new UpstreamUnavailableError(
      `${label}: response body did not have the expected shape`,
    );
  return parsed as T;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * `{ qualification: {...}, status: '...', facts: [...] }` -- the section pages.
 *
 * Four field checks that look cosmetic but are not:
 *
 * - the qualification's display fields: `renderQualificationSectionPage()`
 *   renders `qualification.aliasesJa.map(escapeHtml)`, `officialNameJa`,
 *   `field` and `category`. Measured in Sprint 3M: `aliasesJa: null` throws
 *   `Cannot read properties of null (reading 'map')`, `aliasesJa: 'IPA'`
 *   throws `aliasesJa.map is not a function`, and a null `officialNameJa`,
 *   `field` or `category` throws from `escapeHtml()`. All four land after the
 *   200 header, so the reader gets a blank page instead of a 503.
 * - `facts` elements: the renderer sorts by `fact.factKey` and prints
 *   `fact.displayValue`, so a single `null` throws mid-render. By then the
 *   route has already written `200` and the response is lost (see the
 *   `headersSent` guard at the bottom of `handleRequest`).
 * - `status`: `sitemapQualificationPaths()` treats an unrecognised status as
 *   "not indexable" and returns no paths, so a missing status drops a whole
 *   qualification out of `/sitemap.xml` while the sitemap still answers
 *   `200 <urlset>` -- the same "an empty urlset claims the site has no pages"
 *   failure 3A fixed at the error level, one level down. Requiring a non-empty
 *   string catches the broken shape without pinning the enum, so a status the
 *   API adds later degrades to "not in the sitemap" rather than to a 503.
 * - the fact's provenance fields: `renderFactSource()` passes `sourceId`,
 *   `sourceSnapshotId` and `sourceUrl` straight into `escapeHtml()`, which
 *   calls `value.replaceAll`. A `null` there throws *after* the 200 header is
 *   sent, so the reader gets a blank page -- measured, not assumed (see
 *   Sprint 3K report §11 P2). `sourceUrl` and `officialVerifiedAt` are
 *   optional in the schema, so they are only checked when present.
 *
 * Deliberately *not* checked: `valueType`, `riskLevel`, `provenanceStatus`.
 * The renderer treats an unknown value as "not verified yet" and still
 * renders; rejecting the whole page would be a downgrade.
 */
function isQualificationView(value: unknown): boolean {
  if (!isRecord(value)) return false;
  const { qualification, facts, status } = value;
  return (
    isRecord(qualification) &&
    typeof qualification.slug === 'string' &&
    typeof qualification.officialNameJa === 'string' &&
    Array.isArray(qualification.aliasesJa) &&
    qualification.aliasesJa.every((alias) => typeof alias === 'string') &&
    typeof qualification.field === 'string' &&
    typeof qualification.category === 'string' &&
    typeof status === 'string' &&
    status.length > 0 &&
    Array.isArray(facts) &&
    facts.every(
      (fact) =>
        isRecord(fact) &&
        typeof fact.factKey === 'string' &&
        typeof fact.displayValue === 'string' &&
        typeof fact.examYear === 'number' &&
        // P0-2: the sitemap's lastmod is built from this required timestamp,
        // so a missing one would silently undate a page instead of failing.
        typeof fact.verifiedAt === 'string' &&
        typeof fact.sourceId === 'string' &&
        typeof fact.sourceSnapshotId === 'string' &&
        (fact.sourceUrl === undefined || typeof fact.sourceUrl === 'string') &&
        (fact.officialVerifiedAt === undefined ||
          typeof fact.officialVerifiedAt === 'string'),
    )
  );
}

/** The qualification fields `/schedule/` and `/compare/` put in markup. */
function hasQualificationIdentity(value: unknown): boolean {
  return (
    isRecord(value) &&
    typeof value.slug === 'string' &&
    typeof value.officialNameJa === 'string'
  );
}

/**
 * Calendar event types the renderer has a label for.
 *
 * `renderSchedulePage()` does `escapeHtml(eventTone[event.type])`; an unknown
 * type makes that lookup `undefined` and `escapeHtml()` throws on
 * `undefined.replaceAll`. Measured in Sprint 3M: `type: 'bogus'` returns
 * `200` with an empty body. Pinning the four types turns that blank page into
 * a 503. A type the API adds later must be added here *and* to `eventTone` --
 * the renderer cannot draw it before then anyway.
 */
const calendarEventTypes = new Set([
  'application_open',
  'application_deadline',
  'booking_open',
  'booking_deadline',
  'exam_date',
  'exam_period',
  'result_date',
  'effective_from',
  'effective_until',
]);

/**
 * `{ data: PublicCalendarEvent[] }` -- the `/schedule/` page.
 *
 * Element-level checks, each measured in Sprint 3M against a real stub. All of
 * these returned `200` with an empty body before the check, because the route
 * writes the status before rendering:
 *
 * - `type`: unknown or null -> `escapeHtml(undefined)` throws.
 * - `label`, `displayValue`, `factKey`: null -> `escapeHtml(null)` throws.
 * - `sourceUrl`: a number -> `escapeHtml(123)` throws (it is optional, so only
 *   checked when present).
 * - `qualification.officialNameJa`, `qualification.slug`: null -> throws.
 * - `dateValue`: a number -> no throw, but the event is silently dropped by
 *   the `dateValue < today` filter, so the schedule quietly loses an entry --
 *   the page looks fine and is missing a row, which is why it is checked too.
 *
 * The remaining fields are unchecked because a bad value degrades visibly
 * without lying: `examYear` renders a literal `null年`, `startValue` is fed
 * to `formatFactDisplayValue()` which stringifies it, `verifiedAt` renders
 * as 未確認, `id` only affects the ICS link, `sequence` is not read.
 */
function isCalendarEnvelope(value: unknown): boolean {
  if (!isRecord(value) || !Array.isArray(value.data)) return false;
  return value.data.every(
    (event) =>
      isRecord(event) &&
      typeof event.type === 'string' &&
      calendarEventTypes.has(event.type) &&
      typeof event.label === 'string' &&
      typeof event.displayValue === 'string' &&
      typeof event.factKey === 'string' &&
      (event.dateValue === null || typeof event.dateValue === 'string') &&
      (event.endValue === undefined ||
        event.endValue === null ||
        typeof event.endValue === 'string') &&
      (event.sourceUrl === undefined || typeof event.sourceUrl === 'string') &&
      hasQualificationIdentity(event.qualification),
  );
}

/**
 * Calendar summary envelope: the homepage timeline only needs the 4 most
 * recent upcoming events with dateValue, type, label, examYear, sequence,
 * and qualification identity.
 */
function isCalendarSummaryEnvelope(value: unknown): boolean {
  if (!isRecord(value) || !Array.isArray(value.data)) return false;
  return value.data.every(
    (event) =>
      isRecord(event) &&
      typeof event.type === 'string' &&
      calendarEventTypes.has(event.type) &&
      typeof event.label === 'string' &&
      typeof event.examYear === 'number' &&
      typeof event.sequence === 'number' &&
      (event.dateValue === null || typeof event.dateValue === 'string') &&
      hasQualificationIdentity(event.qualification),
  );
}

/**
 * `{ data: { qualifications: [...], rows: [...] } }` -- the `/compare/` page.
 *
 * `renderComparePage()` walks `comparison.qualifications` for the table header
 * and `comparison.rows[].cells[slug].entries[]` for the body. Sprint 3M
 * measured every one of these as `200` plus an empty body:
 *
 * - a `null` qualification, a `null` `officialNameJa` or `slug`;
 * - a `null` row, a `null` `row.label`;
 * - `row.cells` set to null;
 * - a `null` cell `entries` array, a `null` entry;
 * - a `null` entry `factKey` or `value`.
 *
 * `entry.sourceUrl` is checked for the same reason: it is optional, so only
 * checked when present, and a number reaches `escapeHtml()` inside the source
 * anchor. Measured: `200` with an empty body.
 *
 * Not checked because they do not throw: `row.key`, `qualification.aliasesJa`
 * and `qualification.field` (the selector renders the local qualification
 * list, not the comparison's copy), `entry.examYear`, `entry.verifiedAt`,
 * `missingReason` (all three measured: `200` with the full page).
 *
 * `entry.examYear` is deliberately left alone even though `/schedule/` checks
 * its own: the compare cell prints it as `適用年度: ${entry.examYear}年`, which
 * degrades to a visible `null年` rather than a blank page, and rejecting the
 * whole comparison table over one year label is the worse trade.
 */
function isComparisonEnvelope(value: unknown): boolean {
  if (!isRecord(value) || !isRecord(value.data)) return false;
  const { qualifications, rows } = value.data;
  if (!Array.isArray(qualifications) || !Array.isArray(rows)) return false;
  if (!qualifications.every(hasQualificationIdentity)) return false;
  return rows.every((row) => {
    if (!isRecord(row)) return false;
    if (typeof row.label !== 'string') return false;
    if (!isRecord(row.cells)) return false;
    return Object.values(row.cells).every(
      (cell) =>
        isRecord(cell) &&
        Array.isArray(cell.entries) &&
        (cell.scopeVaries === undefined ||
          typeof cell.scopeVaries === 'boolean') &&
        cell.entries.every(
          (entry) =>
            isRecord(entry) &&
            typeof entry.factKey === 'string' &&
            typeof entry.value === 'string' &&
            (entry.sourceUrl === undefined ||
              typeof entry.sourceUrl === 'string'),
        ),
    );
  });
}

/**
 * `{ data: PublicUpdateEvent[], pagination?: {...} }` -- the `/updates/` page.
 *
 * `renderUpdatesPage()` builds a card per batch: it slices `createdAt`, runs
 * `formatUpdateDisplayValue()` over the before/after values, spreads
 * `affectedPages`, and passes `eventLabel` and `factKey` through
 * `escapeHtml()`. Sprint 3M measured all of these as `200` plus an empty body:
 * `eventLabel: null`, `factKey: null`, `newValue: null`,
 * `previousValue: 123`, `affectedPages: null`, `affectedPages: [null]`,
 * `createdAt: null`, `sourceUrl: 123`, and a `null` element in `data`.
 *
 * Two more were measured in the follow-up round, both `200` plus an empty
 * body, and both now checked:
 *
 * - `qualification` itself: `renderUpdatesPage()` reads
 *   `event.qualification.slug` while building the batch key and
 *   `event.qualification.officialNameJa` in the card title, so a `null`
 *   qualification throws. Sprint 3M recorded this field as safe because it
 *   measured `qualification.officialNameJa: null` -- which does degrade to
 *   visible text -- and generalised from there. A `null` qualification is a
 *   different value and is not safe.
 * - `factLabel`: `updateRowLabel()` returns it unchanged when it differs from
 *   `factKey`, so a number, object or array reaches `escapeHtml()` and throws.
 *   A `null` or empty `factLabel` is fine (it renders 公式情報), which is why
 *   the check allows `null` and rejects every other non-string -- measured:
 *   `null` and `''` both return `200` with the full page, `123`, `{a: 1}` and
 *   `['a']` all return `200` with an empty body.
 *
 * `qualification` is checked as "is an object", not with
 * `hasQualificationIdentity()`. That is the whole of what throws here:
 * `event.qualification.slug` and `.officialNameJa` are read off the object, so
 * `null`, a string, a number or an array all throw, while an object with a
 * `null` slug or name renders a visible `/shikaku/null/2026/` link and a
 * `nullの...` title -- ugly, but not blank, and measured as such. `/schedule/`
 * and `/compare/` do require the full identity because *their* renderers throw
 * on a null name; the same upstream field legitimately needs a different check
 * on a page that reads it differently.
 *
 * Not checked because they do not throw: `verifiedAt`, `eventType`, `id`,
 * `examYear` (all measured: `200` with the full page; `eventType` and
 * `examYear` only ever become part of the batch key, never markup).
 */
function isUpdatesEnvelope(value: unknown): boolean {
  if (!isRecord(value) || !Array.isArray(value.data)) return false;
  return value.data.every(
    (event) =>
      isRecord(event) &&
      typeof event.eventLabel === 'string' &&
      typeof event.factKey === 'string' &&
      (event.factLabel === null || typeof event.factLabel === 'string') &&
      isRecord(event.qualification) &&
      typeof event.newValue === 'string' &&
      (event.previousValue === null ||
        typeof event.previousValue === 'string') &&
      typeof event.createdAt === 'string' &&
      Array.isArray(event.affectedPages) &&
      event.affectedPages.every((page) => typeof page === 'string') &&
      (event.sourceUrl === undefined || typeof event.sourceUrl === 'string'),
  );
}

async function readQualification(slug: string) {
  const response = await fetchUpstream(
    `${apiBaseUrl}/api/v1/qualifications/${slug}`,
  );
  return readJson<PublicQualificationView>(
    response,
    `qualifications/${slug}`,
    isQualificationView,
  );
}

/**
 * Summary response shape: `{ qualification, facts, summary: true }`.
 * The homepage only needs exam_date, fee, and pass_rate facts — this
 * validator checks the minimal fields that `directoryHighlights()` reads.
 */
function isQualificationSummaryView(value: unknown): boolean {
  if (!isRecord(value)) return false;
  const { qualification, facts, summary } = value;
  return (
    (summary === true || summary === null || summary === undefined) &&
    isRecord(qualification) &&
    typeof qualification.slug === 'string' &&
    typeof qualification.officialNameJa === 'string' &&
    Array.isArray(qualification.aliasesJa) &&
    qualification.aliasesJa.every((alias) => typeof alias === 'string') &&
    typeof qualification.field === 'string' &&
    typeof qualification.category === 'string' &&
    Array.isArray(facts) &&
    facts.every(
      (fact) =>
        isRecord(fact) &&
        typeof fact.factKey === 'string' &&
        typeof fact.examYear === 'number' &&
        typeof fact.displayValue === 'string',
    )
  );
}

type QualificationSummaryView = {
  qualification: PublicQualificationView['qualification'];
  facts: Array<{
    factKey: string;
    examYear: number;
    displayValue: string;
    normalizedValue?: unknown;
    providerId?: string | null;
    examLevelId?: string | null;
    examComponent?: string | null;
    deliveryMode?: string | null;
  }>;
  summary: true;
};

/**
 * Fetch the lightweight summary view for the homepage.
 * Returns only exam_date, fee, and pass_rate facts (~5KB vs 1.2MB).
 */
async function readQualificationSummary(slug: string) {
  const response = await fetchUpstream(
    `${apiBaseUrl}/api/v1/qualifications/${slug}?summary=1`,
  );
  return readJson<QualificationSummaryView>(
    response,
    `qualifications/${slug}?summary=1`,
    isQualificationSummaryView,
  );
}

async function readCalendar(query: URLSearchParams) {
  const params = new URLSearchParams();
  const year = query.get('year');
  const qualification = query.get('qualification');
  if (year) params.set('year', year);
  if (qualification) params.set('qualification', qualification);
  const suffix = params.size ? `?${params.toString()}` : '';
  const response = await fetchUpstream(
    `${apiBaseUrl}/api/v1/calendar${suffix}`,
  );
  return readJson<{ data: PublicCalendarEvent[] }>(
    response,
    'calendar',
    isCalendarEnvelope,
  );
}

/**
 * Lightweight calendar read for the homepage timeline.
 * Returns only the 4 most recent upcoming events with the fields
 * `renderHomePage()` needs: dateValue, type, label, examYear, sequence,
 * and qualification (slug, officialNameJa). ~1KB vs 431KB.
 */
async function readCalendarSummary() {
  const response = await fetchUpstream(
    `${apiBaseUrl}/api/v1/calendar?summary=1`,
  );
  return readJson<{
    data: Array<{
      dateValue: string | null;
      type: PublicCalendarEvent['type'];
      label: string;
      examYear: number;
      sequence: number;
      qualification: { slug: string; officialNameJa: string };
    }>;
  }>(response, 'calendar?summary=1', isCalendarSummaryEnvelope);
}

async function readComparison(query: URLSearchParams) {
  const params = new URLSearchParams();
  const qualifications =
    query.get('qualifications') ?? query.getAll('qualification').join(',');
  if (qualifications) params.set('qualifications', qualifications);
  const suffix = params.size ? `?${params.toString()}` : '';
  const response = await fetchUpstream(`${apiBaseUrl}/api/v1/compare${suffix}`);
  return readJson<{ data: PublicQualificationComparison }>(
    response,
    'compare',
    isComparisonEnvelope,
  );
}

function isSourcesEnvelope(value: unknown): boolean {
  if (!isRecord(value) || !Array.isArray(value.data)) return false;
  return value.data.every(
    (row) =>
      isRecord(row) &&
      typeof row.qualificationSlug === 'string' &&
      typeof row.qualificationName === 'string' &&
      typeof row.field === 'string' &&
      typeof row.category === 'string' &&
      (row.institutionName === null ||
        typeof row.institutionName === 'string') &&
      (row.officialUrl === null || typeof row.officialUrl === 'string') &&
      (row.referenceDate === null || typeof row.referenceDate === 'string') &&
      (row.lastConfirmedAt === null || typeof row.lastConfirmedAt === 'string'),
  );
}

async function readSources() {
  const response = await fetchUpstream(`${apiBaseUrl}/api/v1/sources`);
  return readJson<{ data: PublicSourceRow[] }>(
    response,
    'sources',
    isSourcesEnvelope,
  );
}

async function readUpdates(query: URLSearchParams, page: number) {
  const params = new URLSearchParams();
  const qualification = query.get('qualification');
  if (qualification) params.set('qualification', qualification);
  params.set('limit', String(updatesPageSize));
  params.set('offset', String((page - 1) * updatesPageSize));
  const response = await fetchUpstream(
    `${apiBaseUrl}/api/v1/updates?${params}`,
  );
  return readJson<{
    data: PublicUpdateEvent[];
    pagination?: { hasMore?: boolean; latestConfirmedAt?: string | null };
  }>(response, 'updates', isUpdatesEnvelope);
}

function isUpdateEnvelope(value: unknown): boolean {
  return (
    isRecord(value) &&
    isRecord(value.data) &&
    typeof value.data.id === 'string' &&
    typeof value.data.eventLabel === 'string' &&
    typeof value.data.factKey === 'string' &&
    isRecord(value.data.qualification) &&
    typeof value.data.newValue === 'string'
  );
}

/** R4: the feed takes the newest 50 visible updates, not a page of 20. */
async function readUpdatesFeed() {
  const response = await fetchUpstream(
    `${apiBaseUrl}/api/v1/updates?limit=50&offset=0`,
  );
  return readJson<{ data: PublicUpdateEvent[] }>(
    response,
    'updates/feed',
    isUpdatesEnvelope,
  );
}

async function readUpdate(id: string) {
  const response = await fetchUpstream(
    `${apiBaseUrl}/api/v1/updates/${encodeURIComponent(id)}`,
  );
  return readJson<{ data: PublicUpdateEvent }>(
    response,
    `updates/${id}`,
    isUpdateEnvelope,
  );
}

/**
 * R4: every visible update has a stable entry URL. Sitemap deliberately omits
 * them (ADR 0002 §7): the entry pages are noindex per-fact change records, and
 * listing an unbounded history there dilutes crawl budget for qualification
 * pages. The `/updates/` list still links them for readers.
 */
function parseUpdatesPage(value: string | null): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= 10_000
    ? parsed
    : 1;
}

async function proxyIcs(apiPath: string, res: ServerResponse) {
  let response: Response;
  try {
    // Same deadline as fetchUpstream(): the ICS proxy is the one fetch that
    // does not go through that helper, and a hung calendar download would
    // otherwise hold the connection open with no 503 and no Retry-After.
    response = await fetch(`${apiBaseUrl}${apiPath}`, {
      signal: AbortSignal.timeout(upstreamTimeoutMs),
    });
  } catch {
    // Same rule as the HTML routes: an unreachable or stalled upstream is a
    // temporary outage (503), not a missing calendar.
    res.writeHead(503, {
      'content-type': 'text/html; charset=utf-8',
      'retry-after': '60',
    });
    res.end(renderErrorPage());
    return;
  }
  if (!response.ok) {
    // 414 is Fastify refusing a router param past maxParamLength. For an ICS
    // path that means the event id cannot exist, so answer 404 rather than
    // borrowing the transient-outage 503.
    const notFound = response.status === 404 || response.status === 414;
    res.writeHead(notFound ? 404 : 503, {
      'content-type': 'text/html; charset=utf-8',
      ...(notFound ? {} : { 'retry-after': '60' }),
    });
    res.end(notFound ? renderNotFoundPage() : renderErrorPage());
    return;
  }
  const body = Buffer.from(await response.arrayBuffer());
  res.writeHead(response.status, {
    'content-type':
      response.headers.get('content-type') ?? 'text/calendar; charset=utf-8',
    // R1: public data assets are cacheable for 15 minutes, so an upstream
    // update becomes visible within a predictable window without hammering
    // the API on every calendar refresh.
    'cache-control': 'public, max-age=900',
    // GSC 2026-12-09: six .ics URLs were sitting in "crawled - not indexed".
    // They are data downloads, not search landing pages, so keep them crawlable
    // and let the crawler see an explicit noindex instead of guessing. This
    // also covers the apply-deadline CSV, which is proxied by the same function.
    'x-robots-tag': 'noindex',
    ...(response.headers.get('content-disposition')
      ? {
          'content-disposition': response.headers.get('content-disposition')!,
        }
      : {}),
  });
  res.end(body);
}

const STATIC_IMAGES: Record<string, string> = {
  'exam-information-workspace-hero.png': 'image/png',
  'hero-800.avif': 'image/avif',
  'hero-1200.avif': 'image/avif',
  'hero-1983.avif': 'image/avif',
  'hero-800.webp': 'image/webp',
  'hero-1200.webp': 'image/webp',
  'hero-1983.webp': 'image/webp',
  'brand-mark.png': 'image/png',
  'favicon-32.png': 'image/png',
  'apple-touch-icon.png': 'image/png',
  'og-brand.png': 'image/png',
  'twelve-tools-badge0-white.svg': 'image/svg+xml',
};

/**
 * The response is already underway, so no status can be written any more:
 * writing one throws `ERR_HTTP_HEADERS_SENT`, that rejection is unhandled, and
 * Node exits the process. End the response and let the (truncated) body stand;
 * the alternative is a container restart loop.
 *
 * Exported so a test can drive it directly: reaching it through HTTP needs an
 * upstream body that passes every shape check and *still* breaks a renderer,
 * which is a moving target as the checks tighten.
 */
export function closeAfterResponseStarted(
  req: { method?: string; url?: string },
  res: ServerResponse,
  error: unknown,
): void {
  console.error(
    `web: ${req.method} ${req.url} failed after the response started: ${(error as Error).message}`,
  );
  if (!res.writableEnded) res.end();
}

/**
 * G-11 / SC-07: rendering an HTML document is the expensive half of a request
 * (the bookkeeping full-history variant is ~1.2MB of rows built from ~1.6k
 * facts), and the upstream read that feeds it is not free either. Before this
 * cache every request — including a revalidation answered with 304 — walked the
 * whole path, so the event loop serialised concurrent requests and one document
 * could hold the process for a second.
 *
 * Two layers now sit in front of the renderer:
 *
 *   - `htmlCache` keeps a rendered document per path+query for
 *     `HTML_CACHE_TTL_MS`, so a repeat request answers 200 or 304 from memory
 *     with no upstream read and no render at all;
 *   - `inflightRenders` collapses concurrent requests for the same key onto one
 *     render (and one upstream read) instead of building the same megabyte N
 *     times.
 *
 * Freshness wording: `max-age=0` keeps browsers revalidating; `s-maxage=60`
 * lets the edge hold a copy for a minute; `stale-while-revalidate=300` lets it
 * serve the stale copy while it refreshes. The trade-off is explicit: a page may
 * be up to 60 seconds old. That is far below the pace at which official
 * qualification data changes (daily collector runs), and it is the difference
 * between a shared cache that can carry traffic and one that cannot.
 */
const HTML_CACHE_CONTROL =
  'public, max-age=0, s-maxage=60, stale-while-revalidate=300';

/** How long a rendered document may be reused without re-rendering. */
const HTML_CACHE_TTL_MS = 60_000;
/** Hard cap on retained documents: the entry cap bounds bookkeeping. */
const HTML_CACHE_MAX_ENTRIES = 64;
/** Hard cap on retained bytes; the heaviest documents are ~1.2MB each. */
const HTML_CACHE_MAX_BYTES = 32 * 1024 * 1024;

interface HtmlCacheEntry {
  body: string;
  /** UTF-8 byte length of `body`: the budget is bytes, not UTF-16 units. */
  bytes: number;
  etag: string;
  /**
   * T11: the hash CSP belongs to the document body, so it is cached with it.
   * Recomputing the nonce per request would leave the cached body unusable.
   */
  cspHeaders: Record<string, string>;
  storedAt: number;
}

interface InflightRender {
  promise: Promise<HtmlCacheEntry | null>;
  release: (entry: HtmlCacheEntry | null) => void;
}

const htmlCache = new Map<string, HtmlCacheEntry>();
const inflightRenders = new Map<string, InflightRender>();
let htmlCacheBytes = 0;

/**
 * The cache key is the request path plus its query string: everything the
 * renderer reads is derived from those two (qualification, section, `?year=`,
 * `?history=all`, `?q=`), and nothing on these pages is personalised by cookie
 * or header, so two callers with the same key get the same document.
 */
function htmlResponseKey(req: IncomingMessage): string | undefined {
  const method = req.method ?? 'GET';
  if (method !== 'GET' && method !== 'HEAD') return undefined;
  const raw = req.url;
  if (!raw) return undefined;
  let parsed: URL;
  try {
    parsed = new URL(raw, 'http://127.0.0.1');
  } catch {
    return undefined;
  }
  if (!isDocumentPath(parsed.pathname)) return undefined;
  return `${parsed.pathname}${parsed.search}`;
}

function weakEtag(html: string): string {
  return `W/"${createHash('sha256').update(html).digest('base64url').slice(0, 32)}"`;
}

/**
 * Only a real document may be stored by a shared cache. An outage or not-found
 * page must never be: `s-maxage`/`stale-while-revalidate` on a 502 would let an
 * edge keep serving the error for minutes after the origin recovered.
 */
function cacheControlFor(status: number): string {
  return status === 200 ? HTML_CACHE_CONTROL : 'no-store';
}

/**
 * Paths that answer with something other than an HTML document. They never
 * publish a cache entry, so letting their requests join the render gate would
 * only serialise them one by one for no benefit.
 */
const NON_DOCUMENT_PATHS = new Set([
  '/robots.txt',
  '/sitemap.xml',
  '/version',
  '/v2',
  // R3/R4: JSON and RSS are not HTML documents, so they must not join the
  // render gate that serialises document renders.
  '/about/sources/sources.json',
  '/updates/feed.xml',
]);
const NON_DOCUMENT_PREFIXES = [
  '/assets/',
  '/images/',
  '/ics/',
  '/calendar/',
  '/data/',
  '/v2/',
];

function isDocumentPath(pathname: string): boolean {
  if (NON_DOCUMENT_PATHS.has(pathname)) return false;
  return !NON_DOCUMENT_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function storeHtmlCache(key: string, entry: HtmlCacheEntry): void {
  const previous = htmlCache.get(key);
  if (previous) {
    htmlCacheBytes -= previous.bytes;
    htmlCache.delete(key);
  }
  htmlCache.set(key, entry);
  htmlCacheBytes += entry.bytes;
  while (
    htmlCache.size > HTML_CACHE_MAX_ENTRIES ||
    htmlCacheBytes > HTML_CACHE_MAX_BYTES
  ) {
    const oldest = htmlCache.keys().next();
    if (oldest.done) break;
    const evicted = htmlCache.get(oldest.value);
    htmlCache.delete(oldest.value);
    if (evicted) htmlCacheBytes -= evicted.bytes;
  }
}

function readHtmlCache(key: string): HtmlCacheEntry | undefined {
  const entry = htmlCache.get(key);
  if (!entry) return undefined;
  if (Date.now() - entry.storedAt >= HTML_CACHE_TTL_MS) {
    htmlCache.delete(key);
    htmlCacheBytes -= entry.bytes;
    return undefined;
  }
  // Refresh recency so the LRU eviction drops the coldest document.
  htmlCache.delete(key);
  htmlCache.set(key, entry);
  return entry;
}

function sendCachedHtml(
  req: IncomingMessage,
  res: ServerResponse,
  entry: HtmlCacheEntry,
): ServerResponse {
  if (req.headers['if-none-match'] === entry.etag) {
    // A 304 replaces the browser's stored headers with the ones sent here
    // (RFC 9111 §4.3.4). Omitting the document's hash CSP made the browser
    // adopt Caddy's hash-less default instead, which blocks the inline
    // <style>/<script> on the next refresh: the page rendered unstyled. The
    // 304 must therefore repeat exactly the headers the document was cached
    // with.
    res.writeHead(304, {
      etag: entry.etag,
      'cache-control': HTML_CACHE_CONTROL,
      ...entry.cspHeaders,
    });
    return res.end();
  }
  res.writeHead(200, {
    'content-type': 'text/html; charset=utf-8',
    etag: entry.etag,
    'cache-control': HTML_CACHE_CONTROL,
    ...entry.cspHeaders,
  });
  return res.end(entry.body);
}

/**
 * The body is rendered before the status line is written, so a renderer that
 * throws still reaches the catch below with a clean 502/503 instead of a
 * truncated 200 (the `headersSent` guard remains for streams that fail
 * mid-write). Only a 200 is retained: an outage page must never be cached, and
 * a request waiting on this render is woken with `null` so it retries instead of
 * inheriting an answer that is not a document.
 */
function sendHtml(
  req: IncomingMessage,
  res: ServerResponse,
  status: number,
  rawHtml: string,
  extraHeaders: Record<string, string> = {},
): ServerResponse {
  const html = normalizeCanonicalOrigin(rawHtml);
  const etag = weakEtag(html);
  const cspHeaders = cspHeadersForHtml(html);
  const key = htmlResponseKey(req);
  if (key) {
    const entry: HtmlCacheEntry | null =
      status === 200 && html.length > 0
        ? {
            body: html,
            bytes: Buffer.byteLength(html, 'utf8'),
            etag,
            cspHeaders,
            storedAt: Date.now(),
          }
        : null;
    if (entry) storeHtmlCache(key, entry);
    const inflight = inflightRenders.get(key);
    if (inflight) {
      inflightRenders.delete(key);
      inflight.release(entry);
    }
  }
  if (status === 200 && req.headers['if-none-match'] === etag) {
    // Same reason as sendCachedHtml(): a 304 without the hash CSP lets the
    // browser fall back to Caddy's hash-less default and drop the inline CSS.
    res.writeHead(304, {
      etag,
      'cache-control': HTML_CACHE_CONTROL,
      ...cspHeaders,
    });
    return res.end();
  }
  res.writeHead(status, {
    'content-type': 'text/html; charset=utf-8',
    etag,
    'cache-control': cacheControlFor(status),
    ...cspHeaders,
    ...extraHeaders,
  });
  return res.end(html);
}

export async function handleRequest(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void | ServerResponse> {
  const cacheKey = htmlResponseKey(req);
  let ledRender: string | undefined;
  try {
    if (cacheKey) {
      // Serve a retained document, or wait for the one render already in
      // flight for this key. A waiter that is woken with `null` (the leader
      // answered 404/502/503) loops and either finds a fresh entry or takes
      // over as the leader itself.
      for (;;) {
        const cached = readHtmlCache(cacheKey);
        if (cached) return sendCachedHtml(req, res, cached);
        const pending = inflightRenders.get(cacheKey);
        if (!pending) break;
        const shared = await pending.promise;
        if (shared) return sendCachedHtml(req, res, shared);
      }
      let release!: (entry: HtmlCacheEntry | null) => void;
      const promise = new Promise<HtmlCacheEntry | null>((resolve) => {
        release = resolve;
      });
      inflightRenders.set(cacheKey, { promise, release });
      ledRender = cacheKey;
    }
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    const pathname = url.pathname;
    if (pathname === '/version') {
      const payload = versionPayload();
      const body = JSON.stringify(payload);
      res.writeHead(200, {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
        'x-build-sha': payload.buildSha,
        'x-ui-v2-page': payload.uiV2Page || 'off',
      });
      return res.end(body);
    }
    const v2File = v2PreviewFile(pathname);
    if (v2File) {
      const html = await readFile(
        new URL(`../public/v2/${v2File}`, import.meta.url),
        'utf8',
      );
      res.writeHead(200, {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'no-store',
        'x-robots-tag': 'noindex, nofollow',
        ...cspHeadersForHtml(html),
      });
      return res.end(html);
    }
    const imageMatch = pathname.match(
      /^\/images\/([a-z0-9-]+\.(?:png|webp|avif|svg))$/,
    );
    const imageType = imageMatch ? STATIC_IMAGES[imageMatch[1]] : undefined;
    if (imageMatch && imageType) {
      const image = await readFile(
        new URL(`../public/images/${imageMatch[1]}`, import.meta.url),
      );
      res.writeHead(200, {
        'content-type': imageType,
        'cache-control': 'public, max-age=604800',
      });
      return res.end(image);
    }
    if (pathname.startsWith('/assets/') && pathname.endsWith('.css')) {
      if (pathname !== siteCssPath) {
        res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
        return res.end('Not Found');
      }
      res.writeHead(200, {
        'content-type': 'text/css; charset=utf-8',
        'cache-control': 'public, max-age=31536000, immutable',
      });
      return res.end(siteCss);
    }
    const icsMatch = pathname.match(
      /^\/ics\/([^/]+)\/(\d{4})(?:\/([^/]+))?\.ics$/,
    );
    const monthIcsMatch = pathname.match(/^\/ics\/month\/(\d{4}-\d{2})\.ics$/);
    const routeMatch = pathname.match(
      /^\/shikaku\/([^/]+)(?:\/(application|exam-content|pass-rate|\d{4}))?\/?$/,
    );
    if (pathname === '/robots.txt') {
      const origin = siteOrigin();
      res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
      return res.end(
        `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`,
      );
    }
    if (pathname === '/sitemap.xml') {
      const origin = siteOrigin();
      const stablePaths = [
        '/',
        '/shikaku/',
        '/schedule/',
        '/compare/',
        '/pass-rate/',
        '/pass-rate/history/',
        '/updates/',
        '/guide/',
        ...editorialComparisonSlugs.map((slug) => `/compare/${slug}/`),
        ...editorialGuideSlugs.map((slug) => `/guide/${slug}/`),
        ...editorialAboutSlugs.map((slug) => `/about/${slug}/`),
      ];
      let views: {
        qualification: (typeof launchQualifications)[number];
        view: Awaited<ReturnType<typeof readQualification>>;
      }[];
      try {
        views = await Promise.all(
          launchQualifications.map(async (qualification) => ({
            qualification,
            view: await readQualification(qualification.slug),
          })),
        );
      } catch (error) {
        // Answer in the format the caller asked for (Task B): 503 keeps the
        // outage semantics and Retry-After, but the body is XML without a
        // <urlset>, never the HTML error page.
        if (error instanceof UpstreamUnavailableError) {
          res.writeHead(503, {
            'content-type': 'application/xml; charset=utf-8',
            'retry-after': '60',
          });
          return res.end(renderSitemapError());
        }
        throw error;
      }
      const qualificationEntries = views.flatMap(({ qualification, view }) =>
        sitemapQualificationEntries(
          qualification.slug,
          view.status,
          qualificationSitemapContent(view),
          qualificationSitemapLastmod(view),
        ),
      );
      res.writeHead(200, { 'content-type': 'application/xml; charset=utf-8' });
      return res.end(
        renderSitemap(origin, [
          ...stablePaths.map((path) => ({ path })),
          ...qualificationEntries,
        ]),
      );
    }
    // R1: fixed public asset URLs. They proxy the API so the page, ICS and
    // CSV remain one dataset, and stay stable as an external contract.
    if (pathname === '/calendar/shikaku.ics') {
      return proxyIcs('/api/v1/ics/all', res);
    }
    if (pathname === '/data/apply-deadline.csv') {
      return proxyIcs('/api/v1/data/apply-deadline.csv', res);
    }
    if (monthIcsMatch) {
      return proxyIcs(
        `/api/v1/ics/month/${monthIcsMatch[1]}${url.search}`,
        res,
      );
    }
    if (icsMatch) {
      const [, qualification, year, eventId] = icsMatch;
      const apiPath = `/api/v1/ics/${qualification}/${year}${eventId ? `/${eventId}` : ''}`;
      return proxyIcs(apiPath, res);
    }
    if (pathname === '/shikaku' || pathname === '/shikaku/') {
      const query = url.searchParams.get('q') ?? '';
      const field = normalizeFieldKey(url.searchParams.get('field'));
      // Only the filters we actually implement make this a parameter variant.
      // Untracked params (?utm_source=, ?fbclid=) must keep the page indexable
      // instead of being demoted to noindex by a bare `searchParams.size` test.
      const parameterVariant = Boolean(query.trim() || field);
      const searchableQualifications = searchQualifications(
        launchQualifications.filter((qualification) =>
          launchSlugSet.has(qualification.slug),
        ),
        query,
      );
      const directoryItems = await Promise.all(
        searchableQualifications.map(async (qualification) => {
          const view = await readQualification(qualification.slug);
          return { ...qualification, status: view.status, facts: view.facts };
        }),
      );
      return sendHtml(
        req,
        res,
        200,
        v2PageEnabled('shikaku')
          ? renderV2ShikakuDirectory(
              directoryItems,
              query,
              `${siteOrigin()}/shikaku/`,
              parameterVariant,
              field,
            )
          : renderQualificationDirectory(directoryItems, query),
      );
    }
    if (pathname === '/schedule' || pathname === '/schedule/') {
      const calendar = await readCalendar(url.searchParams);
      return sendHtml(
        req,
        res,
        200,
        v2PageEnabled('schedule')
          ? renderV2SchedulePage(calendar.data, {
              q: url.searchParams.get('q') ?? undefined,
              noindex: url.searchParams.size > 0,
            })
          : renderSchedulePage(calendar.data, {
              year: url.searchParams.get('year') ?? undefined,
              qualification: url.searchParams.get('qualification') ?? undefined,
              type: url.searchParams.get('type') ?? undefined,
              range: url.searchParams.get('range') ?? undefined,
            }),
      );
    }
    if (pathname === '/compare' || pathname === '/compare/') {
      const comparison = await readComparison(url.searchParams);
      return sendHtml(
        req,
        res,
        200,
        v2PageEnabled('compare')
          ? renderV2ComparePage(comparison.data, launchQualifications)
          : renderComparePage(comparison.data, launchQualifications),
      );
    }
    if (pathname === '/guide' || pathname === '/guide/') {
      if (v2PageEnabled('guide')) {
        return sendHtml(
          req,
          res,
          200,
          renderV2GuideIndex(
            editorialGuideEntries(),
            `${siteOrigin()}${pathname}`,
          ),
        );
      }
      return sendHtml(req, res, 200, renderGuideIndex(editorialGuideEntries()));
    }
    if (pathname === '/pass-rate' || pathname === '/pass-rate/') {
      // Sprint 3A settled on plan A: one unusable qualification takes the whole
      // page down (503), because a pass-rate table that silently drops a row
      // looks complete while it is not. The trigger for revisiting that is
      // "over half of the production 503s come from a single qualification
      // failing" -- and that needs a measurement nobody was making.
      //
      // `allSettled` is the measurement, not a behaviour change: every
      // rejection is still re-thrown, so the response is byte-for-byte what
      // `Promise.all` produced. The difference is that we now know how many
      // siblings were fine, which is the number that decides plan A vs plan B.
      // Cost: a failure now waits for the slowest sibling instead of failing
      // fast. Bounded by the upstream timeout (5s, Sprint 3A).
      const settled = await Promise.allSettled(
        launchQualifications.map(async (qualification) => ({
          qualification,
          view: await readQualification(qualification.slug),
        })),
      );
      const failedSlugs: string[] = [];
      const servedSlugs: string[] = [];
      let firstFailure: unknown;
      settled.forEach((result, index) => {
        const slug = launchQualifications[index].slug;
        if (result.status === 'fulfilled') {
          servedSlugs.push(slug);
        } else {
          failedSlugs.push(slug);
          if (failedSlugs.length === 1) firstFailure = result.reason;
        }
      });
      if (failedSlugs.length > 0) {
        // One line, greppable, with both counts: `grep 'pass-rate/ unusable'`
        // over the container log answers "single qualification or whole
        // upstream?" without a second deploy. The status is read off the first
        // failure so the log and the response never disagree.
        //
        // This block is also where plan A is enforced: the `throw` below is
        // the only thing that keeps a partial fetch from rendering as a
        // complete-looking table. Deleting the log means deleting the
        // throw (mutation: `if (false && ...)` -> 200, not 503).
        const status =
          firstFailure instanceof UpstreamUnavailableError ? 503 : 502;
        console.error(
          `web: /pass-rate/ unusable upstream for ${failedSlugs.length} of ${launchQualifications.length} qualifications ` +
            `(failed: ${failedSlugs.join(', ')}; served: ${servedSlugs.join(', ') || 'none'}); ` +
            `answering ${status} (plan A: one failure fails the page)`,
        );
        throw firstFailure;
      }
      const views = settled.flatMap((result) =>
        result.status === 'fulfilled' ? [result.value] : [],
      );
      // G-02 / ADR 0002 §2: whitelist the sort parameters and mark every
      // parameter variant noindex; the canonical stays on /pass-rate/.
      const query = parsePassRateIndexQuery(url.searchParams);
      const entries = views.filter(({ view }) =>
        qualificationSectionHasContent(view, 'pass-rate'),
      );
      return sendHtml(
        req,
        res,
        200,
        v2PageEnabled('pass-rate')
          ? renderV2PassRatePage(buildPassRateRows(entries), {
              noindex: query.noindex,
            })
          : renderPassRateIndex(entries, {
              sort: query.sort,
              order: query.order,
              noindex: query.noindex,
            }),
      );
    }
    // R2: the full-year history page and its CSV share one row builder, so the
    // page and the download can never disagree.
    if (
      pathname === '/pass-rate/history' ||
      pathname === '/pass-rate/history/' ||
      pathname === '/data/pass-rate.csv'
    ) {
      const entries = await Promise.all(
        launchQualifications.map(async (qualification) => ({
          qualification,
          view: await readQualification(qualification.slug),
        })),
      );
      const rows = buildPassRateHistoryRows(entries);
      if (pathname === '/data/pass-rate.csv') {
        res.writeHead(200, {
          'content-type': 'text/csv; charset=utf-8',
          'content-disposition': 'attachment; filename="pass-rate.csv"',
          'cache-control': 'public, max-age=900',
        });
        return res.end(buildPassRateCsv(rows));
      }
      return sendHtml(
        req,
        res,
        200,
        renderPassRateHistoryPage(rows, {
          v2: v2PageEnabled('pass-rate'),
          canonical: `${siteOrigin()}/pass-rate/history/`,
        }),
      );
    }
    // R3: the source ledger keeps its existing URL but now carries the 22-row
    // table and a machine-readable companion.
    if (pathname === '/about/sources/sources.json') {
      const sources = await readSources();
      res.writeHead(200, {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'public, max-age=900',
      });
      return res.end(buildSourcesJson(sources.data));
    }
    if (pathname === '/about/sources' || pathname === '/about/sources/') {
      const sources = await readSources();
      return sendHtml(
        req,
        res,
        200,
        renderSourcesPage(sources.data, {
          v2: v2PageEnabled('about'),
          canonical: `${siteOrigin()}/about/sources/`,
        }),
      );
    }
    const aboutMatch = pathname.match(/^\/about\/([^/]+)\/?$/);
    if (aboutMatch) {
      const page = editorialAboutPage(aboutMatch[1]);
      if (!page) {
        return sendHtml(req, res, 404, renderNotFoundPage());
      }
      return sendHtml(
        req,
        res,
        200,
        v2PageEnabled('about')
          ? renderV2AboutPage(page, `${siteOrigin()}${pathname}`)
          : renderEditorialPage(page, 'about', `/about/${aboutMatch[1]}/`),
      );
    }
    const comparisonGuideMatch = pathname.match(/^\/compare\/([^/]+)\/?$/);
    if (comparisonGuideMatch) {
      const page = editorialComparisonPage(comparisonGuideMatch[1]);
      if (!page) {
        return sendHtml(req, res, 404, renderNotFoundPage());
      }
      return sendHtml(
        req,
        res,
        200,
        v2PageEnabled('comparison-guide')
          ? renderV2EditorialPage(
              page,
              'comparison',
              `/compare/${comparisonGuideMatch[1]}/`,
            )
          : renderEditorialPage(
              page,
              'comparison',
              `/compare/${comparisonGuideMatch[1]}/`,
            ),
      );
    }
    const guideMatch = pathname.match(/^\/guide\/([^/]+)\/?$/);
    if (guideMatch) {
      const page = editorialGuidePage(guideMatch[1]);
      if (!page) {
        return sendHtml(req, res, 404, renderNotFoundPage());
      }
      return sendHtml(
        req,
        res,
        200,
        v2PageEnabled('guide')
          ? renderV2EditorialPage(page, 'guide', `${siteOrigin()}${pathname}`)
          : v2PageEnabled('guide-detail')
            ? renderV2EditorialPage(page, 'guide', `/guide/${guideMatch[1]}/`)
            : renderEditorialPage(page, 'guide', `/guide/${guideMatch[1]}/`),
      );
    }
    if (pathname === '/updates' || pathname === '/updates/') {
      const qualification = url.searchParams.get('qualification') ?? undefined;
      const page = parseUpdatesPage(url.searchParams.get('page'));
      const updates = await readUpdates(url.searchParams, page);
      return sendHtml(
        req,
        res,
        200,
        v2PageEnabled('updates')
          ? renderV2UpdatesPage(updates.data, {
              filtered: Boolean(qualification),
              page,
              hasMore: Boolean(updates.pagination?.hasMore),
              qualification,
              canonical: `${siteOrigin()}${pathname}`,
            })
          : renderUpdatesPage(updates.data, {
              filtered: Boolean(qualification),
              page,
              hasMore: Boolean(updates.pagination?.hasMore),
              qualification,
            }),
      );
    }
    if (pathname === '/updates/feed.xml') {
      const updates = await readUpdatesFeed();
      res.writeHead(200, {
        'content-type': 'application/rss+xml; charset=utf-8',
        'cache-control': 'public, max-age=900',
      });
      return res.end(buildUpdatesRss(updates.data, siteOrigin()));
    }
    const updateEntryMatch = pathname.match(/^\/updates\/([^/]+)\/?$/);
    if (updateEntryMatch) {
      const id = decodeURIComponent(updateEntryMatch[1]);
      const update = await readUpdate(id);
      return sendHtml(
        req,
        res,
        200,
        renderUpdateEntryPage(update.data, {
          v2: v2PageEnabled('updates'),
          canonical: `${siteOrigin()}/updates/${encodeURIComponent(id)}/`,
        }),
      );
    }
    if (routeMatch) {
      const slug = routeMatch[1];
      const routePart = routeMatch[2];
      const annualYear = /^\d{4}$/.test(routePart ?? '')
        ? Number(routePart)
        : undefined;
      const requestedYear =
        routePart === 'pass-rate' ? url.searchParams.get('year') : null;
      // ADR 0002 §2: "?year= 与 ?sort=／?order= 一律不收". The route honours
      // exactly one parameter — ?year= with four digits on the pass-rate
      // section — so a variant is "any query parameter this route does not
      // honour". That is exactly two ways to be a variant, and both are needed:
      // an unknown key (?sort=, ?order=, ?foo=), and a year that is not four
      // digits. `requestedYear` is null on every other section, so a ?year=
      // there fails the second test on its own — spelling that out as a third
      // clause would be unreachable code, which is what the mutation run said.
      // A repeated year key needs no clause either: `get()` honours the first
      // value, so the page is scoped and already noindex through `year`.
      // Canonical already points at the clean URL, but canonical is a hint and
      // the meta tag is the instruction.
      const parameterVariant =
        url.searchParams.size > 0 && !/^\d{4}$/.test(requestedYear ?? '');
      const year =
        annualYear ??
        (/^\d{4}$/.test(requestedYear ?? '')
          ? Number(requestedYear)
          : undefined);
      const section: QualificationSection = annualYear
        ? 'annual'
        : routePart === 'application'
          ? 'application'
          : routePart === 'exam-content'
            ? 'exam-content'
            : routePart === 'pass-rate'
              ? 'pass-rate'
              : 'overview';
      if (!launchSlugSet.has(slug)) {
        return sendHtml(req, res, 404, renderNotFoundPage());
      }
      const view = await readQualification(slug);
      return sendHtml(
        req,
        res,
        200,
        v2PageEnabled('detail')
          ? renderV2QualificationPage(view, section, year, {
              historyAllYears:
                section === 'pass-rate' &&
                url.searchParams.get('history') === 'all',
              noindex: parameterVariant,
            })
          : renderQualificationSectionPage(
              view,
              section,
              year,
              {
                historyAllYears:
                  section === 'pass-rate' &&
                  url.searchParams.get('history') === 'all',
              },
              parameterVariant,
            ),
      );
    }
    if (pathname === '/') {
      // The home page keeps its static entry points even when the API is
      // unavailable, so a data outage degrades to empty modules instead of 502.
      const [calendarResult, updatesResult, ...factsResults] =
        await Promise.allSettled([
          readCalendarSummary(),
          readUpdates(new URLSearchParams(), 1),
          ...launchSlugs.map(async (slug) => {
            const view = await readQualificationSummary(slug);
            return { slug, facts: (view.facts ?? []) as PublicFact[] };
          }),
        ]);
      const calendarEvents =
        calendarResult.status === 'fulfilled'
          ? ((calendarResult.value.data ?? []) as PublicCalendarEvent[])
          : [];
      const updateEvents =
        updatesResult.status === 'fulfilled'
          ? (updatesResult.value.data ?? [])
          : [];
      const factsBySlug: Record<string, PublicFact[]> = {};
      for (const result of factsResults) {
        if (result.status === 'fulfilled') {
          factsBySlug[result.value.slug] = result.value.facts;
        }
      }
      const directoryItems = launchQualifications.map((qualification) => ({
        ...qualification,
        status: 'verified' as const,
        facts: factsBySlug[qualification.slug] ?? [],
      }));
      return sendHtml(
        req,
        res,
        200,
        v2PageEnabled('home')
          ? renderV2HomePage(
              calendarEvents,
              updateEvents,
              factsBySlug,
              directoryItems,
              updatesResult.status === 'fulfilled'
                ? updatesResult.value.pagination?.latestConfirmedAt
                : null,
            )
          : renderHomePage(calendarEvents, updateEvents, factsBySlug),
      );
    }
    return sendHtml(req, res, 404, renderNotFoundPage());
  } catch (error) {
    // The response may already be underway: every route writes its status
    // *before* rendering, so a render that throws (an upstream 200 whose body
    // is not a renderable view) lands here with the headers already sent.
    // Writing a second status throws ERR_HTTP_HEADERS_SENT, that rejection is
    // unhandled, and Node exits the process -- one malformed upstream response
    // would turn into a container restart loop. Close the response instead.
    if (res.headersSent) {
      closeAfterResponseStarted(req, res, error);
      return;
    }
    // An unusable upstream is a temporary outage, not "this qualification has
    // no official data": answer 503 so crawlers and clients retry instead of
    // indexing a page that understates what the source actually publishes.
    // Every route that reaches this catch has already tried to fetch; the
    // static routes (images, CSS, robots.txt, editorial pages, 404) never
    // fetch and therefore never land here.
    if (error instanceof UpstreamUnavailableError) {
      return sendHtml(req, res, 503, renderErrorPage(), {
        'retry-after': '60',
      });
    }
    return sendHtml(req, res, 502, renderErrorPage());
  } finally {
    // Only document paths ever join the gate (`htmlResponseKey` rejects static,
    // ICS, robots.txt and sitemap.xml), but a document route that throws or
    // answers non-200 can still end without publishing an entry: wake any
    // waiter with `null` so it re-checks instead of waiting forever.
    if (ledRender) {
      const owned = inflightRenders.get(ledRender);
      if (owned) {
        inflightRenders.delete(ledRender);
        owned.release(null);
      }
    }
  }
}

const server = createServer(handleRequest);

const webHost = process.env.WEB_HOST ?? '127.0.0.1';

// Tests import handleRequest directly; only a real process binds the port.
if (process.env.NODE_ENV !== 'test') {
  server.listen(port, webHost, () => {
    const uiV2Page = process.env.UI_V2_PAGE?.trim() || 'off';
    const buildSha = process.env.BUILD_SHA?.trim() || 'unknown';
    console.log(
      `web server on http://${webHost}:${port} (UI_V2_PAGE=${uiV2Page}, BUILD_SHA=${buildSha})`,
    );
  });
}
