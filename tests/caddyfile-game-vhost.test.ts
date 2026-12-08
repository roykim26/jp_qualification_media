import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

/**
 * Third vhost with the same history: `game.waystoneai.online` was appended to
 * the live Caddyfile by hand, so a deploy that replaced the file dropped it and
 * Caddy answered the TLS handshake with an internal-error alert.  Cloudflare
 * sat in front and reported 525, users saw ERR_SSL_PROTOCOL_ERROR.  The block
 * lives here now so the routing survives a rebuild from git.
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

describe('caddyfile game vhost', () => {
  it('routes the game host to the bq-or-bust container', () => {
    expect(siteBlock('game.waystoneai.online')).toContain(
      'reverse_proxy bq-or-bust:3000',
    );
  });

  it('keeps the game access log separate and bounded', () => {
    const block = siteBlock('game.waystoneai.online');
    expect(block).toContain('/var/log/caddy/game-access.log');
    expect(block).not.toContain('/var/log/caddy/access.log');
    expect(block).toContain('roll_size 10mb');
    expect(block).toContain('roll_keep 5');
  });

  it('applies the same security headers as the main site', () => {
    const block = siteBlock('game.waystoneai.online');
    for (const header of [
      'Strict-Transport-Security "max-age=31536000; includeSubDomains"',
      'X-Content-Type-Options "nosniff"',
      'X-Frame-Options "DENY"',
      'Referrer-Policy "strict-origin-when-cross-origin"',
      'Permissions-Policy "camera=(), microphone=(), geolocation=()"',
    ]) {
      expect(block, `game block lost: ${header}`).toContain(header);
    }
  });

  it('caches immutable assets for a year', () => {
    const block = siteBlock('game.waystoneai.online');
    expect(block).toContain('@assets path /assets/*');
    expect(block).toContain(
      'Cache-Control "public, max-age=31536000, immutable"',
    );
  });
});
