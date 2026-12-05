import { describe, expect, it, vi } from 'vitest';
import {
  buildIndexNowPayload,
  parseSitemapEntries,
  selectUrls,
  submitIndexNow,
} from '../scripts/indexnow-submit.mjs';

const origin = 'https://shikakucheck.com';
const key = 'dd3d6c883de8475fb7f2d7639208d313';

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://shikakucheck.com/</loc></url>
  <url><loc>https://shikakucheck.com/shikaku/takken/</loc><lastmod>2026-12-01</lastmod></url>
  <url><loc>https://shikakucheck.com/shikaku/fp/</loc><lastmod>2026-11-20</lastmod></url>
  <url><loc>https://shikakucheck.com/shikaku/?q=a&amp;b</loc></url>
  <url><loc>https://example.com/other/</loc><lastmod>2026-12-02</lastmod></url>
</urlset>`;

describe('parseSitemapEntries', () => {
  it('reads loc and optional lastmod, and decodes XML entities', () => {
    const entries = parseSitemapEntries(sitemap);
    expect(entries).toHaveLength(5);
    expect(entries[0]).toEqual({ loc: `${origin}/`, lastmod: null });
    expect(entries[1]).toEqual({
      loc: `${origin}/shikaku/takken/`,
      lastmod: '2026-12-01',
    });
    expect(entries[3].loc).toBe(`${origin}/shikaku/?q=a&b`);
  });

  it('returns an empty list for empty or non-sitemap input', () => {
    expect(parseSitemapEntries('')).toEqual([]);
    expect(parseSitemapEntries('<html></html>')).toEqual([]);
  });
});

describe('selectUrls', () => {
  const entries = parseSitemapEntries(sitemap);

  it('keeps only same-host URLs and deduplicates', () => {
    expect(selectUrls(entries, { origin })).toEqual([
      `${origin}/`,
      `${origin}/shikaku/takken/`,
      `${origin}/shikaku/fp/`,
      `${origin}/shikaku/?q=a&b`,
    ]);
  });

  it('filters by lastmod and drops undated pages when a cutoff is given', () => {
    expect(selectUrls(entries, { origin, since: '2026-12-01' })).toEqual([
      `${origin}/shikaku/takken/`,
    ]);
  });

  it('rejects an invalid origin', () => {
    expect(() => selectUrls(entries, { origin: 'not a url' })).toThrow(
      /invalid origin/,
    );
  });
});

describe('buildIndexNowPayload', () => {
  it('derives the keyLocation from the origin', () => {
    expect(
      buildIndexNowPayload({
        origin: `${origin}/`,
        key,
        urlList: [`${origin}/shikaku/takken/`],
      }),
    ).toEqual({
      host: 'shikakucheck.com',
      key,
      keyLocation: `${origin}/${key}.txt`,
      urlList: [`${origin}/shikaku/takken/`],
    });
  });

  it('caps the URL list and removes duplicates', () => {
    const urlList = Array.from({ length: 5 }, (_, i) => `${origin}/p/${i}/`);
    const payload = buildIndexNowPayload({
      origin,
      key,
      urlList: [...urlList, urlList[0]],
      limit: 3,
    });
    expect(payload.urlList).toEqual(urlList.slice(0, 3));
  });

  it('refuses an invalid key or an empty URL list', () => {
    expect(() =>
      buildIndexNowPayload({ origin, key: 'short', urlList: [`${origin}/`] }),
    ).toThrow(/invalid IndexNow key/);
    expect(() => buildIndexNowPayload({ origin, key, urlList: [] })).toThrow(
      /no URLs/,
    );
  });
});

describe('submitIndexNow', () => {
  it('posts the payload as JSON and reports the status', async () => {
    const fetchImpl = vi.fn(async () => new Response('', { status: 202 }));
    const payload = buildIndexNowPayload({
      origin,
      key,
      urlList: [`${origin}/shikaku/takken/`],
    });
    const result = await submitIndexNow(payload, {
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(result).toEqual({ ok: true, status: 202, body: '' });
    const [endpoint, init] = fetchImpl.mock.calls[0] as unknown as [
      string,
      { method: string; body: string; headers: Record<string, string> },
    ];
    expect(endpoint).toBe('https://api.indexnow.org/indexnow');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual(payload);
  });

  it('reports a rejected submission without throwing', async () => {
    const fetchImpl = vi.fn(
      async () => new Response('key not valid', { status: 403 }),
    );
    const result = await submitIndexNow(
      buildIndexNowPayload({ origin, key, urlList: [`${origin}/`] }),
      { fetchImpl: fetchImpl as unknown as typeof fetch },
    );
    expect(result.ok).toBe(false);
    expect(result.status).toBe(403);
    expect(result.body).toBe('key not valid');
  });
});
