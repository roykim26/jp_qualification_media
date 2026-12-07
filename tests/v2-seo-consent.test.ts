import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { editorialGuideEntries } from '../apps/web/src/editorial.js';
import type { PublicQualificationView } from '../apps/web/src/render.js';
import {
  renderV2EditorialPage,
  renderV2GuideIndex,
  renderV2HomePage,
  renderV2QualificationPage,
  renderV2SchedulePage,
} from '../apps/web/src/render-v2.js';
import { hoikushi, hoikushiFacts } from './fixtures/v2-facts.js';

const touched = [
  'GA_MEASUREMENT_ID',
  'SITE_ORIGIN',
  'GOOGLE_SITE_VERIFICATION',
] as const;
const saved: Record<string, string | undefined> = {};

function setEnv(key: string, value: string | undefined): void {
  if (value === undefined) delete process.env[key];
  else process.env[key] = value;
}

beforeEach(() => {
  for (const key of touched) saved[key] = process.env[key];
});

afterEach(() => {
  for (const key of touched) setEnv(key, saved[key]);
});

function view(): PublicQualificationView {
  return {
    qualification: hoikushi,
    status: 'verified',
    facts: hoikushiFacts(),
    officialVerifiedAt: '2026-11-30T00:00:00.000Z',
  };
}

describe('V2 prototype wording (T01)', () => {
  it.each([
    ['schedule', () => renderV2SchedulePage([])],
    ['home', () => renderV2HomePage([], [], {}, [])],
    ['detail', () => renderV2QualificationPage(view(), 'overview')],
    [
      'guide',
      () =>
        renderV2GuideIndex(
          editorialGuideEntries(),
          'https://example.com/guide/',
        ),
    ],
  ])('%s has no prototype / sample wording', (_name, render) => {
    const html = render();
    expect(html).not.toContain('プロトタイプ');
    expect(html).not.toContain('表示例');
    expect(html).not.toContain('v2-proto-note');
    expect(html).not.toContain('実装）');
  });
});

describe('V2 cookie consent + GA gate (T03 / T23)', () => {
  it('writes consent, hides on refresh and loads GA only after grant', () => {
    process.env.GA_MEASUREMENT_ID = 'G-TEST12345';
    const html = renderV2SchedulePage([]);
    expect(html).toContain('id="v2Cookie"');
    expect(html).toContain('data-cookie-banner role="region"');
    expect(html).toContain(' hidden>');
    expect(html).toContain("var KEY='sqc-analytics-consent'");
    expect(html).toContain(
      "writeConsent('granted');hideBanner();loadAnalytics();",
    );
    expect(html).toContain(
      "writeConsent('denied');hideBanner();disableAnalytics();",
    );
    expect(html).toContain(
      "if(consent==='granted'){hideBanner();loadAnalytics();}",
    );
    expect(html).toContain(
      "else if(consent==='denied'){hideBanner();disableAnalytics();}",
    );
    expect(html).toContain('https://www.googletagmanager.com/gtag/js?id=');
    expect(html).toContain('data-cookie-settings');
    expect(html).toContain('Cookie設定');
  });

  it('never contacts Google for the necessary / close choices', () => {
    process.env.GA_MEASUREMENT_ID = 'G-TEST12345';
    const html = renderV2SchedulePage([]);
    expect(html).toMatch(
      /if\(decline\) decline\.addEventListener\('click',function\(\)\{writeConsent\('denied'\);hideBanner\(\);disableAnalytics\(\);\}\);/,
    );
    expect(html).toMatch(
      /if\(dismiss\) dismiss\.addEventListener\('click',function\(\)\{writeConsent\('denied'\);hideBanner\(\);disableAnalytics\(\);\}\);/,
    );
    expect(html).toContain("var KEY='sqc-analytics-consent'");
  });

  it('ships no analytics at all when no measurement id is configured', () => {
    delete process.env.GA_MEASUREMENT_ID;
    const html = renderV2SchedulePage([]);
    expect(html).not.toContain('id="v2Cookie"');
    expect(html).not.toContain('googletagmanager.com');
    expect(html).not.toContain('>Cookie設定</button>');
  });

  it('tracks search, compare submit, schedule filter and official outbound links', () => {
    process.env.GA_MEASUREMENT_ID = 'G-TEST12345';
    const html = renderV2SchedulePage([]);
    expect(html).toContain("track('search'");
    expect(html).toContain("track('compare_submit'");
    expect(html).toContain("track('filter_apply'");
    expect(html).toContain("track('outbound_click'");
    expect(html).toContain('data-ga-search');
  });

  it('marks the homepage hero search form like the header search form', () => {
    process.env.GA_MEASUREMENT_ID = 'G-TEST12345';
    const html = renderV2HomePage([], [], {}, []);
    expect(html).toContain(
      '<form class="v2-home-search" action="/shikaku/" role="search" data-ga-search>',
    );
    expect(html).toContain('<input name="q" type="search"');
  });

  it('revokes a previous grant by unloading gtag before consenting again', () => {
    process.env.GA_MEASUREMENT_ID = 'G-TEST12345';
    const html = renderV2SchedulePage([]);
    // The kill switch Google documents, plus removal of the injected loader.
    expect(html).toContain("window['ga-disable-'+GA_ID]=true");
    expect(html).toContain('script[src*="gtag/js"]');
    // The queue is emptied and later track() calls have no gtag to push to.
    expect(html).toContain('window.dataLayer=[]');
    expect(html).toContain('window.gtag=undefined');
    // First-party GA cookies are expired on the root and host domains.
    expect(html).toContain("name.indexOf('_ga_')!==0");
    expect(html).toContain("name.indexOf('_gid_')!==0");
    expect(html).toContain('path=/');
    // A page loaded with a stored denial also tears down leftovers.
    expect(html).toContain(
      "else if(consent==='denied'){hideBanner();disableAnalytics();}",
    );
  });
});

describe('V2 SEO tags + JSON-LD (T06)', () => {
  beforeEach(() => {
    process.env.SITE_ORIGIN = 'https://example.com';
    process.env.GOOGLE_SITE_VERIFICATION = 'verification-token-123';
  });

  it('emits absolute canonical, OGP/Twitter and WebSite JSON-LD on the home page', () => {
    const html = renderV2HomePage([], [], {}, []);
    expect(html).toContain(
      '<link rel="canonical" href="https://example.com/">',
    );
    expect(html).toContain('property="og:type" content="website"');
    expect(html).toContain(
      'property="og:image" content="https://example.com/images/og-brand.png"',
    );
    expect(html).toContain('name="twitter:card" content="summary_large_image"');
    expect(html).toContain(
      '<meta name="google-site-verification" content="verification-token-123">',
    );
    expect(html).toContain('"@type":"WebSite"');
  });

  it('emits WebPage + BreadcrumbList on a detail page', () => {
    const html = renderV2QualificationPage(view(), 'overview');
    expect(html).toContain('"@type":"WebPage"');
    expect(html).toContain('"@type":"BreadcrumbList"');
    expect(html).toContain('"item":"https://example.com/shikaku/"');
    expect(html).toContain(
      '<link rel="canonical" href="https://example.com/shikaku/hoikushi/">',
    );
  });

  it('emits Article on a guide page', () => {
    const page = editorialGuideEntries()[0]!.page;
    const html = renderV2EditorialPage(
      page,
      'guide',
      'https://example.com/guide/test/',
    );
    expect(html).toContain('"@type":"Article"');
    expect(html).toContain('"articleSection"');
  });

  it('omits structured data on noindex pages', () => {
    const html = renderV2QualificationPage(view(), 'overview', undefined, {
      noindex: true,
    });
    expect(html).toContain('name="robots" content="noindex,nofollow"');
    expect(html).not.toContain('application/ld+json');
  });
});

describe('V2 mobile bottom navigation (T09)', () => {
  it('uses 探す / 日程 / 比較 / データ / 更新 and keeps the menu in the header', () => {
    const html = renderV2SchedulePage([]);
    expect(html).toContain('>探す</a>');
    expect(html).toContain('>日程</a>');
    expect(html).toContain('>比較</a>');
    expect(html).toContain('>データ</a>');
    expect(html).toContain('>更新</a>');
    expect(html).not.toContain('v2MenuBottom');
    expect(html).toContain('id="v2MenuOpen"');
    expect(html).toContain('href="/updates/"');
    // 320/390px: banner sits above the fixed 64px nav and body reserves room
    // for both, so neither the nav nor the footer is covered.
    expect(html).toContain('body{padding-bottom:260px}');
    expect(html).toContain('body.v2-consent{padding-bottom:64px}');
    expect(html).toContain('.v2-cookie{bottom:64px}');
    expect(html).toContain(
      'grid-template-columns:repeat(5,1fr);position:fixed',
    );
  });
});
