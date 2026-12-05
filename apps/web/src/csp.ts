import { createHash } from 'node:crypto';

/**
 * T11: the V2 renderer and the legacy renderer emit inline scripts/styles, and
 * the HTML cache reuses a rendered document for up to a minute. A per-request
 * nonce would therefore be replayed by the cache (or force us to disable it),
 * so the web app stamps a content-hash CSP onto each document instead: the
 * hashes travel with the cached HTML and keep working for its whole lifetime.
 *
 * Caddy keeps a `?Content-Security-Policy` default for responses the app does
 * not stamp (static assets, ICS, redirects, verification files); `?` means the
 * upstream header wins, so the hash policy below is what browsers enforce on
 * HTML.
 */

const GOOGLE_TAG_MANAGER = 'https://www.googletagmanager.com';
const GOOGLE_ANALYTICS = [
  'https://www.google-analytics.com',
  'https://region1.google-analytics.com',
  'https://analytics.google.com',
];

type InlineHashes = {
  scripts: string[];
  styles: string[];
  styleAttributes: string[];
  eventHandlers: string[];
};

function sha256(source: string): string {
  return `'sha256-${createHash('sha256').update(source, 'utf8').digest('base64')}'`;
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

/**
 * Collect the hashes CSP needs for one rendered document.
 *
 * A `<script src>` is not an inline block and needs no hash. `style="..."`
 * attributes and `on*="..."` handlers are covered with `'unsafe-hashes'`, which
 * still requires an exact hash per value — it is not `'unsafe-inline'`.
 */
export function collectInlineCspHashes(html: string): InlineHashes {
  const scripts: string[] = [];
  const styles: string[] = [];

  for (const match of html.matchAll(
    /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi,
  )) {
    const attributes = match[1] ?? '';
    if (/\bsrc\s*=/i.test(attributes)) continue;
    scripts.push(sha256(match[2] ?? ''));
  }
  for (const match of html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi)) {
    styles.push(sha256(match[1] ?? ''));
  }

  // Attributes cannot appear inside a script/style data block, so strip those
  // blocks first to avoid hashing JavaScript strings that merely look like CSS.
  const markup = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, '');
  const styleAttributes = [...markup.matchAll(/\sstyle\s*=\s*"([^"]*)"/gi)].map(
    (match) => sha256(match[1] ?? ''),
  );
  const eventHandlers = [
    ...markup.matchAll(/\son[a-z]+\s*=\s*"([^"]*)"/gi),
  ].map((match) => sha256(match[1] ?? ''));

  return {
    scripts: unique(scripts),
    styles: unique(styles),
    styleAttributes: unique(styleAttributes),
    eventHandlers: unique(eventHandlers),
  };
}

function buildPolicy(html: string): { enforced: string; reportOnly: string } {
  const hashes = collectInlineCspHashes(html);
  const scriptSources = [
    "'self'",
    GOOGLE_TAG_MANAGER,
    ...hashes.scripts,
    ...(hashes.eventHandlers.length
      ? ["'unsafe-hashes'", ...hashes.eventHandlers]
      : []),
  ];
  const styleSources = [
    "'self'",
    ...hashes.styles,
    ...(hashes.styleAttributes.length
      ? ["'unsafe-hashes'", ...hashes.styleAttributes]
      : []),
  ];
  const directives = [
    "default-src 'self'",
    `script-src ${scriptSources.join(' ')}`,
    `style-src ${styleSources.join(' ')}`,
    `img-src 'self' data: ${GOOGLE_TAG_MANAGER} ${GOOGLE_ANALYTICS[0]}`,
    "font-src 'self'",
    `connect-src 'self' ${GOOGLE_ANALYTICS.join(' ')} ${GOOGLE_TAG_MANAGER}`,
    "frame-ancestors 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "object-src 'none'",
  ];
  const enforced = directives.join('; ');
  // Observe the next tightening step without blocking anything: the rendered
  // pages should not depend on inline event handlers or style attributes.
  const reportOnly = `${enforced}; script-src-attr 'none'; style-src-attr 'none'`;
  return { enforced, reportOnly };
}

/**
 * `CSP_MODE=report-only` is the documented rollback switch: the app stops
 * emitting the enforced header and sends the same policy as report-only.
 * Caddy's own enforced default must be flipped in the same rollback (see
 * docs/runbook.md) because a response without an app-stamped CSP would
 * otherwise inherit it.
 */
export function cspMode(): 'enforce' | 'report-only' {
  return process.env.CSP_MODE?.trim().toLowerCase() === 'report-only'
    ? 'report-only'
    : 'enforce';
}

/** Response headers for one rendered HTML document. */
export function cspHeadersForHtml(html: string): Record<string, string> {
  const policy = buildPolicy(html);
  if (cspMode() === 'report-only') {
    return { 'content-security-policy-report-only': policy.enforced };
  }
  return {
    'content-security-policy': policy.enforced,
    'content-security-policy-report-only': policy.reportOnly,
  };
}

/** The enforced policy for tests and documentation; ignores `CSP_MODE`. */
export function contentSecurityPolicyForHtml(html: string): string {
  return buildPolicy(html).enforced;
}
