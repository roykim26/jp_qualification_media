import { afterEach, describe, expect, it } from 'vitest';
import {
  collectInlineCspHashes,
  contentSecurityPolicyForHtml,
  cspHeadersForHtml,
} from '../apps/web/src/csp.js';
import { editorialGuideEntries } from '../apps/web/src/editorial.js';
import { buildQualificationComparison } from '../packages/schema/src/compare.js';
import {
  renderV2ComparePage,
  renderV2GuideIndex,
  renderV2HomePage,
  renderV2SchedulePage,
} from '../apps/web/src/render-v2.js';
import {
  renderComparePage,
  renderHomePage,
  renderSchedulePage,
} from '../apps/web/src/render.js';
import { hoikushi, takken } from './fixtures/v2-facts.js';

const savedCspMode = process.env.CSP_MODE;
const savedMeasurementId = process.env.GA_MEASUREMENT_ID;

afterEach(() => {
  if (savedCspMode === undefined) delete process.env.CSP_MODE;
  else process.env.CSP_MODE = savedCspMode;
  if (savedMeasurementId === undefined) delete process.env.GA_MEASUREMENT_ID;
  else process.env.GA_MEASUREMENT_ID = savedMeasurementId;
});

function inlineScripts(html: string): string[] {
  return [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)]
    .filter(
      (match) =>
        !/\bsrc\s*=/i.test(match[1] ?? '') &&
        !/application\/ld\+json/i.test(match[1] ?? ''),
    )
    .map((match) => match[2] ?? '');
}

function pages(): Record<string, string> {
  const comparison = buildQualificationComparison(
    [hoikushi, takken],
    [],
    ['hoikushi', 'takken'],
  );
  return {
    'home (cookie banner + menu)': renderV2HomePage([], [], {}, []),
    'schedule (filter)': renderV2SchedulePage([]),
    'compare (selection form)': renderV2ComparePage(comparison, [
      hoikushi,
      takken,
    ]),
    'guide index (menu)': renderV2GuideIndex(
      editorialGuideEntries(),
      'https://example.com/guide/',
    ),
    'legacy home (mobile menu + consent)': renderHomePage(),
    'legacy schedule (filters)': renderSchedulePage([]),
    'legacy compare (selection form)': renderComparePage(comparison, [
      hoikushi,
      takken,
    ]),
  };
}

describe('T11 hash CSP', () => {
  it.each(Object.entries(pages()))(
    '%s: every inline script/style is covered by a hash and none needs unsafe-inline',
    (_name, html) => {
      const policy = contentSecurityPolicyForHtml(html);
      expect(policy).not.toContain('unsafe-inline');
      expect(policy).not.toContain('unsafe-eval');
      expect(policy).toContain("default-src 'self'");
      expect(policy).toContain('https://www.googletagmanager.com');
      expect(policy).toContain('https://www.google-analytics.com');

      const hashes = collectInlineCspHashes(html);
      expect(hashes.scripts.length).toBeGreaterThan(0);
      for (const hash of [...hashes.scripts, ...hashes.styles]) {
        expect(policy).toContain(hash);
      }
      expect(hashes.styleAttributes).toEqual([]);
      expect(hashes.eventHandlers).toEqual([]);
    },
  );

  it.each(Object.entries(pages()))(
    '%s: the inline scripts still compile (menu, consent, compare, filters)',
    (_name, html) => {
      const scripts = inlineScripts(html);
      expect(scripts.length).toBeGreaterThan(0);
      for (const script of scripts) {
        expect(() => new Function(script)).not.toThrow();
      }
    },
  );

  it('keeps the interaction markers the hashed scripts bind to', () => {
    process.env.GA_MEASUREMENT_ID = 'G-TEST12345';
    const html = renderV2SchedulePage([]);
    expect(html).toContain('id="v2MenuOpen"');
    expect(html).toContain('id="v2Cookie"');
    expect(html).toContain('data-sched-search');
    expect(html).toContain('data-sched-type');
  });

  it('emits the enforced policy by default and can roll back to report-only', () => {
    const html = renderV2SchedulePage([]);
    delete process.env.CSP_MODE;
    const enforced = cspHeadersForHtml(html);
    expect(enforced['content-security-policy']).toContain("script-src 'self'");
    expect(enforced['content-security-policy-report-only']).toContain(
      "script-src-attr 'none'",
    );

    process.env.CSP_MODE = 'report-only';
    const reportOnly = cspHeadersForHtml(html);
    expect(reportOnly['content-security-policy']).toBeUndefined();
    expect(reportOnly['content-security-policy-report-only']).toContain(
      "script-src 'self'",
    );
  });
});
