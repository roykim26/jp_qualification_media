import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const caddyfile = readFileSync(
  new URL('../deploy/caddy/Caddyfile', import.meta.url),
  'utf8',
);
const mainSite = caddyfile
  .slice(caddyfile.indexOf('\nshikakucheck.com {'))
  .split('blog.waystoneai.online {')[0];
// Comments contain example commands with header names; never parse those.
const mainSiteCode = mainSite
  .split('\n')
  .filter((line) => !line.trim().startsWith('#'))
  .join('\n');

function directive(name) {
  // The T11 headers use Caddy's `?` default prefix, so the field name is not
  // the first token on the line.
  const match = mainSiteCode.match(new RegExp(`[?+]?${name}\\s+"([^"]+)"`));
  return match?.[1];
}

test('the main site enforces a CSP and keeps a report-only copy for observation', () => {
  const enforced = directive('Content-Security-Policy');
  const reportOnly = directive('Content-Security-Policy-Report-Only');
  assert.ok(enforced, 'enforced CSP is configured');
  assert.ok(reportOnly, 'report-only CSP is retained');
  assert.match(
    mainSite,
    /header\s+@cspSite\s+\?Content-Security-Policy\s+"/,
    'the enforced CSP is a default for responses the app did not stamp',
  );
  for (const header of [
    'Strict-Transport-Security',
    'X-Content-Type-Options',
    'X-Frame-Options',
    'Referrer-Policy',
    'Permissions-Policy',
  ]) {
    assert.ok(directive(header), `${header} is still configured`);
  }
});

test('neither policy reintroduces unsafe-inline or a wildcard source', () => {
  for (const policy of [
    directive('Content-Security-Policy'),
    directive('Content-Security-Policy-Report-Only'),
  ]) {
    assert.doesNotMatch(policy, /unsafe-inline/);
    assert.doesNotMatch(policy, /unsafe-eval/);
    // A bare `*` source would defeat the purpose; allow it only inside 'none'.
    assert.doesNotMatch(policy, /(^|;\s*)\*(;|$)/);
    assert.doesNotMatch(policy, /default-src[^;]*\*/);
  }
});

test('the CSP names only the origins the site actually uses', () => {
  const policy = directive('Content-Security-Policy');
  for (const required of [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self'",
    "font-src 'self'",
    "connect-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "object-src 'none'",
  ]) {
    assert.ok(policy.includes(required), `policy includes ${required}`);
  }
  assert.match(policy, /script-src[^;]*https:\/\/www\.googletagmanager\.com/);
  assert.match(policy, /connect-src[^;]*https:\/\/www\.google-analytics\.com/);
  assert.match(
    policy,
    /connect-src[^;]*https:\/\/region1\.google-analytics\.com/,
  );
  assert.match(policy, /connect-src[^;]*https:\/\/analytics\.google\.com/);
});

test('the admin app is excluded so its own policy is not overridden', () => {
  assert.match(mainSite, /@cspSite\s+not\s+path\s+\/admin\s+\/admin\/\*/);
});

test('the unrelated blog vhost is not given the site CSP', () => {
  const blog = caddyfile.slice(caddyfile.indexOf('blog.waystoneai.online {'));
  assert.doesNotMatch(blog, /Content-Security-Policy/);
});
