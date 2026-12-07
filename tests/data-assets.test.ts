import { describe, expect, it } from 'vitest';
import {
  APPLY_DEADLINE_CSV_COLUMNS,
  buildApplyDeadlineCsv,
  buildApplyDeadlineRows,
} from '../packages/schema/src/data-assets.js';
import type { PublicCalendarEvent } from '../packages/schema/src/calendar.js';
import { buildCalendarIcs } from '../packages/schema/src/ics.js';
import { launchQualifications } from '../packages/schema/src/qualifications.js';

const takken = launchQualifications.find((item) => item.slug === 'takken')!;

function event(
  overrides: Partial<PublicCalendarEvent> &
    Pick<PublicCalendarEvent, 'type' | 'label' | 'dateValue'>,
): PublicCalendarEvent {
  return {
    id: `takken:2026:${overrides.type}`,
    qualification: takken,
    examYear: 2026,
    displayValue: overrides.dateValue ?? '',
    startValue: overrides.dateValue,
    factKey: overrides.type,
    verifiedAt: '2026-08-12T00:00:00.000Z',
    sourceUrl: 'https://www.retio.or.jp/exam/',
    institutionName: 'RETIO',
    sequence: 0,
    ...overrides,
  };
}

describe('apply-deadline CSV asset (R1)', () => {
  it('emits one UTF-8 BOM row per qualification/year/round with ISO dates', () => {
    const rows = buildApplyDeadlineRows([
      event({
        type: 'application_open',
        label: '申込開始',
        dateValue: '2026-04-01',
      }),
      event({
        type: 'application_deadline',
        label: '申込締切',
        dateValue: '2026-05-31',
      }),
      event({ type: 'exam_date', label: '試験日', dateValue: '2026-10-18' }),
      event({
        type: 'result_date',
        label: '合格発表',
        dateValue: '2026-11-20',
      }),
    ]);
    expect(rows).toHaveLength(1);
    expect(buildApplyDeadlineCsv(rows)).toBe(
      '\uFEFF' +
        `${APPLY_DEADLINE_CSV_COLUMNS.join(',')}\r\n` +
        'takken,宅地建物取引士,RETIO,2026,,2026-04-01,2026-05-31,2026-10-18,2026-11-20,確定,https://www.retio.or.jp/exam/,2026-08-12,2026-08-12\r\n',
    );
  });

  it('marks unpublished dates as 未確認 instead of leaving blanks', () => {
    const rows = buildApplyDeadlineRows([
      event({ type: 'exam_date', label: '試験日', dateValue: '2026-10-18' }),
    ]);
    expect(rows).toEqual([
      {
        qualificationSlug: 'takken',
        qualificationName: '宅地建物取引士',
        institution: 'RETIO',
        examYear: 2026,
        examRound: '',
        applicationStartDate: '未確認',
        applicationDeadlineDate: '未確認',
        examDate: '2026-10-18',
        resultDate: '未確認',
        status: '未確認',
        sourceUrl: 'https://www.retio.or.jp/exam/',
        confirmedDate: '2026-08-12',
        updatedAt: '2026-08-12',
      },
    ]);
  });

  it('keeps separate rounds apart and falls back to the source host', () => {
    const rows = buildApplyDeadlineRows([
      event({
        type: 'application_deadline',
        label: '申込締切',
        dateValue: '2026-05-31',
        providerId: 'retio',
        examLevelId: '1級',
        institutionName: undefined,
      }),
    ]);
    expect(rows[0].examRound).toBe('retio / 1級');
    expect(rows[0].institution).toBe('www.retio.or.jp');
    expect(rows[0].status).toBe('確定');
  });
});

describe('ICS asset contract (R1)', () => {
  it('uses 【種別】資格名 titles and states the confirmed date in the description', () => {
    const ics = buildCalendarIcs(
      [
        event({
          type: 'application_deadline',
          label: '申込締切',
          dateValue: '2026-05-31',
        }),
      ],
      'シカクチェック 資格試験日程',
    );
    expect(ics).toContain('SUMMARY:【申込締切】宅地建物取引士');
    expect(ics).toContain('確認日: 2026-08-12');
    expect(ics).toContain('DTSTART;VALUE=DATE:20260531');
  });
});
