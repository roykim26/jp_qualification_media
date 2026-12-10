import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { qualificationSlugs } from '../packages/schema/src/index.js';
import {
  coverageRequiredLevels,
  validateDataCoverageContract,
} from '../packages/schema/src/data-coverage-contract.js';
import {
  launchQualificationIdentities,
  launchQualificationSlugs,
} from '../packages/schema/src/qualification-manifest.js';
import { launchQualifications } from '../packages/schema/src/qualifications.js';
import { launchSlugs } from '../apps/web/src/render.js';

// SC-01 / SC-05: one manifest, everything else derived. If any list is written
// by hand again, this file fails — that is the whole point of the test.
const baseline = JSON.parse(
  readFileSync('config/release-gate-baseline.json', 'utf8'),
) as { qualifications: Array<{ slug: string; expectedFacts?: number }> };
const contract = JSON.parse(
  readFileSync('config/data-coverage-contract.json', 'utf8'),
) as { qualifications: Array<{ slug: string }> };
const releaseInventory = readFileSync(
  'docs/QUALIFICATION_RELEASE_INVENTORY.md',
  'utf8',
);

function publishedSlugsFromInventory(markdown: string): string[] {
  const publishedSection = markdown
    .split('## 已发布')[1]
    ?.split('## 计划中')[0];
  if (!publishedSection) return [];
  return [
    ...publishedSection.matchAll(/^\|\s*\d+\s*\|\s*`([a-z0-9-]+)`/gm),
  ].map((match) => match[1]);
}

describe('launch qualification manifest', () => {
  it('lists 22 launched qualifications once, in display order, without duplicates', () => {
    expect(launchQualificationSlugs).toHaveLength(22);
    expect(new Set(launchQualificationSlugs).size).toBe(22);
    // Order is user-visible (homepage cards + /shikaku/ directory), so it is
    // pinned here: appending is the only expected edit.
    expect(launchQualificationSlugs[0]).toBe('takken');
    expect(launchQualificationSlugs.at(-1)).toBe('hoikushi');
  });

  it('pins every identity so a retyped record cannot drift silently', () => {
    expect(Object.keys(launchQualificationIdentities).sort()).toEqual(
      [...launchQualificationSlugs].sort(),
    );
    // SC-01/SC-05 follow-up: the 22 identity records were re-typed into the
    // manifest by hand, so this table is the independent pin. It is a literal
    // copy of the payload on purpose — a derived assertion cannot catch a
    // dropped alias or a mistyped official name.
    const pinned: ReadonlyArray<
      readonly [
        keyof typeof launchQualificationIdentities,
        string,
        readonly string[],
        string,
        string,
      ]
    > = [
      ['takken', '宅地建物取引士', ['宅建士', '宅建'], 'law', 'national'],
      ['gyoseishoshi', '行政書士', [], 'law', 'national'],
      ['it-passport', 'ITパスポート', ['ITパス'], 'it', 'national'],
      ['fundamental-it-engineer', '基本情報技術者', ['FE'], 'it', 'national'],
      ['bookkeeping', '日商簿記', ['簿記'], 'accounting', 'private'],
      [
        'fp',
        'FP技能検定',
        ['FP技能士', 'FP', 'ファイナンシャル・プランニング技能検定'],
        'finance',
        'national',
      ],
      [
        'kashikin-shuninsha',
        '貸金業務取扱主任者',
        ['貸金主任者', '貸金業務取扱主任者資格試験'],
        'finance',
        'national',
      ],
      [
        'chintai-kanrishi',
        '賃貸不動産経営管理士',
        ['賃貸不動産経営管理士試験', '賃貸経営管理士'],
        'realestate',
        'national',
      ],
      [
        'kanri-gyomu-shuninsha',
        '管理業務主任者',
        ['管理業務主任者試験'],
        'realestate',
        'national',
      ],
      [
        'mansion-kanrishi',
        'マンション管理士',
        ['マンション管理士試験'],
        'realestate',
        'national',
      ],
      [
        'kaigo-fukushishi',
        '介護福祉士',
        ['介護福祉士国家試験'],
        'care',
        'national',
      ],
      [
        'information-security-management',
        '情報セキュリティマネジメント',
        [
          '情報セキュリティマネジメント試験',
          '情報セキュリティマネジメント試験（SG）',
          'SG',
        ],
        'it',
        'national',
      ],
      ['hisho-kentei', '秘書検定', ['秘書技能検定'], 'business', 'private'],
      [
        'business-law-kentei',
        'ビジネス実務法務検定',
        ['ビジネス実務法務検定試験', 'ビジ法'],
        'business',
        'private',
      ],
      ['tsukanshi', '通関士', ['通関士試験'], 'business', 'national'],
      [
        'information-security-specialist',
        '情報処理安全確保支援士',
        ['情報処理安全確保支援士試験', '登録セキスペ', 'セキスぺ', 'SC'],
        'it',
        'national',
      ],
      [
        'electrician-second',
        '第二種電気工事士',
        ['第二種電気工事士試験', '電工二種', '電工2種'],
        'construction',
        'national',
      ],
      [
        'health-supervisor-first',
        '第一種衛生管理者',
        ['第一種衛生管理者試験', '一種衛生管理者', '衛生管理者'],
        'business',
        'national',
      ],
      [
        'kikenbutsu-otsu-4',
        '危険物取扱者（乙種第4類）',
        ['危険物取扱者試験 乙種第4類', '危険物乙4', '乙種第4類'],
        'security',
        'national',
      ],
      [
        'doboku-2',
        '2級土木施工管理技士',
        ['2級土木施工管理技術検定', '土木2級', '2級土木'],
        'construction',
        'national',
      ],
      [
        'kenchiku-2',
        '2級建築施工管理技士',
        ['2級建築施工管理技術検定', '建築2級', '2級建築'],
        'construction',
        'national',
      ],
      ['hoikushi', '保育士', ['保育士試験', '保育士資格'], 'care', 'national'],
    ];
    expect(pinned).toHaveLength(launchQualificationSlugs.length);
    for (const [slug, officialNameJa, aliasesJa, field, category] of pinned) {
      expect(launchQualificationIdentities[slug]).toEqual({
        officialNameJa,
        aliasesJa,
        field,
        category,
      });
    }
    expect(pinned.map(([slug]) => slug)).toEqual([...launchQualificationSlugs]);
  });

  it('derives the schema enum, the public list and the web directory from it', () => {
    expect(qualificationSlugs).toEqual(launchQualificationSlugs);
    expect(launchQualifications.map((item) => item.slug)).toEqual([
      ...launchQualificationSlugs,
    ]);
    expect(launchSlugs).toEqual([...launchQualificationSlugs]);
  });

  it('keeps the shipped data-coverage contract on the same list and order', () => {
    expect(contract.qualifications.map((item) => item.slug)).toEqual([
      ...launchQualificationSlugs,
    ]);
    const parsed = validateDataCoverageContract(contract);
    expect(parsed.qualifications).toHaveLength(launchQualificationSlugs.length);
    expect(coverageRequiredLevels.length).toBeGreaterThan(0);
  });

  it('keeps the release gate baseline on the same list and order', () => {
    expect(baseline.qualifications.map((item) => item.slug)).toEqual([
      ...launchQualificationSlugs,
    ]);
    expect(
      baseline.qualifications.every(
        (item) => typeof item.expectedFacts === 'number',
      ),
    ).toBe(true);
  });

  it('keeps the published release inventory on the same list and order', () => {
    expect(publishedSlugsFromInventory(releaseInventory)).toEqual([
      ...launchQualificationSlugs,
    ]);
  });
});
