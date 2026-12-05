import { afterEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  V2_PREVIEW_PAGES,
  v2PreviewEnabled,
  v2PreviewFile,
} from '../apps/web/src/v2-preview.js';

const original = process.env.UI_V2_PREVIEW;

afterEach(() => {
  if (original === undefined) delete process.env.UI_V2_PREVIEW;
  else process.env.UI_V2_PREVIEW = original;
});

describe('V2 static preview mount', () => {
  it('maps every reviewed page to a mounted file', () => {
    expect(v2PreviewFile('/v2/')).toBe('home.html');
    expect(v2PreviewFile('/v2/shikaku/')).toBe('shikaku.html');
    expect(v2PreviewFile('/v2/detail-takken/')).toBe('detail-takken.html');
    expect(v2PreviewFile('/v2/compare/')).toBe('compare.html');
    expect(v2PreviewFile('/v2/unknown/')).toBeUndefined();
  });

  it('can be disabled with UI_V2_PREVIEW=0', () => {
    process.env.UI_V2_PREVIEW = '0';
    expect(v2PreviewEnabled()).toBe(false);
    expect(v2PreviewFile('/v2/')).toBeUndefined();
  });

  it('mounts noindex copies of every page', () => {
    const files = new Set(V2_PREVIEW_PAGES.values());
    for (const file of files) {
      const html = readFileSync(
        new URL(`../apps/web/public/v2/${file}`, import.meta.url),
        'utf8',
      );
      expect(html).toContain('<meta name="robots" content="noindex,nofollow">');
    }
  });
});
