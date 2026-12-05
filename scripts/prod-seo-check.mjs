#!/usr/bin/env node
/**
 * T17: read-only production SEO verification.
 *
 * Checks:
 *   - /robots.txt returns 200 text with Allow: / and the canonical Sitemap URL;
 *   - /sitemap.xml returns 200 XML, only the production origin, no query
 *     parameters, trailing slashes, and all 22 qualification detail pages;
 *   - 404 returns noindex; an optional 503 URL can be supplied to verify the
 *     outage page keeps noindex + Retry-After;
 *   - canonical links are absolute, same origin as the sitemap, and use the
 *     same trailing-slash shape.
 *
 * Writes JSON/Markdown evidence under output/prod-seo-check/. Never writes to
 * the site. Exits non-zero when any check fails.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DEFAULT_BASE = 'https://shikakucheck.com';
const OUT_DIR = path.join(ROOT, 'output', 'prod-seo-check');

// Mirrors packages/schema/src/qualification-manifest.ts (22 published slugs).
const DETAIL_SLUGS = [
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
];

const STATIC_ROUTES = [
  '/',
  '/shikaku/',
  '/schedule/',
  '/compare/',
  '/pass-rate/',
  '/updates/',
  '/guide/',
];

const PARAMETER_PATTERN =
  /\?(?:year|sort|order|q|page|qualifications|qualification|history)=/;
const DETAIL_LOC_PATTERN = /\/shikaku\/([a-z0-9-]+)\/?$/;

function parseArgs(argv) {
  const args = { base: DEFAULT_BASE, probe503Url: '', concurrency: 6 };
  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index];
    if (value === '--base') args.base = argv[++index];
    else if (value === '--probe-503-url') args.probe503Url = argv[++index];
    else if (value === '--concurrency')
      args.concurrency = Number(argv[++index]);
    else if (value === '--help' || value === '-h') {
      console.log(
        'usage: node scripts/prod-seo-check.mjs [--base URL] [--probe-503-url URL] [--concurrency N]',
      );
      process.exit(0);
    } else throw new Error(`unknown argument: ${value}`);
  }
  return args;
}

function nowIso() {
  return new Date().toISOString();
}

async function fetchText(url) {
  const started = Date.now();
  try {
    const response = await fetch(url, {
      redirect: 'follow',
      headers: {
        'user-agent': 'jpqm-seo-check/1.0',
        accept: 'text/html,application/xml,text/plain;q=0.9,*/*;q=0.8',
      },
    });
    const body = await response.text();
    return {
      url,
      finalUrl: response.url,
      status: response.status,
      contentType: response.headers.get('content-type') ?? '',
      cacheControl: response.headers.get('cache-control') ?? '',
      retryAfter: response.headers.get('retry-after') ?? '',
      xRobotsTag: response.headers.get('x-robots-tag') ?? '',
      body,
      elapsedMs: Date.now() - started,
    };
  } catch (error) {
    return {
      url,
      finalUrl: url,
      status: null,
      error: String(error && error.message ? error.message : error),
      body: '',
      elapsedMs: Date.now() - started,
    };
  }
}

function parseCanonical(html) {
  const patterns = [
    /<link[^>]+rel=["']canonical["'][^>]*href=["']([^"']+)["']/i,
    /<link[^>]+href=["']([^"']+)["'][^>]*rel=["']canonical["']/i,
  ];
  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match) return match[1];
  }
  return '';
}

function hasNoindex(html) {
  return /<meta[^>]+name=["']robots["'][^>]+content=["'][^"']*noindex/i.test(
    html,
  );
}

function canonicalShape(canonical, origin) {
  const problems = [];
  if (!canonical) {
    problems.push('missing canonical');
    return problems;
  }
  let parsed;
  try {
    parsed = new URL(canonical);
  } catch {
    problems.push(`canonical is not absolute: ${canonical}`);
    return problems;
  }
  if (parsed.origin !== origin) {
    problems.push(`canonical origin ${parsed.origin} != ${origin}`);
  }
  if (parsed.search)
    problems.push(`canonical has a query string: ${canonical}`);
  if (parsed.hash) problems.push(`canonical has a fragment: ${canonical}`);
  if (!parsed.pathname.endsWith('/')) {
    problems.push(`canonical path lacks a trailing slash: ${canonical}`);
  }
  return problems;
}

function addCheck(checks, id, ok, details) {
  checks.push({ id, ok, details });
}

function extractLocs(xml) {
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const origin = new URL(args.base).origin;
  const base = `${origin}/`;
  const checks = [];
  const failures = [];

  // 1) robots.txt
  const robots = await fetchText(`${base}robots.txt`);
  const robotsDetails = {
    status: robots.status,
    contentType: robots.contentType,
    sitemapLine: `${origin}/sitemap.xml`,
  };
  addCheck(
    checks,
    'robots.txt:200-text',
    robots.status === 200 && robots.contentType.includes('text/plain'),
    robotsDetails,
  );
  addCheck(
    checks,
    'robots.txt:allow-and-sitemap',
    robots.body.includes('User-agent: *') &&
      robots.body.includes('Allow: /') &&
      robots.body.includes(`Sitemap: ${origin}/sitemap.xml`),
    robotsDetails,
  );

  // 2) sitemap.xml
  const sitemap = await fetchText(`${base}sitemap.xml`);
  const locs = extractLocs(sitemap.body);
  const sitemapDetails = {
    status: sitemap.status,
    contentType: sitemap.contentType,
    count: locs.length,
  };
  addCheck(
    checks,
    'sitemap.xml:200-xml',
    sitemap.status === 200 &&
      sitemap.contentType.includes('xml') &&
      sitemap.body.trimStart().startsWith('<?xml'),
    sitemapDetails,
  );

  const sitemapProblems = [];
  const locPaths = new Set();
  for (const loc of locs) {
    let parsed;
    try {
      parsed = new URL(loc);
    } catch {
      sitemapProblems.push(`not absolute: ${loc}`);
      continue;
    }
    if (parsed.origin !== origin) sitemapProblems.push(`wrong origin: ${loc}`);
    if (parsed.search) sitemapProblems.push(`query string in sitemap: ${loc}`);
    if (parsed.hash) sitemapProblems.push(`fragment in sitemap: ${loc}`);
    if (!parsed.pathname.endsWith('/')) {
      sitemapProblems.push(`path lacks trailing slash: ${loc}`);
    }
    if (PARAMETER_PATTERN.test(loc))
      sitemapProblems.push(`parameter page listed: ${loc}`);
    if (locPaths.has(parsed.pathname)) {
      sitemapProblems.push(`duplicate sitemap entry: ${parsed.pathname}`);
    }
    locPaths.add(parsed.pathname);
  }
  addCheck(
    checks,
    'sitemap.xml:canonical-url-shape',
    sitemapProblems.length === 0,
    {
      problems: sitemapProblems.slice(0, 20),
    },
  );

  const missingDetails = DETAIL_SLUGS.filter(
    (slug) => !locPaths.has(`/shikaku/${slug}/`),
  );
  addCheck(checks, 'sitemap.xml:22-detail-pages', missingDetails.length === 0, {
    expected: DETAIL_SLUGS.length,
    present: DETAIL_SLUGS.length - missingDetails.length,
    missing: missingDetails,
  });

  const staticMissing = STATIC_ROUTES.filter((route) => !locPaths.has(route));
  addCheck(checks, 'sitemap.xml:static-routes', staticMissing.length === 0, {
    missing: staticMissing,
  });

  // 3) 404 robots behaviour
  const notFound = await fetchText(`${base}__seo_probe_missing__/`);
  const notFoundDetails = {
    status: notFound.status,
    xRobotsTag: notFound.xRobotsTag,
    noindexMeta: hasNoindex(notFound.body),
  };
  addCheck(
    checks,
    '404:noindex',
    notFound.status === 404 &&
      (hasNoindex(notFound.body) || notFound.xRobotsTag.includes('noindex')),
    notFoundDetails,
  );

  // 4) optional 503 robots behaviour
  if (args.probe503Url) {
    const outage = await fetchText(args.probe503Url);
    addCheck(
      checks,
      '503:noindex-and-retry-after',
      outage.status === 503 &&
        outage.retryAfter !== '' &&
        (hasNoindex(outage.body) || outage.xRobotsTag.includes('noindex')),
      {
        status: outage.status,
        retryAfter: outage.retryAfter,
        xRobotsTag: outage.xRobotsTag,
        noindexMeta: hasNoindex(outage.body),
      },
    );
  } else {
    addCheck(checks, '503:noindex-and-retry-after', true, {
      skipped:
        'no --probe-503-url supplied; the 503 path is covered by tests/web-server.test.ts',
    });
  }

  // 5) canonical shape on key routes + all 22 detail pages
  const canonicalRoutes = [
    ...STATIC_ROUTES,
    ...DETAIL_SLUGS.map((slug) => `/shikaku/${slug}/`),
  ];
  const canonicalResults = [];
  const queue = [...canonicalRoutes];
  const workers = Math.max(1, Math.min(args.concurrency, 8));
  async function worker() {
    for (;;) {
      const route = queue.shift();
      if (!route) return;
      const response = await fetchText(`${base}${route.replace(/^\//, '')}`);
      const canonical = parseCanonical(response.body);
      const problems = [];
      if (response.status !== 200) problems.push(`status=${response.status}`);
      problems.push(...canonicalShape(canonical, origin));
      if (canonical) {
        try {
          const canonicalPath = new URL(canonical).pathname;
          if (!locPaths.has(canonicalPath)) {
            problems.push(`canonical path not in sitemap: ${canonicalPath}`);
          }
        } catch {
          problems.push(`canonical is not absolute: ${canonical}`);
        }
      }
      canonicalResults.push({
        route,
        status: response.status,
        canonical,
        problems,
      });
    }
  }
  await Promise.all(Array.from({ length: workers }, () => worker()));
  canonicalResults.sort((a, b) => a.route.localeCompare(b.route));
  const canonicalProblems = canonicalResults.filter(
    (item) => item.problems.length > 0,
  );
  addCheck(
    checks,
    'canonical:absolute-origin-trailing-slash',
    canonicalProblems.length === 0,
    {
      checked: canonicalResults.length,
      problems: canonicalProblems.slice(0, 25).map((item) => ({
        route: item.route,
        status: item.status,
        canonical: item.canonical,
        problems: item.problems,
      })),
    },
  );

  for (const check of checks) {
    if (!check.ok)
      failures.push(`${check.id}: ${JSON.stringify(check.details)}`);
  }

  const payload = {
    generatedAt: nowIso(),
    base,
    origin,
    ok: failures.length === 0,
    checks,
    robots: {
      status: robots.status,
      contentType: robots.contentType,
      body: robots.body,
    },
    sitemap: {
      status: sitemap.status,
      contentType: sitemap.contentType,
      count: locs.length,
      locs,
    },
    notFound: notFoundDetails,
    canonical: canonicalResults,
    failures,
  };

  await mkdir(OUT_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const jsonPath = path.join(OUT_DIR, `prod-seo-${stamp}.json`);
  const jsonLatest = path.join(OUT_DIR, 'prod-seo-latest.json');
  const mdPath = path.join(OUT_DIR, 'prod-seo-latest.md');
  const text = `${JSON.stringify(payload, null, 2)}\n`;
  await writeFile(jsonPath, text, 'utf8');
  await writeFile(jsonLatest, text, 'utf8');

  const lines = [
    '# Production SEO check (T17)',
    '',
    `- time: ${payload.generatedAt}`,
    `- base: ${base}`,
    `- result: ${payload.ok ? 'PASS' : 'FAIL'}`,
    '',
    '| check | result | details |',
    '|---|---|---|',
    ...checks.map(
      (check) =>
        `| ${check.id} | ${check.ok ? 'PASS' : 'FAIL'} | \`${JSON.stringify(check.details).slice(0, 500)}\` |`,
    ),
    '',
    '## Canonical per route',
    '',
    '| route | status | canonical | result |',
    '|---|---:|---|---|',
    ...canonicalResults.map(
      (item) =>
        `| \`${item.route}\` | ${item.status} | ${item.canonical || '—'} | ${item.problems.length === 0 ? 'PASS' : `FAIL: ${item.problems.join('; ')}`} |`,
    ),
  ];
  if (failures.length > 0) {
    lines.push(
      '',
      '## Failures',
      '',
      ...failures.map((failure) => `- ${failure}`),
    );
  }
  await writeFile(mdPath, `${lines.join('\n')}\n`, 'utf8');

  for (const check of checks) {
    console.log(`[${check.ok ? 'PASS' : 'FAIL'}] ${check.id}`);
  }
  console.log(`\njson: ${jsonPath}`);
  console.log(`markdown: ${mdPath}`);
  if (failures.length > 0) {
    console.error(`\n${failures.length} check(s) failed`);
    return 1;
  }
  console.log('\nall checks passed');
  return 0;
}

export { canonicalShape, extractLocs, parseCanonical };

if (
  process.argv[1] &&
  fileURLToPath(import.meta.url) === path.resolve(process.argv[1])
) {
  main()
    .then((code) => process.exit(code))
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}
