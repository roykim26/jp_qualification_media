import type { Qualification } from './index.js';

// Stable identity and aliases only. No dynamic dates, fees, rates, or exam facts.
export const launchQualifications: Qualification[] = [
  {
    slug: 'takken',
    officialNameJa: '宅地建物取引士',
    aliasesJa: ['宅建'],
    field: 'law',
    category: 'national',
  },
  {
    slug: 'gyoseishoshi',
    officialNameJa: '行政書士',
    aliasesJa: [],
    field: 'law',
    category: 'national',
  },
  {
    slug: 'it-passport',
    officialNameJa: 'ITパスポート',
    aliasesJa: ['ITパス'],
    field: 'it',
    category: 'national',
  },
  {
    slug: 'fundamental-it-engineer',
    officialNameJa: '基本情報技術者',
    aliasesJa: ['FE'],
    field: 'it',
    category: 'national',
  },
  {
    slug: 'bookkeeping',
    officialNameJa: '日商簿記',
    aliasesJa: ['簿記'],
    field: 'accounting',
    category: 'private',
  },
  {
    slug: 'fp',
    officialNameJa: 'FP技能検定',
    aliasesJa: ['FP', 'ファイナンシャル・プランニング技能検定'],
    field: 'finance',
    category: 'national',
  },
  {
    slug: 'kashikin-shuninsha',
    officialNameJa: '貸金業務取扱主任者',
    aliasesJa: ['貸金主任者', '貸金業務取扱主任者資格試験'],
    field: 'finance',
    category: 'national',
  },
  {
    slug: 'chintai-kanrishi',
    officialNameJa: '賃貸不動産経営管理士',
    aliasesJa: ['賃貸不動産経営管理士試験', '賃貸経営管理士'],
    field: 'realestate',
    category: 'national',
  },
  {
    slug: 'kanri-gyomu-shuninsha',
    officialNameJa: '管理業務主任者',
    aliasesJa: ['管理業務主任者試験'],
    field: 'realestate',
    category: 'national',
  },
  {
    slug: 'mansion-kanrishi',
    officialNameJa: 'マンション管理士',
    aliasesJa: ['マンション管理士試験'],
    field: 'realestate',
    category: 'national',
  },
  {
    slug: 'information-security-management',
    officialNameJa: '情報セキュリティマネジメント',
    aliasesJa: [
      '情報セキュリティマネジメント試験',
      '情報セキュリティマネジメント試験（SG）',
      'SG',
    ],
    field: 'it',
    category: 'national',
  },
  {
    slug: 'kaigo-fukushishi',
    officialNameJa: '介護福祉士',
    aliasesJa: ['介護福祉士国家試験'],
    field: 'care',
    category: 'national',
  },
  {
    slug: 'hisho-kentei',
    officialNameJa: '秘書検定',
    aliasesJa: ['秘書技能検定'],
    field: 'business',
    category: 'private',
  },
  {
    slug: 'business-law-kentei',
    officialNameJa: 'ビジネス実務法務検定',
    aliasesJa: ['ビジネス実務法務検定試験', 'ビジ法'],
    field: 'business',
    category: 'private',
  },
  {
    slug: 'tsukanshi',
    officialNameJa: '通関士',
    aliasesJa: ['通関士試験'],
    field: 'business',
    category: 'national',
  },
  {
    slug: 'information-security-specialist',
    officialNameJa: '情報処理安全確保支援士',
    aliasesJa: ['情報処理安全確保支援士試験', '登録セキスペ', 'セキスぺ', 'SC'],
    field: 'it',
    category: 'national',
  },
  {
    slug: 'electrician-second',
    officialNameJa: '第二種電気工事士',
    aliasesJa: ['第二種電気工事士試験', '電工二種', '電工2種'],
    field: 'construction',
    category: 'national',
  },
  {
    slug: 'health-supervisor-first',
    officialNameJa: '第一種衛生管理者',
    aliasesJa: ['第一種衛生管理者試験', '一種衛生管理者', '衛生管理者'],
    field: 'business',
    category: 'national',
  },
  {
    slug: 'kikenbutsu-otsu-4',
    officialNameJa: '危険物取扱者（乙種第4類）',
    aliasesJa: ['危険物取扱者試験 乙種第4類', '危険物乙4', '乙種第4類'],
    field: 'security',
    category: 'national',
  },
  {
    slug: 'doboku-2',
    officialNameJa: '2級土木施工管理技士',
    aliasesJa: ['2級土木施工管理技術検定', '土木2級', '2級土木'],
    field: 'construction',
    category: 'national',
  },
  {
    slug: 'kenchiku-2',
    officialNameJa: '2級建築施工管理技士',
    aliasesJa: ['2級建築施工管理技術検定', '建築2級', '2級建築'],
    field: 'construction',
    category: 'national',
  },
  {
    slug: 'hoikushi',
    officialNameJa: '保育士',
    aliasesJa: ['保育士試験', '保育士資格'],
    field: 'care',
    category: 'national',
  },
];

export type QualificationSearchResult = Qualification & {
  matchedFields: string[];
};

export function normalizeQualificationSearchText(value: string): string {
  return value
    .normalize('NFKC')
    .toLocaleLowerCase('ja-JP')
    .replaceAll(/\s+/g, '');
}

export function qualificationSearchTokens(
  qualification: Qualification,
): string[] {
  return [
    qualification.officialNameJa,
    ...qualification.aliasesJa,
    qualification.slug,
  ];
}

export function searchQualifications(
  qualifications: readonly Qualification[],
  query: string,
): QualificationSearchResult[] {
  const normalizedQuery = normalizeQualificationSearchText(query);
  if (!normalizedQuery)
    return qualifications.map((qualification) => ({
      ...qualification,
      matchedFields: [],
    }));

  return qualifications
    .map((qualification) => {
      const matchedFields = qualificationSearchTokens(qualification).filter(
        (token) =>
          normalizeQualificationSearchText(token).includes(normalizedQuery),
      );
      return { ...qualification, matchedFields };
    })
    .filter((qualification) => qualification.matchedFields.length > 0);
}
