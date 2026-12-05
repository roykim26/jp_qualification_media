import type {
  PublicFact,
  Qualification,
} from '../../packages/schema/src/index.js';

export const hoikushi: Qualification = {
  slug: 'hoikushi',
  officialNameJa: '保育士',
  aliasesJa: ['保育士試験'],
  field: 'care',
  category: 'national',
};

export const takken: Qualification = {
  slug: 'takken',
  officialNameJa: '宅地建物取引士',
  aliasesJa: ['宅建'],
  field: 'realestate',
  category: 'national',
};

type FactInput = Partial<PublicFact> & {
  factKey: string;
  displayValue: string;
};

export function fact(input: FactInput): PublicFact {
  return {
    qualificationSlug: 'hoikushi',
    examLevelId: 'hoikushi:single',
    examComponent: null,
    deliveryMode: null,
    paymentMethod: null,
    examSession: null,
    examYear: 2026,
    valueType: 'date',
    normalizedValue: null,
    status: 'approved',
    riskLevel: 'high',
    sourceId: 'source:test',
    sourceSnapshotId: 'snapshot:test',
    synthetic: false,
    verifiedAt: '2026-11-30T00:00:00.000Z',
    ...input,
  } as PublicFact;
}

/** Mirrors the approved CI facts that triggered the hoikushi date conflict. */
export function hoikushiFacts(): PublicFact[] {
  return [
    fact({
      factKey: 'exam_schedule',
      displayValue: '2026-10-24（土）・2026-10-25（日）の2日間',
      normalizedValue: '2026-10-24,2026-10-25',
      examComponent: 'written',
      examSession: '令和8年度後期',
      valueType: 'text',
    }),
    fact({
      factKey: 'exam_date',
      displayValue: '2026年12月13日',
      normalizedValue: '2026-12-13',
      examComponent: 'practical',
      examSession: '令和8年度後期',
    }),
    fact({
      factKey: 'application_deadline',
      displayValue: '2026年7月23日 17:00',
      normalizedValue: '2026-07-23',
    }),
    fact({
      factKey: 'fee',
      displayValue: '12,700円',
      normalizedValue: 12700,
      valueType: 'money',
    }),
    fact({
      factKey: 'pass_rate',
      displayValue: '25.0%',
      normalizedValue: '2026-01-01',
      valueType: 'decimal',
    }),
  ];
}
