import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

/**
 * Same drift guard as `tests/caddyfile-blog-vhost.test.ts`, for the directory
 * site.  Until 2026-12-08 the `waystoneai.online` vhost existed only as a
 * hand-appended section of `/opt/jpqm/deploy/caddy/Caddyfile` on the VPS.  The
 * deploy that morning pulled the repository version over that file, Caddy
 * reloaded without a site block for the domain, answered the TLS handshake with
 * an internal-error alert, and the site was unreachable with
 * ERR_SSL_PROTOCOL_ERROR.  These tests keep the block from drifting back out.
 *
 * They read the file as text on purpose: there is no Caddy parser in this repo,
 * and the failure being guarded against (a block that quietly disappears) is
 * visible in the text.
 */

const caddyfile = readFileSync('deploy/caddy/Caddyfile', 'utf8');

/** Returns the body of a top-level site block, from its `{` to its matching `}`. */
function siteBlock(host: string): string {
  const start = caddyfile.indexOf(`\n${host} {`);
  expect(start, `Caddyfile has no ${host} block`).toBeGreaterThanOrEqual(0);
  const open = caddyfile.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < caddyfile.length; i += 1) {
    if (caddyfile[i] === '{') depth += 1;
    else if (caddyfile[i] === '}') {
      depth -= 1;
      if (depth === 0) return caddyfile.slice(open + 1, i);
    }
  }
  throw new Error(`unbalanced braces in the ${host} block`);
}

describe('caddyfile waystone vhost', () => {
  it('routes the directory host to the waystone container', () => {
    expect(siteBlock('waystoneai.online')).toContain(
      'reverse_proxy waystone:3000',
    );
  });

  it('redirects the www host to the apex domain', () => {
    expect(siteBlock('www.waystoneai.online')).toContain(
      'redir https://waystoneai.online{uri} permanent',
    );
  });

  it('keeps the waystone access log separate and bounded', () => {
    const block = siteBlock('waystoneai.online');
    expect(block).toContain('/var/log/caddy/waystone-access.log');
    expect(block).not.toContain('/var/log/caddy/access.log');
    expect(block).toContain('roll_size 10mb');
    expect(block).toContain('roll_keep 5');
  });

  it('applies the same security headers as the main site', () => {
    const block = siteBlock('waystoneai.online');
    for (const header of [
      'Strict-Transport-Security "max-age=31536000; includeSubDomains"',
      'X-Content-Type-Options "nosniff"',
      'X-Frame-Options "DENY"',
      'Referrer-Policy "strict-origin-when-cross-origin"',
      'Permissions-Policy "camera=(), microphone=(), geolocation=()"',
    ]) {
      expect(block, `waystone block lost: ${header}`).toContain(header);
    }
  });
});
