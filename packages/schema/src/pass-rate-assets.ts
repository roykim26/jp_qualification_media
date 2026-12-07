/**
 * R2: one row per qualification × dimension (provider/level/component/…) ×
 * year × session, shared by the `/pass-rate/history/` page and the CSV so the
 * two outputs are generated from the same values.
 *
 * `null` means the official page did not publish that number. The page renders
 * `未確認`; the CSV writes `未確認` rather than a blank that could read as zero.
 */
export type PassRateHistoryRow = {
  qualificationSlug: string;
  qualificationName: string;
  dimension: string;
  examYear: number;
  examSession: string;
  applicants: string | null;
  examinees: string | null;
  passed: string | null;
  passRate: string | null;
  /** Official methodology text (denominator definition) when published. */
  methodology: string | null;
  sourceUrl: string | null;
  confirmedDate: string | null;
};

/** Fixed column order; the header is part of the public contract. */
export const PASS_RATE_CSV_COLUMNS = [
  'qualification_slug',
  'qualification_name',
  'dimension',
  'exam_year',
  'exam_session',
  'applicants',
  'examinees',
  'passed',
  'pass_rate',
  'methodology',
  'source_url',
  'confirmed_date',
] as const;

const UNCONFIRMED = '未確認';

function cell(value: string | null): string {
  return value ?? UNCONFIRMED;
}

function csvCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

/** UTF-8 with BOM, CRLF, fixed header (same contract as the R1 CSV). */
export function buildPassRateCsv(rows: readonly PassRateHistoryRow[]): string {
  const lines = [
    PASS_RATE_CSV_COLUMNS.join(','),
    ...rows.map((row) =>
      [
        row.qualificationSlug,
        row.qualificationName,
        row.dimension,
        String(row.examYear),
        row.examSession,
        cell(row.applicants),
        cell(row.examinees),
        cell(row.passed),
        cell(row.passRate),
        cell(row.methodology),
        cell(row.sourceUrl),
        cell(row.confirmedDate),
      ]
        .map(csvCell)
        .join(','),
    ),
  ];
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}
