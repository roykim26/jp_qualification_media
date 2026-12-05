import { describe, expect, it } from 'vitest';
import {
  classifyAiCrawler,
  classifyAiReferrer,
  classifyReferer,
  isBot,
  isScannerNoise,
  parseAccessLine,
  summarize,
} from '../scripts/access-report.mjs';

const chrome =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';

function logLine(overrides: Record<string, unknown> = {}): string {
  const { request: requestOverrides, ...rest } = overrides;
  const request = {
    remote_ip: '203.0.113.10',
    client_ip: '203.0.113.10',
    method: 'GET',
    host: 'shikakucheck.com',
    uri: '/',
    headers: { 'User-Agent': [chrome] },
    ...(requestOverrides as Record<string, unknown> | undefined),
  };
  return JSON.stringify({
    level: 'info',
    ts: 1794646800, // 2026-11-14T09:00:00Z = 2026-11-14 18:00 JST
    logger: 'http.log.access',
    msg: 'handled request',
    status: 200,
    size: 1234,
    duration: 0.02,
    ...rest,
    request,
  });
}

describe('parseAccessLine', () => {
  it('parses a Caddy JSON access line into an entry', () => {
    const entry = parseAccessLine(logLine())!;
    expect(entry).not.toBeNull();
    expect(entry.date).toBe('2026-11-14');
    expect(entry.method).toBe('GET');
    expect(entry.pathname).toBe('/');
    expect(entry.status).toBe(200);
    expect(entry.clientIp).toBe('203.0.113.10');
    expect(entry.userAgent).toBe(chrome);
  });

  it('splits query strings and reads the referer header', () => {
    const entry = parseAccessLine(
      logLine({
        request: {
          uri: '/shikaku/?q=%E5%AE%85%E5%BB%BA',
          headers: {
            'User-Agent': [chrome],
            Referer: ['https://www.google.co.jp/'],
          },
        },
      }),
    )!;
    expect(entry.pathname).toBe('/shikaku/');
    expect(entry.query).toBe('q=%E5%AE%85%E5%BB%BA');
    expect(entry.referer).toBe('https://www.google.co.jp/');
  });

  it('falls back to remote_ip when client_ip is missing', () => {
    const entry = parseAccessLine(
      logLine({ request: { client_ip: '', remote_ip: '198.51.100.7' } }),
    )!;
    expect(entry.clientIp).toBe('198.51.100.7');
  });

  it('rejects malformed or non-request lines', () => {
    expect(parseAccessLine('')).toBeNull();
    expect(parseAccessLine('not json')).toBeNull();
    expect(parseAccessLine('{"level":"info","ts":1794646800}')).toBeNull();
    expect(
      parseAccessLine('{"ts":"yesterday","request":{"uri":"/"}}'),
    ).toBeNull();
  });
});

describe('isBot', () => {
  it('flags known crawlers and scripts, keeps real browsers', () => {
    expect(isBot('Mozilla/5.0 (compatible; Googlebot/2.1)')).toBe(true);
    expect(isBot('Mozilla/5.0 (compatible; bingbot/2.0)')).toBe(true);
    expect(isBot('curl/8.5.0')).toBe(true);
    expect(isBot('node')).toBe(true);
    expect(isBot('')).toBe(true);
    expect(isBot(chrome)).toBe(false);
    expect(
      isBot('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)'),
    ).toBe(false);
  });
});

describe('classifyReferer', () => {
  it('classifies direct, search, sns, internal and other', () => {
    expect(classifyReferer('')).toBe('direct');
    expect(classifyReferer('https://www.google.co.jp/search?q=takken')).toBe(
      'search',
    );
    expect(classifyReferer('https://www.bing.com/search?q=fp')).toBe('search');
    expect(classifyReferer('https://search.yahoo.co.jp/search?p=fp')).toBe(
      'search',
    );
    expect(classifyReferer('https://t.co/abc')).toBe('sns');
    expect(classifyReferer('https://x.com/post')).toBe('sns');
    expect(classifyReferer('https://shikakucheck.com/schedule/')).toBe(
      'internal',
    );
    expect(classifyReferer('https://www.shikakucheck.com/')).toBe('internal');
    expect(classifyReferer('https://example.com/blog')).toBe('other');
    expect(classifyReferer('not a url')).toBe('other');
  });
});

describe('classifyAiCrawler', () => {
  it('names the AI crawlers that matter for GEO', () => {
    expect(classifyAiCrawler('Mozilla/5.0 (compatible; GPTBot/1.2)')).toBe(
      'gptbot',
    );
    expect(
      classifyAiCrawler('Mozilla/5.0 (compatible; OAI-SearchBot/1.0)'),
    ).toBe('oaiSearchBot');
    expect(classifyAiCrawler('ChatGPT-User/1.0')).toBe('chatgptUser');
    expect(
      classifyAiCrawler('Mozilla/5.0 (compatible; PerplexityBot/1.0)'),
    ).toBe('perplexityBot');
    expect(classifyAiCrawler('Mozilla/5.0 (compatible; ClaudeBot/1.0)')).toBe(
      'claudeBot',
    );
    expect(classifyAiCrawler('Google-Extended')).toBe('googleExtended');
    expect(classifyAiCrawler('CCBot/2.0')).toBe('ccbot');
    expect(classifyAiCrawler(chrome)).toBeNull();
    expect(classifyAiCrawler('')).toBeNull();
  });
});

describe('classifyAiReferrer', () => {
  it('labels AI answer engines', () => {
    expect(classifyAiReferrer('https://chatgpt.com/c/abc')).toBe('chatgpt');
    expect(classifyAiReferrer('https://www.perplexity.ai/search?q=fp')).toBe(
      'perplexity',
    );
    expect(classifyAiReferrer('https://gemini.google.com/app')).toBe('gemini');
    expect(classifyAiReferrer('https://copilot.microsoft.com/chat')).toBe(
      'copilot',
    );
    expect(classifyAiReferrer('https://claude.ai/chat')).toBe('other');
    expect(
      classifyAiReferrer('https://www.google.co.jp/search?q=fp'),
    ).toBeNull();
    expect(classifyAiReferrer('')).toBeNull();
    expect(classifyAiReferrer('not a url')).toBeNull();
  });

  it('keeps AI hosts out of the search bucket', () => {
    expect(classifyReferer('https://gemini.google.com/app')).toBe('ai');
    expect(classifyReferer('https://chatgpt.com/')).toBe('ai');
    expect(classifyReferer('https://www.google.co.jp/search?q=fp')).toBe(
      'search',
    );
  });
});

describe('summarize', () => {
  const entries = [
    parseAccessLine(logLine())!,
    parseAccessLine(
      logLine({
        request: {
          uri: '/schedule/',
          client_ip: '203.0.113.11',
          headers: {
            'User-Agent': [chrome],
            Referer: ['https://www.google.com/'],
          },
        },
      }),
    )!,
    parseAccessLine(
      logLine({
        request: {
          uri: '/ics/month/2026-11.ics',
          client_ip: '203.0.113.11',
          headers: { 'User-Agent': [chrome] },
        },
      }),
    )!,
    parseAccessLine(
      logLine({
        request: {
          uri: '/shikaku/?q=takken',
          headers: { 'User-Agent': [chrome] },
        },
      }),
    )!,
    parseAccessLine(
      logLine({
        request: {
          uri: '/compare/takken-vs-gyoseishoshi/',
          headers: { 'User-Agent': [chrome] },
        },
      }),
    )!,
    // Bot traffic must not count toward humans, pages, or features.
    parseAccessLine(
      logLine({
        request: {
          uri: '/',
          client_ip: '192.0.2.99',
          headers: { 'User-Agent': ['Googlebot/2.1'] },
        },
      }),
    )!,
    // Asset requests must not count as page views.
    parseAccessLine(
      logLine({
        request: {
          uri: '/images/brand-mark.png',
          headers: { 'User-Agent': [chrome] },
        },
      }),
    )!,
    // A 404 must not count as a page view but must appear in byStatus.
    parseAccessLine(
      logLine({
        status: 404,
        request: { uri: '/missing', headers: { 'User-Agent': [chrome] } },
      }),
    )!,
  ];

  it('separates real 404s from scanner noise (T18)', () => {
    expect(isScannerNoise('/wp-admin/install.php')).toBe(true);
    expect(isScannerNoise('/wp-login.php')).toBe(true);
    expect(isScannerNoise('/.env')).toBe(true);
    expect(isScannerNoise('/.git/config')).toBe(true);
    expect(isScannerNoise('/service-account.json')).toBe(true);
    expect(isScannerNoise('/xmlrpc.php')).toBe(true);
    expect(isScannerNoise('/shikaku/takken/')).toBe(false);
    expect(isScannerNoise('/missing')).toBe(false);
    expect(isScannerNoise('/favicon.ico')).toBe(false);

    const report = summarize([
      parseAccessLine(
        logLine({
          status: 404,
          request: { uri: '/missing', headers: { 'User-Agent': [chrome] } },
        }),
      )!,
      parseAccessLine(
        logLine({
          status: 404,
          request: {
            uri: '/wp-login.php',
            headers: { 'User-Agent': [chrome] },
          },
        }),
      )!,
      parseAccessLine(
        logLine({
          status: 404,
          request: {
            uri: '/wp-login.php',
            headers: { 'User-Agent': [chrome] },
          },
        }),
      )!,
    ]);
    expect(report.noise.real404).toBe(1);
    expect(report.noise.scannerRequests).toBe(2);
    expect(report.noise.topReal404Paths[0].path).toBe('/missing');
    expect(report.noise.topScannerPaths[0].path).toBe('/wp-login.php');
    expect(report.noise.topScannerPaths[0].count).toBe(2);
  });

  it('aggregates totals, statuses, referrers, features and pages', () => {
    const report = summarize(entries);
    expect(report.totals.requests).toBe(8);
    expect(report.totals.human).toBe(7);
    expect(report.totals.bot).toBe(1);
    expect(report.totals.uniqueIps).toBe(2);
    expect(report.byStatus[200]).toBe(7);
    expect(report.byStatus[404]).toBe(1);
    expect(report.referrers.search).toBe(1);
    expect(report.referrers.direct).toBe(6);
    expect(report.featureUsage.ics).toEqual({ requests: 1, uniqueIps: 1 });
    expect(report.featureUsage.search).toEqual({ requests: 1, uniqueIps: 1 });
    expect(report.featureUsage.compare).toEqual({ requests: 1, uniqueIps: 1 });
    expect(report.topPages[0]).toEqual({ path: '/', count: 1 });
    expect(report.topPages.map((page) => page.path)).not.toContain(
      '/images/brand-mark.png',
    );
    expect(report.topPages.map((page) => page.path)).not.toContain('/missing');
    expect(report.days).toEqual([
      { date: '2026-11-14', requests: 7, uniqueIps: 2 },
    ]);
  });

  it('filters by JST date window', () => {
    const report = summarize(entries, {
      since: '2026-11-15',
      until: '2026-11-20',
    });
    expect(report.totals.requests).toBe(0);
    expect(report.topPages).toEqual([]);
    expect(report.days).toEqual([]);
  });

  it('keeps empty input safe', () => {
    const report = summarize([]);
    expect(report.totals).toEqual({
      requests: 0,
      human: 0,
      bot: 0,
      uniqueIps: 0,
    });
    expect(report.topPages).toEqual([]);
    expect(report.ai.crawlers.total).toBe(0);
    expect(report.ai.referrals.total).toBe(0);
    expect(report.errors.server5xx).toBe(0);
  });
});

describe('GEO signals', () => {
  const gptBot = 'Mozilla/5.0 (compatible; GPTBot/1.2; +https://openai.com)';
  const aiEntries = [
    parseAccessLine(
      logLine({
        request: {
          uri: '/shikaku/takken/',
          headers: { 'User-Agent': [gptBot] },
        },
      }),
    )!,
    parseAccessLine(
      logLine({
        request: {
          uri: '/shikaku/takken/',
          headers: { 'User-Agent': [gptBot] },
        },
      }),
    )!,
    parseAccessLine(
      logLine({
        request: {
          uri: '/schedule/',
          headers: { 'User-Agent': ['OAI-SearchBot/1.0'] },
        },
      }),
    )!,
    parseAccessLine(
      logLine({
        request: {
          uri: '/assets/site.css',
          headers: { 'User-Agent': [gptBot] },
        },
      }),
    )!,
    parseAccessLine(
      logLine({
        request: {
          uri: '/shikaku/fp/',
          headers: {
            'User-Agent': [chrome],
            Referer: ['https://chatgpt.com/c/abc'],
          },
        },
      }),
    )!,
    parseAccessLine(
      logLine({
        request: {
          uri: '/shikaku/bookkeeping/',
          headers: {
            'User-Agent': [chrome],
            Referer: ['https://gemini.google.com/app'],
          },
        },
      }),
    )!,
    parseAccessLine(
      logLine({
        status: 503,
        request: {
          uri: '/shikaku/takken/',
          headers: { 'User-Agent': [chrome] },
        },
      }),
    )!,
    parseAccessLine(
      logLine({
        status: 503,
        request: {
          uri: '/shikaku/takken/',
          headers: { 'User-Agent': [chrome] },
        },
      }),
    )!,
    parseAccessLine(
      logLine({
        status: 502,
        request: {
          uri: '/sitemap.xml',
          headers: { 'User-Agent': [chrome] },
        },
      }),
    )!,
  ];

  it('counts AI crawlers separately and ignores asset fetches for top paths', () => {
    const report = summarize(aiEntries);
    expect(report.ai.crawlers.total).toBe(4);
    expect(report.ai.crawlers.byBot.gptbot).toBe(3);
    expect(report.ai.crawlers.byBot.oaiSearchBot).toBe(1);
    expect(report.ai.crawlers.byBot.perplexityBot).toBe(0);
    expect(report.ai.crawlers.topPaths[0]).toEqual({
      path: '/shikaku/takken/',
      count: 2,
    });
    expect(report.ai.crawlers.topPaths.map((p) => p.path)).not.toContain(
      '/assets/site.css',
    );
    expect(report.totals.human).toBe(5);
  });

  it('counts AI referrals and keeps them out of the search bucket', () => {
    const report = summarize(aiEntries);
    expect(report.ai.referrals.total).toBe(2);
    expect(report.ai.referrals.chatgpt).toBe(1);
    expect(report.ai.referrals.gemini).toBe(1);
    expect(report.referrers.ai).toBe(2);
    expect(report.referrers.search).toBe(0);
  });

  it('aggregates 5xx by status and path', () => {
    const report = summarize(aiEntries);
    expect(report.errors.server5xx).toBe(3);
    expect(report.errors.top5xx[0]).toEqual({
      status: 503,
      path: '/shikaku/takken/',
      count: 2,
    });
    expect(report.errors.top5xx).toContainEqual({
      status: 502,
      path: '/sitemap.xml',
      count: 1,
    });
  });
});
