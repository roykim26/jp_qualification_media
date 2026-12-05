import { describe, expect, it } from 'vitest';
import {
  qualificationSectionHasContent,
  qualificationSitemapContent,
  qualificationSitemapLastmod,
  renderQualificationDirectory,
  renderQualificationPage,
  renderQualificationSectionPage,
  renderComparePage,
  renderEditorialPage,
  renderGuideIndex,
  renderHomePage,
  parsePassRateIndexQuery,
  renderPassRateIndex,
  renderSchedulePage,
  renderUpdatesPage,
  renderNotFoundPage,
  renderErrorPage,
} from '../apps/web/src/render.js';
import {
  contactEmail,
  correctionsIssueUrl,
  editorialAboutPage,
  editorialAboutSlugs,
  editorialComparisonPage,
  editorialGuidePage,
  unofficialNotice,
  verifiedBadgeClarification,
} from '../apps/web/src/editorial.js';
import { launchQualifications } from '../packages/schema/src/qualifications.js';
import type { PublicFact } from '../packages/schema/src/index.js';
import type { PublicCalendarEvent } from '../packages/schema/src/calendar.js';
import type { PublicUpdateEvent } from '../packages/schema/src/updates.js';

const itPassport = launchQualifications.find(
  (qualification) => qualification.slug === 'it-passport',
)!;

/** Slice the source module out of a page so footer boilerplate cannot mask it. */
function sourceModuleHtml(html: string): string {
  const start = html.indexOf('id="official-sources"');
  if (start === -1) return '';
  const end = html.indexOf('</section>', start);
  return end === -1 ? html.slice(start) : html.slice(start, end);
}

describe('IT Passport public page rendering', () => {
  it('renders Fundamental IT subject A/B specifications as distinct facts', () => {
    const qualification = launchQualifications.find(
      (item) => item.slug === 'fundamental-it-engineer',
    )!;
    const html = renderQualificationSectionPage(
      {
        qualification,
        status: 'partially_announced',
        officialVerifiedAt: '2026-08-11T00:00:00.000Z',
        facts: [
          {
            qualificationSlug: qualification.slug,
            examLevelId: null,
            examYear: 2026,
            factKey: 'exam_subject_a_time',
            valueType: 'integer',
            normalizedValue: 90,
            displayValue: '90分',
            status: 'approved',
            riskLevel: 'medium',
            sourceId: 'source:fundamental-it:exam',
            sourceSnapshotId: 'snapshot:official',
            synthetic: false,
            verifiedAt: '2026-08-11T00:00:00.000Z',
          },
          {
            qualificationSlug: qualification.slug,
            examLevelId: null,
            examYear: 2026,
            factKey: 'exam_subject_b_question_count',
            valueType: 'integer',
            normalizedValue: 20,
            displayValue: '20問',
            status: 'approved',
            riskLevel: 'medium',
            sourceId: 'source:fundamental-it:exam',
            sourceSnapshotId: 'snapshot:official',
            synthetic: false,
            verifiedAt: '2026-08-11T00:00:00.000Z',
          },
        ],
      },
      'exam-content',
    );
    expect(html).toContain('科目A 試験時間');
    expect(html).toContain('科目B 出題数');
  });
  it('renders an explicit awaiting-official empty state', () => {
    const html = renderQualificationPage({
      qualification: itPassport,
      status: 'awaiting_official',
      facts: [],
      officialVerifiedAt: null,
    });
    expect(html).toContain('公式発表待ち');
    expect(html).toContain('未確認の日付や費用は表示しません');
    expect(html).toContain('公式ソースと更新について');
    expect(html).toContain('https://www.ipa.go.jp/shiken/');
    expect(html).toContain('情報ステータスの見方');
    expect(html).not.toContain('undefined');
  });

  it('renders the safe field-level missing reason instead of a generic claim', () => {
    const html = renderQualificationSectionPage(
      {
        qualification: itPassport,
        status: 'under_review',
        facts: [],
        officialVerifiedAt: null,
        missingReasons: { eligibility: 'pending_review' },
      },
      'application',
    );
    expect(html).toContain('公式情報確認中');
    expect(html).not.toContain('公式情報は未確認です');
  });

  it('renders source details for approved facts and escapes user-facing values', () => {
    const html = renderQualificationPage({
      qualification: itPassport,
      status: 'verified',
      officialVerifiedAt: '2026-08-11T00:00:00.000Z',
      facts: [
        {
          qualificationSlug: 'it-passport',
          examLevelId: null,
          examYear: 2026,
          factKey: 'exam_method',
          valueType: 'text',
          normalizedValue: 'CBT',
          displayValue: '<CBT>',
          status: 'approved',
          riskLevel: 'medium',
          sourceId: 'source:it-passport:jitec-home',
          sourceSnapshotId: 'snapshot:official',
          synthetic: false,
          verifiedAt: '2026-08-11T00:00:00.000Z',
          sourceUrl: 'https://www3.jitec.ipa.go.jp/JitesCbt/',
        },
      ],
    });
    expect(html).toContain('&lt;CBT&gt;');
    expect(html).toContain('公式ソースを確認');
    expect(html).toContain('https://www3.jitec.ipa.go.jp/JitesCbt/');
    expect(html).not.toContain('<CBT>');
  });

  it('scopes application and exam-content sections to their fact keys', () => {
    const view = {
      qualification: itPassport,
      status: 'verified' as const,
      officialVerifiedAt: '2026-08-11T00:00:00.000Z',
      facts: [
        {
          qualificationSlug: 'it-passport' as const,
          examLevelId: null,
          examYear: 2026,
          factKey: 'exam_method',
          valueType: 'text' as const,
          normalizedValue: 'CBT',
          displayValue: 'CBT方式',
          status: 'approved' as const,
          riskLevel: 'medium' as const,
          sourceId: 'source:it-passport:jitec-home',
          sourceSnapshotId: 'snapshot:official',
          synthetic: false,
          verifiedAt: '2026-08-11T00:00:00.000Z',
        },
      ],
    };
    const application = renderQualificationSectionPage(view, 'application');
    expect(application).toContain(
      '申込み・受験資格：公開できる公式情報はありません',
    );
    expect(application).toContain(
      '<meta name="robots" content="noindex,follow">',
    );
    expect(application).not.toContain('CBT方式');
    const examContent = renderQualificationSectionPage(view, 'exam-content');
    expect(examContent).toContain('CBT方式');
    expect(examContent).toContain('試験内容');
    expect(examContent).toContain('更新・訂正について');
    expect(examContent).not.toContain('<meta name="robots"');
  });

  it('keeps annual facts isolated by year and exposes the five page types', () => {
    const view = {
      qualification: itPassport,
      status: 'verified' as const,
      officialVerifiedAt: '2026-08-11T00:00:00.000Z',
      facts: [
        {
          qualificationSlug: 'it-passport' as const,
          examLevelId: null,
          examYear: 2026,
          factKey: 'application_open_2026_may_sessions',
          valueType: 'datetime' as const,
          normalizedValue: '2026-03-24T21:30:00+09:00',
          displayValue: '2026年度の申込情報',
          status: 'approved' as const,
          riskLevel: 'high' as const,
          sourceId: 'source:it-passport:jitec-application',
          sourceSnapshotId: 'snapshot:official:2026',
          synthetic: false,
          verifiedAt: '2026-08-11T00:00:00.000Z',
        },
        {
          qualificationSlug: 'it-passport' as const,
          examLevelId: null,
          examYear: 2025,
          factKey: 'exam_date',
          valueType: 'date' as const,
          normalizedValue: '2025-12-01',
          displayValue: '2025年度の試験日',
          status: 'approved' as const,
          riskLevel: 'high' as const,
          sourceId: 'source:it-passport:jitec-home',
          sourceSnapshotId: 'snapshot:official:2025',
          synthetic: false,
          verifiedAt: '2025-12-01T00:00:00.000Z',
        },
        {
          qualificationSlug: 'it-passport' as const,
          examLevelId: null,
          examYear: 2026,
          factKey: 'passing_standard',
          valueType: 'text' as const,
          normalizedValue: 'official-standard',
          displayValue: '公式合格基準',
          status: 'approved' as const,
          riskLevel: 'high' as const,
          sourceId: 'source:it-passport:ipa',
          sourceSnapshotId: 'snapshot:official:standard',
          synthetic: false,
          verifiedAt: '2026-08-11T00:00:00.000Z',
        },
      ],
    };

    const annual = renderQualificationSectionPage(view, 'annual', 2026);
    expect(annual).toContain('2026年度の申込情報');
    expect(annual).not.toContain('2025年度の試験日');
    expect(annual).not.toContain('公式合格基準');
    expect(annual).toContain('2026年試験日程');
    // G-01: the annual page drops the overview's KPI cards and full source
    // boilerplate, keeping only the slim block with the #official-sources anchor.
    expect(annual).not.toContain('要点サマリー');
    expect(annual).not.toContain('<summary>情報ステータスの見方</summary>');
    expect(annual).not.toContain('class="source-list"');
    expect(annual).toContain('id="official-sources"');
    expect(annual).toContain('/shikaku/it-passport/#official-sources');

    const application = renderQualificationSectionPage(view, 'application');
    expect(application).toContain('2026年度の申込情報');

    const passRate = renderQualificationSectionPage(view, 'pass-rate');
    expect(passRate).toContain('公式合格基準');
    expect(passRate).not.toContain('2026年度の申込情報');

    expect(passRate).toContain('/shikaku/it-passport/2026/');
    expect(passRate).toContain('/shikaku/it-passport/application/');
    expect(passRate).toContain('/shikaku/it-passport/exam-content/');
    expect(passRate).toContain('/shikaku/it-passport/pass-rate/');
  });

  it('windows pass-rate history tables and exposes a noindex full-history variant', () => {
    const bookkeeping = launchQualifications.find(
      (item) => item.slug === 'bookkeeping',
    )!;
    const facts: PublicFact[] = [];
    for (let examYear = 1960; examYear <= 2026; examYear += 1) {
      facts.push({
        qualificationSlug: 'bookkeeping',
        examLevelId: 'bookkeeping:1',
        examYear,
        factKey: 'pass_rate',
        valueType: 'text',
        normalizedValue: '10%',
        displayValue: '10.0%',
        status: 'approved',
        riskLevel: 'high',
        sourceId: 'source:bookkeeping:stats',
        sourceSnapshotId: 'snapshot:bookkeeping:stats',
        synthetic: false,
        verifiedAt: '2026-08-11T00:00:00.000Z',
      });
    }
    const view = {
      qualification: bookkeeping,
      status: 'verified' as const,
      facts,
      officialVerifiedAt: '2026-08-11T00:00:00.000Z',
    };
    const page = renderQualificationSectionPage(view, 'pass-rate');
    expect(page).toContain('<th scope="row">2026年</th>');
    expect(page).toContain('<th scope="row">2007年</th>');
    expect(page).not.toContain('<th scope="row">2006年</th>');
    expect(page).not.toContain('<th scope="row">1960年</th>');
    expect(page).toContain('/shikaku/bookkeeping/pass-rate/?history=all');
    expect(page).not.toContain('<meta name="robots" content="noindex,follow">');

    const all = renderQualificationSectionPage(view, 'pass-rate', undefined, {
      historyAllYears: true,
    });
    expect(all).toContain('<th scope="row">1960年</th>');
    expect(all).toContain('<meta name="robots" content="noindex,follow">');
    expect(all).toContain(
      '<link rel="canonical" href="/shikaku/bookkeeping/pass-rate/">',
    );
  });
});

describe('shared qualification page rendering', () => {
  it('renders FP provider, component, delivery mode, and both official institutions', () => {
    const fp = launchQualifications.find((item) => item.slug === 'fp')!;
    const html = renderQualificationPage({
      qualification: fp,
      status: 'verified',
      officialVerifiedAt: '2026-08-13T00:00:00.000Z',
      facts: [
        {
          qualificationSlug: 'fp',
          providerId: 'jafp',
          examLevelId: 'fp:2',
          examComponent: 'academic',
          deliveryMode: 'cbt',
          examYear: 2026,
          factKey: 'exam_time',
          valueType: 'integer',
          normalizedValue: '120',
          displayValue: '120分',
          status: 'approved',
          riskLevel: 'high',
          sourceId: 'source:fp:jafp-2-3-outline',
          sourceSnapshotId: 'snapshot:fp:official',
          synthetic: false,
          verifiedAt: '2026-08-13T00:00:00.000Z',
          sourceUrl: 'https://www.jafp.or.jp/exam/outline/',
        },
      ],
    });
    expect(html).toContain('jafp');
    expect(html).toContain('fp:2');
    expect(html).toContain('academic');
    expect(html).toContain('cbt');
    expect(html).toContain('日本FP協会');
    expect(html).toContain('金融財政事情研究会');
  });

  it('renders bookkeeping level, delivery mode, and official sources', () => {
    const bookkeeping = launchQualifications.find(
      (item) => item.slug === 'bookkeeping',
    )!;
    const html = renderQualificationPage({
      qualification: bookkeeping,
      status: 'verified',
      officialVerifiedAt: '2026-08-13T00:00:00.000Z',
      facts: [
        {
          qualificationSlug: 'bookkeeping',
          examLevelId: 'bookkeeping:2',
          deliveryMode: 'network',
          examYear: 2026,
          factKey: 'exam_method',
          valueType: 'text',
          normalizedValue: 'CBT',
          displayValue: '2級 ネット試験',
          status: 'approved',
          riskLevel: 'high',
          sourceId: 'source:bookkeeping:network',
          sourceSnapshotId: 'snapshot:bookkeeping:official',
          synthetic: false,
          verifiedAt: '2026-08-13T00:00:00.000Z',
          sourceUrl: 'https://www.kentei.ne.jp/33013',
        },
      ],
    });
    expect(html).toContain('日商簿記');
    expect(html).toContain('bookkeeping:2');
    expect(html).toContain('network');
    expect(html).toContain('https://www.kentei.ne.jp/calendar_2026');
  });

  it('uses the qualification slug in shared navigation for Takken', () => {
    const takken = launchQualifications.find((item) => item.slug === 'takken')!;
    const html = renderQualificationPage({
      qualification: takken,
      status: 'awaiting_official',
      facts: [],
      officialVerifiedAt: null,
    });
    expect(html).toContain('/shikaku/takken/application/');
    expect(html).toContain('https://www.retio.or.jp/exam/');
    expect(html).not.toContain('/shikaku/it-passport/application/');
  });

  it('links qualification pages to their comparison guide', () => {
    const takken = launchQualifications.find((item) => item.slug === 'takken')!;
    const overview = renderQualificationPage({
      qualification: takken,
      status: 'verified',
      facts: [],
      officialVerifiedAt: null,
    });
    expect(overview).toContain(
      '<a href="/compare/takken-vs-gyoseishoshi/">宅建と行政書士の違い</a>',
    );
    const fp = launchQualifications.find((item) => item.slug === 'fp')!;
    const annual = renderQualificationSectionPage(
      {
        qualification: fp,
        status: 'verified',
        facts: [],
        officialVerifiedAt: null,
      },
      'annual',
      2026,
    );
    expect(annual).toContain(
      '<a href="/compare/bookkeeping-vs-fp/">日商簿記とFP技能検定の違い</a>',
    );
  });

  it('hides the empty pass-rate tab from the qualification subnav', () => {
    const takken = launchQualifications.find((item) => item.slug === 'takken')!;
    const view = {
      qualification: takken,
      status: 'awaiting_official' as const,
      facts: [],
      officialVerifiedAt: null,
    };
    const overview = renderQualificationPage(view);
    expect(overview).toContain('/shikaku/takken/application/');
    expect(overview).not.toContain('/shikaku/takken/pass-rate/');
    const passRate = renderQualificationSectionPage(view, 'pass-rate');
    // SC-03: with no facts at all the page publishes only the empty state, so the
    // tab must say 合格基準 rather than 合格率, and the empty state itself must
    // not reuse the statistics promise that the hero just dropped.
    expect(passRate).toContain('aria-current="page">合格基準<');
    expect(passRate).not.toContain('aria-current="page">合格率<');
    expect(passRate).not.toContain('合格率・合格基準：');
    expect(passRate).not.toContain(
      '公式発表された合格率、受験者数、合格者数、合格基準',
    );
    expect(passRate).toContain(
      '受験者数・合格者数などの統計は、公式発表が確認できた年度のみ掲載します',
    );
  });

  it('keeps the pass-rate subnav tab when history stats exist', () => {
    const takken = launchQualifications.find((item) => item.slug === 'takken')!;
    const html = renderQualificationPage({
      qualification: takken,
      status: 'verified' as const,
      officialVerifiedAt: '2026-10-13T00:00:00.000Z',
      facts: [
        {
          qualificationSlug: 'takken',
          examLevelId: null,
          examYear: 2025,
          factKey: 'pass_rate',
          valueType: 'decimal' as const,
          normalizedValue: '47.4',
          displayValue: '47.4%',
          status: 'approved' as const,
          riskLevel: 'medium' as const,
          sourceId: 'source:takken:mlit',
          sourceSnapshotId: 'snapshot:official',
          synthetic: false,
          verifiedAt: '2026-10-13T00:00:00.000Z',
        },
      ],
    });
    expect(html).toContain('/shikaku/takken/pass-rate/');
  });

  it('renders the launch directory without exposing unimplemented qualifications', () => {
    const items = launchQualifications
      .filter((item) => ['takken', 'it-passport'].includes(item.slug))
      .map((qualification) => ({
        ...qualification,
        status: 'awaiting_official' as const,
      }));
    const html = renderQualificationDirectory(items);
    expect(html).toContain('宅地建物取引士');
    expect(html).toContain('ITパスポート');
    expect(html).not.toContain('行政書士');
    expect(html).toContain('/shikaku/takken/');
    expect(html).toContain('class="meta" aria-live="polite">2件');
  });

  it('renders the qualification search form, query state, and empty state', () => {
    const html = renderQualificationDirectory([], 'not-found');
    expect(html).toContain('name="q"');
    expect(html).toContain('value="not-found"');
    expect(html).toContain('一致する資格が見つかりません');
    expect(html).toContain('/shikaku/');
    expect(html).toContain('filter-chip');
    expect(html).not.toContain('<section class="directory-overview"');
    expect(html).not.toContain('該当なし');
    expect(html).not.toContain('>0件<');
  });

  it('gives each directory card one entry point and key facts', () => {
    const facts = [
      {
        factKey: 'exam_date',
        valueType: 'datetime' as const,
        normalizedValue: '2999-04-01T09:30:00+09:00',
        displayValue: '2999年4月1日(木)9:30',
      },
      {
        factKey: 'fee',
        valueType: 'money' as const,
        normalizedValue: '8200',
        displayValue: '8200円',
      },
      {
        factKey: 'pass_rate',
        valueType: 'decimal' as const,
        normalizedValue: '51.2',
        displayValue: '51.2%',
      },
    ].map((fact) => ({
      qualificationSlug: 'it-passport' as const,
      examLevelId: null,
      examYear: 2026,
      status: 'approved' as const,
      riskLevel: 'medium' as const,
      sourceId: 'source:it-passport:jitec-home',
      sourceSnapshotId: 'snapshot:official',
      synthetic: false,
      verifiedAt: '2026-10-13T00:00:00.000Z',
      ...fact,
    }));
    const html = renderQualificationDirectory([
      { ...itPassport, status: 'verified' as const, facts },
    ]);
    expect(html).toContain('directory-card__facts');
    expect(html).toContain('次回試験日');
    expect(html).toContain('2999年4月1日');
    expect(html).toContain('受験料');
    expect(html).toContain('8,200円');
    expect(html).toContain('合格率');
    expect(html).toContain('51.2%');
    expect(html).toContain('詳細を見る');
    expect(html.match(/href="\/shikaku\/it-passport\/"/g)).toHaveLength(1);
    expect(html).not.toContain('/shikaku/it-passport/application/');
    expect(html).not.toContain('/shikaku/it-passport/pass-rate/');
  });

  it('renders filtered directory search results', () => {
    const bookkeeping = launchQualifications.find(
      (item) => item.slug === 'bookkeeping',
    )!;
    const html = renderQualificationDirectory(
      [{ ...bookkeeping, status: 'awaiting_official' }],
      '簿記',
    );
    expect(html).toContain('「簿記」に一致する資格');
    expect(html).toContain('日商簿記');
    expect(html).not.toContain('ITパスポート');
  });

  it('renders the public schedule page with filters and official events', () => {
    const takken = launchQualifications.find((item) => item.slug === 'takken')!;
    const dateValue = (() => {
      const date = new Date();
      date.setUTCDate(date.getUTCDate() + 20);
      return date.toISOString().slice(0, 10);
    })();
    const html = renderSchedulePage(
      [
        {
          id: 'takken:2026:exam_date',
          type: 'exam_date',
          label: '試験日',
          qualification: takken,
          examYear: 2026,
          displayValue: dateValue,
          dateValue,
          startValue: dateValue,
          factKey: 'exam_date',
          verifiedAt: '2026-08-12T00:00:00.000Z',
          sourceUrl: 'https://www.retio.or.jp/exam/',
          sequence: 0,
        },
      ],
      { year: '2026', qualification: 'takken' },
    );
    expect(html).toContain('試験日程');
    expect(html).toContain('selected>2026年');
    expect(html).toContain('selected>宅地建物取引士');
    expect(html).toContain(`datetime="${dateValue}"`);
    expect(html).toContain('公式ソース');
    expect(html).toContain('/ics/takken/2026.ics');
    expect(html).toContain('/ics/takken/2026/takken%3A2026%3Aexam_date.ics');
    expect(html).toContain(
      '<p class="meta" aria-live="polite">絞り込み後 1件</p>',
    );
  });

  it('renders the schedule empty state without invented dates', () => {
    const html = renderSchedulePage([]);
    expect(html).toContain('表示できる公式日程はまだありません');
    expect(html).toContain('未確認の日付は掲載しません');
    expect(html).not.toContain('undefined');
  });

  it('filters schedule events by type and marks the page noindex', () => {
    const takken = launchQualifications.find((item) => item.slug === 'takken')!;
    const today = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Tokyo',
    }).format(new Date());
    const shift = (days: number): string => {
      const date = new Date(`${today}T00:00:00Z`);
      date.setUTCDate(date.getUTCDate() + days);
      return date.toISOString().slice(0, 10);
    };
    const event = (
      id: string,
      type: 'exam_date' | 'application_deadline',
      dateValue: string,
    ) => ({
      id,
      type,
      label: type === 'exam_date' ? '試験日' : '申込締切',
      qualification: takken,
      examYear: 2026,
      displayValue: dateValue,
      dateValue,
      startValue: null,
      factKey: type,
      verifiedAt: '2026-01-01T00:00:00.000Z',
      sequence: 0,
    });
    const examDate = shift(45);
    const deadline = shift(20);
    const html = renderSchedulePage(
      [
        event('takken:2026:exam_date', 'exam_date', examDate),
        event(
          'takken:2026:application_deadline',
          'application_deadline',
          deadline,
        ),
      ],
      { type: 'application_deadline' },
    );
    expect(html).toContain(deadline);
    expect(html).not.toContain(examDate);
    expect(html).toContain('selected>申込締切');
    expect(html).toContain('絞り込み後 1件');
    expect(html).toContain('<meta name="robots" content="noindex,follow">');
  });

  it('shows removable chips for active schedule filters', () => {
    const takken = launchQualifications.find((item) => item.slug === 'takken')!;
    const today = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Tokyo',
    }).format(new Date());
    const dateValue = new Date(`${today}T00:00:00Z`);
    dateValue.setUTCDate(dateValue.getUTCDate() + 20);
    const event = {
      id: 'takken:2026:exam_date',
      type: 'exam_date' as const,
      label: '試験日',
      qualification: takken,
      examYear: 2026,
      displayValue: dateValue.toISOString().slice(0, 10),
      dateValue: dateValue.toISOString().slice(0, 10),
      startValue: null,
      factKey: 'exam_date',
      verifiedAt: '2026-01-01T00:00:00.000Z',
      sequence: 0,
    };
    const filteredHtml = renderSchedulePage([event], {
      year: '2026',
      qualification: 'takken',
      type: 'exam_date',
      range: 'all',
    });
    expect(filteredHtml).toContain('filter-chips');
    expect(filteredHtml).toContain('年度: 2026年');
    expect(filteredHtml).toContain('資格: 宅地建物取引士');
    expect(filteredHtml).toContain('種類: 試験日');
    expect(filteredHtml).toContain('期間: すべての期間');
    expect(filteredHtml).toContain('すべてクリア');
    expect(filteredHtml).toContain('aria-label="年度の条件「2026年」を解除"');
    expect(filteredHtml).toContain(
      'href="/schedule/?qualification=takken&amp;type=exam_date&amp;range=all"',
    );
    expect(renderSchedulePage([event])).not.toContain('すべてクリア');
  });

  it('limits schedule events to the next 30 days', () => {
    const takken = launchQualifications.find((item) => item.slug === 'takken')!;
    const today = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Tokyo',
    }).format(new Date());
    const shift = (days: number): string => {
      const date = new Date(`${today}T00:00:00Z`);
      date.setUTCDate(date.getUTCDate() + days);
      return date.toISOString().slice(0, 10);
    };
    const event = (id: string, dateValue: string) => ({
      id,
      type: 'exam_date' as const,
      label: '試験日',
      qualification: takken,
      examYear: 2026,
      displayValue: dateValue,
      dateValue,
      startValue: null,
      factKey: 'exam_date',
      verifiedAt: '2026-01-01T00:00:00.000Z',
      sequence: 0,
    });
    const near = shift(10);
    const far = shift(200);
    const html = renderSchedulePage(
      [event('event:near', near), event('event:far', far)],
      { range: '30' },
    );
    expect(html).toContain(near);
    expect(html).not.toContain(far);
    expect(html).toContain('selected>今後30日');
  });

  it('groups schedule events by month in date order', () => {
    const takken = launchQualifications.find((item) => item.slug === 'takken')!;
    const today = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Tokyo',
    }).format(new Date());
    const shift = (days: number): string => {
      const date = new Date(`${today}T00:00:00Z`);
      date.setUTCDate(date.getUTCDate() + days);
      return date.toISOString().slice(0, 10);
    };
    const event = (id: string, dateValue: string) => ({
      id,
      type: 'exam_date' as const,
      label: '試験日',
      qualification: takken,
      examYear: 2026,
      displayValue: dateValue,
      dateValue,
      startValue: null,
      factKey: 'exam_date',
      verifiedAt: '2026-01-01T00:00:00.000Z',
      sequence: 0,
    });
    const first = shift(5);
    const second = shift(40);
    const label = (dateValue: string) =>
      `${Number(dateValue.slice(0, 4))}年${Number(dateValue.slice(5, 7))}月`;
    const html = renderSchedulePage([
      event('event:second', second),
      event('event:first', first),
    ]);
    expect(html).toContain('class="schedule-month"');
    expect(html).toContain(label(first));
    expect(html).toContain(label(second));
    expect(html.indexOf(label(first))).toBeLessThan(
      html.indexOf(label(second)),
    );
    expect(html).toContain(`href="/ics/month/${first.slice(0, 7)}.ics"`);
    expect(html).toContain(`${label(first)}のICSを追加`);
  });

  it('defaults to a 90-day window and can widen to all upcoming events', () => {
    const takken = launchQualifications.find((item) => item.slug === 'takken')!;
    const today = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Tokyo',
    }).format(new Date());
    const shift = (days: number): string => {
      const date = new Date(`${today}T00:00:00Z`);
      date.setUTCDate(date.getUTCDate() + days);
      return date.toISOString().slice(0, 10);
    };
    const event = (id: string, dateValue: string) => ({
      id,
      type: 'exam_date' as const,
      label: '試験日',
      qualification: takken,
      examYear: 2026,
      displayValue: dateValue,
      dateValue,
      startValue: null,
      factKey: 'exam_date',
      verifiedAt: '2026-01-01T00:00:00.000Z',
      sequence: 0,
    });
    const near = shift(30);
    const far = shift(200);
    const html = renderSchedulePage([
      event('event:near', near),
      event('event:far', far),
    ]);
    expect(html).toContain('selected>今後90日');
    expect(html).toContain('直近90日の公式日程');
    expect(html).toContain(near);
    expect(html).not.toContain(far);
    const widened = renderSchedulePage(
      [event('event:near', near), event('event:far', far)],
      { range: 'all' },
    );
    expect(widened).toContain('selected>すべての期間');
    expect(widened).toContain(far);
  });

  it('merges duplicate qualification, type and date events into one card', () => {
    const takken = launchQualifications.find((item) => item.slug === 'takken')!;
    const today = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Tokyo',
    }).format(new Date());
    const date = new Date(`${today}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + 10);
    const dateValue = date.toISOString().slice(0, 10);
    const base = {
      type: 'exam_date' as const,
      label: '試験日',
      qualification: takken,
      examYear: 2026,
      displayValue: dateValue,
      dateValue,
      startValue: null,
      factKey: 'exam_date',
      verifiedAt: '2026-01-01T00:00:00.000Z',
      sequence: 0,
    };
    const html = renderSchedulePage([
      { ...base, id: 'event:2', examLevelId: 'bookkeeping:2' },
      { ...base, id: 'event:3', examLevelId: 'bookkeeping:3' },
      { ...base, id: 'event:2', examLevelId: 'bookkeeping:2' },
    ]);
    expect(html.match(/<article class="schedule-event/g)?.length).toBe(1);
    expect(html).toContain('2級');
    expect(html).toContain('3級');
  });

  it('renders one event per date without reprinting the whole fact list', () => {
    const takken = launchQualifications.find((item) => item.slug === 'takken')!;
    const today = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Tokyo',
    }).format(new Date());
    const shift = (days: number): string => {
      const date = new Date(`${today}T00:00:00Z`);
      date.setUTCDate(date.getUTCDate() + days);
      return date.toISOString().slice(0, 10);
    };
    const dates = [shift(10), shift(40), shift(70)];
    const html = renderSchedulePage(
      dates.map((date, index) => ({
        id: `event:multi:${index + 1}`,
        type: 'exam_date' as const,
        label: '試験日',
        qualification: takken,
        examYear: 2026,
        displayValue: dates.join(','),
        dateValue: date,
        startValue: date,
        factKey: 'exam_date',
        verifiedAt: '2026-01-01T00:00:00.000Z',
        sequence: 0,
        occurrenceCount: dates.length,
      })),
    );
    expect(html).not.toContain('すべての日付を見る');
    expect(html).not.toContain('ほか2件');
    expect(html.match(/schedule-event__value/g)).toHaveLength(dates.length);
  });

  it('caps each month at ten cards and folds the remainder', () => {
    const takken = launchQualifications.find((item) => item.slug === 'takken')!;
    const today = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Tokyo',
    }).format(new Date());
    const baseDate = new Date(`${today}T00:00:00Z`);
    const events = Array.from({ length: 12 }, (_, index) => {
      const date = new Date(
        Date.UTC(
          baseDate.getUTCFullYear(),
          baseDate.getUTCMonth() + 1,
          index + 1,
        ),
      );
      const dateValue = date.toISOString().slice(0, 10);
      return {
        id: `event:${index}`,
        type: 'exam_date' as const,
        label: '試験日',
        qualification: takken,
        examYear: 2026,
        displayValue: dateValue,
        dateValue,
        startValue: null,
        factKey: 'exam_date',
        verifiedAt: '2026-01-01T00:00:00.000Z',
        sequence: index,
      };
    });
    const html = renderSchedulePage(events);
    expect(html.match(/<article class="schedule-event/g)?.length).toBe(10);
    expect(html).toContain('残り2件を表示');
  });

  it('carries schedule filters into the month ICS link', () => {
    const takken = launchQualifications.find((item) => item.slug === 'takken')!;
    const today = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Tokyo',
    }).format(new Date());
    const date = new Date(`${today}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + 10);
    const dateValue = date.toISOString().slice(0, 10);
    const html = renderSchedulePage(
      [
        {
          id: 'takken:2026:exam_date',
          type: 'exam_date',
          label: '試験日',
          qualification: takken,
          examYear: 2026,
          displayValue: dateValue,
          dateValue,
          startValue: null,
          factKey: 'exam_date',
          verifiedAt: '2026-01-01T00:00:00.000Z',
          sequence: 0,
        },
      ],
      { qualification: 'takken', type: 'exam_date' },
    );
    expect(html).toContain(
      `/ics/month/${dateValue.slice(0, 7)}.ics?qualification=takken&amp;type=exam_date`,
    );
  });

  it('omits the month ICS link for undated schedule events', () => {
    const takken = launchQualifications.find((item) => item.slug === 'takken')!;
    const html = renderSchedulePage([
      {
        id: 'takken:2026:exam_schedule',
        type: 'exam_date',
        label: '試験日',
        qualification: takken,
        examYear: 2026,
        displayValue: '随時実施',
        dateValue: null,
        startValue: null,
        factKey: 'exam_schedule',
        verifiedAt: '2026-01-01T00:00:00.000Z',
        sequence: 0,
      },
    ]);
    expect(html).toContain('日付未定');
    expect(html).not.toContain('/ics/month/');
  });

  it('shows the filtered empty state when no schedule event matches', () => {
    const takken = launchQualifications.find((item) => item.slug === 'takken')!;
    const html = renderSchedulePage(
      [
        {
          id: 'takken:2026:exam_date',
          type: 'exam_date',
          label: '試験日',
          qualification: takken,
          examYear: 2026,
          displayValue: '2026年10月18日',
          dateValue: '2026-10-18',
          startValue: null,
          factKey: 'exam_date',
          verifiedAt: '2026-01-01T00:00:00.000Z',
          sequence: 0,
        },
      ],
      { type: 'result_date' },
    );
    expect(html).toContain('条件に一致する日程はありません');
    expect(html).toContain('絞り込み後 0件');
    expect(html).toContain('href="/schedule/"');
  });

  it('renders the compare selector and selected qualification table', () => {
    const takken = launchQualifications.find((item) => item.slug === 'takken')!;
    const itPassport = launchQualifications.find(
      (item) => item.slug === 'it-passport',
    )!;
    const html = renderComparePage(
      {
        qualifications: [takken, itPassport],
        rows: [
          {
            key: 'exam_method',
            label: '試験方式',
            cells: {
              takken: {
                entries: [
                  {
                    value: '筆記試験',
                    factKey: 'exam_method',
                    examLevelId: null,
                    examYear: 2026,
                    verifiedAt: '2026-08-12T00:00:00.000Z',
                  },
                ],
              },
              'it-passport': { entries: [] },
            },
          },
        ],
      },
      launchQualifications,
    );
    expect(html).toContain('資格比較');
    expect(html).toContain('checked');
    expect(html).toContain('筆記試験');
    expect(html).toContain('掲載情報なし');
    expect(html).toContain('/shikaku/takken/');
    expect(html).toContain(
      'class="compare-status" role="status" aria-live="polite"',
    );
    expect(html).toContain(
      '<caption class="visually-hidden">選択した資格の比較表</caption>',
    );
  });

  it('renders removable selection chips with one shared limit message', () => {
    const takken = launchQualifications.find((item) => item.slug === 'takken')!;
    const itPassport = launchQualifications.find(
      (item) => item.slug === 'it-passport',
    )!;
    const html = renderComparePage(
      { qualifications: [takken, itPassport], rows: [] },
      launchQualifications,
    );
    expect(html).toContain('class="compare-chips"');
    expect(html).toContain('href="/compare/?qualifications=it-passport"');
    expect(html).toContain('href="/compare/?qualifications=takken"');
    expect(html).toContain('を比較から外す');
    expect(html).toContain('2〜3件を選択してください（最大3件）');
    expect(html).not.toContain('2件以上');
  });

  it('renders the compare empty state until two qualifications are selected', () => {
    const html = renderComparePage(
      { qualifications: [], rows: [] },
      launchQualifications,
    );
    expect(html).toContain('比較する資格を2〜3件選択してください');
    expect(html).not.toContain('undefined');
  });

  it('renders public update events with before and after values', () => {
    const takken = launchQualifications.find((item) => item.slug === 'takken')!;
    const html = renderUpdatesPage([
      {
        id: 'change:takken:exam_date',
        eventType: 'exam_date',
        eventLabel: '試験日の変更',
        qualification: takken,
        factKey: 'exam_date',
        factLabel: '試験日',
        examYear: 2026,
        previousValue: '2026年10月11日',
        newValue: '2026年10月18日',
        affectedPages: ['qualification:takken', 'schedule'],
        sourceUrl: 'https://www.retio.or.jp/exam/',
        createdAt: '2026-08-14T00:00:00.000Z',
        verifiedAt: '2026-08-13T00:00:00.000Z',
      },
    ]);
    expect(html).toContain('更新情報');
    expect(html).toContain('変更前');
    expect(html).toContain('2026年10月11日');
    expect(html).toContain('変更後');
    expect(html).toContain('2026年10月18日');
    expect(html).toContain('公式ソース');
    expect(html).toContain(
      '<table class="update-changes"><caption class="visually-hidden">',
    );
    expect(html).toContain('の変更前後</caption>');
  });

  it('renders the updates empty state without pretending a page changed', () => {
    const html = renderUpdatesPage([]);
    expect(html).toContain('公開できる更新情報はまだありません');
    expect(html).toContain('ページ確認だけでは更新情報を作成しません');
    expect(html).not.toContain('undefined');
  });

  it('paginates the updates feed and keeps the qualification filter', () => {
    const takken = launchQualifications.find((item) => item.slug === 'takken')!;
    const html = renderUpdatesPage(
      [
        {
          id: 'change:takken:exam_date',
          eventType: 'exam_date',
          eventLabel: '試験日の変更',
          qualification: takken,
          factKey: 'exam_date',
          factLabel: '試験日',
          examYear: 2026,
          previousValue: null,
          newValue: '2026年10月18日',
          affectedPages: [],
          sourceUrl: 'https://www.retio.or.jp/exam/',
          createdAt: '2026-08-14T00:00:00.000Z',
          verifiedAt: '2026-08-13T00:00:00.000Z',
        },
      ],
      { page: 2, hasMore: true, filtered: true, qualification: 'takken' },
    );
    expect(html).toContain('<nav class="pagination"');
    expect(html).toContain('href="/updates/?qualification=takken"');
    expect(html).toContain(
      'href="/updates/?qualification=takken&amp;page=3" rel="next"',
    );
    expect(html).toContain('2ページ目');
    expect(html).toContain('更新情報（2ページ目）');
    expect(html).toContain('<meta name="robots" content="noindex,follow">');
  });

  it('offers the next page on the first updates page without noindex', () => {
    const takken = launchQualifications.find((item) => item.slug === 'takken')!;
    const html = renderUpdatesPage(
      [
        {
          id: 'change:takken:exam_date',
          eventType: 'exam_date',
          eventLabel: '試験日の変更',
          qualification: takken,
          factKey: 'exam_date',
          factLabel: '試験日',
          examYear: 2026,
          previousValue: null,
          newValue: '2026年10月18日',
          affectedPages: [],
          sourceUrl: 'https://www.retio.or.jp/exam/',
          createdAt: '2026-08-14T00:00:00.000Z',
          verifiedAt: '2026-08-13T00:00:00.000Z',
        },
      ],
      { page: 1, hasMore: true },
    );
    expect(html).toContain('href="/updates/?page=2" rel="next"');
    expect(html).toContain('1ページ目');
    expect(html).not.toContain('<meta name="robots" content="noindex,follow">');
  });

  it('shows a range empty state for an out-of-range updates page', () => {
    const html = renderUpdatesPage([], { page: 99 });
    expect(html).toContain('このページに更新情報はありません');
    expect(html).toContain('最新の更新情報へ');
    expect(html).not.toContain('公開できる更新情報はまだありません');
    expect(html).toContain('<meta name="robots" content="noindex,follow">');
  });

  it('renders a 404 page with home, search, and qualification entry points', () => {
    const html = renderNotFoundPage();
    expect(html).toContain('ページが見つかりません');
    expect(html).toContain('<span class="not-found__code">404</span>');
    expect(html).not.toContain('<p class="eyebrow">404</p>');
    expect(html).toContain('href="/"');
    expect(html).toContain('href="/shikaku/"');
    expect(html).toContain(
      '<form class="qualification-search not-found-search" role="search" action="/shikaku/" method="get">',
    );
    expect(html).toContain('name="q"');
    expect(html).toContain('/shikaku/takken/');
    expect(html).toContain('/shikaku/it-passport/');
    expect(html).toContain(
      '<nav class="popular-pages" aria-label="よく見られるページ">',
    );
    for (const href of [
      '/schedule/',
      '/compare/',
      '/pass-rate/',
      '/updates/',
      '/guide/',
    ]) {
      expect(html).toContain(`href="${href}"`);
    }
    expect(html).toContain('<meta name="robots" content="noindex,follow">');
  });

  it('gives the error page the same search and popular exits as the 404 page', () => {
    const html = renderErrorPage();
    expect(html).toContain('ページを表示できません');
    expect(html).toContain(
      '<form class="qualification-search error-search" role="search" action="/shikaku/" method="get">',
    );
    expect(html).toContain('name="q"');
    expect(html).toContain(
      '<nav class="popular-pages" aria-label="よく見られるページ">',
    );
    for (const href of [
      '/schedule/',
      '/compare/',
      '/pass-rate/',
      '/updates/',
      '/guide/',
      '/shikaku/takken/',
    ]) {
      expect(html).toContain(`href="${href}"`);
    }
    expect(html).toContain('<meta name="robots" content="noindex,follow">');
  });

  it('folds repeated update categories into collapsible groups', () => {
    const takken = launchQualifications.find((item) => item.slug === 'takken')!;
    const event = (
      id: string,
      eventType: string,
      eventLabel: string,
      factKey: string,
    ): PublicUpdateEvent => ({
      id,
      eventType,
      eventLabel,
      qualification: takken,
      factKey,
      factLabel: '合格率',
      examYear: 2025,
      previousValue: null,
      newValue: '69.4%',
      affectedPages: [],
      sourceUrl: 'https://www.example.go.jp/stat',
      createdAt: '2026-08-14T00:00:00.000Z',
      verifiedAt: '2026-08-13T00:00:00.000Z',
    });
    const html = renderUpdatesPage([
      event('u1', 'statistics_update', '統計データの変更', 'pass_rate'),
      event('u2', 'statistics_update', '統計データの変更', 'applicants'),
      event('u3', 'statistics_update', '統計データの変更', 'passed'),
      event('u4', 'exam_date', '試験日の変更', 'exam_date'),
    ]);
    expect(html).toContain('<details class="updates-group"');
    expect(html).toContain('<summary>');
    expect(html).toContain('統計データの変更');
    expect(html).toContain('<span class="meta">3件</span>');
    expect(html).toContain('試験日の変更');
    // Multi-card categories collapse; a lone card stays expanded.
    expect(html).toContain('<details class="updates-group" open>');
    expect(html).toContain('更新情報');
    expect(html).not.toContain('undefined');
  });

  it('merges same-day changes into one card and never prints internal keys', () => {
    const takken = launchQualifications.find((item) => item.slug === 'takken')!;
    const event = (
      id: string,
      factKey: string,
      factLabel: string,
      previousValue: string | null,
      newValue: string,
    ): PublicUpdateEvent => ({
      id,
      eventType: 'statistics_update',
      eventLabel: '統計データの変更',
      qualification: takken,
      factKey,
      factLabel,
      examYear: 2025,
      previousValue,
      newValue,
      affectedPages: [],
      sourceUrl: 'https://www.example.go.jp/stat',
      createdAt: '2026-08-14T00:00:00.000Z',
      verifiedAt: '2026-08-13T00:00:00.000Z',
    });
    const html = renderUpdatesPage([
      event('u1', 'pass_rate', '合格率', '40.1%', '40.8%'),
      event('u2', 'applicants', '申込者数', '100', '120'),
      event('u3', 'passed', '合格者数', '40', '49'),
      event(
        'u4',
        'qualification:fundamental-it-engineer',
        'qualification:fundamental-it-engineer',
        'qualification:fundamental-it-engineer',
        'fact:internal-key',
      ),
    ]);
    expect((html.match(/<article class="update-card"/g) ?? []).length).toBe(1);
    expect(html).toContain('統計データを更新（4項目）');
    expect(html).toContain('<th scope="row">合格率</th>');
    expect(html).toContain('40.1%');
    expect(html).toContain('40.8%');
    expect(html).toContain('公式情報');
    expect(html).not.toContain('qualification:fundamental');
    expect(html).not.toContain('fact:internal');
    expect(html).not.toContain('T00:00');
  });

  it('renders a static comparison guide without inventing dynamic facts', () => {
    const page = editorialComparisonPage('takken-vs-gyoseishoshi')!;
    const html = renderEditorialPage(
      page,
      'comparison',
      '/compare/takken-vs-gyoseishoshi/',
    );
    expect(html).toContain('宅建と行政書士の違い');
    expect(html).toContain('公式情報で比較する');
    expect(html).toContain('/compare/?qualifications=takken%2Cgyoseishoshi');
    expect(html).toContain('関連ページ');
    expect(html).not.toContain('undefined');
  });

  it('renders a guide with a readable checklist and related links', () => {
    const page = editorialGuidePage('application-checklist')!;
    const html = renderEditorialPage(
      page,
      'guide',
      '/guide/application-checklist/',
    );
    expect(html).toContain('受験申込み前の確認チェックリスト');
    expect(html).toContain('対象の試験を特定する');
    expect(html).toContain('関連ページ');
    expect(html).not.toContain('公式確認済み');
    expect(html).toContain(
      '<link rel="canonical" href="/guide/application-checklist/">',
    );
  });

  it('renders the guide index with all required guide entries', () => {
    const html = renderGuideIndex([
      {
        slug: 'official-information-check',
        page: editorialGuidePage('official-information-check')!,
      },
      {
        slug: 'how-to-read-pass-rates',
        page: editorialGuidePage('how-to-read-pass-rates')!,
      },
    ]);
    expect(html).toContain('資格試験ガイド');
    expect(html).toContain('/guide/official-information-check/');
    expect(html).toContain('/guide/how-to-read-pass-rates/');
    expect(html).toContain('guide-card__meta');
    expect(html).toContain('読了目安');
    expect(html).toContain('対象：');
    expect(html).toContain('関連する資格');
    expect(html).toContain('href="/pass-rate/"');
    expect(html).not.toContain('undefined');
  });

  it('marks parameterized discovery pages as noindex while retaining their canonical URL', () => {
    const directory = renderQualificationDirectory([], 'IT');
    const schedule = renderSchedulePage([], { year: '2026' });
    const comparison = renderComparePage(
      { qualifications: [itPassport], rows: [] },
      launchQualifications,
    );

    for (const html of [directory, schedule, comparison]) {
      expect(html).toContain('<meta name="robots" content="noindex,follow">');
      expect(html).not.toContain('application/ld+json');
    }
    expect(directory).toContain('<link rel="canonical" href="/shikaku/">');
    expect(schedule).toContain('<link rel="canonical" href="/schedule/">');
    expect(comparison).toContain('<link rel="canonical" href="/compare/">');
  });

  it('uses the configured public origin for canonical URLs', () => {
    const previousOrigin = process.env.SITE_ORIGIN;
    process.env.SITE_ORIGIN = 'https://shikakucheck.com/';
    try {
      const html = renderGuideIndex([]);
      expect(html).toContain(
        '<link rel="canonical" href="https://shikakucheck.com/guide/">',
      );
    } finally {
      if (previousOrigin === undefined) delete process.env.SITE_ORIGIN;
      else process.env.SITE_ORIGIN = previousOrigin;
    }
  });

  it('emits Open Graph, structured data and optional verification tags', () => {
    const previousOrigin = process.env.SITE_ORIGIN;
    const previousVerification = process.env.GOOGLE_SITE_VERIFICATION;
    const previousAnalytics = process.env.GA_MEASUREMENT_ID;
    process.env.SITE_ORIGIN = 'https://shikakucheck.com';
    delete process.env.GOOGLE_SITE_VERIFICATION;
    delete process.env.GA_MEASUREMENT_ID;
    try {
      const html = renderGuideIndex([]);
      expect(html).toContain(
        '<meta property="og:title" content="資格試験ガイド｜情報の調べ方と申込みの確認手順｜シカクチェック">',
      );
      expect(html).toContain(
        '<meta property="og:site_name" content="シカクチェック">',
      );
      expect(html).toContain(
        '<meta property="og:url" content="https://shikakucheck.com/guide/">',
      );
      expect(html).toContain(
        '<meta name="twitter:card" content="summary_large_image">',
      );
      expect(html).toContain(
        '<meta property="og:image" content="https://shikakucheck.com/images/og-brand.png">',
      );
      expect(html).toContain('"@type":"WebPage"');
      expect(html).toContain('"@type":"BreadcrumbList"');
      expect(html).toContain('"name":"ホーム"');
      expect(html).toContain('"item":"https://shikakucheck.com/"');
      expect(html).not.toContain('google-site-verification');
      expect(html).not.toContain('googletagmanager');
      expect(html).not.toContain('data-cookie-banner');
      expect(html).not.toContain('data-cookie-settings');
      expect(renderHomePage()).toContain('"@type":"WebSite"');

      process.env.GOOGLE_SITE_VERIFICATION = 'verification_token_123456';
      process.env.GA_MEASUREMENT_ID = 'G-ABC12345';
      const enabled = renderGuideIndex([]);
      expect(enabled).toContain(
        '<meta name="google-site-verification" content="verification_token_123456">',
      );
      expect(enabled).toContain("var ID='G-ABC12345'");
      expect(enabled).toContain('https://www.googletagmanager.com/gtag/js?id=');
      expect(enabled).not.toContain(
        '<script async src="https://www.googletagmanager.com',
      );

      process.env.GA_MEASUREMENT_ID = 'G-"><script>alert(1)</script>';
      expect(renderGuideIndex([])).not.toContain('googletagmanager');
      expect(renderGuideIndex([])).not.toContain('data-cookie-banner');
    } finally {
      if (previousOrigin === undefined) delete process.env.SITE_ORIGIN;
      else process.env.SITE_ORIGIN = previousOrigin;
      if (previousVerification === undefined)
        delete process.env.GOOGLE_SITE_VERIFICATION;
      else process.env.GOOGLE_SITE_VERIFICATION = previousVerification;
      if (previousAnalytics === undefined) delete process.env.GA_MEASUREMENT_ID;
      else process.env.GA_MEASUREMENT_ID = previousAnalytics;
    }
  });

  it('gates GA4 behind cookie consent and documents external transmission', () => {
    const previousAnalytics = process.env.GA_MEASUREMENT_ID;
    process.env.GA_MEASUREMENT_ID = 'G-ABC12345';
    try {
      const html = renderHomePage();
      expect(html).toContain('data-cookie-banner');
      expect(html).toContain('data-cookie-accept');
      expect(html).toContain('data-cookie-decline');
      expect(html).toContain('data-cookie-settings');
      expect(html).toContain('sqc-analytics-consent');
      expect(html).toContain('同意しない');
      expect(html).toContain('cookie-banner__text--compact');
      expect(html).toContain('Cookie等を用いて閲覧情報をGoogleへ送信します');
      expect(html).not.toContain(
        '<script async src="https://www.googletagmanager.com',
      );

      const privacy = editorialAboutPage('privacy');
      expect(privacy).toBeDefined();
      const privacyHtml = renderEditorialPage(
        privacy!,
        'about',
        '/about/privacy/',
      );
      expect(privacyHtml).toContain('Cookie等による外部送信について');
      expect(privacyHtml).toContain('送信先：Google LLC');
      expect(privacyHtml).toContain('https://policies.google.com/privacy');
      expect(privacyHtml).toContain('https://tools.google.com/dlpage/gaoptout');
      expect(privacyHtml).toContain('同意の撤回（オプトアウト）');
      expect(privacyHtml).toContain('Cookie設定');
    } finally {
      if (previousAnalytics === undefined) delete process.env.GA_MEASUREMENT_ID;
      else process.env.GA_MEASUREMENT_ID = previousAnalytics;
    }
  });

  it('keeps the third qualification identity available', () => {
    const gyoseishoshi = launchQualifications.find(
      (item) => item.slug === 'gyoseishoshi',
    )!;
    expect(gyoseishoshi.officialNameJa).toBe('\u884c\u653f\u66f8\u58eb');
    expect(gyoseishoshi.field).toBe('law');
  });
});

describe('bookkeeping history statistics tables', () => {
  const bookkeeping = launchQualifications.find(
    (item) => item.slug === 'bookkeeping',
  )!;
  const statistics = {
    qualificationSlug: 'bookkeeping' as const,
    providerId: null,
    examComponent: null,
    paymentMethod: null,
    status: 'approved' as const,
    riskLevel: 'low' as const,
    sourceId: 'source:bookkeeping:statistics',
    sourceSnapshotId: 'snapshot:bookkeeping:statistics',
    synthetic: false,
    verifiedAt: '2026-10-13T00:00:00.000Z',
    officialVerifiedAt: '2026-10-13T00:00:00.000Z',
  };
  const unifiedCells = (
    examYear: number,
    examSession: string,
    values: [string, string, string, string],
  ) =>
    ['applicants', 'examinees', 'passed', 'pass_rate'].map(
      (factKey, index) => ({
        ...statistics,
        examLevelId: 'bookkeeping:1',
        deliveryMode: 'unified',
        examSession,
        examYear,
        factKey,
        valueType: 'text' as const,
        normalizedValue: values[index],
        displayValue: `${values[index]} ${factKey}（${examSession}（${examYear}.6.14））`,
      }),
    );
  const view = {
    qualification: bookkeeping,
    status: 'verified' as const,
    officialVerifiedAt: '2026-10-13T00:00:00.000Z',
    facts: [
      ...unifiedCells(2026, '173', [
        '11,959名',
        '10,195名',
        '3,864名',
        '37.9%',
      ]),
      ...unifiedCells(2025, '172', [
        '12,446名',
        '10,470名',
        '3,215名',
        '30.7%',
      ]),
      {
        ...statistics,
        examLevelId: 'bookkeeping:2',
        deliveryMode: 'network',
        examSession: null,
        examYear: 2026,
        factKey: 'passed',
        valueType: 'text' as const,
        normalizedValue: '1,234名',
        displayValue: '1,234名 合格者数（2026年4月～2026年6月）',
      },
      {
        ...statistics,
        examLevelId: 'bookkeeping:2',
        deliveryMode: 'network',
        examSession: null,
        examYear: 2026,
        factKey: 'pass_rate',
        valueType: 'text' as const,
        normalizedValue: '31.9%',
        displayValue: '31.9% 合格率（2026年4月～2026年6月）',
      },
      {
        ...statistics,
        examLevelId: 'bookkeeping:1',
        deliveryMode: 'unified',
        examSession: null,
        examYear: 2026,
        factKey: 'statistics_methodology',
        valueType: 'text' as const,
        normalizedValue: '回ごとの公表値',
        displayValue: '回ごとの公表値',
      },
      {
        ...statistics,
        examLevelId: 'bookkeeping:1',
        deliveryMode: 'unified',
        examSession: null,
        examYear: 2026,
        factKey: 'passing_standard',
        valueType: 'text' as const,
        normalizedValue: '70点以上',
        displayValue: '70点以上',
      },
      {
        ...statistics,
        examLevelId: 'bookkeeping:1',
        deliveryMode: 'unified',
        examSession: null,
        examYear: 2026,
        factKey: 'fee',
        valueType: 'text' as const,
        normalizedValue: '4,800円',
        displayValue: '4,800円',
      },
    ],
  };

  it('carries every past year in the table and excludes past years from cards', () => {
    const html = renderQualificationSectionPage(view, 'pass-rate');
    expect(html).toContain('1級・統一試験');
    expect(html).toContain('2級・ネット試験');
    expect(html).toContain('<td>173回</td>');
    expect(html).toContain('<td>2026年4月～2026年6月</td>');
    expect(html).toContain(
      '<tr class="history-row--current" aria-current="true"><th scope="row">2026年</th>',
    );
    expect(html).toContain('<span>11,959名</span>');
    expect(html).toContain(
      '<div class="history-value"><span>11,959名</span><details>',
    );
    expect(html).not.toContain('<td>11,959名 applicants');
    expect(html).toContain('<td class="history-cell--empty">—</td>');
    expect(html).toContain('<th scope="col">受験者数</th>');
    expect(html).toContain('集計口径：回ごとの公表値');
    expect(html).toContain('>2025年</th>');
    expect(
      (html.match(/class="compare-table history-table"/g) ?? []).length,
    ).toBe(2);
    expect((html.match(/<article class="card fact"/g) ?? []).length).toBe(7);
  });

  it('points the year navigation at the statistics table of that year', () => {
    const html = renderQualificationSectionPage(view, 'pass-rate');
    expect(html).toContain('/shikaku/bookkeeping/pass-rate/?year=2025');
    expect(html).not.toContain('/shikaku/bookkeeping/2025/');

    const previous = renderQualificationSectionPage(view, 'pass-rate', 2025);
    expect(previous).toContain(
      '<tr class="history-row--current" aria-current="true"><th scope="row">2025年</th>',
    );
    expect(previous).toContain(
      'href="/shikaku/bookkeeping/pass-rate/?year=2025" aria-current="page"',
    );
    expect((previous.match(/<article class="card fact"/g) ?? []).length).toBe(
      4,
    );
    expect(previous).not.toContain('data-fact-key="passing_standard"');
    expect(previous).toContain('data-fact-key="applicants"');
    expect(previous).toContain('2025年度・');
    expect(previous).not.toContain('2026年度・');
  });

  it('marks the year-filtered pass-rate page noindex but keeps the base page indexable', () => {
    const filtered = renderQualificationSectionPage(view, 'pass-rate', 2025);
    expect(filtered).toContain('<meta name="robots" content="noindex,follow">');
    expect(filtered).toContain(
      '<link rel="canonical" href="/shikaku/bookkeeping/pass-rate/">',
    );

    const base = renderQualificationSectionPage(view, 'pass-rate');
    expect(base).not.toContain('<meta name="robots"');
    expect(base).toContain(
      '<link rel="canonical" href="/shikaku/bookkeeping/pass-rate/">',
    );

    const annual = renderQualificationSectionPage(view, 'annual', 2025);
    expect(annual).toContain('<meta name="robots" content="noindex,follow">');
    expect(annual).toContain(
      '<link rel="canonical" href="/shikaku/bookkeeping/">',
    );
  });

  it('keeps methodology out of the card list and links it from the overview', () => {
    const overview = renderQualificationSectionPage(view, 'overview');
    expect(overview).toContain('/shikaku/bookkeeping/pass-rate/');
    expect(overview).toContain('4,800円');
    expect(overview).toContain('11,959名');
    expect(overview).not.toContain('data-fact-key="statistics_methodology"');
    expect((overview.match(/<article class="card fact"/g) ?? []).length).toBe(
      8,
    );
    expect(overview).not.toContain('30.7%');
  });

  it('summarises key facts and groups the overview by task', () => {
    const overview = renderQualificationSectionPage(view, 'overview');
    expect(overview).toContain('要点サマリー');
    expect(overview).toContain('>受験料<');
    expect(overview).toContain('>合格率<');
    expect(overview).toContain('4,800円');
    for (const heading of ['試験内容', '費用', '統計']) {
      expect(overview).toContain(`>${heading}</h2>`);
    }
    expect((overview.match(/<article class="card fact"/g) ?? []).length).toBe(
      8,
    );
  });

  it('lifts upcoming dates into the summary and formats long values', () => {
    const facts = [
      {
        factKey: 'application_deadline',
        valueType: 'datetime' as const,
        normalizedValue: '2999-03-01T10:00:00+09:00',
        displayValue: '2999年3月1日(日)10:00',
      },
      {
        factKey: 'exam_date',
        valueType: 'datetime' as const,
        normalizedValue: '2999-04-01T09:30:00+09:00',
        displayValue: '2999年4月1日(木)9:30',
      },
      {
        factKey: 'eligibility',
        valueType: 'text' as const,
        normalizedValue: '誰でも受験可能',
        displayValue:
          'どなたでも受験できます。ただし、申込み時に本人確認書類の提示が必要です。',
      },
      {
        factKey: 'fee',
        valueType: 'money' as const,
        normalizedValue: '8200',
        displayValue: '8200',
      },
      {
        factKey: 'fee',
        valueType: 'money' as const,
        normalizedValue: '8200',
        displayValue: '8200',
      },
    ].map((fact) => ({
      qualificationSlug: 'it-passport' as const,
      examLevelId: null,
      examYear: 2026,
      status: 'approved' as const,
      riskLevel: 'medium' as const,
      sourceId: 'source:it-passport:jitec-home',
      sourceSnapshotId: 'snapshot:official',
      synthetic: false,
      verifiedAt: '2026-10-13T00:00:00.000Z',
      ...fact,
    }));
    const html = renderQualificationSectionPage(
      {
        qualification: itPassport,
        status: 'verified',
        officialVerifiedAt: '2026-10-13T00:00:00.000Z',
        facts,
      },
      'overview',
    );
    expect(html).toContain('>試験日<');
    expect(html).toContain('2999年4月1日');
    expect(html).toContain('>申込締切<');
    expect(html).toContain('2999年3月1日');
    expect(html).toContain('fact-value--long');
    expect(html).toContain('>受験資格</h2>');
    expect((html.match(/data-fact-key="fee"/g) ?? []).length).toBe(1);
  });

  it('adds calendar downloads to key dates and pins the official site CTA', () => {
    const facts = [
      {
        factKey: 'application_deadline',
        valueType: 'datetime' as const,
        normalizedValue: '2999-03-01T10:00:00+09:00',
        displayValue: '2999年3月1日(日)10:00',
      },
      {
        factKey: 'exam_date',
        valueType: 'datetime' as const,
        normalizedValue: '2999-04-01T09:30:00+09:00',
        displayValue: '2999年4月1日(木)9:30',
      },
    ].map((fact) => ({
      qualificationSlug: 'it-passport' as const,
      examLevelId: null,
      examYear: 2026,
      status: 'approved' as const,
      riskLevel: 'medium' as const,
      sourceId: 'source:it-passport:jitec-home',
      sourceSnapshotId: 'snapshot:official',
      synthetic: false,
      verifiedAt: '2026-10-13T00:00:00.000Z',
      ...fact,
    }));
    const html = renderQualificationSectionPage(
      {
        qualification: itPassport,
        status: 'verified',
        officialVerifiedAt: '2026-10-13T00:00:00.000Z',
        facts,
      },
      'overview',
    );
    expect((html.match(/class="detail-kpi__ics"/g) ?? []).length).toBe(2);
    expect(html).toContain('カレンダーに追加');
    expect(html).toMatch(/href="\/ics\/it-passport\/2026\/[^"]+\.ics"/);
    expect(html).toContain('class="sidebar-panel sidebar-panel--cta"');
    expect(html).toContain('https://www.ipa.go.jp/shiken/');
    expect(html).toContain('公式サイトで確認');
    expect(html).toContain("addEventListener('beforeprint'");
  });

  it('links a statistics update to the year table instead of the schedule page', () => {
    const html = renderUpdatesPage([
      {
        id: 'change:bookkeeping:pass-rate:172',
        eventType: 'statistics_update',
        eventLabel: '統計データの変更',
        qualification: bookkeeping,
        factKey: 'pass_rate',
        factLabel: '合格率',
        examYear: 2025,
        previousValue: null,
        newValue: '30.7% 合格率',
        affectedPages: ['qualification:bookkeeping'],
        createdAt: '2026-10-13T00:00:00.000Z',
        verifiedAt: '2026-10-13T00:00:00.000Z',
      },
    ]);
    expect(html).toContain('/shikaku/bookkeeping/pass-rate/?year=2025');
    expect(html).not.toContain('/shikaku/bookkeeping/2025/');
  });
});

describe('section content gating and discovery', () => {
  const fact = (factKey: string, examYear: number, displayValue: string) => ({
    qualificationSlug: 'it-passport' as const,
    examLevelId: null,
    examYear,
    factKey,
    valueType: 'text' as const,
    normalizedValue: displayValue,
    displayValue,
    status: 'approved' as const,
    riskLevel: 'medium' as const,
    sourceId: 'source:it-passport:jitec-home',
    sourceSnapshotId: 'snapshot:official',
    synthetic: false,
    verifiedAt: '2026-08-11T00:00:00.000Z',
  });
  const view = (facts: ReturnType<typeof fact>[]) => ({
    qualification: itPassport,
    status: 'verified' as const,
    officialVerifiedAt: '2026-08-11T00:00:00.000Z',
    facts,
  });

  it('detects sections without approved facts', () => {
    const examOnly = view([fact('exam_method', 2026, 'CBT方式')]);
    expect(qualificationSectionHasContent(examOnly, 'exam-content')).toBe(true);
    expect(qualificationSectionHasContent(examOnly, 'application')).toBe(false);
    expect(qualificationSectionHasContent(examOnly, 'pass-rate')).toBe(false);
    expect(qualificationSectionHasContent(examOnly, 'annual', 2026)).toBe(
      false,
    );
    expect(qualificationSitemapContent(examOnly)).toEqual({
      sections: ['overview', 'exam-content'],
      annualYears: [],
    });
  });

  it('counts pass-rate history and annual schedule facts as content', () => {
    const withHistory = view([
      fact('pass_rate', 2025, '30.7%'),
      fact('exam_date', 2026, '2026年10月18日'),
    ]);
    expect(qualificationSectionHasContent(withHistory, 'pass-rate')).toBe(true);
    expect(qualificationSitemapContent(withHistory)).toEqual({
      sections: ['overview', 'pass-rate'],
      annualYears: [2026],
    });

    const annual = renderQualificationSectionPage(withHistory, 'annual', 2026);
    expect(annual).toContain(
      '<title>ITパスポートの2026年試験日程｜申込・試験日・合格発表｜シカクチェック</title>',
    );
    expect(annual).toContain('/shikaku/it-passport/2026/');
    expect(annual).not.toContain('/shikaku/it-passport/2025/');
    expect(annual).not.toContain('<meta name="robots"');
  });

  it('keeps only the latest five annual pages indexable (SC-02)', () => {
    const years = [2011, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026];
    const windowView = view(
      years.map((year) => fact('exam_date', year, `${year}年10月18日`)),
    );

    // The sitemap advertises the current and four preceding years only.
    expect(qualificationSitemapContent(windowView).annualYears).toEqual([
      2026, 2025, 2024, 2023, 2022,
    ]);

    const indexable = renderQualificationSectionPage(
      windowView,
      'annual',
      2022,
    );
    expect(indexable).not.toContain('<meta name="robots"');

    const thin = renderQualificationSectionPage(windowView, 'annual', 2021);
    expect(thin).toContain('<meta name="robots" content="noindex,follow">');
    // The page is still reachable and still points readers at the current year.
    expect(thin).toContain('/shikaku/it-passport/2026/');

    const oldest = renderQualificationSectionPage(windowView, 'annual', 2011);
    expect(oldest).toContain('<meta name="robots" content="noindex,follow">');
  });

  it('anchors the window on annual pages, not on every fact year (SC-02)', () => {
    // A 2027 fee fact must not push 2022 out of the indexable window: the
    // window is about how many annual pages are thin, not about the newest
    // year any fact happens to mention.
    const windowView = view([
      ...[2022, 2023, 2024, 2025, 2026].map((year) =>
        fact('exam_date', year, `${year}年10月18日`),
      ),
      fact('fee', 2027, '7,500円'),
    ]);
    expect(qualificationSitemapContent(windowView).annualYears).toEqual([
      2026, 2025, 2024, 2023, 2022,
    ]);
    const oldestIndexable = renderQualificationSectionPage(
      windowView,
      'annual',
      2022,
    );
    expect(oldestIndexable).not.toContain('<meta name="robots"');
  });

  it('dates sitemap paths from the newest approved fact on each page (P0-2)', () => {
    const datedView = view([
      {
        ...fact('exam_date', 2026, '2026年10月18日'),
        verifiedAt: '2026-09-01T00:00:00.000Z',
      },
      {
        ...fact('fee', 2027, '7,500円'),
        verifiedAt: '2026-10-05T00:00:00.000Z',
      },
      {
        ...fact('pass_rate', 2025, '30.7%'),
        verifiedAt: '2026-08-01T00:00:00.000Z',
      },
    ]);
    const lastmod = qualificationSitemapLastmod(datedView);
    // Overview and application both contain the newest approved fact (2027 fee).
    expect(lastmod['/shikaku/it-passport/']).toBe('2026-10-05');
    expect(lastmod['/shikaku/it-passport/application/']).toBe('2026-10-05');
    // The annual page only counts facts of its own year.
    expect(lastmod['/shikaku/it-passport/2026/']).toBe('2026-09-01');
    expect(lastmod['/shikaku/it-passport/pass-rate/']).toBe('2026-08-01');
    // A section with no facts keeps no timestamp at all.
    expect(lastmod['/shikaku/it-passport/exam-content/']).toBeUndefined();
  });

  it('leaves the whole window unindexed when every annual page is stale (SC-02)', () => {
    // Only 2019 facts: the anchor year keeps the window at "current + 4", so
    // the single annual page is treated as thin instead of being resurrected.
    const staleView = view([fact('exam_date', 2019, '2019年10月20日')]);
    expect(qualificationSitemapContent(staleView).annualYears).toEqual([]);
    const stale = renderQualificationSectionPage(staleView, 'annual', 2019);
    expect(stale).toContain('<meta name="robots" content="noindex,follow">');
  });

  it('gives every section a distinct title and description', () => {
    const html = (
      ['overview', 'application', 'exam-content', 'pass-rate'] as const
    ).map((section) =>
      renderQualificationSectionPage(
        view([fact('exam_method', 2026, 'CBT方式')]),
        section,
      ),
    );
    const titles = html.map(
      (document) => document.match(/<title>([^<]+)<\/title>/)?.[1],
    );
    const descriptions = html.map(
      (document) =>
        document.match(/<meta name="description" content="([^"]+)">/)?.[1],
    );
    expect(new Set(titles).size).toBe(4);
    expect(new Set(descriptions).size).toBe(4);
  });

  it('links the guide, pass-rate and policy pages from the global chrome', () => {
    const html = renderGuideIndex([]);
    expect(html).toContain('href="/guide/" aria-current="page">ガイド</a>');
    for (const href of [
      '/guide/',
      '/pass-rate/',
      '/about/operator/',
      '/about/sources/',
      '/about/editorial-policy/',
      '/about/ai-policy/',
      '/about/privacy/',
      '/about/terms/',
      '/about/advertising-policy/',
      '/about/contact/',
      '/about/corrections/',
    ])
      expect(html).toContain(`href="${href}"`);
    expect(html).not.toContain(`href="mailto:${contactEmail}"`);
    expect(html).not.toContain('class="is-disabled"');
  });

  it('renders the corrections page with a working issue link', () => {
    expect(editorialAboutPage('sources')).toBeDefined();
    expect(editorialAboutPage('editorial-policy')).toBeDefined();
    const page = editorialAboutPage('corrections');
    expect(page).toBeDefined();
    const html = renderEditorialPage(page!, 'about', '/about/corrections/');
    expect(html).toContain(
      '<title>訂正のご連絡｜資格試験の調べ方と確認手順｜シカクチェック</title>',
    );
    expect(html).toContain(`href="${correctionsIssueUrl}"`);
    expect(html).toContain(`href="mailto:${contactEmail}"`);
    expect(html).toContain('<link rel="canonical" href="/about/corrections/">');
    expect(html).not.toContain('<meta name="robots"');
  });

  it('publishes the editing roles and the correction record (SC-09)', () => {
    const policy = renderEditorialPage(
      editorialAboutPage('editorial-policy')!,
      'about',
      '/about/editorial-policy/',
    );
    // Accountability is described by process, without naming a private person.
    for (const phrase of [
      '確認と承認の役割',
      '出典登録',
      '事実の確認',
      '承認と公開',
      '訂正の確認',
      '確認の頻度と更新の記録',
      '運営者の承認のもとで必要に応じて再取得',
      '掲載している事実ごとに公式確認日（未確認の場合はその状態）',
      '同一の担当者が複数工程を兼ねる場合があります',
      '運営者情報の開示方針に準じます',
    ]) {
      expect(policy).toContain(phrase);
    }
    // The page must not leak a phone number even though it describes contact.
    expect(policy).not.toMatch(/\d{2,4}-\d{2,4}-\d{4}/);

    const corrections = renderEditorialPage(
      editorialAboutPage('corrections')!,
      'about',
      '/about/corrections/',
    );
    for (const phrase of [
      '受付：メールまたは GitHub Issue で受け取る',
      '照合：対象ページの事実と、保存済みの公式ソースを突き合わせる',
      '訂正の記録',
      '変更前の値をたどれます',
    ]) {
      expect(corrections).toContain(phrase);
    }
  });

  it('links the editing and correction policy from the source module', () => {
    const overview = renderQualificationSectionPage(
      view([fact('exam_method', 2026, 'CBT方式')]),
      'overview',
    );
    // The footer links both policies site-wide, so counting alone proves nothing;
    // scope the assertion to the inline source module itself.
    const module = sourceModuleHtml(overview);
    expect(module).toContain('id="official-sources"');
    expect(module).toContain('href="/about/editorial-policy/"');
    expect(module).toContain('href="/about/corrections/"');

    // Annual pages use the slim source module, so the policies stay reachable
    // through the site footer rather than an inline link.
    const annual = renderQualificationSectionPage(
      view([fact('exam_date', 2026, '2026年10月18日')]),
      'annual',
      2026,
    );
    const slim = sourceModuleHtml(annual);
    expect(slim).toContain('id="official-sources"');
    expect(slim).not.toContain('href="/about/editorial-policy/"');
    expect(slim).not.toContain('href="/about/corrections/"');
    expect(annual).toContain('href="/about/editorial-policy/"');
  });

  it('publishes the legal and trust pages with unique titles', () => {
    const legalSlugs = [
      'operator',
      'privacy',
      'terms',
      'advertising-policy',
      'ai-policy',
      'contact',
    ];
    const titles = legalSlugs.map((slug) => {
      expect(editorialAboutSlugs).toContain(slug);
      const page = editorialAboutPage(slug);
      expect(page).toBeDefined();
      const html = renderEditorialPage(page!, 'about', `/about/${slug}/`);
      expect(html).toContain(`<link rel="canonical" href="/about/${slug}/">`);
      expect(html).not.toContain('<meta name="robots"');
      return page!.title;
    });
    expect(new Set(titles).size).toBe(legalSlugs.length);
    expect(
      renderEditorialPage(
        editorialAboutPage('contact')!,
        'about',
        '/about/contact/',
      ),
    ).toContain(`href="${correctionsIssueUrl}"`);
    expect(
      renderEditorialPage(
        editorialAboutPage('contact')!,
        'about',
        '/about/contact/',
      ),
    ).toContain(`href="mailto:${contactEmail}"`);
  });

  it('exposes the business contact mailbox on contact-facing legal pages', () => {
    for (const slug of ['contact', 'corrections', 'operator', 'privacy']) {
      const html = renderEditorialPage(
        editorialAboutPage(slug)!,
        'about',
        `/about/${slug}/`,
      );
      expect(html).toContain(`href="mailto:${contactEmail}"`);
      expect(html).toContain(contactEmail);
    }
  });

  it('keeps the mailbox out of the global footer on every page', () => {
    const pages = [
      renderGuideIndex([]),
      renderEditorialPage(
        editorialAboutPage('contact')!,
        'about',
        '/about/contact/',
      ),
    ];
    for (const html of pages) {
      const footer = html.slice(html.indexOf('<footer'));
      expect(footer).not.toContain(contactEmail);
      expect(footer).toContain('href="/about/contact/"');
    }
  });

  it('renders the pass-rate index as a sortable comparison table', () => {
    const html = renderPassRateIndex([
      {
        qualification: itPassport,
        view: view([
          fact('pass_rate', 2025, '30.7%'),
          fact('examinees', 2025, '100,000人'),
          fact('passed', 2025, '30,700人'),
        ]),
      },
    ]);
    expect(html).toContain('<table class="pass-rate-table">');
    expect(html).toContain('data-label="年度">2025');
    expect(html).toContain('data-label="受験者数">100,000人');
    expect(html).toContain('data-label="合格者数">30,700人');
    expect(html).toContain('data-label="合格率">30.7%');
    // G-18: rows must link the indexable section page, not the noindex
    // ?year= variant, so the table never funnels link equity into a URL the
    // site asks search engines to drop.
    expect(html).toContain('href="/shikaku/it-passport/pass-rate/"');
    expect(html).not.toContain('/shikaku/it-passport/pass-rate/?year=');
    expect(html).toContain('href="/pass-rate/?sort=pass_rate');
    expect(html).toContain('aria-sort="ascending"');
    expect(html).not.toContain('/shikaku/bookkeeping/pass-rate/');
    expect(renderPassRateIndex([])).toContain(
      '公開できる合格率データはまだありません',
    );
  });

  it('keeps the plain pass-rate index indexable and its sorted variants noindex', () => {
    const entries = [
      {
        qualification: itPassport,
        view: view([fact('pass_rate', 2025, '30.7%')]),
      },
    ];
    const plain = renderPassRateIndex(entries);
    expect(plain).not.toContain('<meta name="robots"');
    expect(plain).toContain('<link rel="canonical" href="/pass-rate/">');

    // G-02 / ADR 0002 §2: every ?sort=/?order= variant is a parameter
    // duplicate of the same table, so it is noindex,follow but keeps the
    // canonical pointing at the base page.
    const sorted = renderPassRateIndex(entries, {
      sort: 'pass_rate',
      order: 'desc',
      noindex: true,
    });
    expect(sorted).toContain('<meta name="robots" content="noindex,follow">');
    expect(sorted).toContain('<link rel="canonical" href="/pass-rate/">');
    // The noindex variant must not carry structured data either.
    expect(sorted).not.toContain('application/ld+json');
  });

  it('whitelists the pass-rate sort parameters and marks any variant noindex', () => {
    expect(parsePassRateIndexQuery(new URLSearchParams(''))).toEqual({
      sort: 'qualification',
      order: 'asc',
      noindex: false,
    });
    expect(
      parsePassRateIndexQuery(new URLSearchParams('sort=pass_rate&order=desc')),
    ).toEqual({ sort: 'pass_rate', order: 'desc', noindex: true });
    // An unknown sort key never reaches the renderer as-is.
    expect(
      parsePassRateIndexQuery(new URLSearchParams('sort=drop_table')),
    ).toEqual({ sort: 'qualification', order: 'asc', noindex: true });
    expect(
      parsePassRateIndexQuery(new URLSearchParams('order=sideways')),
    ).toEqual({ sort: 'qualification', order: 'asc', noindex: true });
    expect(parsePassRateIndexQuery(new URLSearchParams('sort=year'))).toEqual({
      sort: 'year',
      order: 'asc',
      noindex: true,
    });
  });

  it('sorts the pass-rate table by the requested column', () => {
    const takken = launchQualifications.find((item) => item.slug === 'takken')!;
    const html = renderPassRateIndex(
      [
        {
          qualification: itPassport,
          view: view([fact('pass_rate', 2024, '40.0%')]),
        },
        {
          qualification: takken,
          view: view([fact('pass_rate', 2025, '30.7%')]),
        },
      ],
      { sort: 'year', order: 'desc' },
    );
    expect(html).toContain('aria-sort="descending"');
    expect(html.indexOf('宅地建物取引士')).toBeLessThan(
      html.indexOf('ITパスポート'),
    );
  });
});

describe('home page data modules', () => {
  const examEvent = (
    id: string,
    dateValue: string,
    label: string,
    sequence: number,
  ) => ({
    id,
    type: 'exam_date' as const,
    label,
    qualification: itPassport,
    examYear: 2999,
    displayValue: dateValue,
    dateValue,
    startValue: null,
    factKey: 'exam_date',
    verifiedAt: '2026-01-01T00:00:00.000Z',
    sequence,
  });

  it('summarises two decision facts on home qualification cards', () => {
    const facts = [
      {
        factKey: 'exam_date',
        valueType: 'datetime' as const,
        normalizedValue: '2999-04-01T09:30:00+09:00',
        displayValue: '2999年4月1日(木)9:30',
      },
      {
        factKey: 'fee',
        valueType: 'money' as const,
        normalizedValue: '8200',
        displayValue: '8200円',
      },
      {
        factKey: 'pass_rate',
        valueType: 'decimal' as const,
        normalizedValue: '51.2',
        displayValue: '51.2%',
      },
    ].map((fact) => ({
      qualificationSlug: 'it-passport' as const,
      examLevelId: null,
      examYear: 2026,
      status: 'approved' as const,
      riskLevel: 'medium' as const,
      sourceId: 'source:it-passport:jitec-home',
      sourceSnapshotId: 'snapshot:official',
      synthetic: false,
      verifiedAt: '2026-10-13T00:00:00.000Z',
      ...fact,
    }));
    const html = renderHomePage([], [], { 'it-passport': facts });
    expect(html).toContain('<dt>次回試験日</dt><dd>2999年4月1日');
    expect(html).toContain('<dt>受験料</dt><dd>8,200円</dd>');
    expect(
      (html.match(/<dl class="home-qualification__facts">/g) ?? []).length,
    ).toBe(1);
    expect(html).not.toContain('<dt>合格率</dt>');
    expect(renderHomePage()).not.toContain('home-qualification__facts');
  });

  it('lists upcoming schedule entries in date order', () => {
    const html = renderHomePage([
      examEvent('event:later', '2999-04-01', '申込締切', 1),
      examEvent('event:past', '2000-01-01', '試験日', 1),
      examEvent('event:sooner', '2999-03-01', '試験日', 1),
    ]);
    expect(html).toContain('href="/shikaku/it-passport/2999/"');
    expect(html).toContain('2999年3月1日');
    expect(html).not.toContain('2000年1月1日');
    expect(html.indexOf('2999年3月1日')).toBeLessThan(
      html.indexOf('2999年4月1日'),
    );
    expect(html).toContain('あと');
    expect(html).not.toContain('公式確認済みの日程を一覧で確認');
  });

  it('lists recent updates and falls back to empty states', () => {
    const html = renderHomePage(
      [],
      [
        {
          id: 'update:1',
          eventType: 'schedule_change',
          eventLabel: '日程の変更',
          qualification: itPassport,
          factKey: 'exam_date',
          factLabel: '試験日',
          examYear: 2999,
          previousValue: '2999-03-01',
          newValue: '2999-03-02',
          affectedPages: ['/shikaku/it-passport/'],
          createdAt: '2026-10-01T00:00:00.000Z',
          verifiedAt: '2026-10-01T00:00:00.000Z',
        },
      ],
    );
    expect(html).toContain('日程の変更');
    expect(html).toContain('href="/updates/?qualification=it-passport"');
    expect(html).toContain('公式確認済みの日程を一覧で確認');

    const empty = renderHomePage();
    expect(empty).toContain('更新情報はまだありません');
    expect(empty).toContain('href="/schedule/"');
  });
});

describe('H1 non-official disclaimer and H2 display integration', () => {
  const takken = launchQualifications.find((item) => item.slug === 'takken')!;
  const baseFact = {
    qualificationSlug: 'takken' as const,
    examLevelId: null,
    examYear: 2026,
    status: 'approved' as const,
    riskLevel: 'high' as const,
    sourceId: 'source:takken:retio',
    sourceSnapshotId: 'snapshot:takken:official',
    synthetic: false,
    verifiedAt: '2026-10-13T00:00:00.000Z',
    officialVerifiedAt: '2026-10-13T00:00:00.000Z',
  };
  const view = (
    facts: Array<
      Pick<
        PublicFact,
        'factKey' | 'valueType' | 'normalizedValue' | 'displayValue'
      >
    >,
  ) => ({
    qualification: takken,
    status: 'verified' as const,
    officialVerifiedAt: '2026-10-13T00:00:00.000Z',
    facts: facts.map((fact) => ({ ...baseFact, ...fact }) as PublicFact),
  });

  it('shows the non-official notice on the home page and in the global footer', () => {
    expect(renderHomePage()).toContain(unofficialNotice);
    expect(renderGuideIndex([])).toContain(unofficialNotice);
  });

  it('clarifies that the verified badge is not official endorsement', () => {
    const html = renderQualificationSectionPage(view([]), 'overview');
    expect(html).toContain(verifiedBadgeClarification);
  });

  it('renders a recovered truncated date, a fee with unit, and a Japanese method label', () => {
    const facts = [
      {
        factKey: 'result_date',
        valueType: 'datetime' as const,
        normalizedValue: '2026-11-25T09:00:00+09:00',
        displayValue: '令和8年11月25日(水)9',
      },
      {
        factKey: 'fee',
        valueType: 'money' as const,
        normalizedValue: '8200',
        displayValue: '8200',
      },
      {
        factKey: 'exam_method',
        valueType: 'text' as const,
        normalizedValue: 'paper',
        displayValue: 'paper',
      },
    ];
    const annual = renderQualificationSectionPage(view(facts), 'annual', 2026);
    expect(annual).toContain('2026年11月25日');
    expect(annual).not.toContain('(水)9');

    const overview = renderQualificationSectionPage(view(facts), 'overview');
    expect(overview).toContain('8,200円');
    expect(overview).not.toContain('>8200<');

    const examContent = renderQualificationSectionPage(
      view(facts),
      'exam-content',
    );
    expect(examContent).toContain('紙筆方式');
  });
});

describe('B4 ended-schedule state and B5 home timeline dedup', () => {
  const bookkeeping = launchQualifications.find(
    (item) => item.slug === 'bookkeeping',
  )!;
  const fp = launchQualifications.find((item) => item.slug === 'fp')!;
  const takken = launchQualifications.find((item) => item.slug === 'takken')!;

  const calendarEvent = (
    overrides: Partial<PublicCalendarEvent> = {},
  ): PublicCalendarEvent => ({
    id: 'event:default',
    type: 'exam_date' as const,
    label: '試験日',
    qualification: bookkeeping,
    examYear: 2999,
    displayValue: '2999-11-15',
    dateValue: '2999-11-15',
    startValue: null,
    factKey: 'exam_dates',
    verifiedAt: '2026-01-01T00:00:00.000Z',
    sequence: 0,
    ...overrides,
  });

  it('collapses same-day same-type duplicates on the home timeline (B5)', () => {
    const html = renderHomePage([
      calendarEvent({
        id: 'bookkeeping:1',
        examLevelId: 'bookkeeping:1',
        sequence: 1,
      }),
      calendarEvent({
        id: 'bookkeeping:2',
        examLevelId: 'bookkeeping:2',
        sequence: 2,
      }),
      calendarEvent({
        id: 'bookkeeping:3',
        examLevelId: 'bookkeeping:3',
        sequence: 3,
      }),
      calendarEvent({
        id: 'fp:open',
        type: 'application_open',
        label: '申込開始',
        qualification: fp,
        dateValue: '2999-11-16',
        displayValue: '2999-11-16',
        factKey: 'application_open',
        sequence: 1,
      }),
    ]);
    expect(html.split('class="home-timeline__item"').length - 1).toBe(2);
    expect(html.split('2999年11月15日').length - 1).toBe(1);
    expect(html).toContain('2999年11月16日');
    expect(html).toContain('href="/shikaku/fp/2999/"');
  });

  it('keeps distinct event types on the same date (B5)', () => {
    const html = renderHomePage([
      calendarEvent({ id: 'exam', sequence: 1 }),
      calendarEvent({
        id: 'result',
        type: 'result_date',
        label: '合格発表',
        factKey: 'result_date',
        sequence: 2,
      }),
    ]);
    expect(html.split('class="home-timeline__item"').length - 1).toBe(2);
  });

  it('marks past schedule events as ended with guidance, keeps future ones clean (B4)', () => {
    const html = renderSchedulePage(
      [
        calendarEvent({
          id: 'takken:past',
          qualification: takken,
          examYear: 2000,
          dateValue: '2000-10-18',
          displayValue: '2000年10月18日',
          factKey: 'exam_date',
        }),
        calendarEvent({
          id: 'takken:future',
          qualification: takken,
          examYear: 2999,
          dateValue: '2999-10-18',
          displayValue: '2999年10月18日',
          factKey: 'exam_date',
        }),
      ],
      { range: 'all' },
    );
    expect(html.split('schedule-event--ended"').length - 1).toBe(1);
    expect(html).toContain('<span class="badge badge--info">');
    expect(html).toContain('終了');
    expect(html.split('この試験は終了しました').length - 1).toBe(1);
    expect(html).toContain(
      '合格発表日と次回日程は公式サイトでご確認ください。',
    );
  });

  it('uses type-specific guidance for past application deadlines (B4)', () => {
    const html = renderSchedulePage(
      [
        calendarEvent({
          id: 'takken:deadline',
          qualification: takken,
          type: 'application_deadline',
          label: '申込締切',
          examYear: 2000,
          dateValue: '2000-07-31',
          displayValue: '2000年7月31日',
          factKey: 'application_deadline',
        }),
      ],
      { range: 'all' },
    );
    expect(html).toContain(
      'この申込締切は過ぎました。次回の申込日程は公式サイトでご確認ください。',
    );
  });

  const baseFact = {
    qualificationSlug: 'takken' as const,
    examLevelId: null,
    examYear: 2026,
    status: 'approved' as const,
    riskLevel: 'high' as const,
    sourceId: 'source:takken:retio',
    sourceSnapshotId: 'snapshot:takken:official',
    synthetic: false,
    verifiedAt: '2026-10-13T00:00:00.000Z',
    officialVerifiedAt: '2026-10-13T00:00:00.000Z',
  };
  const detailView = (facts: Array<Record<string, unknown>>) => ({
    qualification: takken,
    status: 'verified' as const,
    officialVerifiedAt: '2026-10-13T00:00:00.000Z',
    facts: facts.map((fact) => ({ ...baseFact, ...fact }) as PublicFact),
  });

  it('marks fully-past date facts as ended on the detail page (B4)', () => {
    const html = renderQualificationSectionPage(
      detailView([
        {
          factKey: 'exam_date',
          valueType: 'date',
          normalizedValue: '2000-10-18',
          displayValue: '2000年10月18日',
        },
      ]),
      'overview',
    );
    expect(html).toContain('<span class="badge badge--info">');
    expect(html).toContain('終了');
    expect(html).toContain(
      'この日程は終了しています。最新の日程・情報は公式サイトでご確認ください。',
    );
  });

  it('does not mark future or partially-future date facts as ended (B4)', () => {
    const html = renderQualificationSectionPage(
      detailView([
        {
          factKey: 'exam_date',
          valueType: 'date',
          normalizedValue: '2999-10-18',
          displayValue: '2999年10月18日',
        },
        {
          factKey: 'exam_dates',
          valueType: 'date',
          normalizedValue: '2000-06-14,2999-11-15',
          displayValue: '2000-06-14、2999-11-15',
        },
        {
          factKey: 'exam_schedule',
          valueType: 'text',
          normalizedValue: 'venue_defined',
          displayValue: '各試験会場が設定する任意の日',
        },
      ]),
      'overview',
    );
    expect(html).not.toContain('この日程は終了しています');
    expect(html).not.toContain('<span class="badge badge--info">');
  });
});

describe('P0 trust fixes from the 2026-11-25 audit', () => {
  const takken = launchQualifications.find((item) => item.slug === 'takken')!;
  const itPassport = launchQualifications.find(
    (item) => item.slug === 'it-passport',
  )!;

  const pastOpenFact = {
    qualificationSlug: 'it-passport' as const,
    examLevelId: null,
    examYear: 2026,
    factKey: 'application_open_2026_may_sessions',
    valueType: 'datetime' as const,
    normalizedValue: '2026-03-24T21:30:00+09:00',
    displayValue: '2026年3月24日21:30以降',
    status: 'approved' as const,
    riskLevel: 'high' as const,
    sourceId: 'source:it-passport:jitec-application',
    sourceSnapshotId: 'snapshot:official',
    synthetic: false,
    verifiedAt: '2026-01-01T00:00:00.000Z',
    officialVerifiedAt: '2026-10-13T00:00:00.000Z',
    provenanceStatus: 'verified' as const,
    sourceUrl: 'https://www.ipa.go.jp/shiken/ubm/it-passport/application.html',
  };

  it('never marks a past CBT 申込開始 as ended on schedule or fact cards', () => {
    const event: PublicCalendarEvent = {
      id: 'it-passport:2026:application_open_2026_may_sessions::::',
      type: 'application_open',
      label: '申込開始',
      qualification: itPassport,
      examYear: 2026,
      displayValue: '2026年3月24日21:30以降',
      dateValue: '2026-03-24',
      startValue: '2026-03-24T21:30:00+09:00',
      factKey: 'application_open_2026_may_sessions',
      verifiedAt: '2026-10-13T00:00:00.000Z',
      sequence: 0,
    };
    const schedule = renderSchedulePage([event], { range: 'all' });
    expect(schedule).not.toContain('schedule-event--ended');
    expect(schedule).not.toContain('badge--info">終了');
    const card = renderQualificationSectionPage(
      {
        qualification: itPassport,
        status: 'verified',
        officialVerifiedAt: '2026-10-13T00:00:00.000Z',
        facts: [pastOpenFact],
      },
      'application',
      2026,
    );
    expect(card).not.toContain('<span class="badge badge--info">終了</span>');
    expect(card).not.toContain('この日程は終了しています');
  });

  it('labels past-only exam dates 前回試験日, not a past 次回試験日', () => {
    const pastExam = {
      ...pastOpenFact,
      qualificationSlug: 'takken' as const,
      factKey: 'exam_date',
      valueType: 'date' as const,
      normalizedValue: '2026-10-18',
      displayValue: '2026年10月18日',
      sourceId: 'source:takken:retio-exam',
    };
    const home = renderHomePage([], [], { takken: [pastExam] });
    expect(home).toContain('前回試験日');
    expect(home).not.toContain('次回試験日');
    expect(home).toContain('2026年10月18日');
  });

  it('schedule confirmation date uses provenance time, never the placeholder', () => {
    const base: PublicCalendarEvent = {
      id: 'takken:2026:exam_date::::',
      type: 'exam_date',
      label: '試験日',
      qualification: takken,
      examYear: 2026,
      displayValue: '2026年10月18日',
      dateValue: '2026-10-18',
      startValue: null,
      factKey: 'exam_date',
      verifiedAt: '',
      sequence: 0,
    };
    const missing = renderSchedulePage([base], { range: 'all' });
    expect(missing).toContain('確認記録未移行');
    expect(missing).not.toContain('2026年1月1日');
    const confirmed = renderSchedulePage(
      [{ ...base, verifiedAt: '2026-10-13T00:00:00.000Z' }],
      { range: 'all' },
    );
    expect(confirmed).toContain('公式情報確認（審査）: 2026年10月13日');
  });
});

describe('kashikin-shuninsha D1 page rendering', () => {
  const kashikin = launchQualifications.find(
    (qualification) => qualification.slug === 'kashikin-shuninsha',
  )!;
  const base = {
    qualificationSlug: 'kashikin-shuninsha' as const,
    examLevelId: null,
    providerId: null,
    examComponent: null,
    deliveryMode: null,
    paymentMethod: null,
    examSession: '第21回',
    examYear: 2026,
    status: 'approved' as const,
    riskLevel: 'high' as const,
    sourceId: 'source:kashikin-shuninsha:enforcement',
    sourceSnapshotId: 'snapshot:kashikin:official',
    synthetic: false,
    verifiedAt: '2026-11-28T00:00:00.000Z',
    provenanceStatus: 'verified' as const,
    sourceUrl: 'https://www.j-fsa.or.jp/chief/qualifying_exam/enforcement.php',
    officialVerifiedAt: '2026-11-28T00:00:00.000Z',
    sourceActive: true,
  };
  const fact = (factKey: string, displayValue: string, valueType = 'text') => ({
    ...base,
    factKey,
    valueType: valueType as 'text' | 'date' | 'datetime' | 'money' | 'integer',
    normalizedValue: displayValue,
    displayValue,
  });
  const currentFacts = () => [
    fact('application_open', '2026-07-01T00:00:00+09:00', 'datetime'),
    fact('application_deadline', '2026-09-10T17:00:00+09:00', 'datetime'),
    fact('payment_deadline', '2026-09-14T00:00:00+09:00', 'datetime'),
    fact('exam_date', '2026-11-15', 'date'),
    fact('result_date', '2027-01-12T09:00:00+09:00', 'datetime'),
    fact('eligibility', '学歴・年齢・性別・国籍等の制限なし'),
    fact('application_method', 'インターネット申込・郵送申込'),
    fact('fee', '8,500円', 'money'),
    fact('exam_method', '筆記試験（マークシート方式）'),
    fact('exam_subjects', '法及び関係法令・貸付け・保護・財務会計'),
    fact('exam_time', '120', 'integer'),
    fact('question_count', '50', 'integer'),
    fact('question_format', '4肢択一方式'),
    fact('venue_rule', '全国17試験地・22会場'),
  ];
  const view = (facts: PublicFact[]) => ({
    qualification: kashikin,
    status: 'verified' as const,
    facts,
    officialVerifiedAt: '2026-11-28T00:00:00.000Z',
  });

  it('renders the verified 21st schedule, fee, session and venue', () => {
    const annual = renderQualificationSectionPage(
      view(currentFacts()),
      'annual',
      2026,
    );
    expect(annual).toContain('2026年11月15日');
    expect(annual).toContain('第21回');
    expect(annual).toContain('試験地・会場');
    expect(annual).not.toContain('情報の再確認中');
    const application = renderQualificationSectionPage(
      view(currentFacts()),
      'application',
    );
    expect(application).toContain('8,500円');
  });

  it('does not invent an unpublished pass rate card', () => {
    const html = renderQualificationSectionPage(
      view(currentFacts()),
      'overview',
    );
    expect(html).not.toContain('data-fact-key="pass_rate"');
    expect(html).not.toContain('32.5%');
  });

  it('keeps same-year sessions as separate history rows', () => {
    const history = [
      ['第1回', '70.1'],
      ['第2回', '65.2'],
      ['第3回', '65.4'],
    ].flatMap(([session, rate]) =>
      ['applicants', 'examinees', 'passed', 'pass_rate'].map((factKey) => ({
        ...fact(factKey, factKey === 'pass_rate' ? `${rate}%` : '10,000人'),
        examSession: session,
        examYear: 2009,
      })),
    );
    const html = renderQualificationSectionPage(view(history), 'pass-rate');
    expect(html.match(/<th scope="row">2009年<\/th>/g)).toHaveLength(3);
    expect(html).toContain('第1回');
    expect(html).toContain('第2回');
    expect(html).toContain('第3回');
    expect(html).toContain('70.1%');
    expect(html).toContain('65.4%');
  });

  it('marks a retired source as under re-check while keeping the last value', () => {
    const html = renderQualificationSectionPage(
      {
        ...view(
          currentFacts().map((item) => ({ ...item, sourceActive: false })),
        ),
        status: 'partially_announced',
      },
      'overview',
    );
    expect(html).toContain('情報の再確認中');
    expect(html).toContain('最後に確認できた値');
    expect(html).toContain('公式ソースの状態: 停止・再確認中');
  });

  it('renders the unpublished 22nd year without copying the 21st dates', () => {
    const html = renderQualificationSectionPage(
      view(currentFacts()),
      'annual',
      2027,
    );
    expect(html).not.toContain('2026年11月15日');
  });
});

describe('SC-03 pass-rate metadata matches the data on the page', () => {
  // Nine launched qualifications are indexable without any numeric history
  // (gyoseishoshi, it-passport, fp, electrician-second, health-supervisor-first,
  // kikenbutsu-otsu-4, doboku-2, kenchiku-2, hoikushi). Their titles and
  // descriptions must not promise 合格率/申込者数/受験者数/合格者数.
  const withoutStats = {
    qualification: launchQualifications.find(
      (item) => item.slug === 'gyoseishoshi',
    )!,
    status: 'verified' as const,
    officialVerifiedAt: '2026-08-11T00:00:00.000Z',
    facts: [
      {
        qualificationSlug: 'gyoseishoshi',
        examLevelId: null,
        examYear: 2026,
        factKey: 'passing_standard',
        valueType: 'text',
        normalizedValue: '総得点の60%程度',
        displayValue: '総得点の60%程度',
        status: 'approved',
        riskLevel: 'medium',
        sourceId: 'source:gyoseishoshi:standard',
        sourceSnapshotId: 'snapshot:gyoseishoshi:standard',
        synthetic: false,
        verifiedAt: '2026-08-11T00:00:00.000Z',
      },
    ] satisfies PublicFact[],
  };

  it('states the criterion instead of promising statistics it does not have', () => {
    const html = renderQualificationSectionPage(withoutStats, 'pass-rate');
    expect(html).toContain(
      '<title>行政書士の合格基準｜公式確認済み｜シカクチェック</title>',
    );
    expect(html).not.toContain('合格率、申込者数、受験者数、合格者数');
    expect(html).not.toContain(
      '受験者数、合格者数、合格基準を年度と実施区分ごとに',
    );
    // Still a real page about a real criterion, so it stays indexable.
    expect(html).not.toContain('<meta name="robots" content="noindex,follow">');
  });

  it('drops the pass-rate promise from the overview as well', () => {
    const html = renderQualificationPage(withoutStats);
    expect(html).toContain(
      '<title>行政書士の試験情報｜日程・受験料｜シカクチェック</title>',
    );
    expect(html).not.toContain('試験内容、合格率を、公式確認済み情報で');
  });

  it('keeps the statistics wording for a qualification that has them', () => {
    const bookkeeping = {
      qualification: launchQualifications.find(
        (item) => item.slug === 'bookkeeping',
      )!,
      status: 'verified' as const,
      officialVerifiedAt: '2026-08-11T00:00:00.000Z',
      facts: [
        {
          qualificationSlug: 'bookkeeping',
          examLevelId: 'bookkeeping:1',
          examYear: 2025,
          factKey: 'pass_rate',
          valueType: 'text',
          normalizedValue: '10%',
          displayValue: '10.0%',
          status: 'approved',
          riskLevel: 'high',
          sourceId: 'source:bookkeeping:stats',
          sourceSnapshotId: 'snapshot:bookkeeping:stats',
          synthetic: false,
          verifiedAt: '2026-08-11T00:00:00.000Z',
        },
      ] satisfies PublicFact[],
    };
    const passRate = renderQualificationSectionPage(bookkeeping, 'pass-rate');
    expect(passRate).toContain(
      '<title>日商簿記の合格率・合格基準｜公式確認済み｜シカクチェック</title>',
    );
    expect(passRate).toContain('合格者数、合格基準を年度別に確認できます');
    const overview = renderQualificationPage(bookkeeping);
    expect(overview).toContain(
      '<title>日商簿記の試験情報｜日程・受験料・合格率｜シカクチェック</title>',
    );
  });
});
