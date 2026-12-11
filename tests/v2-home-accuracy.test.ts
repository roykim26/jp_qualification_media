import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  normalizeFieldKey,
  renderV2HomePage,
  renderV2ShikakuDirectory,
} from '../apps/web/src/render-v2.js';
import type { QualificationDirectoryItem } from '../apps/web/src/render.js';
import type { PublicCalendarEvent } from '../packages/schema/src/calendar.js';
import type { PublicUpdateEvent } from '../packages/schema/src/updates.js';

/**
 * Round 4, batch A: the three defects the audit found on the home page, plus
 * the directory's `?field=` dead end. Each case is written so the pre-fix code
 * fails it (see the inline "before" notes) — a green run on the old code would
 * mean the assertion is not load-bearing.
 */

const NOW = '2026-12-11T03:00:00Z'; // 12:00 JST

afterEach(() => {
  vi.useRealTimers();
});

function freezeClock() {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(NOW));
}

const qualification = {
  slug: 'takken',
  officialNameJa: '宅地建物取引士',
  aliasesJa: ['宅建'],
  field: 'realestate',
  category: 'national',
} as const;

function examEvent(date: string, examYear: number): PublicCalendarEvent {
  return {
    id: `exam-${date}`,
    type: 'exam_date',
    label: '試験日',
    qualification,
    examYear,
    displayValue: date,
    dateValue: date,
    startValue: date,
    factKey: 'exam_date',
    verifiedAt: '2026-11-01T00:00:00Z',
  } as unknown as PublicCalendarEvent;
}

function directoryItem(
  over: Partial<QualificationDirectoryItem> & {
    slug: string;
    field: string;
  },
): QualificationDirectoryItem {
  return {
    officialNameJa: '宅地建物取引士',
    aliasesJa: ['宅建'],
    category: 'national',
    status: 'verified',
    facts: [],
    ...over,
  } as unknown as QualificationDirectoryItem;
}

function update(verifiedAt: string): PublicUpdateEvent {
  return {
    id: `u-${verifiedAt}`,
    eventType: 'fact_change',
    eventLabel: '試験日の変更',
    qualification: { slug: 'takken', officialNameJa: '宅地建物取引士' },
    factKey: 'exam_date',
    factLabel: '試験日',
    examYear: 2026,
    previousValue: '2026-10-18',
    newValue: '2026-10-25',
    affectedPages: [],
    createdAt: verifiedAt,
    verifiedAt,
  } as unknown as PublicUpdateEvent;
}

const takken = directoryItem({ slug: 'takken', field: 'realestate' });

describe('R4-01 home pick cards show the next exam, not the furthest one', () => {
  it('picks the nearest upcoming date when a later year is already announced', () => {
    freezeClock();
    const html = renderV2HomePage(
      [
        examEvent('2026-10-18', 2026),
        examEvent('2027-10-17', 2027),
        examEvent('2028-10-15', 2028),
      ],
      [],
      { takken: [] },
      [takken],
    );
    // Scope the assertion to the pick-up grid: the schedule table legitimately
    // lists every upcoming event, including 2028.
    const cards = html.slice(html.indexOf('class="v2-pick-grid"'));
    expect(cards).toContain('2027.10.17');
    expect(cards).toContain('2027年度');
    // Before the fix the descending sort returned 2028 (the furthest year).
    expect(cards).not.toContain('2028.10.15');
    expect(cards).not.toContain('2028年度');
  });

  it('falls back to the most recent past date when every announced date is over', () => {
    freezeClock();
    const html = renderV2HomePage(
      [examEvent('2025-10-19', 2025), examEvent('2026-10-18', 2026)],
      [],
      { takken: [] },
      [takken],
    );
    const cards = html.slice(html.indexOf('class="v2-pick-grid"'));
    expect(cards).toContain('2026.10.18');
    expect(cards).not.toContain('2025.10.19');
  });
});

describe('R4-02/R4-04 "最終データ更新" has one meaning and no fake freshness', () => {
  it('takes the newest confirmed update, not the first row of the page', () => {
    freezeClock();
    const html = renderV2HomePage(
      [],
      [
        update('2026-11-30T00:00:00Z'),
        update('2026-11-02T00:00:00Z'),
        update('2026-10-01T00:00:00Z'),
      ],
      { takken: [] },
      [takken],
    );
    expect(html).toContain('最終データ更新 <b>2026年11月30日</b>');
    expect(html).toContain('<b>2026年11月30日</b><span>最終データ更新</span>');
  });

  it('prefers the server-side aggregate over the fetched slice', () => {
    freezeClock();
    const html = renderV2HomePage(
      [],
      [update('2026-11-02T00:00:00Z')],
      { takken: [] },
      [takken],
      '2026-12-01T00:00:00Z',
    );
    expect(html).toContain('最終データ更新 <b>2026年12月1日</b>');
    expect(html).not.toContain('2026年11月2日');
  });

  it('shows the neutral "未確認" instead of today when nothing is confirmed', () => {
    freezeClock();
    const html = renderV2HomePage([], [], { takken: [] }, [takken]);
    // Before the fix the trust strip fell back to new Date() and rendered
    // "2026年12月11日" for a site with no confirmed fact.
    expect(html).toContain('最終データ更新 <b>未確認</b>');
    expect(html).not.toContain('最終データ更新 <b>2026年12月11日</b>');
    // Both places must agree: banner stats used to render "—" here.
    expect(html).toContain('<b>未確認</b><span>最終データ更新</span>');
    expect(html).not.toContain('<b>—</b><span>最終データ更新</span>');
  });
});

describe('R4-05 the home page no longer links to noindex parameter URLs', () => {
  it('points popular qualifications and field tiles at real destinations', () => {
    freezeClock();
    const html = renderV2HomePage([], [], { takken: [] }, [takken]);
    expect(html).not.toContain('href="/shikaku/?');
    expect(html).toContain('href="/shikaku/takken/"');
    expect(html).toContain('href="/shikaku/#field-realestate"');
    // The search form still submits to the directory itself.
    expect(html).toContain('action="/shikaku/"');
  });
});

describe('R4-03 the directory honours ?field= and validates it', () => {
  const lawItem = directoryItem({
    slug: 'gyoseishoshi',
    field: 'law',
    officialNameJa: '行政書士',
    aliasesJa: ['行政書士'],
  });

  it('filters the table to one field and marks the select', () => {
    const html = renderV2ShikakuDirectory(
      [takken, lawItem],
      '',
      'https://shikakucheck.com/shikaku/',
      true,
      'law',
    );
    expect(html).toContain('value="law" selected');
    expect(html.match(/<tr class="v2-qual-row"/g)?.length).toBe(1);
    expect(html).toContain('data-field="law"');
    expect(html).not.toContain('data-field="realestate"');
    expect(html).toContain('行政書士');
  });

  it('ignores an unknown field instead of breaking the page', () => {
    expect(normalizeFieldKey('law')).toBe('law');
    expect(normalizeFieldKey('__proto__')).toBe('');
    expect(normalizeFieldKey('toString')).toBe('');
    expect(normalizeFieldKey('')).toBe('');
    expect(normalizeFieldKey(null)).toBe('');
    const html = renderV2ShikakuDirectory(
      [takken, lawItem],
      '',
      'https://shikakucheck.com/shikaku/',
      false,
      '',
    );
    expect(html.match(/<tr class="v2-qual-row"/g)?.length).toBe(2);
  });
});
