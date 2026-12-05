// IndexNow submitter for the public sitemap (P0-2).
//
// IndexNow is how a changed URL reaches Bing (and therefore several AI search
// stacks that consume the Bing index) without waiting for a recrawl. This
// script is read-only with respect to our data: it reads /sitemap.xml (or a
// local copy), filters to our host, and only performs the network POST when
// `--submit` is passed. The default is a dry run.
//
// Usage (from the repository root):
//   node scripts/indexnow-submit.mjs --origin=https://shikakucheck.com --key=<key>
//   node scripts/indexnow-submit.mjs --origin=https://shikakucheck.com --key=<key> --submit
//   node scripts/indexnow-submit.mjs --sitemap=./var/sitemap.xml --key=<key> \
//     --changed-since=2026-12-01 --submit
//
// The key must match the `/{key}.txt` file Caddy already serves (deploy/caddy/
// Caddyfile). `--changed-since` keeps only URLs whose `<lastmod>` is on or after
// that date; undated pages are skipped because there is no evidence they moved.

import { readFileSync } from 'node:fs';
import process from 'node:process';
import { pathToFileURL } from 'node:url';

export const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';

/** IndexNow accepts 8-128 alphanumeric characters (hex keys are typical). */
const KEY_PATTERN = /^[A-Za-z0-9-]{8,128}$/;
const MAX_URLS = 10_000;

function decodeXml(value) {
  return value
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
    .replaceAll('&amp;', '&');
}

export function parseSitemapEntries(xml) {
  if (typeof xml !== 'string' || !xml.trim()) return [];
  const entries = [];
  const blockPattern = /<url>([\s\S]*?)<\/url>/g;
  let match;
  while ((match = blockPattern.exec(xml))) {
    const block = match[1];
    const loc = /<loc>\s*([^<]+?)\s*<\/loc>/.exec(block)?.[1];
    if (!loc) continue;
    const lastmod = /<lastmod>\s*([^<]+?)\s*<\/lastmod>/.exec(block)?.[1];
    entries.push({
      loc: decodeXml(loc),
      lastmod: lastmod ? decodeXml(lastmod) : null,
    });
  }
  return entries;
}

export function selectUrls(entries, options = {}) {
  const { origin, since = '' } = options;
  let host = '';
  try {
    host = new URL(origin).host;
  } catch {
    throw new Error(`invalid origin: ${origin ?? ''}`);
  }
  const urls = [];
  for (const entry of entries) {
    let entryHost;
    try {
      entryHost = new URL(entry.loc).host;
    } catch {
      continue;
    }
    if (entryHost !== host) continue;
    if (since && (!entry.lastmod || entry.lastmod < since)) continue;
    urls.push(entry.loc);
  }
  return [...new Set(urls)];
}

export function buildIndexNowPayload({
  origin,
  key,
  keyLocation,
  urlList,
  limit = MAX_URLS,
}) {
  if (typeof key !== 'string' || !KEY_PATTERN.test(key)) {
    throw new Error('invalid IndexNow key (expected 8-128 alphanumerics)');
  }
  if (!Array.isArray(urlList) || urlList.length === 0) {
    throw new Error('no URLs to submit');
  }
  const host = new URL(origin).host;
  const urls = [...new Set(urlList)].slice(0, limit);
  return {
    host,
    key,
    keyLocation: keyLocation || `${origin.replace(/\/$/, '')}/${key}.txt`,
    urlList: urls,
  };
}

export async function submitIndexNow(payload, options = {}) {
  const {
    endpoint = INDEXNOW_ENDPOINT,
    fetchImpl = globalThis.fetch,
    timeoutMs = 10_000,
  } = options;
  const response = await fetchImpl(endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const body = await response.text().catch(() => '');
  return {
    ok: response.ok,
    status: response.status,
    body: body.slice(0, 500),
  };
}

function parseArgs(argv) {
  const options = {
    origin: process.env.SITE_ORIGIN ?? '',
    key: process.env.INDEXNOW_KEY ?? '',
    sitemap: '',
    keyLocation: '',
    since: '',
    limit: MAX_URLS,
    submit: false,
    json: false,
  };
  for (const arg of argv) {
    if (arg.startsWith('--origin=')) options.origin = arg.slice(9);
    else if (arg.startsWith('--key=')) options.key = arg.slice(6);
    else if (arg.startsWith('--sitemap=')) options.sitemap = arg.slice(10);
    else if (arg.startsWith('--key-location='))
      options.keyLocation = arg.slice(15);
    else if (arg.startsWith('--changed-since=')) options.since = arg.slice(16);
    else if (arg.startsWith('--limit='))
      options.limit = Number(arg.slice(8)) || MAX_URLS;
    else if (arg === '--submit') options.submit = true;
    else if (arg === '--json') options.json = true;
    else if (arg.startsWith('--')) throw new Error(`unknown option: ${arg}`);
    else throw new Error(`unexpected argument: ${arg}`);
  }
  return options;
}

async function readSitemap(options) {
  if (options.sitemap) return readFileSync(options.sitemap, 'utf8');
  if (!options.origin) throw new Error('--origin or SITE_ORIGIN is required');
  const response = await fetch(
    `${options.origin.replace(/\/$/, '')}/sitemap.xml`,
  );
  if (!response.ok)
    throw new Error(
      `sitemap responded ${response.status} ${response.statusText}`,
    );
  return response.text();
}

async function main() {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
  try {
    const xml = await readSitemap(options);
    const entries = parseSitemapEntries(xml);
    const urls = selectUrls(entries, {
      origin: options.origin,
      since: options.since,
    });
    const payload = buildIndexNowPayload({
      origin: options.origin,
      key: options.key,
      keyLocation: options.keyLocation,
      urlList: urls,
      limit: options.limit,
    });
    if (!options.submit) {
      const summary = {
        mode: 'dry-run',
        endpoint: INDEXNOW_ENDPOINT,
        sitemapEntries: entries.length,
        selectedUrls: payload.urlList.length,
        since: options.since || null,
        sample: payload.urlList.slice(0, 5),
      };
      console.log(
        options.json
          ? JSON.stringify(summary, null, 2)
          : `IndexNow dry-run: ${summary.selectedUrls}/${summary.sitemapEntries} URLs selected${options.since ? ` (lastmod >= ${options.since})` : ''}. Add --submit to send.`,
      );
      return;
    }
    const result = await submitIndexNow(payload);
    console.log(
      options.json
        ? JSON.stringify(
            { ...result, submitted: payload.urlList.length },
            null,
            2,
          )
        : `IndexNow ${result.status} ${result.ok ? 'accepted' : 'rejected'} for ${payload.urlList.length} URL(s)${result.body ? `: ${result.body}` : ''}`,
    );
    if (!result.ok) process.exitCode = 1;
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  await main();
}
