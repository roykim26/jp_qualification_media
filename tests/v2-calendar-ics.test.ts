import { describe, expect, it } from 'vitest';
import { buildPublicCalendarEvents } from '../packages/schema/src/calendar.js';
import { buildCalendarIcs } from '../packages/schema/src/ics.js';
import type { PublicQualificationView } from '../apps/web/src/render.js';
import {
  renderV2QualificationPage,
  renderV2SchedulePage,
} from '../apps/web/src/render-v2.js';
import { hoikushi, hoikushiFacts } from './fixtures/v2-facts.js';

function vevents(ics: string): string[] {
  return ics.match(/BEGIN:VEVENT[\s\S]*?END:VEVENT/g) ?? [];
}

function field(block: string, name: string): string | null {
  const unfolded = block.replace(/\r\n /g, '');
  const match = unfolded.match(new RegExp(`^${name}(?:;[^:]*)?:(.*)$`, 'm'));
  return match ? match[1]!.trim() : null;
}

function view(): PublicQualificationView {
  return {
    qualification: hoikushi,
    status: 'verified',
    facts: hoikushiFacts(),
    officialVerifiedAt: '2026-11-30T00:00:00.000Z',
  };
}

describe('V2 schedule / ICS / updates wiring (T22)', () => {
  it('keeps single-event ICS equal to the annual ICS for count and fields', () => {
    const events = buildPublicCalendarEvents([hoikushi], hoikushiFacts());
    expect(events).toHaveLength(4);
    const annual = vevents(buildCalendarIcs(events, '保育士 2026'));
    expect(annual).toHaveLength(events.length);
    for (const event of events) {
      const single = vevents(buildCalendarIcs([event], '単体'));
      expect(single).toHaveLength(1);
      for (const name of ['UID', 'DTSTART', 'DTEND', 'SUMMARY', 'STATUS']) {
        expect(field(single[0]!, name)).toBe(
          field(
            annual.find(
              (block) => field(block, 'UID') === field(single[0]!, 'UID'),
            )!,
            name,
          ),
        );
      }
    }
    const allDay = annual.filter((block) =>
      block.replace(/\r\n /g, '').includes('DTSTART;VALUE=DATE:'),
    );
    expect(allDay).toHaveLength(events.length);
  });

  it('adds an ended status and per-fact ICS links on the detail page', () => {
    const html = renderV2QualificationPage(view(), 'annual');
    expect(html).toContain('2026年度の日程');
    expect(html).toContain('<span class="v2-ended">終了</span>');
    expect(html).toMatch(/\/ics\/hoikushi\/2026\/[^"]+\.ics/);
    expect(html).toContain('href="/shikaku/hoikushi/2026/"');
  });

  it('links schedule events to the annual page and keeps their ICS link', () => {
    const events = buildPublicCalendarEvents([hoikushi], hoikushiFacts());
    const html = renderV2SchedulePage(events);
    expect(html).toContain('href="/shikaku/hoikushi/2026/"');
    expect(html).toMatch(/\/ics\/hoikushi\/2026\/[^"]+\.ics/);
  });
});
