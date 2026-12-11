import { afterEach, describe, expect, it } from 'vitest';
import {
  editorialAboutPage,
  editorialComparisonPage,
  editorialComparisonSlugs,
  editorialGuideEntries,
} from '../apps/web/src/editorial.js';
import { v2PageEnabled } from '../apps/web/src/design-v2.js';
import {
  renderV2AboutPage,
  renderV2ComparePage,
  renderV2HomePage,
  renderV2GuideIndex,
  renderV2PassRatePage,
  renderV2QualificationPage,
  renderV2SchedulePage,
  renderV2ShikakuDirectory,
  renderV2UpdatesPage,
} from '../apps/web/src/render-v2.js';
import type {
  PublicQualificationView,
  QualificationDirectoryItem,
} from '../apps/web/src/render.js';
import type {
  Qualification,
  PublicFact,
} from '../packages/schema/src/index.js';
import type { PublicQualificationComparison } from '../packages/schema/src/compare.js';
import type { PublicUpdateEvent } from '../packages/schema/src/updates.js';
import { hoikushi, hoikushiFacts } from './fixtures/v2-facts.js';

const original = process.env.UI_V2_PAGE;

afterEach(() => {
  if (original === undefined) delete process.env.UI_V2_PAGE;
  else process.env.UI_V2_PAGE = original;
});

const event = {
  id: 'evt-1',
  eventType: 'system_change',
  eventLabel: '制度・方式の変更',
  qualification: { slug: 'test', officialNameJa: 'テスト資格' },
  factKey: 'exam_method',
  factLabel: '試験方式',
  examYear: 2026,
  previousValue: '旧方式',
  newValue: '新方式',
  affectedPages: [],
  createdAt: '2026-11-30T00:00:00Z',
  verifiedAt: '2026-11-30T00:00:00Z',
} as unknown as PublicUpdateEvent;

describe('V2 page switch', () => {
  it('enables only the pages named in UI_V2_PAGE', () => {
    process.env.UI_V2_PAGE = 'guide,about,shikaku';
    expect(v2PageEnabled('guide')).toBe(true);
    expect(v2PageEnabled('about')).toBe(true);
    expect(v2PageEnabled('shikaku')).toBe(true);
    expect(v2PageEnabled('updates')).toBe(false);
    process.env.UI_V2_PAGE = 'all';
    expect(v2PageEnabled('updates')).toBe(true);
  });
});

describe('V2 static-page renderer', () => {
  it('renders the guide index with the accepted shell and cards', () => {
    const html = renderV2GuideIndex(
      editorialGuideEntries(),
      'https://shikakucheck.com/guide/',
    );
    expect(html).toContain('--v2-paper:#FBFAF6');
    expect(html).toContain('class="v2-nav"');
    expect(html).toContain('class="v2-footer"');
    expect(html).toContain(
      'rel="canonical" href="https://shikakucheck.com/guide/"',
    );
    expect((html.match(/class="v2-guide-card"/g) ?? []).length).toBe(
      editorialGuideEntries().length,
    );
    expect(html).toContain('資格試験ガイド');
  });

  it('adds how-to-use and FAQ sections inside the existing guide URL', () => {
    const html = renderV2GuideIndex(
      editorialGuideEntries(),
      'https://shikakucheck.com/guide/',
    );
    expect(html).toContain('サイトの使い方');
    expect(html).toContain('よくある質問');
    expect(html).toContain('href="/shikaku/"');
    expect(html).toContain('href="/schedule/"');
    expect(html).toContain('href="/pass-rate/"');
    expect(html).toContain('href="/about/sources/"');
    expect(html).toContain('href="/updates/"');
  });

  it('publishes six comparison guides with unique titles', () => {
    expect(editorialComparisonSlugs).toHaveLength(6);
    const titles = editorialComparisonSlugs.map(
      (slug) => editorialComparisonPage(slug)!.title,
    );
    expect(new Set(titles).size).toBe(titles.length);
    expect(titles).toContain('宅建と賃貸不動産経営管理士の違い');
    expect(titles).toContain(
      'ITパスポートと情報セキュリティマネジメントの違い',
    );
  });

  it('links to the real legal and contact routes', () => {
    const html = renderV2GuideIndex(
      editorialGuideEntries(),
      'https://shikakucheck.com/guide/',
    );
    for (const href of [
      '/about/privacy/',
      '/about/terms/',
      '/about/advertising-policy/',
      '/about/contact/',
    ]) {
      expect(html).toContain(`href="${href}"`);
    }
    expect(html).not.toContain('/legal/');
  });

  it('renders about sections, toc and callout', () => {
    const page = editorialAboutPage('sources');
    expect(page).toBeDefined();
    const html = renderV2AboutPage(
      page!,
      'https://shikakucheck.com/about/sources/',
    );
    expect(html).toContain('情報源について');
    expect(html).toContain('class="v2-toc"');
    expect(html).toContain('class="v2-callout"');
    expect((html.match(/id="section-\d"/g) ?? []).length).toBe(3);
  });

  it('groups updates and keeps the item/card count honest', () => {
    const second = {
      ...event,
      id: 'evt-2',
      factKey: 'question_count',
      factLabel: '問題数',
      previousValue: '40問',
      newValue: '50問',
    } as unknown as PublicUpdateEvent;
    const html = renderV2UpdatesPage([event, second]);
    expect(html).toContain('2項目・1件を表示');
    expect(html).toContain('テスト資格の制度・方式を更新（2項目）');
    expect(html).toContain('問題数');
    expect(html).toContain('data-changes="2"');
  });

  it('renders the shikaku directory as a six-column table without inventing data', () => {
    const item = {
      slug: 'takken',
      officialNameJa: '宅地建物取引士',
      aliasesJa: ['宅建'],
      field: 'realestate',
      category: 'national',
      status: 'active',
      facts: [],
    } as unknown as QualificationDirectoryItem;
    const html = renderV2ShikakuDirectory(
      [item],
      '',
      'https://shikakucheck.com/shikaku/',
    );
    expect(html).toContain('--v2-paper:#FBFAF6');
    expect(html).toContain('class="v2-qual-table"');
    expect(html).toContain('data-qual-row');
    expect(html).toContain('data-label="試験日"');
    expect(html).toContain('data-label="申込締切"');
    expect(html).toContain('data-label="受験料"');
    expect(html).toContain('data-label="合格率"');
    expect(html).toContain('未確認');
    expect(html).toContain('data-qual-tab="upcoming"');
    expect(html).toContain(
      'rel="canonical" href="https://shikakucheck.com/shikaku/"',
    );
    expect(html).not.toContain('noindex');
    expect(renderV2ShikakuDirectory([item], '宅建')).toContain(
      'name="robots" content="noindex,nofollow"',
    );
  });
});

describe('V2 full-site renderers', () => {
  const fact = (key: string, displayValue: string, examYear = 2026) =>
    ({
      qualificationSlug: 'takken',
      examYear,
      factKey: key,
      displayValue,
      normalizedValue: {},
      verifiedAt: '2026-11-30T00:00:00Z',
      status: 'approved',
    }) as unknown as PublicFact;
  const item = {
    slug: 'takken',
    officialNameJa: '宅地建物取引士',
    aliasesJa: ['宅建'],
    field: 'realestate',
    category: 'national',
    status: 'verified',
    facts: [
      fact('exam_date', '2026年10月18日(日)'),
      fact('application_deadline', '2026年7月31日(金)'),
      fact('fee', '8,200円'),
      fact('pass_rate', '32.5%'),
    ],
  } as unknown as QualificationDirectoryItem;
  const view = {
    qualification: item,
    status: 'verified',
    facts: item.facts,
    officialVerifiedAt: '2026-11-30T00:00:00Z',
  } as unknown as PublicQualificationView;

  it('renders the home page from calendar, updates and directory items', () => {
    const html = renderV2HomePage([], [], { takken: item.facts ?? [] }, [item]);
    expect(html).toContain('class="v2-home-hero"');
    expect(html).toContain('class="v2-pick-card"');
    expect(html).toContain('資格一覧（1資格）');
  });

  it('includes the six conversion events in the consent-gated snippet (P0-3)', () => {
    const previous = process.env.GA_MEASUREMENT_ID;
    process.env.GA_MEASUREMENT_ID = 'G-TEST';
    try {
      const html = renderV2HomePage([], [], { takken: item.facts ?? [] }, [
        item,
      ]);
      for (const name of [
        'qualification_view',
        'search_select',
        'ics_download',
        'official_source_click',
        'compare_complete',
        'guide_to_qualification_click',
      ]) {
        expect(html).toContain(`track('${name}'`);
      }
      // Navigation events must survive the page unload, and the guide index
      // (no slug) must not emit an empty `guide` parameter.
      expect(html).toContain("transport_type:'beacon'");
      expect(html).toContain('if(guide&&toQualification)');
      // The snippet is a template string, so TypeScript cannot catch a syntax
      // error inside it. Parse it here instead.
      const snippet = [
        ...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g),
      ]
        .map((match) => match[1])
        .find((script) => script.includes('qualification_view'));
      expect(snippet).toBeTruthy();
      expect(() => new Function(snippet as string)).not.toThrow();
    } finally {
      if (previous === undefined) delete process.env.GA_MEASUREMENT_ID;
      else process.env.GA_MEASUREMENT_ID = previous;
    }
  });

  it('renders a detail page with facts and a noindex variant', () => {
    const html = renderV2QualificationPage(view, 'overview');
    expect(html).toContain('<h1>宅地建物取引士</h1>');
    expect(html).toContain('要点サマリー');
    expect(html).toContain('2026年10月18日(日)');
    expect(html).toContain('class="v2-tabs"');
    expect(html).not.toContain('noindex');
    expect(
      renderV2QualificationPage(view, 'overview', undefined, { noindex: true }),
    ).toContain('noindex,nofollow');
  });

  it('answers the hoikushi schedule, application and fee before the tabs', () => {
    const html = renderV2QualificationPage(
      {
        qualification: hoikushi,
        status: 'verified',
        facts: hoikushiFacts(),
        officialVerifiedAt: '2026-11-30T00:00:00.000Z',
      } as unknown as PublicQualificationView,
      'overview',
    );
    expect(html).toContain(
      '<title>保育士試験の日程・申し込み・受験料【2026年度】｜シカクチェック</title>',
    );
    expect(html).toContain('筆記2026年10月24日・2026年10月25日');
    expect(html).toContain('12,700円');
    const answer = html.match(
      /<section class="v2-answer"[\s\S]*?<\/section>/,
    )?.[0];
    expect(answer).toContain('保育士試験の日程・申し込み・受験料');
    expect(answer).toContain('2026年12月13日');
    expect(answer).toContain('受付終了');
    expect(answer).toContain('25.0%');
    expect(html.indexOf('class="v2-answer"')).toBeLessThan(
      html.indexOf('<nav class="v2-tabs"'),
    );
  });

  it('keeps the overview answer block off the annual subpage', () => {
    const html = renderV2QualificationPage(
      {
        qualification: hoikushi,
        status: 'verified',
        facts: hoikushiFacts(),
        officialVerifiedAt: '2026-11-30T00:00:00.000Z',
      } as unknown as PublicQualificationView,
      'annual',
    );
    expect(html).not.toContain('class="v2-answer"');
  });

  it('adds an answer block and fact-backed FAQs to other qualification pages', () => {
    const html = renderV2QualificationPage(view, 'overview');
    expect(html).toContain(
      '<title>宅地建物取引士の試験日・申込締切・受験料【2026年度】｜シカクチェック</title>',
    );
    const answer = html.match(
      /<section class="v2-answer"[\s\S]*?<\/section>/,
    )?.[0];
    expect(answer).toContain('2026年10月18日(日)');
    expect(answer).toContain('2026年7月31日(金)');
    expect(answer).toContain('8,200円');
    expect(html).toContain('class="v2-faq"');
    expect(html).toContain('宅地建物取引士の試験日はいつですか？');
    expect(html).toContain('宅地建物取引士の申込締切はいつですか？');
    expect(html).toContain('宅地建物取引士の受験料はいくらですか？');
    expect(html).toContain('宅地建物取引士の合格率はどのくらいですか？');
    expect(html).toContain('"@type":"FAQPage"');
    expect(html).toContain('"@type":"Question"');
  });

  it('adds a year-scoped answer block on annual pages', () => {
    const html = renderV2QualificationPage(view, 'annual');
    expect(html).toContain('class="v2-answer v2-answer--year"');
    expect(html).not.toContain('class="v2-answer"');
    expect(html).toContain('2026年度の宅地建物取引士');
  });

  it('fills FAQs from scoped deadline and exam-content facts', () => {
    const scoped = {
      ...view,
      qualification: {
        ...item,
        slug: 'it-passport',
        officialNameJa: 'ITパスポート',
      },
      facts: [
        fact('application_deadline_online', '2026年8月31日'),
        fact('fee', '7,500円'),
        fact('eligibility', 'どなたでも受験できます。'),
        fact('exam_method', 'CBT方式'),
        fact('exam_time', '120分'),
      ],
    } as unknown as PublicQualificationView;
    const html = renderV2QualificationPage(scoped, 'overview');
    expect(html).toContain('ITパスポートの申込締切はいつですか？');
    expect(html).toContain('ITパスポートの試験方式は？');
    expect(html).toContain('ITパスポートの試験時間は？');
    expect(html).toContain('"@type":"FAQPage"');
  });

  it('skips the answer and FAQ blocks when no approved facts exist', () => {
    const bare = {
      ...view,
      facts: [],
    } as PublicQualificationView;
    const html = renderV2QualificationPage(bare, 'overview');
    expect(html).not.toContain('class="v2-faq"');
    expect(html).not.toContain('class="v2-answer"');
    expect(html).not.toContain('"@type":"FAQPage"');
  });

  it('keeps long exam schedules to one date per summary row', () => {
    const multi = {
      ...item,
      facts: [
        {
          ...fact(
            'exam_date',
            '2099年5月24日、2099年9月13日、2100年1月24日',
            2099,
          ),
          normalizedValue: '2099-05-24,2099-09-13,2100-01-24',
        } as unknown as PublicFact,
      ],
    } as unknown as QualificationDirectoryItem;
    const html = renderV2QualificationPage(
      {
        qualification: multi,
        status: 'verified',
        facts: multi.facts,
        officialVerifiedAt: '2026-11-30T00:00:00Z',
      } as unknown as PublicQualificationView,
      'overview',
    );
    const summary = html.match(
      /<section class="v2-summary">[\s\S]*?<\/section>/,
    )?.[0];
    expect(summary).toContain('2099年5月24日');
    expect(summary).toContain('ほか2日程');
    expect(summary).not.toContain('2099年9月13日');
  });

  it('formats a single summary date instead of echoing raw ISO text', () => {
    const iso = {
      ...item,
      facts: [
        {
          ...fact('exam_date', '2027-09-12', 2027),
          normalizedValue: '2027-09-12',
        } as unknown as PublicFact,
      ],
    } as unknown as QualificationDirectoryItem;
    const html = renderV2QualificationPage(
      {
        qualification: iso,
        status: 'verified',
        facts: iso.facts,
        officialVerifiedAt: '2026-11-30T00:00:00Z',
      } as unknown as PublicQualificationView,
      'overview',
    );
    const summary = html.match(
      /<section class="v2-summary">[\s\S]*?<\/section>/,
    )?.[0];
    expect(summary).toContain('2027年9月12日');
    expect(summary).not.toContain('2027-09-12');
  });

  it('renders facts whose verifiedAt is absent instead of throwing', () => {
    const bare = {
      ...fact('fee', '8,200円'),
      verifiedAt: undefined,
    } as unknown as PublicFact;
    expect(() =>
      renderV2QualificationPage(
        { ...view, facts: [bare] } as unknown as PublicQualificationView,
        'overview',
      ),
    ).not.toThrow();
  });

  it('renders grouped pass-rate rows without inventing a missing value', () => {
    const rows = [
      {
        slug: 'takken',
        name: '宅地建物取引士',
        dimension: '1級',
        year: 2026,
        examinees: '10人',
        passed: '5人',
        passRate: '50.0%',
      },
      {
        slug: 'takken',
        name: '宅地建物取引士',
        dimension: '2級',
        year: 2026,
        examinees: null,
        passed: null,
        passRate: null,
      },
    ];
    const html = renderV2PassRatePage(rows);
    expect(html).toContain('宅地建物取引士');
    expect(html).toContain('50.0%');
    expect(html).toContain('未確認');
    expect(html).toContain('data-rate-search');
  });
});

describe('V2 index parity with ADR 0002', () => {
  const fact = (key: string, displayValue: string) =>
    ({
      qualificationSlug: 'takken',
      examYear: 2026,
      factKey: key,
      displayValue,
      normalizedValue: {},
      verifiedAt: '2026-11-30T00:00:00Z',
      status: 'approved',
    }) as unknown as PublicFact;
  const qualification = {
    slug: 'takken',
    officialNameJa: '宅地建物取引士',
    aliasesJa: ['宅建'],
    field: 'realestate',
    category: 'national',
    status: 'verified',
    facts: [
      fact('exam_date', '2026年10月18日(日)'),
      fact('pass_rate', '32.5%'),
    ],
  } as unknown as QualificationDirectoryItem;
  const view = {
    qualification,
    status: 'verified',
    facts: qualification.facts,
    officialVerifiedAt: '2026-11-30T00:00:00Z',
  } as unknown as PublicQualificationView;
  const noindex = 'name="robots" content="noindex';

  it('marks parameter variants noindex and keeps clean URLs indexable', () => {
    const comparison = {
      qualifications: [qualification],
      rows: [],
    } as unknown as PublicQualificationComparison;
    expect(
      renderV2ComparePage(comparison, [
        qualification,
      ] as unknown as Qualification[]),
    ).toContain(noindex);
    expect(
      renderV2ComparePage(
        {
          qualifications: [],
          rows: [],
        } as unknown as PublicQualificationComparison,
        [qualification] as unknown as Qualification[],
      ),
    ).not.toContain('noindex');

    expect(
      renderV2ShikakuDirectory([qualification], '', 'https://x/shikaku/', true),
    ).toContain(noindex);
    expect(
      renderV2ShikakuDirectory([qualification], '', 'https://x/shikaku/'),
    ).not.toContain('noindex');

    expect(renderV2UpdatesPage([], { filtered: true })).toContain(noindex);
    expect(renderV2UpdatesPage([], { page: 2 })).toContain(noindex);
    expect(renderV2UpdatesPage([])).not.toContain('noindex');

    expect(renderV2PassRatePage([], { noindex: true })).toContain(noindex);
    expect(renderV2PassRatePage([])).not.toContain('noindex');

    expect(renderV2SchedulePage([], { noindex: true })).toContain(noindex);
    expect(renderV2SchedulePage([])).not.toContain('noindex');
  });

  it('links every static comparison guide from the compare hub', () => {
    const html = renderV2ComparePage(
      {
        qualifications: [],
        rows: [],
      } as unknown as PublicQualificationComparison,
      [qualification] as unknown as Qualification[],
    );
    expect(editorialComparisonSlugs.length).toBeGreaterThan(0);
    for (const slug of editorialComparisonSlugs) {
      expect(html).toContain(`href="/compare/${slug}/"`);
    }
  });

  it('marks empty sections and scoped pass-rate variants noindex', () => {
    expect(renderV2QualificationPage(view, 'overview')).not.toContain(
      'noindex',
    );
    expect(renderV2QualificationPage(view, 'pass-rate', 2026)).toContain(
      noindex,
    );
    expect(
      renderV2QualificationPage(view, 'pass-rate', undefined, {
        historyAllYears: true,
      }),
    ).toContain(noindex);
    expect(renderV2QualificationPage(view, 'exam-content')).toContain(noindex);
  });

  it('explains an unpublished pass rate without inventing numbers', () => {
    const factsWithoutPassRate = view.facts.filter(
      (fact) => fact.factKey !== 'pass_rate',
    );
    const withoutPassRate = {
      ...view,
      facts: factsWithoutPassRate,
      qualification: { ...qualification, facts: factsWithoutPassRate },
    } as unknown as PublicQualificationView;
    const html = renderV2QualificationPage(withoutPassRate, 'pass-rate');
    expect(html).toContain('合格率が「未確認」の理由');
    expect(html).toContain('href="/guide/how-to-read-pass-rates/"');
    expect(html).toContain('href="/pass-rate/"');
    expect(html).toContain('未確認');
    // The title must not promise statistics the body says are unpublished.
    expect(html).toContain(
      '<title>宅地建物取引士の合格率（公式情報を確認中）｜シカクチェック</title>',
    );
    expect(renderV2QualificationPage(view, 'pass-rate')).toContain(
      '<title>宅地建物取引士の合格率｜シカクチェック</title>',
    );
  });
});
