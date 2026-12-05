import { afterEach, describe, expect, it } from 'vitest';
import { editorialGuideEntries } from '../apps/web/src/editorial.js';
import { buildQualificationComparison } from '../packages/schema/src/compare.js';
import type { PublicQualificationComparison } from '../packages/schema/src/compare.js';
import type { PublicUpdateEvent } from '../packages/schema/src/updates.js';
import type { PublicQualificationView } from '../apps/web/src/render.js';
import {
  renderV2ComparePage,
  renderV2GuideIndex,
  renderV2PassRatePage,
  renderV2QualificationPage,
  renderV2ShikakuDirectory,
  renderV2UpdatesPage,
} from '../apps/web/src/render-v2.js';
import { fact, hoikushi, hoikushiFacts, takken } from './fixtures/v2-facts.js';

const savedOrigin = process.env.SITE_ORIGIN;
afterEach(() => {
  if (savedOrigin === undefined) delete process.env.SITE_ORIGIN;
  else process.env.SITE_ORIGIN = savedOrigin;
});

function view(
  overrides: Partial<PublicQualificationView> = {},
): PublicQualificationView {
  return {
    qualification: hoikushi,
    status: 'verified',
    facts: hoikushiFacts(),
    officialVerifiedAt: '2026-11-30T00:00:00.000Z',
    ...overrides,
  };
}

describe('V2 data coverage strip (T07)', () => {
  it('counts published / pass-rate / multi-year / current-year schedule from facts', () => {
    const multiYear = [
      fact({
        qualificationSlug: 'takken',
        factKey: 'pass_rate',
        displayValue: '20.0%',
        examYear: 2025,
      }),
      fact({
        qualificationSlug: 'takken',
        factKey: 'pass_rate',
        displayValue: '25.0%',
        examYear: 2026,
      }),
    ];
    const html = renderV2ShikakuDirectory([
      { ...hoikushi, status: 'verified', facts: hoikushiFacts() } as never,
      { ...takken, status: 'verified', facts: multiYear } as never,
    ]);
    expect(html).toContain('データカバレッジ');
    expect(html).toContain('<dt>公開資格</dt><dd>2</dd>');
    expect(html).toContain('<dt>合格率あり</dt><dd>2</dd>');
    expect(html).toContain('<dt>多年の合格率統計</dt><dd>1</dd>');
    expect(html).toContain('<dt>2026年の公式日程あり</dt><dd>1</dd>');
    expect(html).toContain('推測で補いません');
  });

  it('shows the same strip on the pass-rate page using row metadata', () => {
    const html = renderV2PassRatePage([
      {
        slug: 'hoikushi',
        name: '保育士',
        dimension: '共通',
        year: 2026,
        examinees: '10,000',
        passed: '2,500',
        passRate: '25.0%',
        years: [2026, 2025],
        hasCurrentYearSchedule: true,
      },
      {
        slug: 'takken',
        name: '宅地建物取引士',
        dimension: '共通',
        year: 2025,
        examinees: '20,000',
        passed: '3,000',
        passRate: '15.0%',
        years: [2025],
        hasCurrentYearSchedule: false,
      },
    ]);
    expect(html).toContain('<dt>公開資格</dt><dd>22</dd>');
    expect(html).toContain('<dt>合格率あり</dt><dd>2</dd>');
    expect(html).toContain('<dt>多年の合格率統計</dt><dd>1</dd>');
    expect(html).toContain('<dt>2026年の公式日程あり</dt><dd>1</dd>');
  });
});

describe('V2 data status semantics (T14)', () => {
  it('localizes missing reasons and never leaks pending_review candidates', () => {
    const bare = view({
      facts: [],
      missingReasons: {
        exam_date: 'not_collected',
        fee: 'not_announced',
        pass_rate: 'pending_review',
      },
    });
    const overview = renderV2QualificationPage(bare, 'overview');
    expect(overview).toContain('公式情報を収集中');
    expect(overview).toContain('公式発表待ち');
    expect(overview).toContain('公式情報確認中');
    expect(overview).not.toContain('pending_review');
    expect(overview).not.toContain('not_collected');
    expect(overview).not.toContain('not_announced');
    expect(overview).not.toContain('99.9');

    const passRate = renderV2QualificationPage(bare, 'pass-rate');
    expect(passRate).toContain('公式情報確認中');
    expect(passRate).not.toContain('pending_review');

    const annual = renderV2QualificationPage(bare, 'annual');
    expect(annual).toContain('公式情報を収集中');
    expect(annual).not.toContain('not_collected');
  });

  it('localizes compare cell reasons', () => {
    const comparison = buildQualificationComparison(
      [hoikushi, takken],
      [],
      ['hoikushi', 'takken'],
      {
        hoikushi: { pass_rate: 'pending_review', fee: 'not_announced' },
        takken: { fee: 'not_collected', pass_rate: 'not_applicable' },
      },
    );
    const html = renderV2ComparePage(comparison, [hoikushi, takken]);
    expect(html).toContain('公式情報確認中');
    expect(html).toContain('公式発表待ち');
    expect(html).toContain('公式情報を収集中');
    expect(html).toContain('対象外');
    expect(html).not.toContain('pending_review');
    expect(html).not.toContain('not_applicable');
  });
});

describe('V2 internal links (T18)', () => {
  it('links a detail page to its annual page, pass-rate page and prefilled compare', () => {
    const html = renderV2QualificationPage(view(), 'overview');
    expect(html).toContain('href="/shikaku/hoikushi/2026/"');
    expect(html).toContain('href="/shikaku/hoikushi/pass-rate/"');
    expect(html).toContain('href="/compare/?qualifications=hoikushi"');
    expect(html).toContain('href="/updates/"');
  });

  it('links guide readers to related qualification pages', () => {
    const html = renderV2GuideIndex(
      editorialGuideEntries(),
      'https://example.com/guide/',
    );
    expect(html).toContain('関連する資格');
    expect(html).toContain('href="/shikaku/takken/"');
  });

  it('links each update group to the affected qualification page', () => {
    const event: PublicUpdateEvent = {
      id: 'update:1',
      eventType: 'exam_date',
      eventLabel: '試験日の変更',
      qualification: hoikushi,
      factKey: 'exam_date',
      factLabel: '試験日',
      examYear: 2026,
      previousValue: '2026年10月25日',
      newValue: '2026年12月13日',
      affectedPages: [],
      createdAt: '2026-12-01T00:00:00.000Z',
      verifiedAt: '2026-12-01T00:00:00.000Z',
    };
    const html = renderV2UpdatesPage([event]);
    expect(html).toContain('href="/shikaku/hoikushi/"');
    expect(html).toContain('保育士のページを見る');
  });
});

describe('V2 comparator (T21)', () => {
  it('renders a fee range with scope note and the shared level/mode labels', () => {
    const comparison: PublicQualificationComparison = {
      qualifications: [hoikushi, takken],
      rows: [
        {
          key: 'fee',
          label: '受験料・手数料',
          cells: {
            hoikushi: {
              entries: [
                {
                  value: '8,200円',
                  factKey: 'fee',
                  examYear: 2026,
                  examLevelId: null,
                  verifiedAt: '2026-11-30T00:00:00.000Z',
                },
                {
                  value: '12,700円',
                  factKey: 'fee',
                  examYear: 2026,
                  examLevelId: null,
                  verifiedAt: '2026-11-30T00:00:00.000Z',
                },
              ],
            },
            takken: {
              entries: [
                {
                  value: '2,500円',
                  factKey: 'fee',
                  examYear: 2026,
                  examLevelId: 'bookkeeping:2',
                  deliveryMode: 'cbt',
                  verifiedAt: '2026-11-30T00:00:00.000Z',
                },
              ],
            },
          },
        },
      ],
    };
    const html = renderV2ComparePage(comparison, [hoikushi, takken]);
    expect(html).toContain('8,200円〜12,700円');
    expect(html).toContain('級・方式・実施区分により異なる');
    expect(html).toContain('2級・CBT・2026年度');
    expect(html).toContain('最大3件');
  });

  it('exposes a copyable absolute ?qualifications= URL', () => {
    process.env.SITE_ORIGIN = 'https://example.com';
    const comparison: PublicQualificationComparison = {
      qualifications: [hoikushi, takken],
      rows: [],
    };
    const html = renderV2ComparePage(comparison, [hoikushi, takken]);
    expect(html).toContain(
      'value="https://example.com/compare/?qualifications=hoikushi,takken"',
    );
    expect(html).toContain('data-compare-copy');
  });
});
