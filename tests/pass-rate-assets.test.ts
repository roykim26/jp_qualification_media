import { describe, expect, it } from 'vitest';
import {
  PASS_RATE_CSV_COLUMNS,
  buildPassRateCsv,
} from '../packages/schema/src/pass-rate-assets.js';
import type { PublicFact } from '../packages/schema/src/index.js';
import { launchQualifications } from '../packages/schema/src/qualifications.js';
import {
  buildPassRateHistoryRows,
  type PublicQualificationView,
} from '../apps/web/src/render.js';

const takken = launchQualifications.find((item) => item.slug === 'takken')!;

function fact(
  factKey: string,
  examYear: number,
  displayValue: string,
  overrides: Partial<PublicFact> = {},
): PublicFact {
  return {
    qualificationSlug: 'takken',
    providerId: null,
    examLevelId: null,
    examComponent: null,
    deliveryMode: null,
    paymentMethod: null,
    examSession: null,
    examYear,
    factKey,
    valueType: 'text',
    normalizedValue: displayValue,
    displayValue,
    status: 'approved',
    riskLevel: 'low',
    sourceId: 'source:takken:retio-exam',
    sourceSnapshotId: 'snapshot:takken:2026',
    synthetic: false,
    verifiedAt: '2026-08-12T00:00:00.000Z',
    officialVerifiedAt: '2026-08-12T00:00:00.000Z',
    sourceUrl: 'https://www.retio.or.jp/exam/',
    ...overrides,
  };
}

function view(facts: PublicFact[]): PublicQualificationView {
  return {
    qualification: takken,
    status: 'verified',
    facts,
    officialVerifiedAt: '2026-08-12T00:00:00.000Z',
    missingReasons: {},
  };
}

describe('pass-rate history rows (R2)', () => {
  it('flattens every year and keeps provenance plus the official methodology', () => {
    const rows = buildPassRateHistoryRows([
      {
        qualification: takken,
        view: view([
          fact('applicants', 2025, '300,000人'),
          fact('examinees', 2025, '250,000人'),
          fact('passed', 2025, '50,000人'),
          fact('pass_rate', 2025, '20.0%'),
          fact('pass_rate', 2024, '18.5%'),
          fact('statistics_methodology', 2025, '受験者数を分母とする'),
        ]),
      },
    ]);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      qualificationSlug: 'takken',
      examYear: 2025,
      applicants: '300,000人',
      examinees: '250,000人',
      passed: '50,000人',
      passRate: '20.0%',
      methodology: '受験者数を分母とする',
      sourceUrl: 'https://www.retio.or.jp/exam/',
      confirmedDate: '2026-08-12',
    });
    expect(rows[1].examYear).toBe(2024);
    expect(rows[1].applicants).toBeNull();
  });

  it('writes 未確認 instead of blanks and quotes commas', () => {
    const csv = buildPassRateCsv([
      {
        qualificationSlug: 'takken',
        qualificationName: '宅地建物取引士',
        dimension: '',
        examYear: 2025,
        examSession: '—',
        applicants: '300,000人',
        examinees: null,
        passed: null,
        passRate: null,
        methodology: null,
        sourceUrl: null,
        confirmedDate: null,
      },
    ]);
    expect(csv).toBe(
      '\uFEFF' +
        `${PASS_RATE_CSV_COLUMNS.join(',')}\r\n` +
        'takken,宅地建物取引士,,2025,—,"300,000人",未確認,未確認,未確認,未確認,未確認,未確認\r\n',
    );
  });
});
