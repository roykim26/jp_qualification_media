import { afterEach, describe, expect, it } from 'vitest';
import {
  editorialAboutPage,
  editorialGuideEntries,
} from '../apps/web/src/editorial.js';
import { v2PageEnabled } from '../apps/web/src/design-v2.js';
import {
  renderV2AboutPage,
  renderV2GuideIndex,
  renderV2ShikakuDirectory,
  renderV2UpdatesPage,
} from '../apps/web/src/render-v2.js';
import type { QualificationDirectoryItem } from '../apps/web/src/render.js';
import type { PublicUpdateEvent } from '../packages/schema/src/updates.js';

const original = process.env.UI_V2_PAGE;

afterEach(() => {
  if (original === undefined) delete process.env.UI_V2_PAGE;
  else process.env.UI_V2_PAGE = original;
});

const event = {
  id: 'evt-1',
  eventType: 'system_change',
  eventLabel: '制度・方式の変更',
  qualification: { slug: 'test', officialNameJa: 'テスト資格' },
  factKey: 'exam_method',
  factLabel: '試験方式',
  examYear: 2026,
  previousValue: '旧方式',
  newValue: '新方式',
  affectedPages: [],
  createdAt: '2026-11-30T00:00:00Z',
  verifiedAt: '2026-11-30T00:00:00Z',
} as unknown as PublicUpdateEvent;

describe('V2 page switch', () => {
  it('enables only the pages named in UI_V2_PAGE', () => {
    process.env.UI_V2_PAGE = 'guide,about,shikaku';
    expect(v2PageEnabled('guide')).toBe(true);
    expect(v2PageEnabled('about')).toBe(true);
    expect(v2PageEnabled('shikaku')).toBe(true);
    expect(v2PageEnabled('updates')).toBe(false);
    process.env.UI_V2_PAGE = 'all';
    expect(v2PageEnabled('updates')).toBe(true);
  });
});

describe('V2 static-page renderer', () => {
  it('renders the guide index with the accepted shell and cards', () => {
    const html = renderV2GuideIndex(
      editorialGuideEntries(),
      'https://shikakucheck.com/guide/',
    );
    expect(html).toContain('--v2-paper:#FBFAF6');
    expect(html).toContain('class="v2-nav"');
    expect(html).toContain('class="v2-footer"');
    expect(html).toContain(
      'rel="canonical" href="https://shikakucheck.com/guide/"',
    );
    expect((html.match(/class="v2-guide-card"/g) ?? []).length).toBe(4);
    expect(html).toContain('資格試験ガイド');
  });

  it('links to the real legal and contact routes', () => {
    const html = renderV2GuideIndex(
      editorialGuideEntries(),
      'https://shikakucheck.com/guide/',
    );
    for (const href of [
      '/about/privacy/',
      '/about/terms/',
      '/about/advertising-policy/',
      '/about/contact/',
    ]) {
      expect(html).toContain(`href="${href}"`);
    }
    expect(html).not.toContain('/legal/');
  });

  it('renders about sections, toc and callout', () => {
    const page = editorialAboutPage('sources');
    expect(page).toBeDefined();
    const html = renderV2AboutPage(
      page!,
      'https://shikakucheck.com/about/sources/',
    );
    expect(html).toContain('情報源について');
    expect(html).toContain('class="v2-toc"');
    expect(html).toContain('class="v2-callout"');
    expect((html.match(/id="section-\d"/g) ?? []).length).toBe(3);
  });

  it('groups updates and keeps the item/card count honest', () => {
    const second = {
      ...event,
      id: 'evt-2',
      factKey: 'question_count',
      factLabel: '問題数',
      previousValue: '40問',
      newValue: '50問',
    } as unknown as PublicUpdateEvent;
    const html = renderV2UpdatesPage([event, second]);
    expect(html).toContain('2項目・1件を表示');
    expect(html).toContain('テスト資格の制度・方式を更新（2項目）');
    expect(html).toContain('問題数');
    expect(html).toContain('data-changes="2"');
  });

  it('renders the shikaku directory as a six-column table without inventing data', () => {
    const item = {
      slug: 'takken',
      officialNameJa: '宅地建物取引士',
      aliasesJa: ['宅建'],
      field: 'realestate',
      category: 'national',
      status: 'active',
      facts: [],
    } as unknown as QualificationDirectoryItem;
    const html = renderV2ShikakuDirectory(
      [item],
      '',
      'https://shikakucheck.com/shikaku/',
    );
    expect(html).toContain('--v2-paper:#FBFAF6');
    expect(html).toContain('class="v2-qual-table"');
    expect(html).toContain('data-qual-row');
    expect(html).toContain('data-label="試験日"');
    expect(html).toContain('data-label="申込締切"');
    expect(html).toContain('data-label="受験料"');
    expect(html).toContain('data-label="合格率"');
    expect(html).toContain('未確認');
    expect(html).toContain('data-qual-tab="upcoming"');
    expect(html).toContain(
      'rel="canonical" href="https://shikakucheck.com/shikaku/"',
    );
    expect(html).not.toContain('noindex');
    expect(renderV2ShikakuDirectory([item], '宅建')).toContain(
      'name="robots" content="noindex,nofollow"',
    );
  });
});
