import { describe, expect, it } from 'vitest';
import {
  auditExamComponentScopes,
  buildPublicCalendarEvents,
} from '../packages/schema/src/calendar.js';
import { buildQualificationComparison } from '../packages/schema/src/compare.js';
import type { PublicQualificationView } from '../apps/web/src/render.js';
import {
  renderV2ComparePage,
  renderV2QualificationPage,
  renderV2SchedulePage,
  renderV2ShikakuDirectory,
} from '../apps/web/src/render-v2.js';
import { hoikushi, hoikushiFacts, takken } from './fixtures/v2-facts.js';

function view(): PublicQualificationView {
  return {
    qualification: hoikushi,
    status: 'verified',
    facts: hoikushiFacts(),
    officialVerifiedAt: '2026-11-30T00:00:00.000Z',
  };
}

describe('V2 exam stage semantics (T02)', () => {
  it('keeps 筆記 and 実技 dates apart in the summary instead of one 試験日', () => {
    const html = renderV2QualificationPage(view(), 'overview');
    expect(html).toContain('試験日（筆記）');
    expect(html).toContain('試験日（実技）');
    expect(html).toMatch(/2026年10月2[45]日/);
    expect(html).toContain('2026年12月13日');
    expect(html).toContain('ほか1日程');
    expect(html).not.toContain('<dt>試験日</dt>');
    expect(html).toContain('・終了');
  });

  it('does not merge unstaged facts into one 試験日 line', () => {
    const unstaged = hoikushiFacts().map((item) => ({
      ...item,
      examComponent: null,
      examSession: null,
    }));
    const html = renderV2QualificationPage(
      { ...view(), facts: unstaged },
      'overview',
    );
    expect((html.match(/<dt>試験日<\/dt>/g) ?? []).length).toBe(2);
    expect(html).not.toContain('／');
  });

  it('labels the next directory exam with its stage', () => {
    const html = renderV2ShikakuDirectory([
      {
        ...hoikushi,
        status: 'verified',
        facts: hoikushiFacts(),
      } as never,
    ]);
    expect(html).toContain('2026.12.13');
    expect(html).toContain('実技・2026年度');
  });

  it('labels schedule events and links them to the annual page', () => {
    const events = buildPublicCalendarEvents([hoikushi], hoikushiFacts());
    const html = renderV2SchedulePage(events);
    expect(html).toContain('実技 / 2026年度');
    expect(html).toContain('href="/shikaku/hoikushi/2026/"');
  });

  it('uses the same stage labels in the comparator', () => {
    const comparison = buildQualificationComparison(
      [hoikushi, takken],
      hoikushiFacts(),
      ['hoikushi', 'takken'],
    );
    const html = renderV2ComparePage(comparison, [hoikushi, takken]);
    expect(html).toContain('筆記・2026年度');
    expect(html).toContain('実技・2026年度');
  });

  it('reports a multi-stage fact that lost examComponent for data backfill', () => {
    expect(auditExamComponentScopes(hoikushiFacts())).toEqual([]);
    const broken = hoikushiFacts().map((item) =>
      item.factKey === 'exam_schedule'
        ? { ...item, examComponent: null }
        : item,
    );
    const gaps = auditExamComponentScopes(broken);
    expect(gaps).toHaveLength(1);
    expect(gaps[0]).toMatchObject({
      qualificationSlug: 'hoikushi',
      examYear: 2026,
      factKeys: ['exam_schedule'],
    });
  });
});
