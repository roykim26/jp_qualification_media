import { writeFileSync } from 'node:fs';
import {
  renderV2ComparePage,
  renderV2EditorialPage,
  renderV2HomePage,
  renderV2PassRatePage,
  renderV2QualificationPage,
  renderV2SchedulePage,
} from '../apps/web/src/render-v2.js';
import { buildPassRateRows } from '../apps/web/src/render.js';
import { buildQualificationComparison } from '../packages/schema/src/compare.js';
import type { QualificationDirectoryItem } from '../apps/web/src/render.js';
import type { PublicFact } from '../packages/schema/src/index.js';
import type { PublicCalendarEvent } from '../packages/schema/src/calendar.js';
import type { PublicUpdateEvent } from '../packages/schema/src/updates.js';
import {
  editorialComparisonPage,
  editorialGuidePage,
} from '../apps/web/src/editorial.js';

const fact = (
  slug: string,
  year: number,
  key: string,
  display: string,
  norm: Record<string, unknown> = {},
) =>
  ({
    qualificationSlug: slug,
    examYear: year,
    factKey: key,
    displayValue: display,
    normalizedValue: norm,
    verifiedAt: '2026-11-30T00:00:00Z',
    status: 'approved',
  }) as unknown as PublicFact;
const q = (
  slug: string,
  name: string,
  alias: string,
  field: string,
  category: string,
  status: QualificationDirectoryItem['status'],
  facts: PublicFact[],
): QualificationDirectoryItem =>
  ({
    slug,
    officialNameJa: name,
    aliasesJa: [alias],
    field,
    category,
    status,
    facts,
  }) as unknown as QualificationDirectoryItem;
const items = [
  q('takken', '宅地建物取引士', '宅建', 'realestate', 'national', 'completed', [
    fact('takken', 2026, 'exam_date', '2026年10月18日(日)', {
      date: '2026-10-18T13:00:00+09:00',
    }),
    fact('takken', 2026, 'application_deadline', '2026年7月31日(金)', {
      date: '2026-07-31T23:59:00+09:00',
    }),
    fact('takken', 2026, 'fee', '8,200円', { amount: 8200 }),
  ]),
  q('it-passport', 'ITパスポート', 'iパス', 'it', 'national', 'active', [
    fact('it-passport', 2026, 'exam_schedule', '随時（CBT）'),
    fact('it-passport', 2026, 'fee', '7,500円', { amount: 7500 }),
    fact('it-passport', 2025, 'pass_rate', '70.0%', { percent: 70 }),
  ]),
  q(
    'fundamental-it-engineer',
    '基本情報技術者',
    'FE',
    'it',
    'national',
    'active',
    [
      fact('fundamental-it-engineer', 2026, 'exam_schedule', '随時（CBT）'),
      fact('fundamental-it-engineer', 2026, 'fee', '7,500円', { amount: 7500 }),
      fact('fundamental-it-engineer', 2025, 'pass_rate', '38.3%', {
        percent: 38.3,
      }),
    ],
  ),
  q('bookkeeping', '日商簿記', '簿記', 'accounting', 'private', 'active', [
    fact('bookkeeping', 2026, 'exam_date', '2027年2月28日(日)', {
      date: '2027-02-28T09:00:00+09:00',
    }),
    fact('bookkeeping', 2026, 'application_deadline', '2026年12月24日', {
      date: '2026-12-24T23:59:00+09:00',
    }),
    fact('bookkeeping', 2026, 'fee', '3,300円', { amount: 3300 }),
    fact('bookkeeping', 2026, 'pass_rate', '21.2%', { percent: 21.2 }),
  ]),
  q('gyoseishoshi', '行政書士', '行政書士', 'law', 'national', 'active', [
    fact('gyoseishoshi', 2026, 'exam_date', '2026年11月8日(日)', {
      date: '2026-11-08T13:00:00+09:00',
    }),
    fact('gyoseishoshi', 2026, 'application_deadline', '2026年8月24日', {
      date: '2026-08-24T23:59:00+09:00',
    }),
    fact('gyoseishoshi', 2026, 'fee', '10,400円', { amount: 10400 }),
  ]),
  q(
    'kaigo-fukushishi',
    '介護福祉士',
    '介護福祉士',
    'care',
    'national',
    'active',
    [
      fact('kaigo-fukushishi', 2026, 'exam_date', '2027年1月31日(日)', {
        date: '2027-01-31T09:00:00+09:00',
      }),
      fact('kaigo-fukushishi', 2026, 'application_deadline', '2026年9月2日', {
        date: '2026-09-02T23:59:00+09:00',
      }),
      fact('kaigo-fukushishi', 2026, 'fee', '20,510円', { amount: 20510 }),
      fact('kaigo-fukushishi', 2026, 'pass_rate', '70.1%', { percent: 70.1 }),
    ],
  ),
];
const event = (
  slug: string,
  name: string,
  type: PublicCalendarEvent['type'],
  label: string,
  date: string,
  year: number,
): PublicCalendarEvent =>
  ({
    id: slug + date + type,
    type,
    label,
    qualification: { slug, officialNameJa: name },
    examYear: year,
    displayValue: date,
    dateValue: date,
    startValue: date,
    factKey: type,
    verifiedAt: '2026-11-30T00:00:00Z',
    sequence: 1,
  }) as unknown as PublicCalendarEvent;
const events = [
  event(
    'bookkeeping',
    '日商簿記',
    'application_deadline',
    '申込締切',
    '2026-12-24',
    2026,
  ),
  event(
    'fundamental-it-engineer',
    '基本情報技術者',
    'exam_date',
    '試験',
    '2027-01-24',
    2026,
  ),
  event(
    'kaigo-fukushishi',
    '介護福祉士',
    'exam_date',
    '試験',
    '2027-01-31',
    2026,
  ),
  event('bookkeeping', '日商簿記', 'exam_date', '試験', '2027-02-28', 2026),
  event('it-passport', 'ITパスポート', 'exam_date', '試験', '2026-12-12', 2026),
];
const updates = [
  [
    'bookkeeping',
    '日商簿記',
    '2026-11-30',
    '規程データ（第173回（2026.6.14）の合格率）',
  ],
  [
    'hoikushi',
    '保育士',
    '2026-11-30',
    '制度・方式（保育士試験の制度・方式情報）',
  ],
  ['takken', '宅地建物取引士', '2026-11-30', '日程（試験日の変更）'],
  [
    'kaigo-fukushishi',
    '介護福祉士',
    '2026-11-30',
    '合格発表（合格発表日の情報）',
  ],
  ['gyoseishoshi', '行政書士', '2026-11-30', '申込（申込期間の情報）'],
].map(
  ([slug, name, day, desc]) =>
    ({
      id: slug + day,
      eventType: 'fact',
      eventLabel: desc,
      qualification: { slug, officialNameJa: name },
      factKey: 'x',
      factLabel: desc,
      examYear: 2026,
      previousValue: null,
      newValue: '',
      affectedPages: [],
      createdAt: day + 'T00:00:00Z',
      verifiedAt: day + 'T00:00:00Z',
    }) as unknown as PublicUpdateEvent,
);
const facts: Record<string, PublicFact[]> = Object.fromEntries(
  items.map((i) => [i.slug, i.facts ?? []]),
);
const html = renderV2HomePage(events, updates, facts, items);
writeFileSync('var/home-fixture.html', html);
const sched = renderV2SchedulePage(events);
writeFileSync('var/schedule-fixture.html', sched);
const cmp = buildQualificationComparison(
  items,
  items.flatMap((i) => i.facts ?? []),
  ['takken', 'gyoseishoshi'],
);
const compare = renderV2ComparePage(cmp, items);
writeFileSync('var/compare-fixture.html', compare);
const rateEntries = items.map((q) => ({
  qualification: q,
  view: {
    qualification: q,
    status: q.status,
    facts: q.facts ?? [],
    officialVerifiedAt: null,
  },
}));
const rate = renderV2PassRatePage(buildPassRateRows(rateEntries));
writeFileSync('var/pass-rate-fixture.html', rate);
const view0 = {
  qualification: items[2]!,
  status: items[2]!.status,
  facts: items[2]!.facts ?? [],
  officialVerifiedAt: null,
};
const detail = renderV2QualificationPage(view0, 'overview');
writeFileSync('var/detail-fixture.html', detail);
const annual = renderV2QualificationPage(view0, 'annual', 2026);
writeFileSync('var/detail-annual-fixture.html', annual);
const cp = editorialComparisonPage('takken-vs-gyoseishoshi')!;
writeFileSync(
  'var/compare-pair-fixture.html',
  renderV2EditorialPage(cp, 'comparison', '/compare/takken-vs-gyoseishoshi/'),
);
const gd = editorialGuidePage('official-information-check')!;
writeFileSync(
  'var/guide-detail-fixture.html',
  renderV2EditorialPage(gd, 'guide', '/guide/official-information-check/'),
);
console.log(
  'home-fixture',
  html.length,
  'schedule-fixture',
  sched.length,
  'compare-fixture',
  compare.length,
  'rate',
  rate.length,
  'detail',
  detail.length,
  'annual',
  annual.length,
  'pair',
  1,
);
