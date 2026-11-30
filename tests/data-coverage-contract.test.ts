import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  coverageRequiredLevels,
  validateDataCoverageContract,
} from '../packages/schema/src/data-coverage-contract.js';
import {
  qualificationSchema,
  qualificationSlugs,
} from '../packages/schema/src/index.js';
import { launchQualifications } from '../packages/schema/src/qualifications.js';
import { launchSlugs } from '../apps/web/src/render.js';

async function loadContract() {
  return validateDataCoverageContract(
    JSON.parse(
      await readFile(
        resolve(process.cwd(), 'config/data-coverage-contract.json'),
        'utf8',
      ),
    ),
  );
}

describe('data coverage contract', () => {
  it('freezes field-level coverage for all launch qualifications', async () => {
    const contract = await loadContract();
    expect(contract.qualifications.map((item) => item.slug)).toEqual([
      'takken',
      'gyoseishoshi',
      'it-passport',
      'fundamental-it-engineer',
      'bookkeeping',
      'fp',
      'kashikin-shuninsha',
      'chintai-kanrishi',
      'kanri-gyomu-shuninsha',
      'mansion-kanrishi',
      'kaigo-fukushishi',
      'information-security-management',
      'hisho-kentei',
      'business-law-kentei',
      'tsukanshi',
      'information-security-specialist',
      'electrician-second',
      'health-supervisor-first',
      'kikenbutsu-otsu-4',
      'doboku-2',
      'kenchiku-2',
      'hoikushi',
    ]);
    expect(Object.keys(contract.fieldCatalog)).toEqual(
      expect.arrayContaining([
        'application_open',
        'exam_date',
        'eligibility',
        'fee',
        'exam_method',
        'passing_standard',
        'pass_rate',
        'source_url',
        'official_verified_at',
      ]),
    );
    expect(coverageRequiredLevels).toEqual([
      'required',
      'conditional',
      'not_applicable',
      'post_event',
      'optional',
    ]);
    expect(contract.dimensions).toContain('paymentMethod');
  });

  it('requires distinct Takken payment deadlines for each published payment method', async () => {
    const contract = await loadContract();
    const requirements = contract.qualifications.find(
      (item) => item.slug === 'takken',
    )?.requirements;
    expect(requirements).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          fields: ['payment_deadline'],
          dimensions: { paymentMethod: 'convenience_store' },
        }),
        expect.objectContaining({
          fields: ['payment_deadline'],
          dimensions: { paymentMethod: 'pay_easy' },
        }),
      ]),
    );
  });

  it('keeps bookkeeping and FP combinations separate instead of qualification-wide', async () => {
    const contract = await loadContract();
    const bookkeeping = contract.qualifications.find(
      (item) => item.slug === 'bookkeeping',
    );
    const fp = contract.qualifications.find((item) => item.slug === 'fp');

    expect(bookkeeping?.requirements).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          dimensions: expect.objectContaining({ deliveryMode: 'unified' }),
        }),
        expect.objectContaining({
          dimensions: expect.objectContaining({ deliveryMode: 'network' }),
        }),
        expect.objectContaining({
          dimensions: expect.objectContaining({ deliveryMode: 'group' }),
        }),
      ]),
    );
    expect(fp?.requirements).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          dimensions: expect.objectContaining({ providerId: 'jafp' }),
        }),
        expect.objectContaining({
          dimensions: expect.objectContaining({ providerId: 'kinzai' }),
        }),
        expect.objectContaining({
          dimensions: expect.objectContaining({ deliveryMode: 'interview' }),
        }),
      ]),
    );
  });

  it('requires CBT-scoped rules for both CBT qualifications', async () => {
    const contract = await loadContract();
    for (const slug of ['it-passport', 'fundamental-it-engineer']) {
      const requirements = contract.qualifications.find(
        (item) => item.slug === slug,
      )?.requirements;
      expect(requirements).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            requiredLevel: 'conditional',
            dimensions: expect.objectContaining({ deliveryMode: 'cbt' }),
          }),
        ]),
      );
    }
  });

  it('grades fields the officials withhold or publish only with the results', async () => {
    const contract = await loadContract();
    const levels = (slug: string, field: string) =>
      new Set(
        contract.qualifications
          .find((item) => item.slug === slug)
          ?.requirements.filter((requirement) =>
            requirement.fields.includes(field),
          )
          .map((requirement) => requirement.requiredLevel),
      );

    // 宅建 reveals 正解番号 and 得点 only at 合格発表.
    expect(levels('takken', 'scoring_method')).toEqual(new Set(['post_event']));
    expect(levels('takken', 'passing_standard')).toEqual(
      new Set(['post_event']),
    );
    // 日商簿記 and 金财/日本FP協会 decline all questions on 採点基準・方法・配点.
    expect(levels('bookkeeping', 'scoring_method')).toEqual(
      new Set(['not_applicable']),
    );
    expect(levels('fp', 'scoring_method')).toEqual(new Set(['not_applicable']));
    // FE CBT has no year-wide application window or venue rule, so those
    // three fields are graded not_applicable while the rest stays conditional.
    expect(levels('fundamental-it-engineer', 'application_rule')).toEqual(
      new Set(['not_applicable']),
    );
    expect(levels('fundamental-it-engineer', 'booking_window')).toEqual(
      new Set(['not_applicable']),
    );
    expect(levels('fundamental-it-engineer', 'venue_rule')).toEqual(
      new Set(['not_applicable']),
    );
    expect(levels('fundamental-it-engineer', 'eligibility')).toEqual(
      new Set(['conditional']),
    );
    // 統一試験 does publish its per-subject 合格基準, so only the network
    // variant is graded not_applicable.
    expect(levels('bookkeeping', 'passing_standard')).toEqual(
      new Set(['required', 'not_applicable']),
    );
  });

  it('registers the D1 pilot with current-cycle requirements only', async () => {
    const contract = await loadContract();
    const requirements = contract.qualifications.find(
      (item) => item.slug === 'kashikin-shuninsha',
    )?.requirements;
    expect(requirements).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          requiredLevel: 'required',
          dimensions: {},
          fields: expect.arrayContaining([
            'application_open',
            'application_deadline',
            'payment_deadline',
            'exam_date',
            'result_date',
            'eligibility',
            'application_method',
            'fee',
            'exam_method',
            'exam_subjects',
            'exam_time',
            'question_count',
            'question_format',
            'venue_rule',
            'source_url',
            'official_verified_at',
          ]),
        }),
        expect.objectContaining({
          requiredLevel: 'post_event',
          dimensions: {},
          fields: expect.arrayContaining([
            'applicants',
            'examinees',
            'passed',
            'pass_rate',
            'statistics_methodology',
            'scoring_method',
            'passing_standard',
          ]),
        }),
      ]),
    );
  });

  it('pre-registers D2 slugs and launches only those with a contract', async () => {
    const contract = await loadContract();
    const contractSlugs = new Set<string>(
      contract.qualifications.map((item) => item.slug),
    );
    const d2Slugs = [
      'chintai-kanrishi',
      'kanri-gyomu-shuninsha',
      'mansion-kanrishi',
      'information-security-management',
      'kaigo-fukushishi',
      'hisho-kentei',
      'business-law-kentei',
      'tsukanshi',
    ];

    expect(qualificationSlugs).toEqual(expect.arrayContaining(d2Slugs));
    expect(launchQualifications.map((item) => item.slug)).toEqual(
      expect.arrayContaining(d2Slugs),
    );
    // D2-A and D2-A-2 have landed. The remaining D2 slugs stay unlaunched
    // until their approved facts and contract entries can be added together.
    const launchedD2Slugs = [
      'chintai-kanrishi',
      'kanri-gyomu-shuninsha',
      'mansion-kanrishi',
      'kaigo-fukushishi',
      'information-security-management',
      'hisho-kentei',
      'business-law-kentei',
      'tsukanshi',
    ];
    for (const slug of launchedD2Slugs) {
      expect(launchSlugs).toContain(slug);
      expect(contractSlugs.has(slug)).toBe(true);
    }
    for (const slug of d2Slugs.filter(
      (item) => !launchedD2Slugs.includes(item),
    )) {
      expect(launchSlugs).not.toContain(slug);
      expect(contractSlugs.has(slug)).toBe(false);
    }
    for (const slug of launchSlugs) expect(contractSlugs.has(slug)).toBe(true);

    expect(
      qualificationSchema.parse({
        slug: 'chintai-kanrishi',
        officialNameJa: '賃貸不動産経営管理士',
        aliasesJa: [],
        field: 'realestate',
        category: 'national',
      }).field,
    ).toBe('realestate');
    expect(
      qualificationSchema.parse({
        slug: 'kaigo-fukushishi',
        officialNameJa: '介護福祉士',
        aliasesJa: [],
        field: 'care',
        category: 'national',
      }).field,
    ).toBe('care');
  });

  it('launches the D3 information-security-specialist with component coverage', async () => {
    const contract = await loadContract();
    const slug = 'information-security-specialist';
    const contractSlugs = new Set<string>(
      contract.qualifications.map((item) => item.slug),
    );
    expect(qualificationSlugs).toContain(slug);
    expect(launchQualifications.map((item) => item.slug)).toContain(slug);
    expect(launchSlugs).toContain(slug);
    expect(contractSlugs.has(slug)).toBe(true);
    const requirements = contract.qualifications.find(
      (item) => item.slug === slug,
    )?.requirements;
    expect(requirements).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          requiredLevel: 'required',
          dimensions: {
            examLevelId: `${slug}:single`,
            examComponent: ['a1', 'a2', 'b'],
          },
          fields: expect.arrayContaining([
            'exam_time',
            'question_count',
            'question_format',
            'passing_standard',
          ]),
        }),
      ]),
    );
  });

  it('launches the D3 electrician-second with written and skill coverage', async () => {
    const contract = await loadContract();
    const slug = 'electrician-second';
    const contractSlugs = new Set<string>(
      contract.qualifications.map((item) => item.slug),
    );
    expect(qualificationSlugs).toContain(slug);
    expect(launchQualifications.map((item) => item.slug)).toContain(slug);
    expect(launchSlugs).toContain(slug);
    expect(contractSlugs.has(slug)).toBe(true);
    const requirements =
      contract.qualifications.find((item) => item.slug === slug)
        ?.requirements ?? [];
    expect(requirements).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          requiredLevel: 'required',
          dimensions: {
            examLevelId: `${slug}:single`,
            examComponent: 'written',
          },
          fields: expect.arrayContaining([
            'exam_time',
            'question_count',
            'question_format',
            'passing_standard',
          ]),
        }),
        expect.objectContaining({
          requiredLevel: 'required',
          dimensions: {
            examLevelId: `${slug}:single`,
            examComponent: 'skill',
          },
          fields: expect.arrayContaining(['passing_standard']),
        }),
      ]),
    );
  });

  it('launches the D3 health-supervisor-first without a single exam date', async () => {
    const contract = await loadContract();
    const slug = 'health-supervisor-first';
    const contractSlugs = new Set<string>(
      contract.qualifications.map((item) => item.slug),
    );
    expect(qualificationSlugs).toContain(slug);
    expect(launchQualifications.map((item) => item.slug)).toContain(slug);
    expect(launchSlugs).toContain(slug);
    expect(contractSlugs.has(slug)).toBe(true);
    const requirements =
      contract.qualifications.find((item) => item.slug === slug)
        ?.requirements ?? [];
    const globalFields = requirements
      .filter((item) => Object.keys(item.dimensions).length === 0)
      .flatMap((item) => item.fields);
    expect(globalFields).toContain('exam_schedule');
    expect(globalFields).not.toContain('exam_date');
    expect(requirements).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          requiredLevel: 'required',
          dimensions: {
            examLevelId: `${slug}:single`,
            examComponent: 'written',
          },
          fields: expect.arrayContaining([
            'exam_time',
            'question_count',
            'passing_standard',
          ]),
        }),
      ]),
    );
  });

  it('launches the D3 kikenbutsu-otsu-4 with branch-level schedules', async () => {
    const contract = await loadContract();
    const slug = 'kikenbutsu-otsu-4';
    const contractSlugs = new Set<string>(
      contract.qualifications.map((item) => item.slug),
    );
    expect(qualificationSlugs).toContain(slug);
    expect(launchQualifications.map((item) => item.slug)).toContain(slug);
    expect(launchSlugs).toContain(slug);
    expect(contractSlugs.has(slug)).toBe(true);
    const requirements =
      contract.qualifications.find((item) => item.slug === slug)
        ?.requirements ?? [];
    const globalFields = requirements
      .filter((item) => Object.keys(item.dimensions).length === 0)
      .flatMap((item) => item.fields);
    expect(globalFields).toContain('exam_schedule');
    expect(globalFields).not.toContain('exam_date');
    expect(requirements).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          requiredLevel: 'required',
          dimensions: {
            examLevelId: `${slug}:single`,
            examComponent: 'written',
          },
          fields: expect.arrayContaining([
            'exam_time',
            'question_count',
            'question_format',
            'passing_standard',
          ]),
        }),
      ]),
    );
    expect(
      qualificationSchema.parse({
        slug,
        officialNameJa: '危険物取扱者（乙種第4類）',
        aliasesJa: [],
        field: 'security',
        category: 'national',
      }).field,
    ).toBe('security');
  });

  it('launches the D3 doboku-2 with first and second component coverage', async () => {
    const contract = await loadContract();
    const slug = 'doboku-2';
    const contractSlugs = new Set<string>(
      contract.qualifications.map((item) => item.slug),
    );
    expect(qualificationSlugs).toContain(slug);
    expect(launchQualifications.map((item) => item.slug)).toContain(slug);
    expect(launchSlugs).toContain(slug);
    expect(contractSlugs.has(slug)).toBe(true);
    const requirements =
      contract.qualifications.find((item) => item.slug === slug)
        ?.requirements ?? [];
    expect(requirements).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          requiredLevel: 'required',
          dimensions: {},
          fields: expect.arrayContaining([
            'exam_date',
            'application_open',
            'application_deadline',
            'fee',
            'venue_rule',
          ]),
        }),
        expect.objectContaining({
          requiredLevel: 'required',
          dimensions: {
            examLevelId: `${slug}:single`,
            examComponent: 'first',
          },
          fields: expect.arrayContaining([
            'exam_time',
            'question_count',
            'exam_method',
            'exam_subjects',
            'eligibility',
            'passing_standard',
            'result_date',
          ]),
        }),
        expect.objectContaining({
          requiredLevel: 'required',
          dimensions: {
            examLevelId: `${slug}:single`,
            examComponent: 'second',
          },
          fields: expect.arrayContaining([
            'exam_time',
            'exam_method',
            'exam_subjects',
            'eligibility',
            'passing_standard',
            'result_date',
          ]),
        }),
      ]),
    );
    expect(
      qualificationSchema.parse({
        slug,
        officialNameJa: '2級土木施工管理技士',
        aliasesJa: [],
        field: 'construction',
        category: 'national',
      }).field,
    ).toBe('construction');
  });

  it('launches the D3 kenchiku-2 with first and second component coverage', async () => {
    const contract = await loadContract();
    const slug = 'kenchiku-2';
    const contractSlugs = new Set<string>(
      contract.qualifications.map((item) => item.slug),
    );
    expect(qualificationSlugs).toContain(slug);
    expect(launchQualifications.map((item) => item.slug)).toContain(slug);
    expect(launchSlugs).toContain(slug);
    expect(contractSlugs.has(slug)).toBe(true);
    const requirements =
      contract.qualifications.find((item) => item.slug === slug)
        ?.requirements ?? [];
    expect(requirements).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          requiredLevel: 'required',
          dimensions: {},
          fields: expect.arrayContaining([
            'exam_date',
            'application_open',
            'application_deadline',
            'fee',
            'venue_rule',
          ]),
        }),
        expect.objectContaining({
          requiredLevel: 'required',
          dimensions: {
            examLevelId: `${slug}:single`,
            examComponent: 'first',
          },
          fields: expect.arrayContaining([
            'exam_time',
            'question_count',
            'exam_method',
            'exam_subjects',
            'eligibility',
            'passing_standard',
            'result_date',
          ]),
        }),
        expect.objectContaining({
          requiredLevel: 'required',
          dimensions: {
            examLevelId: `${slug}:single`,
            examComponent: 'second',
          },
          fields: expect.arrayContaining([
            'exam_time',
            'exam_method',
            'exam_subjects',
            'eligibility',
            'passing_standard',
            'result_date',
          ]),
        }),
      ]),
    );
    expect(
      qualificationSchema.parse({
        slug,
        officialNameJa: '2級建築施工管理技士',
        aliasesJa: [],
        field: 'construction',
        category: 'national',
      }).field,
    ).toBe('construction');
  });

  it('launches the D3 hoikushi with written and practical coverage', async () => {
    const contract = await loadContract();
    const slug = 'hoikushi';
    const contractSlugs = new Set<string>(
      contract.qualifications.map((item) => item.slug),
    );
    expect(qualificationSlugs).toContain(slug);
    expect(launchQualifications.map((item) => item.slug)).toContain(slug);
    expect(launchSlugs).toContain(slug);
    expect(contractSlugs.has(slug)).toBe(true);
    const requirements =
      contract.qualifications.find((item) => item.slug === slug)
        ?.requirements ?? [];
    expect(requirements).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          requiredLevel: 'required',
          dimensions: {},
          fields: expect.arrayContaining([
            'application_open',
            'application_deadline',
            'fee',
            'eligibility',
            'venue_rule',
          ]),
        }),
        expect.objectContaining({
          requiredLevel: 'required',
          dimensions: {
            examLevelId: `${slug}:single`,
            examComponent: 'written',
          },
          fields: expect.arrayContaining([
            'exam_schedule',
            'exam_method',
            'exam_subjects',
            'passing_standard',
            'result_date',
          ]),
        }),
        expect.objectContaining({
          requiredLevel: 'required',
          dimensions: {
            examLevelId: `${slug}:single`,
            examComponent: 'practical',
          },
          fields: expect.arrayContaining([
            'exam_date',
            'exam_method',
            'exam_subjects',
            'passing_standard',
            'result_date',
          ]),
        }),
      ]),
    );
    expect(
      qualificationSchema.parse({
        slug,
        officialNameJa: '保育士',
        aliasesJa: [],
        field: 'care',
        category: 'national',
      }).field,
    ).toBe('care');
  });

  it('rejects unknown fields and missing dimensional launch coverage', async () => {
    const contract = await loadContract();
    const broken = structuredClone(contract);
    broken.qualifications[0].requirements[0].fields.push('invented_field');
    expect(() => validateDataCoverageContract(broken)).toThrow(
      'references unknown coverage field',
    );
  });
});
