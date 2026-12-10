import type { Qualification } from './index.js';

/**
 * SC-01 / SC-05: the one place where the set of launched qualifications and
 * their display order are written down.
 *
 * Before this file the same 22 slugs existed as four hand-written arrays
 * (`qualificationSlugs` in index.ts, `launchQualifications` in qualifications.ts,
 * `coverageQualificationSlugs` in data-coverage-contract.ts, `launchSlugs` in
 * apps/web/src/render.ts) plus `config/release-gate-baseline.json`. Their order
 * differed (kaigo-fukushishi vs information-security-management), so a wrong
 * "six qualifications" style drift could not be caught by any single test.
 *
 * Everything else now derives from here:
 * - `qualificationSlugs` (zod enums, sitemap typing),
 * - `launchQualifications` (identity/aliases used by seed + rendering),
 * - `coverageQualificationSlugs` (data coverage contract),
 * - `launchSlugs` (web directory order),
 * - `config/release-gate-baseline.json` (asserted by tests/qualification-manifest.test.ts).
 *
 * The order is the order users see in /shikaku/ and on the homepage, so adding a
 * qualification appends to the end instead of being inserted by field.
 *
 * Recorded decision (SC-01 follow-up): where the old copies disagreed, this
 * manifest keeps the display order — the homepage cards, the /shikaku/ directory
 * and both config JSONs already used it, so positions 11/12 (kaigo-fukushishi
 * before information-security-management) now match what visitors see instead of
 * the order `launchQualifications` happened to have. The swap is intentional and
 * user-visible; tests/qualification-manifest.test.ts pins the whole sequence so a
 * later reorder has to be a reviewed edit rather than an accident.
 */
export const launchQualificationSlugs = [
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
] as const;

export type LaunchQualificationSlug = (typeof launchQualificationSlugs)[number];

export type LaunchQualificationIdentity = Omit<Qualification, 'slug'>;

/**
 * Stable identity and aliases only. No dynamic dates, fees, rates, or exam facts.
 *
 * Typed as a full record over `LaunchQualificationSlug`, so forgetting an entry
 * for a slug (or adding a slug without identity) is a type error rather than a
 * silently short list.
 */
export const launchQualificationIdentities: Record<
  LaunchQualificationSlug,
  LaunchQualificationIdentity
> = {
  takken: {
    officialNameJa: '宅地建物取引士',
    aliasesJa: ['宅建士', '宅建'],
    field: 'law',
    category: 'national',
  },
  gyoseishoshi: {
    officialNameJa: '行政書士',
    aliasesJa: [],
    field: 'law',
    category: 'national',
  },
  'it-passport': {
    officialNameJa: 'ITパスポート',
    aliasesJa: ['ITパス'],
    field: 'it',
    category: 'national',
  },
  'fundamental-it-engineer': {
    officialNameJa: '基本情報技術者',
    aliasesJa: ['FE'],
    field: 'it',
    category: 'national',
  },
  bookkeeping: {
    officialNameJa: '日商簿記',
    aliasesJa: ['簿記'],
    field: 'accounting',
    category: 'private',
  },
  fp: {
    officialNameJa: 'FP技能検定',
    aliasesJa: ['FP技能士', 'FP', 'ファイナンシャル・プランニング技能検定'],
    field: 'finance',
    category: 'national',
  },
  'kashikin-shuninsha': {
    officialNameJa: '貸金業務取扱主任者',
    aliasesJa: ['貸金主任者', '貸金業務取扱主任者資格試験'],
    field: 'finance',
    category: 'national',
  },
  'chintai-kanrishi': {
    officialNameJa: '賃貸不動産経営管理士',
    aliasesJa: ['賃貸不動産経営管理士試験', '賃貸経営管理士'],
    field: 'realestate',
    category: 'national',
  },
  'kanri-gyomu-shuninsha': {
    officialNameJa: '管理業務主任者',
    aliasesJa: ['管理業務主任者試験'],
    field: 'realestate',
    category: 'national',
  },
  'mansion-kanrishi': {
    officialNameJa: 'マンション管理士',
    aliasesJa: ['マンション管理士試験'],
    field: 'realestate',
    category: 'national',
  },
  'kaigo-fukushishi': {
    officialNameJa: '介護福祉士',
    aliasesJa: ['介護福祉士国家試験'],
    field: 'care',
    category: 'national',
  },
  'information-security-management': {
    officialNameJa: '情報セキュリティマネジメント',
    aliasesJa: [
      '情報セキュリティマネジメント試験',
      '情報セキュリティマネジメント試験（SG）',
      'SG',
    ],
    field: 'it',
    category: 'national',
  },
  'hisho-kentei': {
    officialNameJa: '秘書検定',
    aliasesJa: ['秘書技能検定'],
    field: 'business',
    category: 'private',
  },
  'business-law-kentei': {
    officialNameJa: 'ビジネス実務法務検定',
    aliasesJa: ['ビジネス実務法務検定試験', 'ビジ法'],
    field: 'business',
    category: 'private',
  },
  tsukanshi: {
    officialNameJa: '通関士',
    aliasesJa: ['通関士試験'],
    field: 'business',
    category: 'national',
  },
  'information-security-specialist': {
    officialNameJa: '情報処理安全確保支援士',
    aliasesJa: ['情報処理安全確保支援士試験', '登録セキスペ', 'セキスぺ', 'SC'],
    field: 'it',
    category: 'national',
  },
  'electrician-second': {
    officialNameJa: '第二種電気工事士',
    aliasesJa: ['第二種電気工事士試験', '電工二種', '電工2種'],
    field: 'construction',
    category: 'national',
  },
  'health-supervisor-first': {
    officialNameJa: '第一種衛生管理者',
    aliasesJa: ['第一種衛生管理者試験', '一種衛生管理者', '衛生管理者'],
    field: 'business',
    category: 'national',
  },
  'kikenbutsu-otsu-4': {
    officialNameJa: '危険物取扱者（乙種第4類）',
    aliasesJa: ['危険物取扱者試験 乙種第4類', '危険物乙4', '乙種第4類'],
    field: 'security',
    category: 'national',
  },
  'doboku-2': {
    officialNameJa: '2級土木施工管理技士',
    aliasesJa: ['2級土木施工管理技術検定', '土木2級', '2級土木'],
    field: 'construction',
    category: 'national',
  },
  'kenchiku-2': {
    officialNameJa: '2級建築施工管理技士',
    aliasesJa: ['2級建築施工管理技術検定', '建築2級', '2級建築'],
    field: 'construction',
    category: 'national',
  },
  hoikushi: {
    officialNameJa: '保育士',
    aliasesJa: ['保育士試験', '保育士資格'],
    field: 'care',
    category: 'national',
  },
};
