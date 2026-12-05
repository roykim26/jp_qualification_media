import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { QualificationDirectoryItem } from '../apps/web/src/render.js';
import type { PublicFact } from '../packages/schema/src/index.js';
import { renderV2ShikakuDirectory } from '../apps/web/src/render-v2.js';

const fact = (
  qualificationSlug: string,
  examYear: number,
  factKey: string,
  displayValue: string,
  normalizedValue: Record<string, unknown>,
): PublicFact =>
  ({
    qualificationSlug,
    examYear,
    factKey,
    displayValue,
    normalizedValue,
    verifiedAt: '2026-12-04T00:00:00Z',
    status: 'approved',
  }) as unknown as PublicFact;

const items: QualificationDirectoryItem[] = [
  {
    slug: 'takken',
    officialNameJa: '宅地建物取引士',
    aliasesJa: ['宅建'],
    field: 'realestate',
    category: 'national',
    status: 'completed',
    facts: [
      fact('takken', 2026, 'exam_date', '2026年10月18日(日)', {
        date: '2026-10-18T13:00:00+09:00',
      }),
      fact('takken', 2026, 'application_deadline', '2026年7月31日(金)', {
        date: '2026-07-31T23:59:00+09:00',
      }),
      fact('takken', 2026, 'fee', '8,200円', { amount: 8200 }),
    ],
  },
  {
    slug: 'it-passport',
    officialNameJa: 'ITパスポート',
    aliasesJa: ['iパス'],
    field: 'it',
    category: 'national',
    status: 'active',
    facts: [
      fact('it-passport', 2026, 'exam_schedule', '随時（CBT）', {
        note: '随時',
      }),
      fact('it-passport', 2026, 'fee', '7,500円', { amount: 7500 }),
      fact('it-passport', 2025, 'pass_rate', '70.0%', { percent: 70 }),
    ],
  },
  {
    slug: 'fp',
    officialNameJa: 'FP技能検定',
    aliasesJa: ['FP'],
    field: 'finance',
    category: 'national',
    status: 'active',
    facts: [
      fact('fp', 2026, 'exam_period', '2027年4月1日〜4月30日', {
        start: '2027-04-01',
        end: '2027-04-30',
      }),
      fact('fp', 2026, 'application_deadline', '2027年3月31日(水)', {
        date: '2027-03-31T23:59:00+09:00',
      }),
      fact('fp', 2026, 'fee', '4,000円', {
        min: 4000,
        max: 28000,
      }),
      fact('fp', 2026, 'fee', '28,000円', {
        min: 4000,
        max: 28000,
      }),
    ],
  },
] as unknown as QualificationDirectoryItem[];

const html = renderV2ShikakuDirectory(
  items,
  '',
  'https://shikakucheck.com/shikaku/',
);
const out = resolve(
  'output/ui-prototype-2026-12/eval/shikaku-ssr-fixture.html',
);
writeFileSync(out, html, 'utf8');
console.log(out);
