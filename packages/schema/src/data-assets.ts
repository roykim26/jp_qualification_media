import type { PublicCalendarEvent } from './calendar.js';

/**
 * R1: the downloadable apply-deadline asset.
 *
 * The schedule page, the ICS feed and this CSV must all be generated from the
 * same `PublicCalendarEvent[]` (itself built from approved facts), so a value
 * can never be written twice and drift. Nothing here re-parses display text or
 * invents a date: a missing official date is reported as `未確認`.
 */

const UNCONFIRMED = '未確認';

/** Fixed column order; the header is part of the public contract. */
export const APPLY_DEADLINE_CSV_COLUMNS = [
  'qualification_slug',
  'qualification_name',
  'institution',
  'exam_year',
  'exam_round',
  'application_start_date',
  'application_deadline_date',
  'exam_date',
  'result_date',
  'status',
  'source_url',
  'confirmed_date',
  'updated_at',
] as const;

export type ApplyDeadlineRow = {
  qualificationSlug: string;
  qualificationName: string;
  institution: string;
  examYear: number;
  examRound: string;
  applicationStartDate: string;
  applicationDeadlineDate: string;
  examDate: string;
  resultDate: string;
  status: '確定' | '未確認';
  sourceUrl: string;
  confirmedDate: string;
  updatedAt: string;
};

type EventGroup = {
  qualification: PublicCalendarEvent['qualification'];
  examYear: number;
  events: PublicCalendarEvent[];
};

const relevantTypes = new Set<PublicCalendarEvent['type']>([
  'application_open',
  'application_deadline',
  'exam_date',
  'exam_period',
  'result_date',
]);

function roundDimensions(event: PublicCalendarEvent): string[] {
  return [
    event.providerId,
    event.examLevelId,
    event.examComponent,
    event.deliveryMode,
    event.paymentMethod,
  ].filter((value): value is string => Boolean(value));
}

function groupKey(event: PublicCalendarEvent): string {
  return [
    event.qualification.slug,
    event.examYear,
    ...roundDimensions(event),
  ].join('|');
}

function earliestDate(
  events: readonly PublicCalendarEvent[],
  types: readonly PublicCalendarEvent['type'][],
): string | null {
  const dates = events
    .filter((event) => types.includes(event.type) && event.dateValue)
    .map((event) => event.dateValue!)
    .sort();
  return dates[0] ?? null;
}

function institutionFor(events: readonly PublicCalendarEvent[]): string {
  const named = events.find((event) => event.institutionName);
  if (named?.institutionName) return named.institutionName;
  const sourced = events.find((event) => event.sourceUrl);
  if (sourced?.sourceUrl) {
    try {
      return new URL(sourced.sourceUrl).hostname;
    } catch {
      // Fall through to 未確認 rather than exposing an unparsable URL.
    }
  }
  return UNCONFIRMED;
}

function isoDate(value: string | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10);
}

function provenanceEvent(
  events: readonly PublicCalendarEvent[],
): PublicCalendarEvent | undefined {
  return (
    events.find(
      (event) => event.type === 'application_deadline' && event.sourceUrl,
    ) ??
    events.find((event) => event.sourceUrl) ??
    events.find((event) => event.verifiedAt)
  );
}

function latestVerifiedDate(
  events: readonly PublicCalendarEvent[],
): string | null {
  const dates = events
    .map((event) => isoDate(event.verifiedAt))
    .filter((value): value is string => value !== null)
    .sort();
  return dates.at(-1) ?? null;
}

function toRow(group: EventGroup): ApplyDeadlineRow {
  const deadline = earliestDate(group.events, ['application_deadline']);
  const start = earliestDate(group.events, ['application_open']);
  const exam = earliestDate(group.events, ['exam_date', 'exam_period']);
  const result = earliestDate(group.events, ['result_date']);
  const provenance = provenanceEvent(group.events);
  const sourceUrl = provenance?.sourceUrl ?? '';
  const confirmedDate = isoDate(provenance?.verifiedAt);
  const updatedAt = latestVerifiedDate(group.events);
  return {
    qualificationSlug: group.qualification.slug,
    qualificationName: group.qualification.officialNameJa,
    institution: institutionFor(group.events),
    examYear: group.examYear,
    examRound: roundDimensions(group.events[0]).join(' / '),
    applicationStartDate: start ?? UNCONFIRMED,
    applicationDeadlineDate: deadline ?? UNCONFIRMED,
    examDate: exam ?? UNCONFIRMED,
    resultDate: result ?? UNCONFIRMED,
    // The deadline is the reason this asset exists: it is only 確定 when both
    // the date and a traceable, confirmed source exist.
    status: deadline && sourceUrl && confirmedDate ? '確定' : '未確認',
    sourceUrl: sourceUrl || UNCONFIRMED,
    confirmedDate: confirmedDate ?? UNCONFIRMED,
    updatedAt: updatedAt ?? UNCONFIRMED,
  };
}

/**
 * One row per qualification × exam year × exam round (provider/level/
 * component/delivery/payment). Rounds without any application, exam or result
 * event are not part of an apply-deadline asset and are skipped.
 */
export function buildApplyDeadlineRows(
  events: readonly PublicCalendarEvent[],
): ApplyDeadlineRow[] {
  const groups = new Map<string, EventGroup>();
  for (const event of events) {
    if (!relevantTypes.has(event.type)) continue;
    const key = groupKey(event);
    const group = groups.get(key) ?? {
      qualification: event.qualification,
      examYear: event.examYear,
      events: [],
    };
    group.events.push(event);
    groups.set(key, group);
  }
  return [...groups.values()]
    .map(toRow)
    .sort(
      (left, right) =>
        left.applicationDeadlineDate.localeCompare(
          right.applicationDeadlineDate,
        ) ||
        left.qualificationSlug.localeCompare(right.qualificationSlug) ||
        left.examYear - right.examYear ||
        left.examRound.localeCompare(right.examRound),
    );
}

function csvCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

/**
 * UTF-8 with BOM, CRLF, fixed header. Dates are ISO (`YYYY-MM-DD`) so a
 * spreadsheet can sort them; an unreleased date is the literal `未確認`, never
 * a blank cell that could be read as zero.
 */
export function buildApplyDeadlineCsv(
  rows: readonly ApplyDeadlineRow[],
): string {
  const lines = [
    APPLY_DEADLINE_CSV_COLUMNS.join(','),
    ...rows.map((row) =>
      [
        row.qualificationSlug,
        row.qualificationName,
        row.institution,
        String(row.examYear),
        row.examRound,
        row.applicationStartDate,
        row.applicationDeadlineDate,
        row.examDate,
        row.resultDate,
        row.status,
        row.sourceUrl,
        row.confirmedDate,
        row.updatedAt,
      ]
        .map(csvCell)
        .join(','),
    ),
  ];
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}
