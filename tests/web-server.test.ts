import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from 'node:http';
import type { AddressInfo } from 'node:net';
import { launchQualifications } from '../packages/schema/src/qualifications.js';

/**
 * Sprint 2B: an unusable upstream must not be rendered as an empty 200 page.
 * Sprint 3A adds the two failure modes that used to have no bounded answer:
 * a stalled request (no response ever) and the sitemap's error format.
 *
 * These tests drive the real `handleRequest` against a stub official-information
 * API, so every assertion below is a reproducible request/response path rather
 * than a mock of our own error handling:
 *
 *   - upstream healthy with facts          -> 200, indexable page
 *   - upstream healthy with no facts       -> 200, a legitimately empty page
 *   - upstream 500                         -> 503, noindex, never in sitemap
 *   - upstream unreachable (connection)    -> 503
 *   - upstream accepts then never answers  -> 503 after the deadline
 *   - upstream down, static route          -> still 200 (not a global 503)
 *   - upstream down, home page             -> still 200 (healthcheck depends on it)
 *   - upstream recovers                    -> 200 again
 *   - sitemap healthy                      -> 200 + application/xml + urlset
 *   - sitemap while the upstream fails     -> 503 + application/xml, no urlset
 */

type StubMode = 'ok' | 'empty' | 'server-error' | 'hang' | 'uri-too-long';

const itPassport = launchQualifications.find(
  (qualification) => qualification.slug === 'it-passport',
)!;

let stubMode: StubMode = 'ok';
let stubServer: ReturnType<typeof createServer>;
let stubBaseUrl = '';

/**
 * How many requests the stub official-information API has answered. The web
 * server caches rendered documents, so this counter is the observable proof
 * that a repeat request and a collapsed concurrent burst never touch the
 * upstream (and therefore never reach the renderer that produced the document).
 */
let upstreamRequests = 0;

/**
 * Responses the stub accepted but deliberately never answered.  They are
 * destroyed on teardown so `stubServer.close()` cannot wait on them forever.
 */
const stalledResponses = new Set<ServerResponse>();

/** A port that nothing listens on, to exercise a connection-level failure. */
let closedPort = 0;

function stubView() {
  const facts =
    stubMode === 'empty'
      ? []
      : [
          {
            qualificationSlug: 'it-passport',
            examLevelId: null,
            examYear: 2025,
            factKey: 'fee',
            valueType: 'text',
            normalizedValue: '7,500円',
            displayValue: '7,500円（税込）',
            status: 'approved',
            riskLevel: 'medium',
            sourceId: 'source:it-passport:ipa-fee',
            sourceSnapshotId: 'snapshot:official',
            synthetic: false,
            verifiedAt: '2026-08-11T00:00:00.000Z',
            officialVerifiedAt: '2026-08-11T00:00:00.000Z',
          },
        ];
  return {
    qualification: itPassport,
    status: facts.length === 0 ? 'awaiting_official' : 'verified',
    facts,
    officialVerifiedAt: '2026-08-11T00:00:00.000Z',
    missingReasons: {},
  };
}

/** Summary view returned when the homepage requests ?summary=1. */
function stubSummaryView() {
  const facts =
    stubMode === 'empty'
      ? []
      : [
          {
            factKey: 'fee',
            examYear: 2025,
            displayValue: '7,500円（税込）',
            normalizedValue: '7,500円',
          },
        ];
  return {
    qualification: itPassport,
    facts,
    summary: true,
  };
}

beforeAll(async () => {
  stubServer = createServer((req, res) => {
    upstreamRequests += 1;
    if (stubMode === 'hang') {
      // Accept the connection, read the request, then answer nothing: the
      // exact shape of a hung upstream that the fetch deadline must cut off.
      stalledResponses.add(res);
      return;
    }
    if (stubMode === 'server-error') {
      res.writeHead(500, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: 'upstream exploded' }));
      return;
    }
    if (stubMode === 'uri-too-long') {
      // Fastify's router answers 414 when a path param exceeds maxParamLength.
      res.writeHead(414, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: 'URI Too Long' }));
      return;
    }
    if (req.url?.startsWith('/api/v1/qualifications/')) {
      res.writeHead(200, { 'content-type': 'application/json' });
      // The homepage uses ?summary=1 to fetch a lightweight view.
      if (req.url.includes('summary=1')) {
        res.end(JSON.stringify(stubSummaryView()));
      } else {
        res.end(JSON.stringify(stubView()));
      }
      return;
    }
    if (req.url?.startsWith('/api/v1/calendar')) {
      res.writeHead(200, { 'content-type': 'application/json' });
      if (req.url.includes('summary=1')) {
        res.end(JSON.stringify({ data: [], summary: true }));
      } else {
        res.end(JSON.stringify({ data: [] }));
      }
      return;
    }
    if (req.url?.startsWith('/api/v1/sources')) {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ data: [] }));
      return;
    }
    if (req.url?.startsWith('/api/v1/updates')) {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ data: [], pagination: { hasMore: false } }));
      return;
    }
    if (req.url?.startsWith('/api/v1/compare')) {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(
        JSON.stringify({
          data: { qualifications: [], rows: [] },
        }),
      );
      return;
    }
    res.writeHead(404, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: 'not found' }));
  });
  await new Promise<void>((resolve) =>
    stubServer.listen(0, '127.0.0.1', resolve),
  );
  stubBaseUrl = `http://127.0.0.1:${(stubServer.address() as AddressInfo).port}`;

  const throwaway = createServer();
  await new Promise<void>((resolve) =>
    throwaway.listen(0, '127.0.0.1', resolve),
  );
  closedPort = (throwaway.address() as AddressInfo).port;
  await new Promise<void>((resolve) => throwaway.close(() => resolve()));
});

afterAll(async () => {
  for (const stalled of stalledResponses) stalled.destroy();
  stalledResponses.clear();
  stubServer.closeAllConnections?.();
  await new Promise<void>((resolve) => stubServer.close(() => resolve()));
});

/**
 * `apiBaseUrl` is read once at module load, so each scenario loads the server
 * module fresh against the base URL it needs.  `upstreamTimeoutMs` is read the
 * same way, which lets the timeout scenario use a deadline short enough to
 * observe without sleeping for the production value.
 */
async function startWeb(
  apiBaseUrl: string,
  options: {
    upstreamTimeoutMs?: number;
    uiV2Page?: string;
    buildSha?: string;
    siteOrigin?: string;
  } = {},
) {
  // Capture before mutating: restoring the value we just set would leak the
  // V2 mode into the next test file in the same worker.
  const previousEnv = {
    UI_V2_PAGE: process.env.UI_V2_PAGE,
    BUILD_SHA: process.env.BUILD_SHA,
    SITE_ORIGIN: process.env.SITE_ORIGIN,
  };
  process.env.NODE_ENV = 'test';
  process.env.API_BASE_URL = apiBaseUrl;
  if (options.upstreamTimeoutMs === undefined)
    delete process.env.UPSTREAM_TIMEOUT_MS;
  else process.env.UPSTREAM_TIMEOUT_MS = String(options.upstreamTimeoutMs);
  if (options.uiV2Page === undefined) delete process.env.UI_V2_PAGE;
  else process.env.UI_V2_PAGE = options.uiV2Page;
  if (options.buildSha === undefined) delete process.env.BUILD_SHA;
  else process.env.BUILD_SHA = options.buildSha;
  if (options.siteOrigin === undefined) delete process.env.SITE_ORIGIN;
  else process.env.SITE_ORIGIN = options.siteOrigin;
  upstreamRequests = 0;
  vi.resetModules();
  const { handleRequest } = (await import('../apps/web/src/server.js')) as {
    handleRequest: (
      req: IncomingMessage,
      res: ServerResponse,
    ) => Promise<unknown>;
  };
  const server = createServer((req, res) => {
    void handleRequest(req, res);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return {
    get: (path: string, init?: RequestInit) => fetch(`${baseUrl}${path}`, init),
    close: () =>
      new Promise<void>((resolve) =>
        server.close(() => {
          for (const [key, value] of Object.entries(previousEnv)) {
            if (value === undefined) delete process.env[key];
            else process.env[key] = value;
          }
          resolve();
        }),
      ),
  };
}

describe('web server upstream failure handling', () => {
  it('serves a real page with 200 when the upstream has approved facts', async () => {
    stubMode = 'ok';
    const web = await startWeb(stubBaseUrl);
    try {
      const response = await web.get('/shikaku/it-passport/');
      expect(response.status).toBe(200);
      const html = await response.text();
      expect(html).toContain('ITパスポート');
      expect(html).not.toContain(
        '<meta name="robots" content="noindex,follow">',
      );
    } finally {
      await web.close();
    }
  });

  it('negotiates HTML caching with a weak ETag and a shared-cache window', async () => {
    stubMode = 'ok';
    const web = await startWeb(stubBaseUrl);
    try {
      const first = await web.get('/shikaku/it-passport/');
      expect(first.status).toBe(200);
      const etag = first.headers.get('etag');
      expect(etag).toMatch(/^W\/".+"$/);
      // SC-07: browsers still revalidate (max-age=0), but the edge may hold a
      // copy for a minute and serve a stale one while it refreshes. Without
      // this, every request reached the renderer and the process serialised
      // under a burst.
      expect(first.headers.get('cache-control')).toBe(
        'public, max-age=0, s-maxage=60, stale-while-revalidate=300',
      );
      const csp = first.headers.get('content-security-policy');
      expect(csp).toContain("style-src 'self' 'sha256-");
      await first.text();
      const second = await web.get('/shikaku/it-passport/', {
        headers: { 'if-none-match': etag! },
      });
      expect(second.status).toBe(304);
      expect(second.headers.get('content-type')).toBeNull();
      // RFC 9111 §4.3.4: the 304 header fields replace the stored ones, so the
      // document's hash CSP must be repeated. Without it the browser adopted
      // Caddy's hash-less default and blocked the inline <style> on refresh.
      expect(second.headers.get('content-security-policy')).toBe(csp);
      expect(await second.text()).toBe('');
    } finally {
      await web.close();
    }
  });

  it('keeps a legitimately empty upstream result at 200', async () => {
    stubMode = 'empty';
    const web = await startWeb(stubBaseUrl);
    try {
      const response = await web.get('/shikaku/it-passport/');
      expect(response.status).toBe(200);
      const html = await response.text();
      expect(html).toContain('ITパスポート');
      // An empty section is a real answer about the data ("nothing approved
      // yet"), so it renders the qualification page — never the outage page.
      expect(html).not.toContain('情報を取得できませんでした');
    } finally {
      await web.close();
    }
  });

  it('answers 503 with a noindex page when the upstream returns 5xx', async () => {
    stubMode = 'server-error';
    const web = await startWeb(stubBaseUrl);
    try {
      const response = await web.get('/shikaku/it-passport/');
      expect(response.status).toBe(503);
      expect(response.headers.get('retry-after')).toBe('60');
      expect(response.headers.get('content-type')).toContain('text/html');
      const html = await response.text();
      expect(html).toContain('<meta name="robots" content="noindex,follow">');
      expect(html).not.toContain('rel="canonical"');
      expect(html).toContain('情報を取得できませんでした');
    } finally {
      await web.close();
    }
  });

  it('never lets a shared cache keep an outage or a missing page', async () => {
    // Review finding: `s-maxage` on a 502/503/404 would let an edge serve the
    // error for minutes after the origin recovered. Only a 200 is cacheable.
    stubMode = 'server-error';
    const web = await startWeb(stubBaseUrl);
    try {
      const outage = await web.get('/shikaku/it-passport/');
      expect(outage.status).toBe(503);
      expect(outage.headers.get('cache-control')).toBe('no-store');
      await outage.text();
      const missing = await web.get('/no-such-page/');
      expect(missing.status).toBe(404);
      expect(missing.headers.get('cache-control')).toBe('no-store');
      await missing.text();
    } finally {
      stubMode = 'ok';
      await web.close();
    }
  });

  it('answers 503 when the upstream cannot be reached at all', async () => {
    const web = await startWeb(`http://127.0.0.1:${closedPort}`);
    try {
      const response = await web.get('/shikaku/it-passport/');
      expect(response.status).toBe(503);
      expect(await response.text()).toContain(
        '<meta name="robots" content="noindex,follow">',
      );
    } finally {
      await web.close();
    }
  });

  it('answers 503 when the upstream accepts the connection but never answers', async () => {
    // Sprint 3A / Task A: without a deadline this request never returns at all,
    // so neither 503 nor Retry-After can ever be sent.
    stubMode = 'hang';
    const web = await startWeb(stubBaseUrl, { upstreamTimeoutMs: 250 });
    try {
      const startedAt = Date.now();
      const response = await web.get('/shikaku/it-passport/');
      expect(response.status).toBe(503);
      expect(response.headers.get('retry-after')).toBe('60');
      expect(response.headers.get('content-type')).toContain('text/html');
      const html = await response.text();
      expect(html).toContain('情報を取得できませんでした');
      expect(html).toContain('<meta name="robots" content="noindex,follow">');
      // The deadline, not the stub, ended the request.
      expect(Date.now() - startedAt).toBeLessThan(5_000);
    } finally {
      stubMode = 'ok';
      await web.close();
    }
  });

  it('serves the sitemap as XML with urlset when the upstream is healthy', async () => {
    stubMode = 'ok';
    const web = await startWeb(stubBaseUrl);
    try {
      const response = await web.get('/sitemap.xml');
      expect(response.status).toBe(200);
      expect(response.headers.get('content-type')).toContain('application/xml');
      const xml = await response.text();
      expect(xml).toContain('<urlset');
      expect(xml).toContain('<loc>');
      expect(xml).not.toContain('retryAfterSeconds');
      // P0-2: qualification pages carry the newest approved fact's date.
      expect(xml).toContain('<lastmod>2026-08-11</lastmod>');
      // Static pages have no datable source, so they must stay undated.
      expect(xml).toMatch(/<loc>[^<]*\/schedule\/<\/loc><\/url>/);
    } finally {
      await web.close();
    }
  });

  it('answers the sitemap with 503 + XML and no urlset when the upstream fails', async () => {
    // Sprint 3A / Task B: Sprint 2B sent the HTML outage page here, so a
    // crawler that had already parsed the response as XML got HTML.
    stubMode = 'server-error';
    const web = await startWeb(stubBaseUrl);
    try {
      const response = await web.get('/sitemap.xml');
      expect(response.status).toBe(503);
      expect(response.headers.get('content-type')).toContain('application/xml');
      expect(response.headers.get('retry-after')).toBe('60');
      const xml = await response.text();
      expect(xml).not.toContain('<urlset');
      expect(xml).not.toContain('<loc>');
      expect(xml).not.toContain('情報を取得できませんでした');
      expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    } finally {
      await web.close();
    }
  });

  it('answers the sitemap with 503 + XML when the upstream never answers', async () => {
    stubMode = 'hang';
    const web = await startWeb(stubBaseUrl, { upstreamTimeoutMs: 250 });
    try {
      const response = await web.get('/sitemap.xml');
      expect(response.status).toBe(503);
      expect(response.headers.get('content-type')).toContain('application/xml');
      expect(response.headers.get('retry-after')).toBe('60');
      expect(await response.text()).not.toContain('<urlset');
    } finally {
      stubMode = 'ok';
      await web.close();
    }
  });

  it('answers 503 for an ICS download when the upstream never answers', async () => {
    // The ICS proxy is the one fetch outside fetchUpstream(); it needs the same
    // deadline, or a hung calendar download holds the connection open forever.
    stubMode = 'hang';
    const web = await startWeb(stubBaseUrl, { upstreamTimeoutMs: 250 });
    try {
      const response = await web.get('/ics/it-passport/2025.ics');
      expect(response.status).toBe(503);
      expect(response.headers.get('retry-after')).toBe('60');
      expect(response.headers.get('content-type')).toContain('text/html');
    } finally {
      stubMode = 'ok';
      await web.close();
    }
  });

  it('turns an upstream 414 (param past maxParamLength) into 404, not 503', async () => {
    stubMode = 'uri-too-long';
    const web = await startWeb(stubBaseUrl);
    try {
      const response = await web.get(
        `/ics/information-security-specialist/2026/${'a'.repeat(161)}.ics`,
      );
      expect(response.status).toBe(404);
      expect(response.headers.get('retry-after')).toBeNull();
    } finally {
      stubMode = 'ok';
      await web.close();
    }
  });

  it('leaves static routes at 200 while the upstream is down', async () => {
    const web = await startWeb(`http://127.0.0.1:${closedPort}`);
    try {
      const response = await web.get('/robots.txt');
      expect(response.status).toBe(200);
      expect(await response.text()).toContain('Sitemap:');
    } finally {
      await web.close();
    }
  });

  it('keeps the home page at 200 while the upstream is down', async () => {
    // deploy/docker-compose.prod.yml healthchecks `/`, so this route must never
    // turn into a 503: an unhealthy web container stops Caddy from starting.
    const web = await startWeb(`http://127.0.0.1:${closedPort}`);
    try {
      const response = await web.get('/');
      expect(response.status).toBe(200);
    } finally {
      await web.close();
    }
  });

  it('renders the home page using the lightweight summary view', async () => {
    // The homepage fetches qualification summaries with ?summary=1 to avoid
    // pulling 1.2MB of bookkeeping facts just to render 2 highlights per card.
    stubMode = 'ok';
    const web = await startWeb(stubBaseUrl);
    try {
      const response = await web.get('/');
      expect(response.status).toBe(200);
      const html = await response.text();
      // The summary view includes fee, which directoryHighlights() renders.
      expect(html).toContain('7,500円');
    } finally {
      await web.close();
    }
  });

  it('returns to 200 once the upstream recovers', async () => {
    stubMode = 'server-error';
    const web = await startWeb(stubBaseUrl);
    try {
      expect((await web.get('/shikaku/it-passport/')).status).toBe(503);
      stubMode = 'ok';
      const recovered = await web.get('/shikaku/it-passport/');
      expect(recovered.status).toBe(200);
      expect(await recovered.text()).toContain('ITパスポート');
    } finally {
      stubMode = 'ok';
      await web.close();
    }
  });

  it('answers a repeat request from the retained document without re-rendering', async () => {
    // SC-07: the render is the expensive half. A document that is still fresh
    // must be answered from memory, so the upstream read count stays flat.
    stubMode = 'ok';
    const web = await startWeb(stubBaseUrl);
    try {
      const first = await web.get('/shikaku/it-passport/');
      expect(first.status).toBe(200);
      const firstBody = await first.text();
      const readsAfterFirst = upstreamRequests;
      expect(readsAfterFirst).toBeGreaterThan(0);

      const second = await web.get('/shikaku/it-passport/');
      expect(second.status).toBe(200);
      expect(second.headers.get('etag')).toBe(first.headers.get('etag'));
      expect(await second.text()).toBe(firstBody);
      expect(upstreamRequests).toBe(readsAfterFirst);
    } finally {
      await web.close();
    }
  });

  it('answers a revalidation from the retained document without re-rendering', async () => {
    // The 304 path used to render the whole document only to hash it. It now
    // compares the cached ETag, so a conditional request costs neither a
    // render nor an upstream read.
    stubMode = 'ok';
    const web = await startWeb(stubBaseUrl);
    try {
      const first = await web.get('/shikaku/it-passport/');
      const etag = first.headers.get('etag')!;
      const csp = first.headers.get('content-security-policy');
      await first.text();
      const readsAfterFirst = upstreamRequests;

      const revalidated = await web.get('/shikaku/it-passport/', {
        headers: { 'if-none-match': etag },
      });
      expect(revalidated.status).toBe(304);
      // The cached-document path must also repeat the hash CSP, otherwise a
      // refresh swaps in Caddy's hash-less default and the page loses its CSS.
      expect(revalidated.headers.get('content-security-policy')).toBe(csp);
      expect(await revalidated.text()).toBe('');
      expect(upstreamRequests).toBe(readsAfterFirst);
    } finally {
      await web.close();
    }
  });

  it('collapses concurrent requests for one document onto a single render', async () => {
    // The 2026-12-01 benchmark opened eight connections to the bookkeeping
    // full-history page and the process rebuilt the same megabyte eight times,
    // serialising the event loop until the first seven responses were cut off
    // and the eighth failed with 502. One render per key must serve the burst.
    stubMode = 'ok';

    const control = await startWeb(stubBaseUrl);
    let readsPerRender = 0;
    try {
      const single = await control.get('/shikaku/it-passport/');
      expect(single.status).toBe(200);
      readsPerRender = upstreamRequests;
      await single.text();
    } finally {
      await control.close();
    }
    expect(readsPerRender).toBeGreaterThan(0);

    const web = await startWeb(stubBaseUrl);
    try {
      const burst = await Promise.all(
        Array.from({ length: 8 }, () => web.get('/shikaku/it-passport/')),
      );
      const bodies = await Promise.all(
        burst.map((response) => response.text()),
      );
      expect(burst.map((response) => response.status)).toEqual(
        Array.from({ length: 8 }, () => 200),
      );
      expect(new Set(bodies).size).toBe(1);
      // One render, not eight: the waiters never reached the upstream.
      expect(upstreamRequests).toBe(readsPerRender);
    } finally {
      await web.close();
    }
  });
});

describe('build identity and UI V2 mode', () => {
  it('reports the build SHA and the resolved V2 mode at /version', async () => {
    const web = await startWeb(stubBaseUrl, {
      uiV2Page: 'all',
      buildSha: 'abc1234',
    });
    try {
      const response = await web.get('/version');
      expect(response.status).toBe(200);
      expect(response.headers.get('content-type')).toContain(
        'application/json',
      );
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(response.headers.get('x-build-sha')).toBe('abc1234');
      const payload = (await response.json()) as {
        buildSha: string;
        uiV2Page: string;
        v2All: boolean;
        v2Pages: Record<string, boolean>;
      };
      expect(payload.buildSha).toBe('abc1234');
      expect(payload.uiV2Page).toBe('all');
      expect(payload.v2All).toBe(true);
      expect(payload.v2Pages.home).toBe(true);
      expect(payload.v2Pages.detail).toBe(true);
    } finally {
      await web.close();
    }
  });

  it('keeps /version out of the document cache and reports unknown when unset', async () => {
    const web = await startWeb(stubBaseUrl);
    try {
      const first = await web.get('/version');
      const second = await web.get('/version');
      expect(first.status).toBe(200);
      expect(second.status).toBe(200);
      expect(first.headers.get('etag')).toBeNull();
      const payload = (await first.json()) as {
        buildSha: string;
        uiV2Page: string;
        v2All: boolean;
      };
      expect(payload.buildSha).toBe('unknown');
      expect(payload.uiV2Page).toBe('');
      expect(payload.v2All).toBe(false);
    } finally {
      await web.close();
    }
  });

  it('renders every public route with the V2 document under UI_V2_PAGE=all', async () => {
    stubMode = 'ok';
    const web = await startWeb(stubBaseUrl, { uiV2Page: 'all' });
    try {
      const routes = [
        '/',
        '/shikaku/',
        '/schedule/',
        '/compare/',
        '/pass-rate/',
        '/guide/',
        '/about/sources/',
        '/updates/',
        '/compare/takken-vs-gyoseishoshi/',
        '/guide/official-information-check/',
        '/shikaku/it-passport/2025/',
        '/shikaku/it-passport/application/',
        '/shikaku/it-passport/exam-content/',
        '/shikaku/it-passport/pass-rate/',
        ...launchQualifications.map(
          (qualification) => `/shikaku/${qualification.slug}/`,
        ),
      ];
      for (const route of routes) {
        const response = await web.get(route);
        expect(response.status, route).toBe(200);
        const html = await response.text();
        expect(html, route).toContain('class="v2-topline"');
      }
    } finally {
      await web.close();
    }
  });

  it('normalises relative V2 canonical links to SITE_ORIGIN in production', async () => {
    stubMode = 'ok';
    const web = await startWeb(stubBaseUrl, {
      uiV2Page: 'all',
      siteOrigin: 'https://example.test',
    });
    try {
      const response = await web.get('/compare/');
      expect(response.status).toBe(200);
      const html = await response.text();
      expect(html).toContain(
        '<link rel="canonical" href="https://example.test/compare/">',
      );
      expect(html).not.toContain('<link rel="canonical" href="/compare/">');
    } finally {
      await web.close();
    }
  });

  it('restores ADR 0002 noindex on V2 parameter and old-year variants', async () => {
    stubMode = 'ok';
    const web = await startWeb(stubBaseUrl, { uiV2Page: 'all' });
    try {
      const variants = [
        '/shikaku/?field=it',
        '/schedule/?q=it',
        '/updates/?page=2',
        '/updates/?qualification=it-passport',
        '/pass-rate/?sort=pass_rate&order=desc',
        '/shikaku/it-passport/pass-rate/?year=2025',
        '/shikaku/it-passport/2020/',
      ];
      for (const route of variants) {
        const html = await (await web.get(route)).text();
        expect(html, route).toContain('name="robots" content="noindex');
      }
      for (const route of [
        '/shikaku/',
        '/schedule/',
        '/updates/',
        '/pass-rate/',
      ]) {
        const html = await (await web.get(route)).text();
        expect(html, route).not.toContain('name="robots" content="noindex');
      }
    } finally {
      await web.close();
    }
  });
});
