import { escapeHtml } from '../../../packages/ui/src/index.js';
import { icon, illust, type IconName, type IllustName } from './assets-v3.js';
import {
  editorialComparisonPage,
  editorialComparisonSlugs,
  editorialGuidePage,
  type EditorialPage,
} from './editorial.js';
import { formatFactDisplayValue, formatUpdateDisplayValue } from './format.js';
import { formatDateOnlyJa, formatSiteDay } from './time.js';
import { launchQualifications } from '../../../packages/schema/src/qualifications.js';
import {
  buildPublicCalendarEvents,
  formatExamTemporalValue,
  type PublicCalendarEvent,
} from '../../../packages/schema/src/calendar.js';
import { summarizeQualificationFee } from '../../../packages/schema/src/fee.js';
import type {
  PublicFact,
  Qualification,
} from '../../../packages/schema/src/index.js';
import type { PublicQualificationComparison } from '../../../packages/schema/src/compare.js';
import type { PublicUpdateEvent } from '../../../packages/schema/src/updates.js';
import {
  buildPassRateRows,
  examStageLabel,
  factLabel,
  factScheduleEnded,
  isAnnualYearIndexable,
  missingReasonLabel,
  qualificationSectionHasContent,
  type PassRateRow,
  type PublicQualificationView,
  type QualificationDirectoryItem,
  type QualificationSection,
} from './render.js';
import { renderV2Document } from './design-v2.js';
import { parseSiteOrigin } from './config.js';

const guideCss = `
.v2-guide-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px}
.v2-guide-card{border:1px solid var(--v2-rule);background:var(--v2-surface);padding:20px;display:flex;flex-direction:column;gap:10px}
.v2-guide-card .cat{font-size:12px;color:var(--v2-muted);letter-spacing:.08em}
.v2-guide-card h2{font-family:var(--v2-serif);font-size:20px;line-height:1.5;color:var(--v2-ink);margin:0}
.v2-guide-card h2 a{text-decoration:none;color:inherit}
.v2-guide-card p{margin:0;font-size:14px;line-height:1.85}
.v2-guide-meta{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:6px 18px;font-size:12.5px;color:var(--v2-muted)}
.v2-guide-meta li{display:flex;align-items:center;gap:5px}
.v2-guide-meta li::before{content:"・";color:var(--v2-sand)}
.v2-guide-card .v2-btn{align-self:flex-start;margin-top:auto}
.v2-chips{display:flex;flex-wrap:wrap;gap:8px}
.v2-chips a{display:inline-flex;align-items:center;min-height:44px;padding:0 12px;border:1px solid var(--v2-sand);background:var(--v2-surface);text-decoration:none;font-size:13px;color:var(--v2-text)}
.v2-use-list{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
.v2-use-list li{border:1px solid var(--v2-rule);background:var(--v2-surface);padding:16px}
.v2-use-list b{display:block;font-family:var(--v2-serif);font-size:16px;color:var(--v2-ink);margin-bottom:6px}
.v2-use-list p{margin:0 0 10px;font-size:13px;line-height:1.8}
.v2-use-list a{font-size:13px}
.v2-guide-faq{margin:0;border-top:1px solid var(--v2-ink)}
.v2-guide-faq div{border-bottom:1px solid var(--v2-rule);padding:12px 0}
.v2-guide-faq dt{font-family:var(--v2-serif);font-size:15px;line-height:1.7;color:var(--v2-ink);margin:0 0 4px}
.v2-guide-faq dd{margin:0;font-size:13px;line-height:1.85;color:var(--v2-text)}
@media (max-width:767px){
  .v2-guide-grid{grid-template-columns:1fr;gap:14px}
  .v2-guide-card{padding:16px}
  .v2-guide-card h2{font-size:18px}
  .v2-use-list{grid-template-columns:1fr;gap:12px}
}
`;

const updatesCss = `
.v2-toolbar{border:1px solid var(--v2-rule);background:var(--v2-surface);padding:16px}
.v2-search-row{display:flex;align-items:center;gap:10px;height:46px;border:1px solid var(--v2-sand);padding:0 12px;background:var(--v2-surface)}
.v2-search-row svg{width:16px;height:16px;color:var(--v2-muted);flex:none}
.v2-search-row input{border:0;background:transparent;font:inherit;font-size:14px;width:100%;padding:0}
.v2-tabs{display:flex;flex-wrap:wrap;gap:4px;margin-top:14px;border-bottom:1px solid var(--v2-rule)}
.v2-tab{appearance:none;border:0;background:transparent;border-bottom:2px solid transparent;min-height:44px;padding:0 12px;font-size:13px;color:var(--v2-text);cursor:pointer;display:inline-flex;align-items:center;gap:5px}
.v2-tab .n{font-size:12px;color:var(--v2-muted)}
.v2-tab.is-active{border-bottom-color:var(--v2-indigo);color:var(--v2-indigo);font-weight:600}
.v2-update-count{display:flex;justify-content:space-between;gap:12px;font-size:12.5px;color:var(--v2-muted);margin:18px 0 8px}
.v2-update-item{display:grid;grid-template-columns:150px minmax(0,1fr) 110px;gap:24px;padding:20px 0;border-bottom:1px solid var(--v2-rule)}
.v2-update-item[hidden]{display:none}
.v2-update-cat{font-size:12px;color:var(--v2-muted);padding-top:2px}
.v2-update-main h2{font-family:var(--v2-serif);font-size:18px;line-height:1.55;margin:0 0 6px;color:var(--v2-ink)}
.v2-update-main p{margin:0 0 8px;font-size:13.5px;line-height:1.8;color:var(--v2-text)}
.v2-update-main .v2-update-link{margin:0 0 4px;font-size:12.5px}
.v2-update-main details{margin-top:4px}
.v2-update-main summary{font-size:12.5px;color:var(--v2-indigo);cursor:pointer;min-height:44px;display:flex;align-items:center}
.v2-update-table{width:100%;border-collapse:collapse;margin-top:8px;font-size:12.5px}
.v2-update-table th,.v2-update-table td{border-top:1px solid var(--v2-rule);padding:6px 8px;text-align:left;vertical-align:top}
.v2-update-table th{color:var(--v2-muted);font-weight:500;width:30%}
.v2-update-side{text-align:right;font-size:12px;color:var(--v2-muted);font-variant-numeric:tabular-nums}
.v2-update-side b{display:block;font-size:13px;color:var(--v2-text);font-weight:600}
.v2-empty{padding:32px 0;font-size:14px;color:var(--v2-muted)}
.v2-pager{display:flex;justify-content:center;padding:24px 0 0}
@media (max-width:767px){
  .v2-toolbar{padding:12px}
  .v2-tab{padding:0 8px}
  .v2-update-count{margin:14px 0 6px}
  .v2-update-item{grid-template-columns:1fr;gap:4px;padding:16px 0}
  .v2-update-cat{font-size:12px}
  .v2-update-main h2{font-size:17px}
  .v2-update-side{display:flex;gap:12px;align-items:center;text-align:left;margin-top:6px}
  .v2-update-side b{display:inline}
}
`;

const shikakuCss = `
.v2-shikaku-toolbar{border:1px solid var(--v2-rule);background:var(--v2-surface);padding:16px}
.v2-shikaku-search{display:flex;align-items:center;gap:10px;height:46px;border:1px solid var(--v2-sand);padding:0 12px;background:var(--v2-surface)}
.v2-shikaku-search svg{width:16px;height:16px;color:var(--v2-muted);flex:none}
.v2-shikaku-search input{border:0;background:transparent;font:inherit;font-size:14px;width:100%;padding:0}
.v2-shikaku-filters{display:grid;grid-template-columns:280px 220px;gap:12px;margin-top:10px;justify-content:start}
.v2-shikaku-filters label{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--v2-muted);white-space:nowrap}
.v2-shikaku-filters select{flex:1;height:44px;border:1px solid var(--v2-sand);background:var(--v2-surface);font:inherit;font-size:13px;padding:0 10px}
.v2-shikaku-tabs{display:flex;flex-wrap:wrap;gap:4px;margin-top:14px;border-bottom:1px solid var(--v2-rule)}
.v2-shikaku-tab{appearance:none;border:0;background:transparent;border-bottom:2px solid transparent;min-height:44px;padding:0 12px;font-size:13px;color:var(--v2-text);cursor:pointer;display:inline-flex;align-items:center;gap:5px}
.v2-shikaku-tab .n{font-size:12px;color:var(--v2-muted)}
.v2-shikaku-tab.is-active{border-bottom-color:var(--v2-indigo);color:var(--v2-indigo);font-weight:600}
.v2-shikaku-count{display:flex;justify-content:space-between;gap:12px;font-size:12.5px;color:var(--v2-muted);margin:18px 0 8px}
.v2-qual-table{width:100%;border-collapse:collapse;table-layout:fixed}
.v2-qual-table th{font-size:12px;font-weight:600;letter-spacing:.06em;color:var(--v2-muted);text-align:left;padding:8px 12px;background:var(--v2-thead);border-top:1px solid var(--v2-rule);border-bottom:1px solid var(--v2-rule)}
.v2-qual-table th:nth-child(1){width:27%}
.v2-qual-table th:nth-child(2){width:18%}
.v2-qual-table th:nth-child(3){width:15%}
.v2-qual-table th:nth-child(4){width:14%}
.v2-qual-table th:nth-child(5){width:11%}
.v2-qual-table th:nth-child(6){width:15%}
.v2-qual-row[hidden]{display:none}
.v2-qual-row td{padding:14px 12px;border-bottom:1px solid var(--v2-rule);vertical-align:top;font-size:13px;line-height:1.6}
.v2-qual-row:hover{background:rgba(31,58,95,.03)}
.c-name a{font-weight:600;font-size:15px;color:var(--v2-ink);text-decoration:none;display:block}
.c-name a:hover{text-decoration:underline}
.c-name .alias{display:block;font-size:12px;color:var(--v2-muted);margin-top:2px}
.v2-qual-tags{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}
.v2-qual-tags span{font-size:12px;color:var(--v2-muted);border:1px solid var(--v2-rule);padding:1px 6px;background:var(--v2-paper)}
.v2-qual-date b{display:block;font-size:14px;font-weight:600;color:var(--v2-ink);font-variant-numeric:tabular-nums;white-space:nowrap}
.v2-qual-date small,.v2-qual-fee small,.v2-qual-pass small{display:block;font-size:12px;color:var(--v2-muted);margin-top:2px}
.v2-qual-fee b{font-size:14px;color:var(--v2-ink);font-variant-numeric:tabular-nums;white-space:nowrap}
.v2-qual-pass b{font-size:15px;color:var(--v2-ink);font-variant-numeric:tabular-nums}
.v2-qual-pass .none{color:var(--v2-muted);font-size:12px}
.v2-qual-status{text-align:right}
.v2-qual-status span{display:inline-flex;align-items:center;font-size:12px;padding:3px 8px;border:1px solid transparent;white-space:nowrap}
.v2-qual-status .is-upcoming{color:var(--v2-indigo);background:var(--v2-indigo-soft);border-color:#D6E3F2}
.v2-qual-status .is-open{color:var(--v2-moss);background:#EAF4EF;border-color:#CFE6DA}
.v2-qual-status .is-anytime{color:var(--v2-moss);background:#EAF4EF;border-color:#CFE6DA}
.v2-qual-status .is-unknown{color:var(--v2-muted);background:var(--v2-paper);border-color:var(--v2-rule)}
.v2-qual-status .is-closed{color:var(--v2-muted);background:var(--v2-paper);border-color:var(--v2-rule)}
.v2-qual-empty{padding:32px 0;font-size:14px;color:var(--v2-muted)}
.v2-qual-note{font-size:12px;line-height:1.7;color:var(--v2-muted);margin:10px 0 0}
@media (max-width:767px){
  .v2-shikaku-toolbar{padding:12px}
  .v2-shikaku-filters{grid-template-columns:1fr;gap:8px}
  .v2-shikaku-tab{padding:0 8px}
  .v2-qual-table,.v2-qual-table tbody{display:block}
  .v2-qual-table thead{display:none}
  .v2-qual-row{display:grid;grid-template-columns:1fr 1fr;gap:0 16px;position:relative;padding:16px 0;border-bottom:1px solid var(--v2-rule)}
  .v2-qual-row td{display:flex;align-items:baseline;justify-content:space-between;gap:8px;padding:7px 0;border:0;font-size:12px;text-align:left}
  .v2-qual-row .c-name{grid-column:1/-1;display:block;padding:0 76px 12px 0}
  .v2-qual-row .c-name a{font-size:15px;line-height:1.5}
  .v2-qual-row .c-status{position:absolute;right:0;top:15px;display:block;padding:0;text-align:right}
  .v2-qual-row .c-status::before{display:none}
  .v2-qual-row .c-exam,.v2-qual-row .c-deadline,.v2-qual-row .c-fee,.v2-qual-row .c-pass{border-top:1px solid var(--v2-rule)}
  .v2-qual-row .c-exam::before,.v2-qual-row .c-deadline::before,.v2-qual-row .c-fee::before,.v2-qual-row .c-pass::before{content:attr(data-label);color:var(--v2-muted);font-weight:400;flex:none}
  .v2-qual-date b,.v2-qual-fee b,.v2-qual-pass b{font-size:13px;text-align:right;white-space:normal}
  .v2-qual-date small,.v2-qual-fee small,.v2-qual-pass small{display:none}
  .v2-qual-empty{padding:24px 0}
}
@media (max-width:380px){
  .v2-qual-row .c-exam,.v2-qual-row .c-deadline,.v2-qual-row .c-fee,.v2-qual-row .c-pass{display:block}
  .v2-qual-row .c-exam::before,.v2-qual-row .c-deadline::before,.v2-qual-row .c-fee::before,.v2-qual-row .c-pass::before{display:block;margin-bottom:2px}
  .v2-qual-date b,.v2-qual-fee b,.v2-qual-pass b{text-align:left;white-space:normal}
}
`;

const aboutCss = `
.v2-about-layout{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:40px;padding:40px 0 0}
.v2-about-aside{position:sticky;top:84px;align-self:start}
.v2-toc{border:1px solid var(--v2-rule);background:var(--v2-surface);padding:16px}
.v2-toc b{display:block;font-size:12px;letter-spacing:.1em;color:var(--v2-muted);margin-bottom:8px}
.v2-toc ol{list-style:none;margin:0;padding:0;counter-reset:toc}
.v2-toc li{counter-increment:toc;border-top:1px solid var(--v2-rule)}
.v2-toc li:first-child{border-top:0}
.v2-toc a{display:flex;gap:10px;align-items:center;min-height:44px;text-decoration:none;font-size:12.5px;color:var(--v2-text)}
.v2-toc a::before{content:counter(toc,decimal-leading-zero);font-size:12px;color:var(--v2-muted)}
.v2-aside-card{border:1px solid var(--v2-rule);background:var(--v2-surface);padding:16px;margin-top:16px}
.v2-aside-card b{display:block;font-size:12px;color:var(--v2-muted);margin-bottom:8px}
.v2-aside-card a{display:flex;align-items:center;justify-content:space-between;min-height:44px;text-decoration:none;font-size:13px;border-top:1px solid var(--v2-rule)}
.v2-aside-card a:first-of-type{border-top:0}
.v2-callout{border:1px solid var(--v2-rule);background:var(--v2-surface);padding:16px 18px;margin:0 0 28px;font-size:13.5px;line-height:1.85}
.v2-callout b{color:var(--v2-ink)}
@media (max-width:1023px){
  .v2-about-layout{grid-template-columns:1fr;gap:20px}
  .v2-about-aside{position:static;order:-1}
  .v2-toc ol{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 16px}
}
@media (max-width:767px){
  .v2-about-layout{padding-top:24px}
  .v2-toc ol{grid-template-columns:1fr}
}
`;

function hrefAttr(href: string): string {
  return escapeHtml(href);
}

/** Stage label from the stored dimensions, never inferred from display text. */
function factStage(fact: PublicFact): string | null {
  return examStageLabel(fact);
}

function eventStage(event: PublicCalendarEvent): string | null {
  return examStageLabel(event);
}

/**
 * Localized missing reason for the coverage fields a section renders. Codes
 * come from the API (`view.missingReasons` / compare cells); an unknown code is
 * never echoed to the reader.
 */
function sectionMissingReason(
  missingReasons: Record<string, string> | undefined,
  fields: readonly string[],
): string | null {
  if (!missingReasons) return null;
  for (const [key, reason] of Object.entries(missingReasons)) {
    if (key === '*' || fields.some((field) => key.startsWith(field))) {
      return missingReasonLabel(reason);
    }
  }
  return null;
}

const DETAIL_SECTION_FIELDS: Record<QualificationSection, readonly string[]> = {
  overview: [],
  annual: [
    'exam_date',
    'application_deadline',
    'application_open',
    'result_date',
  ],
  application: [
    'application_method',
    'application_deadline',
    'application_rule',
    'fee',
    'eligibility',
    'payment_requirement',
  ],
  'exam-content': [
    'exam_method',
    'exam_subjects',
    'exam_time',
    'passing_standard',
    'question_format',
    'question_count',
  ],
  'pass-rate': ['pass_rate'],
};

function siteAbsolute(path: string): string {
  try {
    const origin = parseSiteOrigin(process.env.SITE_ORIGIN);
    return origin ? `${origin}${path}` : path;
  } catch {
    return path;
  }
}

type CoverageStats = {
  published: number;
  withPassRate: number;
  multiYearPassRate: number;
  currentYearSchedule: number;
};

/**
 * Coverage is counted from approved facts/calendar only. No denominator is
 * inferred: qualifications without published statistics simply lower the count.
 */
function renderCoverageBar(stats: CoverageStats, year: number): string {
  return `<aside class="v2-coverage" aria-label="データカバレッジ"><div class="v2-container"><p class="v2-coverage-title">データカバレッジ</p><dl><div><dt>公開資格</dt><dd>${stats.published}</dd></div><div><dt>合格率あり</dt><dd>${stats.withPassRate}</dd></div><div><dt>多年の合格率統計</dt><dd>${stats.multiYearPassRate}</dd></div><div><dt>${year}年の公式日程あり</dt><dd>${stats.currentYearSchedule}</dd></div></dl><p class="v2-coverage-note">公式未公布・未収集の項目はこの数に含めず、推測で補いません。各数は公開済みの承認事実にもとづきます。</p></div></aside>`;
}

function factsCoverage(
  facts: readonly PublicFact[],
  events: readonly PublicCalendarEvent[],
  published: number,
): CoverageStats {
  const currentYear = Number(jstToday().slice(0, 4));
  const passSlugs = new Set<string>();
  const passYears = new Map<string, Set<number>>();
  for (const fact of facts) {
    if (!/^pass_rate/.test(fact.factKey)) continue;
    passSlugs.add(fact.qualificationSlug);
    const years = passYears.get(fact.qualificationSlug) ?? new Set<number>();
    years.add(fact.examYear);
    passYears.set(fact.qualificationSlug, years);
  }
  const scheduleSlugs = new Set(
    events
      .filter(
        (event) =>
          (event.type === 'exam_date' || event.type === 'exam_period') &&
          event.examYear === currentYear,
      )
      .map((event) => event.qualification.slug),
  );
  return {
    published,
    withPassRate: passSlugs.size,
    multiYearPassRate: [...passYears.values()].filter(
      (years) => years.size >= 2,
    ).length,
    currentYearSchedule: scheduleSlugs.size,
  };
}

function guideMinutes(page: EditorialPage): number {
  const characters = page.sections
    .flatMap((section) => [
      section.heading,
      ...section.paragraphs,
      ...(section.items ?? []),
    ])
    .join('');
  return Math.max(1, Math.ceil(characters.length / 500));
}

export function renderV2GuideIndex(
  entries: readonly { slug: string; page: EditorialPage }[],
  canonical?: string,
): string {
  const cards = entries
    .map(({ slug, page }) => {
      const items = page.sections.reduce(
        (total, section) => total + (section.items?.length ?? 0),
        0,
      );
      const check = items
        ? `確認項目 ${items}件`
        : `観点 ${page.sections.length}つ`;
      return `<article class="v2-guide-card"><p class="cat">${escapeHtml(page.eyebrow)}</p><h2><a href="/guide/${hrefAttr(slug)}/">${escapeHtml(page.title)}</a></h2><p>${escapeHtml(page.description)}</p><ul class="v2-guide-meta"><li>読了目安 ${guideMinutes(page)}分</li>${page.audience ? `<li>対象：${escapeHtml(page.audience)}</li>` : ''}<li>${check}</li></ul><a class="v2-btn v2-btn--ghost" href="/guide/${hrefAttr(slug)}/">ガイドを読む →</a></article>`;
    })
    .join('');
  const quals = launchQualifications
    .slice(0, 6)
    .map(
      (qualification) =>
        `<a href="/shikaku/${hrefAttr(qualification.slug)}/">${escapeHtml(qualification.officialNameJa)}</a>`,
    )
    .join('');
  const main = `<div class="v2-container">
    <nav class="v2-breadcrumb" aria-label="パンくず"><a href="/">ホーム</a><span>›</span><span>ガイド</span></nav>
    <div class="v2-intro"><p class="v2-eyebrow">受験準備とデータの見方</p><h1>資格試験ガイド</h1><p class="v2-lead">資格試験の情報を確認し、申込みや学習の計画を立てるための基本的な考え方を整理します。日付・費用・制度は、各資格の公式情報ページで確認してください。</p><div class="v2-meta"><span>${entries.length}本のガイド</span><span>読了目安 1分</span><span>最終更新 2026年12月4日</span></div></div>
  </div>
  <div class="v2-band"><div class="v2-container v2-band-inner"><div class="v2-band-item"><span class="n">01</span><b>年度をそろえる</b><p>前年度の値を今年度に流用しない。</p></div><div class="v2-band-item"><span class="n">02</span><b>出典をたどる</b><p>公式ページのURLと確認日を残す。</p></div><div class="v2-band-item"><span class="n">03</span><b>更新日を見る</b><p>いつ時点の情報かを先に確認する。</p></div></div></div>
  <div class="v2-container">
    <section class="v2-section"><div class="v2-section-head"><h2>確認のための基礎知識</h2><span class="count">${entries.length}本</span></div><div class="v2-guide-grid">${cards}</div></section>
    <section class="v2-section" id="how-to-use"><div class="v2-section-head"><h2>サイトの使い方</h2></div><ol class="v2-use-list"><li><b>資格を探す</b><p>資格名や分野から一覧を絞り込み、試験日・申込締切・受験料を確認します。</p><a href="/shikaku/">資格一覧を見る →</a></li><li><b>公式情報を確かめる</b><p>各ページの出典リンクと確認日を見て、申込み前に実施機関の公式案内を確認します。</p><a href="/about/sources/">情報源について →</a></li><li><b>比較して計画する</b><p>複数の資格を並べたり、合格率データや更新履歴から学習計画を立てます。</p><a href="/compare/">資格を比較する →</a></li></ol></section>
    <section class="v2-section" id="faq"><div class="v2-section-head"><h2>よくある質問</h2></div><dl class="v2-guide-faq"><div><dt>掲載されている情報は公式ですか？</dt><dd>本サイトは非公式の参考情報サイトです。掲載内容は各試験実施機関の公式発表を出典として整理しています。<a href="/about/sources/">情報源について</a>をご覧ください。</dd></div><div><dt>情報はいつ更新されますか？</dt><dd>公式発表を確認できた時点で更新します。更新内容は<a href="/updates/">更新情報</a>に記録しています。</dd></div><div><dt>合格率が表示されない資格があるのはなぜですか？</dt><dd>公式の統計が未公表・未確認の場合、推測値は表示しません。公開できた統計のみ<a href="/pass-rate/">合格率データ</a>に掲載しています。</dd></div><div><dt>申込締切や試験日はどこで確認できますか？</dt><dd>各資格ページの「申込み・受験資格」と「年度日程」、または<a href="/schedule/">試験日程一覧</a>で確認できます。</dd></div><div><dt>資格を並べて比較できますか？</dt><dd><a href="/compare/">資格比較</a>で、公式情報をもとに複数の資格を並べて確認できます。</dd></div></dl></section>
    <section class="v2-section"><div class="v2-section-head"><h2>関連する資格</h2><a href="/shikaku/">資格一覧（22資格）→</a></div><div class="v2-chips">${quals}</div></section>
    <section class="v2-section"><div class="v2-section-head"><h2>関連ページ</h2></div><div class="v2-chips"><a href="/compare/">資格比較</a><a href="/pass-rate/">合格率データ</a><a href="/schedule/">試験日程</a><a href="/updates/">更新情報</a></div></section>
  </div>`;
  return renderV2Document({
    title: '資格試験ガイド｜シカクチェック',
    description:
      '資格試験の公式情報を確認し、申込みや学習の計画を立てるためのガイド。年度・出典・更新日の見方を整理します。',
    canonical,
    current: 'guide',
    main,
    css: guideCss,
    showCookie: Boolean(process.env.GA_MEASUREMENT_ID),
    structuredData: {
      type: 'webpage',
      breadcrumbs: [{ name: 'ホーム', path: '/' }, { name: '資格試験ガイド' }],
    },
  });
}

export function renderV2EditorialPage(
  page: EditorialPage,
  kind: 'guide' | 'about' | 'comparison',
  canonical?: string,
): string {
  const sections = page.sections
    .map(
      (section, index) =>
        `<h2 id="section-${index + 1}">${escapeHtml(section.heading)}</h2>${section.paragraphs
          .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
          .join(
            '',
          )}${section.items?.length ? `<ul>${section.items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>` : ''}${section.links?.length ? `<ul>${section.links.map((link) => `<li><a href="${hrefAttr(link.href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(link.label)}</a></li>`).join('')}</ul>` : ''}`,
    )
    .join('');
  const related = page.related
    .map(
      (item) =>
        `<a href="${hrefAttr(item.href)}">${escapeHtml(item.label)}</a>`,
    )
    .join('');
  const relatedQualifications =
    kind === 'guide'
      ? (page.compareQuery ?? '')
          .split(',')
          .map((slug) => slug.trim())
          .map((slug) =>
            launchQualifications.find(
              (qualification) => qualification.slug === slug,
            ),
          )
          .filter((qualification): qualification is Qualification =>
            Boolean(qualification),
          )
      : [];
  const relatedQualificationLinks = relatedQualifications
    .map(
      (qualification) =>
        `<a href="/shikaku/${hrefAttr(qualification.slug)}/">${escapeHtml(qualification.officialNameJa)}</a>`,
    )
    .join('');
  const crumbs =
    kind === 'guide'
      ? `<a href="/">ホーム</a><span>›</span><a href="/guide/">ガイド</a><span>›</span><span>${escapeHtml(page.title)}</span>`
      : kind === 'comparison'
        ? `<a href="/">ホーム</a><span>›</span><a href="/compare/">資格比較</a><span>›</span><span>${escapeHtml(page.title)}</span>`
        : `<a href="/">ホーム</a><span>›</span><span>${escapeHtml(page.title)}</span>`;
  const main = `<div class="v2-container">
    <nav class="v2-breadcrumb" aria-label="パンくず">${crumbs}</nav>
    <div class="v2-intro"><p class="v2-eyebrow">${escapeHtml(page.eyebrow)}</p><h1>${escapeHtml(page.title)}</h1><p class="v2-lead">${escapeHtml(page.description)}</p>${kind === 'comparison' && page.compareQuery ? `<p><a class="v2-btn v2-btn--primary" href="/compare/?qualifications=${encodeURIComponent(page.compareQuery)}">公式情報で比較する</a></p>` : ''}</div>
    <div class="v2-section"><article class="v2-prose">${sections}</article>${relatedQualificationLinks ? `<div class="v2-section-head v2-section-head--spaced"><h2>関連する資格</h2></div><div class="v2-chips">${relatedQualificationLinks}</div>` : ''}<div class="v2-section-head v2-section-head--spaced"><h2>関連ページ</h2></div><div class="v2-related">${related}</div></div>
  </div>`;
  return renderV2Document({
    title: `${page.title}｜シカクチェック`,
    description: page.description,
    canonical,
    current:
      kind === 'guide' ? 'guide' : kind === 'comparison' ? 'compare' : '',
    main,
    css: guideCss + aboutCss,
    showCookie: Boolean(process.env.GA_MEASUREMENT_ID),
    structuredData:
      kind === 'guide'
        ? {
            type: 'article',
            articleSection: page.eyebrow,
            breadcrumbs: [
              { name: 'ホーム', path: '/' },
              { name: '資格試験ガイド', path: '/guide/' },
              { name: page.title },
            ],
          }
        : {
            type: 'webpage',
            breadcrumbs:
              kind === 'comparison'
                ? [
                    { name: 'ホーム', path: '/' },
                    { name: '資格比較', path: '/compare/' },
                    { name: page.title },
                  ]
                : [{ name: 'ホーム', path: '/' }, { name: page.title }],
          },
  });
}

export function renderV2AboutPage(
  page: EditorialPage,
  canonical?: string,
): string {
  const toc = page.sections
    .map(
      (section, index) =>
        `<li><a href="#section-${index + 1}">${escapeHtml(section.heading)}</a></li>`,
    )
    .join('');
  const sections = page.sections
    .map(
      (section, index) =>
        `<h2 id="section-${index + 1}">${escapeHtml(section.heading)}</h2>${section.paragraphs
          .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
          .join(
            '',
          )}${section.items?.length ? `<ul>${section.items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>` : ''}${section.links?.length ? `<ul>${section.links.map((link) => `<li><a href="${hrefAttr(link.href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(link.label)}</a></li>`).join('')}</ul>` : ''}`,
    )
    .join('');
  const related = page.related
    .map(
      (item) =>
        `<a href="${hrefAttr(item.href)}">${escapeHtml(item.label)}<span aria-hidden="true">→</span></a>`,
    )
    .join('');
  const main = `<div class="v2-container">
    <nav class="v2-breadcrumb" aria-label="パンくず"><a href="/">ホーム</a><span>›</span><a href="/about/sources/">情報源について</a><span>›</span><span>${escapeHtml(page.title)}</span></nav>
    <div class="v2-intro"><p class="v2-eyebrow">${escapeHtml(page.eyebrow)}</p><h1>${escapeHtml(page.title)}</h1><p class="v2-lead">${escapeHtml(page.description)}</p><div class="v2-meta"><span>最終更新 2026年12月4日</span><span>編集 シカクチェック編集部</span><span>非公式サイト</span></div></div>
    <div class="v2-about-layout"><div><div class="v2-callout"><b>このページの要点：</b>公式ページだけを出典にし、保存記録と差分を確認してから公開します。確認できない値は「未確認」と表示し、推測で埋めません。</div><article class="v2-prose">${sections}</article></div>
    <aside class="v2-about-aside"><nav class="v2-toc" aria-label="目次"><b>目次</b><ol>${toc}</ol></nav><div class="v2-aside-card"><b>関連ページ</b>${related}</div><div class="v2-aside-card"><b>公式ソースについて</b><a href="/about/sources/">情報源について<span aria-hidden="true">→</span></a></div></aside></div>
  </div>`;
  return renderV2Document({
    title: `${page.title}｜シカクチェック`,
    description: page.description,
    canonical,
    current: '',
    main,
    css: aboutCss,
    showCookie: Boolean(process.env.GA_MEASUREMENT_ID),
    structuredData: {
      type: 'webpage',
      breadcrumbs: [
        { name: 'ホーム', path: '/' },
        { name: '情報源について', path: '/about/sources/' },
        { name: page.title },
      ],
    },
  });
}

export type V2UpdatesOptions = {
  page?: number;
  hasMore?: boolean;
  filtered?: boolean;
  qualification?: string;
  canonical?: string;
};

type V2UpdateGroup = {
  category: string;
  tab: string;
  qualification: string;
  slug: string;
  title: string;
  date: string;
  changes: number;
  rows: { id: string; label: string; before: string | null; after: string }[];
};

function updateTab(eventType: string): string {
  if (eventType === 'system_change') return '制度・方式';
  if (eventType === 'result_date') return '合格発表';
  if (
    eventType === 'schedule_change' ||
    eventType === 'application_open' ||
    eventType === 'application_deadline' ||
    eventType === 'exam_date'
  )
    return '日程';
  return 'その他';
}

function updateCategory(eventType: string): string {
  const map: Record<string, string> = {
    system_change: '制度・方式の変更',
    result_date: '合格発表日の変更',
    schedule_change: '日程の変更',
    application_open: '申込開始の変更',
    application_deadline: '締切の変更',
    exam_date: '試験日の変更',
    fee_change: '料金の変更',
    eligibility_change: '受験資格の変更',
    statistics_update: '統計データの変更',
  };
  return map[eventType] ?? '公式情報の変更';
}

function groupUpdates(events: PublicUpdateEvent[]): V2UpdateGroup[] {
  const groups = new Map<string, V2UpdateGroup>();
  for (const event of events) {
    const key = [
      event.qualification.slug,
      event.eventType,
      event.examYear,
      event.createdAt.slice(0, 10),
    ].join('|');
    const row = {
      id: event.id,
      label: event.factLabel || event.factKey,
      before: event.previousValue
        ? formatUpdateDisplayValue(event.factKey, event.previousValue)
        : null,
      after: formatUpdateDisplayValue(event.factKey, event.newValue),
    };
    const current = groups.get(key);
    if (current) {
      current.rows.push(row);
      current.changes += 1;
      continue;
    }
    groups.set(key, {
      category: updateCategory(event.eventType),
      tab: updateTab(event.eventType),
      qualification: event.qualification.officialNameJa,
      slug: event.qualification.slug,
      title: event.eventLabel.replace(/の変更$/, ''),
      date: event.createdAt,
      changes: 1,
      rows: [row],
    });
  }
  return Array.from(groups.values());
}

export function renderV2UpdatesPage(
  events: PublicUpdateEvent[],
  options: V2UpdatesOptions = {},
): string {
  const groups = groupUpdates(events);
  const totalChanges = groups.reduce((sum, group) => sum + group.changes, 0);
  const grouped = new Map<string, V2UpdateGroup[]>();
  for (const group of groups) {
    const list = grouped.get(group.tab) ?? [];
    list.push(group);
    grouped.set(group.tab, list);
  }
  const tabs = ['すべて', '制度・方式', '合格発表', '日程', 'その他'];
  const tabCount = (tab: string): number =>
    tab === 'すべて'
      ? totalChanges
      : groups
          .filter((group) => group.tab === tab)
          .reduce((sum, group) => sum + group.changes, 0);
  const cards = groups
    .map((group) => {
      const rows = group.rows
        .map(
          (row) =>
            `<tr><th scope="row"><a href="/updates/${escapeHtml(encodeURIComponent(row.id))}/">${escapeHtml(row.label)}</a></th><td>${row.before ? escapeHtml(row.before) : '<span class="v2-muted">未登録</span>'}</td><td>${escapeHtml(row.after)}</td></tr>`,
        )
        .join('');
      const first = group.rows[0];
      const summary = first
        ? `${first.label}を ${first.before ? `${first.before} → ` : ''}${first.after} に更新`
        : '';
      return `<article class="v2-update-item" data-cat="${escapeHtml(group.tab)}" data-search="${escapeHtml(`${group.qualification} ${group.title} ${group.category} ${group.rows.map((row) => row.label).join(' ')}`)}" data-changes="${group.changes}"><div class="v2-update-cat">${escapeHtml(group.category)}</div><div class="v2-update-main"><h2>${escapeHtml(group.qualification)}の${escapeHtml(group.title)}を更新${group.changes > 1 ? `（${group.changes}項目）` : ''}</h2><p>${escapeHtml(summary)}</p><p class="v2-update-link"><a href="/shikaku/${encodeURIComponent(group.slug)}/">${escapeHtml(group.qualification)}のページを見る →</a></p><details><summary>変更内容 ${group.changes}項目を表示</summary><table class="v2-update-table"><thead><tr><th scope="col">項目</th><th scope="col">変更前</th><th scope="col">変更後</th></tr></thead><tbody>${rows}</tbody></table></details></div><div class="v2-update-side"><b>${group.changes}項目</b><span>${escapeHtml(formatSiteDay(group.date))}</span></div></article>`;
    })
    .join('');
  const countText = `${totalChanges}項目・${groups.length}件`;
  const pager = options.hasMore
    ? `<div class="v2-pager"><a class="v2-btn v2-btn--ghost" href="/updates/?page=${(options.page ?? 1) + 1}">次の20件を表示 →</a></div>`
    : '';
  const filteredNote = options.filtered
    ? `<p class="v2-meta">「${escapeHtml(options.qualification ?? '')}」で絞り込み中　<a href="/updates/">絞り込みを解除</a></p>`
    : '';
  const main = `<div class="v2-container">
    <nav class="v2-breadcrumb" aria-label="パンくず"><a href="/">ホーム</a><span>›</span><span>更新情報</span></nav>
    <div class="v2-intro"><p class="v2-eyebrow">公式事実の変更・訂正</p><h1>更新情報</h1><p class="v2-lead">承認済みの公式事実に変更や訂正があった場合に、変更前後の値、対象資格、影響ページ、公式ソースを記録します。単なるページ確認やデザイン変更は掲載しません。</p><div class="v2-meta"><span>${totalChanges}項目の変更</span><span>${groups.length}件の更新</span><span>掲載日 ${groups[0] ? escapeHtml(formatSiteDay(groups[0].date)) : '—'}</span><span><a href="/updates/feed.xml">RSSフィード</a></span></div>${filteredNote}</div>
  </div>
  <div class="v2-container"><div class="v2-section"><div class="v2-toolbar"><div class="v2-search-row"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path></svg><label class="v2-sr" for="v2-update-q">資格名で検索</label><input id="v2-update-q" type="search" placeholder="資格名で検索（例：保育士、2級建築）"></div><div class="v2-tabs" role="tablist" aria-label="更新の種類">${tabs.map((tab) => `<button class="v2-tab${tab === 'すべて' ? ' is-active' : ''}" type="button" role="tab" aria-selected="${tab === 'すべて'}" data-tab="${tab}">${tab}<span class="n">${tabCount(tab)}</span></button>`).join('')}</div></div><div class="v2-update-count"><span id="v2-update-count">${countText}を表示</span><span>同日の変更はまとめて記録しています。</span></div><div id="v2-update-list">${cards || '<p class="v2-empty">該当する更新はありません。</p>'}</div>${pager}</div></div>`;
  const js = `
(function(){
  var q=document.getElementById('v2-update-q');
  var tabs=document.querySelectorAll('[data-tab]');
  var list=document.getElementById('v2-update-list');
  var count=document.getElementById('v2-update-count');
  var active='すべて';
  function apply(){
    var term=(q&&q.value||'').trim().toLowerCase();
    var items=list?list.querySelectorAll('.v2-update-item'):[];
    var shown=0,changes=0;
    Array.prototype.forEach.call(items,function(item){
      var ok=(active==='すべて'||item.dataset.cat===active)&&(!term||item.dataset.search.toLowerCase().indexOf(term)>=0);
      item.hidden=!ok;
      if(ok){shown++;changes+=Number(item.dataset.changes||0);}
    });
    if(count) count.textContent=changes+'項目・'+shown+'件を表示';
    var empty=list?list.querySelector('.v2-empty'):null;
    if(empty) empty.hidden=shown>0;
  }
  if(q) q.addEventListener('input',apply);
  Array.prototype.forEach.call(tabs,function(tab){tab.addEventListener('click',function(){active=tab.dataset.tab;Array.prototype.forEach.call(tabs,function(other){other.classList.toggle('is-active',other===tab);other.setAttribute('aria-selected',String(other===tab));});apply();});});
})();`;
  return renderV2Document({
    title: '更新情報｜シカクチェック',
    description:
      '承認済みの公式事実に変更・訂正があった場合の変更前後、対象資格、影響ページ、公式ソースを記録します。',
    canonical: options.canonical,
    current: 'updates',
    main,
    css: updatesCss,
    // ADR 0002 §2: the filtered and paginated variants are parameter duplicates
    // of /updates/, so only the bare list stays indexable.
    noindex: Boolean(options.filtered) || (options.page ?? 1) > 1,
    showCookie: Boolean(process.env.GA_MEASUREMENT_ID),
    structuredData: {
      type: 'webpage',
      breadcrumbs: [{ name: 'ホーム', path: '/' }, { name: '更新情報' }],
    },
  }).replace('</body>', `<script>${js}</script></body>`);
}

const FIELD_LABELS: Record<string, string> = {
  law: '法律',
  accounting: '会計',
  finance: '金融',
  it: 'IT',
  business: 'ビジネス',
  realestate: '不動産',
  care: '介護・福祉',
  construction: '建設',
  security: '危険物',
};

/**
 * Whitelists a `?field=` value against `FIELD_LABELS` so a hand-written query
 * string can never inject an unknown filter. Exported so the server reuses this
 * single source of truth instead of keeping a second copy of the key list.
 */
export function normalizeFieldKey(value: string | null | undefined): string {
  if (typeof value !== 'string' || !value) return '';
  return Object.prototype.hasOwnProperty.call(FIELD_LABELS, value) ? value : '';
}

const CATEGORY_LABELS: Record<string, string> = {
  national: '国家資格',
  public: '公的資格',
  private: '民間資格',
};

function jstToday(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function compactDate(value: string | null | undefined): string {
  if (!value) return '未確認';
  return value.slice(0, 10).replaceAll('-', '.');
}

function dateTimeNote(event: PublicCalendarEvent): string {
  if (event.type === 'exam_period' && event.endValue) {
    const end = event.endValue.slice(0, 10);
    const start = (event.dateValue ?? '').slice(0, 10);
    if (end !== start) return `〜${compactDate(end)}`;
  }
  const match = /T(\d{2}:\d{2})/.exec(event.startValue ?? '');
  if (match) return `${match[1]}開始`;
  return event.label;
}

function daysUntil(value: string | null): number | null {
  if (!value) return null;
  const target = Date.parse(`${value.slice(0, 10)}T00:00:00+09:00`);
  if (!Number.isFinite(target)) return null;
  const today = Date.parse(`${jstToday()}T00:00:00+09:00`);
  return Math.ceil((target - today) / 86400000);
}

type ShikakuBucket = 'upcoming' | 'anytime' | 'unknown' | 'closed';

function latestFact(
  facts: readonly PublicFact[],
  match: (fact: PublicFact) => boolean,
): PublicFact | null {
  return (
    [...facts]
      .filter(match)
      .sort(
        (left, right) =>
          right.examYear - left.examYear ||
          (right.verifiedAt ?? '').localeCompare(left.verifiedAt ?? ''),
      )[0] ?? null
  );
}

export function renderV2ShikakuDirectory(
  items: readonly QualificationDirectoryItem[],
  query = '',
  canonical?: string,
  parameterVariant = false,
  field = '',
): string {
  const factsBySlug = new Map<string, PublicFact[]>();
  for (const item of items) {
    factsBySlug.set(item.slug, [...(item.facts ?? [])]);
  }
  const allFacts = items.flatMap((item) => item.facts ?? []);
  const events = buildPublicCalendarEvents(
    items.map((item) => ({
      slug: item.slug,
      officialNameJa: item.officialNameJa,
      aliasesJa: item.aliasesJa,
      field: item.field,
      category: item.category,
    })),
    allFacts,
  );
  const eventsBySlug = new Map<string, PublicCalendarEvent[]>();
  for (const event of events) {
    const bucket = eventsBySlug.get(event.qualification.slug) ?? [];
    bucket.push(event);
    eventsBySlug.set(event.qualification.slug, bucket);
  }
  const coverage = factsCoverage(allFacts, events, items.length);

  const today = jstToday();
  const itemPool = field ? items.filter((item) => item.field === field) : items;
  const fields = [...new Set(items.map((item) => item.field))];
  const fieldOptions = fields
    .map(
      (key) =>
        `<option value="${escapeHtml(key)}"${key === field ? ' selected' : ''}>${escapeHtml(FIELD_LABELS[key] ?? key)}</option>`,
    )
    .join('');

  type Row = {
    html: string;
    status: ShikakuBucket;
    date: string;
    fee: number;
    name: string;
    search: string;
  };

  const rows: Row[] = itemPool.map((item) => {
    const facts = factsBySlug.get(item.slug) ?? [];
    const itemEvents = eventsBySlug.get(item.slug) ?? [];
    const examEvents = itemEvents
      .filter(
        (event) =>
          (event.type === 'exam_date' || event.type === 'exam_period') &&
          event.dateValue,
      )
      .sort((left, right) =>
        (left.dateValue ?? '').localeCompare(right.dateValue ?? ''),
      );
    const exam =
      examEvents.find((event) => (event.dateValue ?? '') >= today) ??
      examEvents[examEvents.length - 1] ??
      null;
    const deadlineEvents = itemEvents
      .filter(
        (event) => event.type === 'application_deadline' && event.dateValue,
      )
      .sort((left, right) =>
        (left.dateValue ?? '').localeCompare(right.dateValue ?? ''),
      );
    const deadline =
      deadlineEvents.find((event) => (event.dateValue ?? '') >= today) ??
      deadlineEvents[deadlineEvents.length - 1] ??
      null;
    const anytime =
      !exam && facts.some((fact) => /随時|通年/.test(fact.displayValue));
    const statusValue = String(item.status);
    const closedByStatus = [
      'completed',
      'application_closed',
      'suspended',
    ].includes(statusValue);
    const examPast = Boolean(exam?.dateValue && exam.dateValue < today);
    const closed = closedByStatus || examPast;
    const open = Boolean(
      !closed && deadline?.dateValue && deadline.dateValue >= today,
    );
    const bucket: ShikakuBucket = closed
      ? 'closed'
      : anytime && !exam
        ? 'anytime'
        : exam
          ? 'upcoming'
          : 'unknown';
    const days = exam ? daysUntil(exam.dateValue) : null;
    const statusLabel = closed
      ? '終了'
      : anytime && !exam
        ? '随時受付'
        : open
          ? '受付中'
          : days === null
            ? '未発表'
            : days <= 0
              ? '本日'
              : `あと${days}日`;
    const statusClass = closed
      ? 'is-closed'
      : anytime && !exam
        ? 'is-anytime'
        : open
          ? 'is-open'
          : exam
            ? 'is-upcoming'
            : 'is-unknown';

    const fee = summarizeQualificationFee(facts);
    const pass = latestFact(
      facts,
      (fact) =>
        fact.factKey === 'pass_rate' || fact.factKey.startsWith('pass_rate'),
    );
    const passText = pass ? formatFactDisplayValue(pass) : '未確認';
    const passMatch = passText.match(/\d+(?:\.\d+)?%/);
    const passLabel = passMatch ? passMatch[0] : passText;
    const hasPercent = Boolean(passMatch);

    const examDateLabel = exam
      ? compactDate(exam.dateValue)
      : anytime
        ? '随時'
        : '未確認';
    const examStage = exam ? eventStage(exam) : null;
    const examNote = exam
      ? [
          examStage,
          exam.type === 'exam_period'
            ? dateTimeNote(exam)
            : `${exam.examYear}年度${closed ? '・終了' : ''}`,
        ]
          .filter(Boolean)
          .join('・')
      : anytime
        ? '通年'
        : '公式発表待ち';
    const deadlineLabel = deadline
      ? compactDate(deadline.dateValue)
      : anytime
        ? '随時受付'
        : '未確認';
    const deadlineNote = deadline
      ? deadline.dateValue && deadline.dateValue < today
        ? '受付終了'
        : '申込締切'
      : anytime
        ? '—'
        : '公式発表待ち';

    const search = [
      item.officialNameJa,
      ...item.aliasesJa,
      FIELD_LABELS[item.field] ?? item.field,
      CATEGORY_LABELS[item.category] ?? item.category,
    ]
      .join(' ')
      .toLowerCase();

    const html = `<tr class="v2-qual-row" data-qual-row data-status="${bucket}" data-field="${escapeHtml(item.field)}" data-search="${escapeHtml(search)}" data-date="${exam?.dateValue ?? '9999-12-31'}" data-fee="${fee?.min ?? 9999999}" data-name="${escapeHtml(item.officialNameJa)}" data-rank="${bucket === 'upcoming' ? 0 : bucket === 'anytime' ? 1 : bucket === 'unknown' ? 2 : 3}">
  <td class="c-name">
    <a href="/shikaku/${encodeURIComponent(item.slug)}/">${escapeHtml(item.officialNameJa)}</a>
    ${item.aliasesJa.length ? `<span class="alias">${escapeHtml(item.aliasesJa.join(' / '))}</span>` : ''}
    <span class="v2-qual-tags"><span>${escapeHtml(FIELD_LABELS[item.field] ?? item.field)}</span><span>${escapeHtml(CATEGORY_LABELS[item.category] ?? item.category)}</span></span>
  </td>
  <td class="c-exam v2-qual-date" data-label="試験日"><b>${escapeHtml(examDateLabel)}</b><small>${escapeHtml(examNote)}</small></td>
  <td class="c-deadline v2-qual-date" data-label="申込締切"><b>${escapeHtml(deadlineLabel)}</b><small>${escapeHtml(deadlineNote)}</small></td>
  <td class="c-fee v2-qual-fee" data-label="受験料"><b>${fee ? escapeHtml(fee.display) : '未確認'}</b><small>${fee ? (fee.isRange ? '級・方式で異なる' : `${fee.examYear}年度`) : '公式発表待ち'}</small></td>
  <td class="c-pass v2-qual-pass" data-label="合格率">${hasPercent ? `<b>${escapeHtml(passLabel)}</b><small>${pass ? `${pass.examYear}年度・公式発表` : ''}</small>` : '<span class="none">未確認</span><small>公式統計は未取得</small>'}</td>
  <td class="c-status v2-qual-status" data-label="状態"><span class="${statusClass}">${escapeHtml(statusLabel)}</span></td>
</tr>`;

    return {
      html,
      status: bucket,
      date: exam?.dateValue ?? '9999-12-31',
      fee: fee?.min ?? 9999999,
      name: item.officialNameJa,
      search,
    };
  });

  rows.sort((left, right) => {
    const rank = (row: Row) =>
      row.status === 'upcoming'
        ? 0
        : row.status === 'anytime'
          ? 1
          : row.status === 'unknown'
            ? 2
            : 3;
    const rankDiff = rank(left) - rank(right);
    if (rankDiff !== 0) return rankDiff;
    if (left.status === 'closed') return right.date.localeCompare(left.date);
    return left.date.localeCompare(right.date);
  });

  const count = (bucket: ShikakuBucket) =>
    rows.filter((row) => row.status === bucket).length;
  const tabs: { key: ShikakuBucket | 'all'; label: string; n: number }[] = [
    { key: 'all', label: 'すべて', n: rows.length },
    { key: 'upcoming', label: 'これから', n: count('upcoming') },
    { key: 'anytime', label: '随時', n: count('anytime') },
    { key: 'unknown', label: '未発表', n: count('unknown') },
    { key: 'closed', label: '終了', n: count('closed') },
  ];

  const main = `<div class="v2-container" data-shikaku>
  <div class="v2-intro">
    <nav class="v2-breadcrumb" aria-label="パンくず"><a href="/">ホーム</a><span>›</span><span>資格を探す</span></nav>
    <p class="v2-eyebrow">公式情報を資格別に整理</p>
    <h1>資格を探す</h1>
    <p class="v2-lead">試験日・申込締切・受験料・合格率を、公式確認済みの情報だけで横断できます。未確認の項目は推測で埋めず、そのまま表示します。</p>
    <div class="v2-meta"><span>${itemPool.length}資格</span><span>${fields.length}分野</span><span>最終確認 ${escapeHtml(formatSiteDay(latestFactVerifiedAt(items.flatMap((item) => item.facts ?? []))))}</span><span>公式ソースは各詳細ページに掲載</span></div>
  </div>
  ${renderCoverageBar(coverage, Number(jstToday().slice(0, 4)))}
  <div class="v2-section">
    <form class="v2-shikaku-toolbar" data-qual-form role="search">
      <div class="v2-shikaku-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path></svg><label class="v2-sr" for="v2-qual-q">資格名・略称で検索</label><input id="v2-qual-q" data-qual-q type="search" name="q" value="${escapeHtml(query)}" placeholder="資格名・略称で検索（例：宅建、FP、簿記）"></div>
      <div class="v2-shikaku-filters">
        <label>分野 <select data-qual-field><option value="all">すべての分野</option>${fieldOptions}</select></label>
        <label>並び順 <select data-qual-sort><option value="recommended">おすすめ順（次回日程）</option><option value="name">資格名順</option><option value="fee">受験料が安い順</option></select></label>
      </div>
      <div class="v2-shikaku-tabs" role="tablist" aria-label="状態">${tabs
        .map(
          (tab) =>
            `<button class="v2-shikaku-tab${tab.key === 'all' ? ' is-active' : ''}" type="button" role="tab" aria-selected="${tab.key === 'all'}" data-qual-tab="${tab.key}">${tab.label}<span class="n">${tab.n}</span></button>`,
        )
        .join('')}</div>
    </form>
    <div class="v2-shikaku-count"><span data-qual-count>${rows.length}件を表示</span><span>「未確認」は公式情報が未取得の項目です</span></div>
    <table class="v2-qual-table">
      <thead><tr><th scope="col">資格</th><th scope="col">試験日</th><th scope="col">申込締切</th><th scope="col">受験料</th><th scope="col">合格率</th><th scope="col">状態</th></tr></thead>
      <tbody data-qual-body>${rows.map((row) => row.html).join('')}</tbody>
    </table>
    <p class="v2-qual-empty" data-qual-empty hidden>条件に一致する資格はありません。</p>
    <p class="v2-qual-note">「試験日」は次回または直近の公式日程です。日付は西暦・日本時間。詳細は各資格ページでご確認ください。</p>
  </div>
</div>`;

  const js = `
(function(){
  var root=document.querySelector('[data-shikaku]');
  if(!root) return;
  var rows=Array.prototype.slice.call(root.querySelectorAll('.v2-qual-row'));
  var body=root.querySelector('[data-qual-body]');
  var q=root.querySelector('[data-qual-q]');
  var field=root.querySelector('[data-qual-field]');
  var sort=root.querySelector('[data-qual-sort]');
  var count=root.querySelector('[data-qual-count]');
  var empty=root.querySelector('[data-qual-empty]');
  var tabs=Array.prototype.slice.call(root.querySelectorAll('[data-qual-tab]'));
  var hash=(location.hash||'').match(/^#field-(.+)$/);
  if(hash&&field){
    try{ field.value=decodeURIComponent(hash[1]); }catch(e){}
  }
  var active='all';
  function apply(){
    var term=(q&&q.value||'').trim().toLowerCase();
    var f=field?field.value:'all';
    var shown=[];
    rows.forEach(function(row){
      var ok=(active==='all'||row.dataset.status===active)&&(f==='all'||row.dataset.field===f)&&(!term||row.dataset.search.indexOf(term)>=0);
      if(ok) shown.push(row);
    });
    var mode=sort?sort.value:'recommended';
    shown.sort(function(a,b){
      if(mode==='name') return a.dataset.name.localeCompare(b.dataset.name,'ja');
      if(mode==='fee') return Number(a.dataset.fee)-Number(b.dataset.fee)||a.dataset.name.localeCompare(b.dataset.name,'ja');
      var rank=Number(a.dataset.rank)-Number(b.dataset.rank);
      if(rank!==0) return rank;
      if(a.dataset.rank==='3') return b.dataset.date.localeCompare(a.dataset.date);
      return a.dataset.date.localeCompare(b.dataset.date);
    });
    shown.forEach(function(row){body.appendChild(row);row.hidden=false;});
    rows.forEach(function(row){if(shown.indexOf(row)<0) row.hidden=true;});
    if(count) count.textContent=shown.length+'件を表示';
    if(empty) empty.hidden=shown.length>0;
  }
  tabs.forEach(function(tab){
    tab.addEventListener('click',function(){
      active=tab.dataset.qualTab;
      tabs.forEach(function(other){other.classList.toggle('is-active',other===tab);other.setAttribute('aria-selected',String(other===tab));});
      apply();
    });
  });
  if(q) q.addEventListener('input',apply);
  if(field) field.addEventListener('change',apply);
  if(sort) sort.addEventListener('change',apply);
  var form=root.querySelector('[data-qual-form]');
  if(form) form.addEventListener('submit',function(event){event.preventDefault();apply();});
  apply();
})();`;

  return renderV2Document({
    title: '資格を探す｜試験日程・受験料・合格率・申込条件｜シカクチェック',
    description:
      '試験日程、受験料、合格率、申込条件を資格別に比較できます。公式確認済みの情報だけを掲載しています。',
    canonical,
    current: 'shikaku',
    main,
    css: shikakuCss,
    showCookie: Boolean(process.env.GA_MEASUREMENT_ID),
    noindex: Boolean(query.trim()) || parameterVariant,
    structuredData: {
      type: 'webpage',
      breadcrumbs: [{ name: 'ホーム', path: '/' }, { name: '資格を探す' }],
    },
  }).replace('</body>', `<script>${js}</script></body>`);
}

const homeCss = `
body{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .09 0 0 0 0 .12 0 0 0 0 .18 0 0 0 .035 0'/%3E%3C/filter%3E%3Crect width='220' height='220' filter='url(%23n)'/%3E%3C/svg%3E")}
.v2-tag{display:inline-flex;align-items:center;gap:5px;min-height:24px;padding:1px 7px;border:1px solid var(--v2-rule);background:var(--v2-surface);font-size:12px;color:var(--v2-text);line-height:1.4}
.v2-tag--plain{background:transparent;color:var(--v2-muted)}
.v2-tag .ic{color:var(--v2-indigo)}
.v2-kind{display:inline-flex;align-items:center;gap:5px;min-height:22px;padding:1px 7px;background:var(--v2-indigo-soft);font-size:12px;color:var(--v2-indigo);white-space:nowrap}
.v2-kind.is-deadline{background:#FCF3F3;color:var(--v2-vermilion)}
.v2-section-note{font-size:12.5px;color:var(--v2-muted);line-height:1.8;margin:4px 0 0}
.v2-link{font-size:12.5px;color:var(--v2-text);text-decoration:none;white-space:nowrap;display:inline-flex;align-items:center;gap:5px}
.v2-link:hover{text-decoration:underline}
.v2-table-wrap{overflow-x:auto;border-top:1px solid var(--v2-rule)}
.v2-table{width:100%;border-collapse:collapse;font-size:13.5px;line-height:1.7}
.v2-table th{background:var(--v2-thead);text-align:left;font-size:12px;font-weight:600;color:var(--v2-muted);padding:9px 10px;border-bottom:1px solid var(--v2-rule);white-space:nowrap}
.v2-table td{padding:11px 10px;border-bottom:1px solid var(--v2-rule-light);vertical-align:middle}
.v2-table td.date{position:relative}
.v2-table td.date::before{content:"";position:absolute;left:0;top:10px;bottom:10px;width:3px;background:var(--v2-indigo)}
.v2-table tr.is-deadline td.date::before{background:var(--v2-vermilion)}
.v2-table td.date{font-family:var(--v2-serif);font-size:15px;color:var(--v2-ink);white-space:nowrap}
.v2-table td.date small{display:block;font-family:var(--v2-sans);font-size:12px;color:var(--v2-muted);margin-top:1px}
.v2-table td b{display:block;font-size:13.5px;font-weight:600;color:var(--v2-ink)}
.v2-table td small{display:block;font-size:12px;color:var(--v2-muted);margin-top:1px}
.v2-table .num{text-align:right;white-space:nowrap}
.v2-home-hero{position:relative;overflow:hidden;display:grid;grid-template-columns:minmax(0,1.18fr) minmax(360px,.82fr);column-gap:44px;row-gap:22px;align-items:start;padding:44px 0 56px}
.v2-home-hero::before{content:"";position:absolute;inset:0;pointer-events:none;z-index:0;background-image:linear-gradient(to right,rgba(31,58,95,.045) 1px,transparent 1px),linear-gradient(to bottom,rgba(31,58,95,.045) 1px,transparent 1px);background-size:40px 40px;-webkit-mask-image:linear-gradient(to bottom,#000 0%,#000 55%,transparent 100%);mask-image:linear-gradient(to bottom,#000 0%,#000 55%,transparent 100%)}
.v2-home-hero>*{position:relative;z-index:1}
.v2-home-hero h1{font-family:var(--v2-serif);font-size:clamp(32px,3.6vw,46px);line-height:1.4;letter-spacing:.01em;color:var(--v2-ink);margin:14px 0 18px;font-weight:600}
.v2-home-hero .v2-lead{font-size:15.5px;line-height:2;color:var(--v2-text);max-width:610px;margin:0}
.v2-home-hero .v2-eyebrow{display:flex;align-items:center;gap:8px}
.v2-home-hero .v2-eyebrow .ic{color:var(--v2-indigo)}
.hero-side{display:flex;flex-direction:column;gap:16px;position:relative;z-index:1;grid-column:2;grid-row:1 / span 2}
.hero-illust{width:100%;height:176px;color:var(--v2-indigo)}
.hero-illust .il{width:100%;height:100%}
.v2-home-search{display:flex;gap:10px;margin-top:26px;max-width:640px}
.v2-home-search .field{flex:1;display:flex;align-items:center;gap:10px;min-height:50px;border:1px solid #B9C1CC;background:#fff;padding:0 12px}
.v2-home-search .field .ic{color:var(--v2-muted)}
.v2-home-search .field:hover{border-color:var(--v2-indigo-line)}
.v2-home-search .field:focus-within{border-color:var(--v2-indigo)}
.v2-home-search input{flex:1;border:0;outline:0;font:inherit;font-size:15px;color:var(--v2-ink);background:transparent;min-width:0}
.v2-home-search .v2-btn{min-height:50px}
.v2-popular{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:16px}
.v2-popular span{font-size:12.5px;color:var(--v2-muted)}
.v2-popular a{display:inline-flex;align-items:center;gap:5px;min-height:44px;padding:0 12px;border:1px solid var(--v2-sand);background:var(--v2-surface);font-size:13px;color:var(--v2-text);text-decoration:none}
.v2-popular a .ic{color:var(--v2-muted)}
.v2-hero-guides{grid-column:1;grid-row:2;max-width:640px}
.v2-hero-guides__head{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin-bottom:8px}
.v2-hero-guides__head h2{font-family:var(--v2-serif);font-size:14px;line-height:1.4;margin:0;color:var(--v2-ink);font-weight:600}
.v2-hero-guides__list{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;list-style:none;margin:0;padding:0}
.v2-hero-guide{display:flex;flex-direction:column;gap:4px;min-height:76px;padding:10px 12px;border:1px solid var(--v2-rule);background:var(--v2-surface);text-decoration:none;color:inherit}
.v2-hero-guide:hover{border-color:var(--v2-indigo-line)}
.v2-hero-guide b{display:flex;align-items:flex-start;gap:6px;font-size:13px;line-height:1.5;font-weight:600;color:var(--v2-ink)}
.v2-hero-guide b .ic{color:var(--v2-indigo);margin-top:2px}
.v2-hero-guide b span{min-width:0;text-wrap:balance;word-break:auto-phrase}
.v2-hero-guide small{font-size:11.5px;line-height:1.4;color:var(--v2-muted)}
.v2-board{border:1px solid var(--v2-rule);background:var(--v2-surface)}
.v2-board-head{display:flex;justify-content:space-between;align-items:baseline;gap:12px;padding:14px 16px;border-bottom:2px solid var(--v2-indigo)}
.v2-board-head h2{font-family:var(--v2-serif);font-size:17px;margin:0;color:var(--v2-ink);display:flex;align-items:center;gap:8px}
.v2-board-head h2 .ic{color:var(--v2-indigo)}
.v2-board-head span{font-size:12px;color:var(--v2-muted)}
.v2-board-row{display:grid;grid-template-columns:74px minmax(0,1fr) 82px;gap:10px;align-items:center;padding:13px 16px;border-bottom:1px solid var(--v2-rule-light);text-decoration:none;color:inherit}
.v2-board-row:last-of-type{border-bottom:1px solid var(--v2-rule)}
.v2-board-row.is-deadline{background:var(--v2-vermilion-soft,#FCF3F3)}
.v2-board-date{font-family:var(--v2-serif);font-size:18px;color:var(--v2-ink);line-height:1.2}
.v2-board-date small{display:block;font-family:var(--v2-sans);font-size:12px;color:var(--v2-muted);margin-top:2px}
.v2-board-name{font-size:14px;font-weight:600;color:var(--v2-ink);line-height:1.5;display:flex;align-items:center;gap:6px}
.v2-board-name .ic{color:var(--v2-indigo)}
.v2-board-row.is-deadline .v2-board-name .ic{color:var(--v2-vermilion)}
.v2-board-meta{font-size:12px;color:var(--v2-muted);line-height:1.6;margin-top:2px}
.v2-board-days{text-align:right;font-size:13px;color:var(--v2-text);line-height:1.4}
.v2-board-days small{display:block;font-size:12px;color:var(--v2-muted)}
.v2-board-row.is-deadline .v2-board-date,.v2-board-row.is-deadline .v2-board-days{color:var(--v2-vermilion)}
.v2-board-foot{display:flex;align-items:center;justify-content:space-between;padding:12px 16px;font-size:12.5px;color:var(--v2-text);text-decoration:none}
.v2-board-foot:hover{background:var(--v2-indigo-soft)}
.v2-trust-strip{background:var(--v2-indigo-soft);border-top:1px solid var(--v2-rule);border-bottom:1px solid var(--v2-rule)}
.v2-trust-strip .v2-container{display:flex;flex-wrap:wrap;gap:8px 26px;align-items:center;min-height:48px;font-size:12px;color:var(--v2-text)}
.v2-trust-strip .ts{display:inline-flex;align-items:center;gap:6px}
.v2-trust-strip .ts .ic{width:16px;height:16px;color:var(--v2-moss)}
.v2-trust-strip .ts .ic.is-indigo{color:var(--v2-indigo)}
.v2-trust-strip .ts .ic.is-muted{color:var(--v2-muted)}
.v2-trust-strip b{color:var(--v2-ink);font-weight:600}
.v2-trust-strip a{color:var(--v2-text)}
.v2-section--flush{padding-top:0}
.v2-banner{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:28px;align-items:center;border:1px solid var(--v2-rule);background:var(--v2-surface);padding:22px 24px}
.v2-banner__illust{width:96px;height:96px;flex:none;color:var(--v2-indigo)}
.v2-banner__illust .il{width:100%;height:100%}
.v2-banner__body h2{font-family:var(--v2-serif);font-size:21px;line-height:1.45;margin:0 0 6px;font-weight:600}
.v2-banner__body p{margin:0;font-size:13.5px;line-height:1.8;color:var(--v2-text);max-width:620px}
.v2-banner__stats{display:flex;gap:22px;margin-top:12px;flex-wrap:wrap}
.v2-banner__stats div{display:flex;align-items:baseline;gap:6px}
.v2-banner__stats b{font-family:var(--v2-serif);font-size:20px;color:var(--v2-ink);font-weight:600;font-variant-numeric:tabular-nums;line-height:1}
.v2-banner__stats span{font-size:12px;color:var(--v2-muted)}
.v2-banner__actions{display:flex;flex-direction:column;gap:8px;flex:none}
.v2-flow{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0;border:1px solid var(--v2-rule);background:var(--v2-surface);margin:0 0 20px;padding:0;list-style:none}
.v2-flow__step{padding:22px 22px 20px;position:relative;border-right:1px solid var(--v2-rule-light)}
.v2-flow__step:last-child{border-right:0}
.v2-flow__num{display:flex;align-items:center;gap:12px;margin-bottom:12px}
.v2-flow__num b{font-family:var(--v2-serif);font-size:13px;color:var(--v2-muted);letter-spacing:.08em}
.v2-flow__num .il{width:56px;height:56px;color:var(--v2-indigo);flex:none}
.v2-flow__step:not(:last-child)::after{content:"";position:absolute;right:-7px;top:40px;width:13px;height:13px;border-top:1px solid var(--v2-sand);border-right:1px solid var(--v2-sand);transform:rotate(45deg);background:var(--v2-surface)}
.v2-flow__step h3{font-family:var(--v2-serif);font-size:17px;line-height:1.45;margin:0 0 6px;font-weight:600}
.v2-flow__step p{margin:0;font-size:12.5px;line-height:1.8;color:var(--v2-text)}
.v2-field-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.v2-field-tile{display:flex;align-items:center;gap:14px;min-height:88px;padding:14px 16px;border:1px solid var(--v2-rule);background:var(--v2-surface);text-decoration:none;color:var(--v2-ink);position:relative}
.v2-field-tile__icon{width:56px;height:56px;flex:none;display:grid;place-items:center;border:1px solid var(--v2-rule);background:var(--v2-paper);color:var(--v2-indigo)}
.v2-field-tile__icon .il{width:48px;height:48px}
.v2-field-tile__body{flex:1;min-width:0}
.v2-field-tile b{display:block;font-size:16px;font-weight:600;line-height:1.4}
.v2-field-tile small{display:block;font-size:12px;color:var(--v2-muted);margin-top:2px}
.v2-field-arrow{flex:none;color:var(--v2-rule);display:flex;align-items:center}
.v2-field-tile:hover .v2-field-arrow{color:var(--v2-indigo)}
.v2-field-tile:hover{border-color:var(--v2-indigo)}
.v2-field-count{font-family:var(--v2-serif);font-size:15px;color:var(--v2-muted);white-space:nowrap;display:flex;align-items:baseline;gap:2px}
.v2-field-count em{font-style:normal;font-family:var(--v2-sans);font-size:12px}
.v2-pick-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
.v2-pick-card{border:1px solid var(--v2-rule);background:var(--v2-surface);padding:16px;display:flex;flex-direction:column;gap:10px}
.v2-pick-card .tags{display:flex;gap:6px;flex-wrap:wrap}
.v2-pick-card h3{font-family:var(--v2-serif);font-size:19px;line-height:1.4;margin:0;font-weight:600}
.v2-pick-card h3 a{color:var(--v2-ink);text-decoration:none}
.v2-pick-card .alias{font-size:12px;color:var(--v2-muted);line-height:1.5;margin-top:-4px}
.v2-mini-facts{display:grid;grid-template-columns:1fr 1fr;gap:0;border-top:1px solid var(--v2-rule);margin-top:2px}
.v2-mini-facts>div{padding:10px 0 8px;border-bottom:1px solid var(--v2-rule-light)}
.v2-mini-facts>div:nth-child(odd){padding-right:10px}
.v2-mini-facts>div:nth-child(even){padding-left:10px;border-left:1px solid var(--v2-rule-light)}
.v2-mini-facts span{display:flex;align-items:center;gap:5px;font-size:12px;color:var(--v2-muted)}
.v2-mini-facts b{display:block;font-family:var(--v2-serif);font-size:16px;color:var(--v2-ink);line-height:1.45;margin-top:2px;font-weight:600}
.v2-mini-facts small{display:block;font-size:12px;color:var(--v2-muted);margin-top:1px}
.pass-bar{height:5px;margin-top:6px;background:var(--v2-rule-light);position:relative;overflow:hidden}
.pass-bar svg{display:block;width:100%;height:5px}
.pass-bar__fill{fill:var(--v2-indigo)}
.pass-bar.is-empty{background:var(--v2-rule-light)}
.pass-bar.is-empty::after{display:none}
.pass-bar::after{content:"";position:absolute;top:-1px;bottom:-1px;left:50%;width:1px;background:var(--v2-rule)}
.v2-pick-foot{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:auto;padding-top:2px}
.v2-pick-foot .status{display:inline-flex;align-items:center;gap:5px;min-height:24px;padding:1px 9px;border:1px solid var(--v2-rule);background:var(--v2-paper);font-size:12px;line-height:1.5;color:var(--v2-muted)}
.v2-pick-foot .status::before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor;opacity:.8}
.v2-pick-foot .status.open{color:var(--v2-moss);border-color:#BFD4C6;background:#F3F7F4}
.v2-pick-foot .status.today{color:var(--v2-vermilion);border-color:#E8C9C9;background:#FCF4F4}
.v2-pick-foot a{font-size:12px;color:var(--v2-text);text-decoration:none;display:inline-flex;align-items:center;gap:4px}
.v2-update-rows{border-top:1px solid var(--v2-rule)}
.v2-update-row{display:grid;grid-template-columns:110px 140px minmax(0,1fr);gap:14px;padding:12px 0;border-bottom:1px solid var(--v2-rule-light);font-size:13px;line-height:1.7}
.v2-update-row .date{font-family:var(--v2-serif);color:var(--v2-ink)}
.v2-update-row .qual{color:var(--v2-text);font-weight:600;display:flex;align-items:center;gap:6px}
.v2-update-row .qual .ic{display:inline-block;vertical-align:-3px;color:var(--v2-indigo)}
.v2-update-row .desc{color:var(--v2-text);display:flex;align-items:center;gap:6px}
.v2-update-row .desc .ic{color:var(--v2-muted)}
.v2-update-more{margin-left:6px;font-size:11.5px;color:var(--v2-muted)}
.v2-trust{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:28px;border:1px solid var(--v2-rule);background:var(--v2-surface);padding:24px}
.v2-trust h2{font-family:var(--v2-serif);font-size:20px;margin:0 0 10px}
.v2-trust p{font-size:13.5px;line-height:1.9;margin:0 0 8px}
.v2-trust ul{list-style:none;margin:0;padding:0;font-size:13px;line-height:1.85}
.v2-trust li{padding-left:24px;position:relative;margin-bottom:6px}
.v2-trust li .ic{position:absolute;left:0;top:5px;width:16px;height:16px;color:var(--v2-moss)}
.v2-trust-links{display:flex;flex-wrap:wrap;gap:8px 16px;margin-top:12px;font-size:12.5px}
@media (max-width:959px){.v2-home-hero{grid-template-columns:1fr;gap:28px;padding-top:30px}.hero-side,.v2-hero-guides{grid-column:1;grid-row:auto}.v2-hero-guides{max-width:720px}.v2-board{max-width:720px}.hero-side{gap:12px}.hero-illust{height:150px}.v2-banner{grid-template-columns:auto minmax(0,1fr);gap:20px}.v2-banner__actions{grid-column:1 / -1;flex-direction:row}.v2-flow{grid-template-columns:1fr}.v2-flow__step{border-right:0;border-bottom:1px solid var(--v2-rule-light)}.v2-flow__step:last-child{border-bottom:0}.v2-flow__step:not(:last-child)::after{right:auto;left:26px;top:auto;bottom:-7px;transform:rotate(135deg)}.v2-field-grid{grid-template-columns:1fr 1fr;gap:8px}.v2-field-tile{flex-direction:column;align-items:flex-start;gap:8px;min-height:0;padding:12px}.v2-field-tile__icon{width:48px;height:48px}.v2-field-tile__icon .il{width:42px;height:42px}.v2-field-tile__body{width:100%}.v2-field-count{position:absolute;right:12px;top:14px;font-size:13px}.v2-field-tile b{font-size:14.5px}.v2-field-arrow{display:none}}
@media (max-width:767px){
.v2-home-hero{display:flex;flex-direction:column;gap:16px;padding:20px 0 32px}
.v2-hero-copy{display:contents}
.v2-hero-br{display:none}
.v2-home-hero h1{order:2;font-size:27px;line-height:1.45;text-wrap:balance;margin:8px 0 10px}
.v2-hero-copy>.v2-eyebrow{order:1}
.v2-hero-copy>.v2-lead{order:3;font-size:15px;line-height:1.8;margin:0}
.hero-side{display:contents}
.v2-home-hero .v2-board{order:4;max-width:none;margin:4px 0 0}
.v2-board-head{flex-direction:column;align-items:flex-start;gap:2px}
.v2-board-head h2{font-size:15px}
.v2-hero-copy>.v2-home-search{order:5;margin-top:4px}
.v2-hero-copy>.v2-popular{order:6}
.v2-hero-guides{order:7}
.hero-illust{order:8;height:110px;margin-top:4px}
.v2-table-wrap{overflow:visible;border-top:0}
.v2-table,.v2-table tbody,.v2-table tr,.v2-table td{display:block;width:auto}
.v2-table thead{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap}
.v2-table tr{position:relative;display:grid;grid-template-columns:auto minmax(0,1fr) auto;grid-template-areas:"date kind days" "name name name";gap:6px 10px;padding:12px 12px 12px 15px;border-bottom:1px solid var(--v2-rule-light)}
.v2-table td{padding:0;border-bottom:0}
.v2-table td.date{grid-area:date;display:flex;align-items:baseline;gap:4px;font-size:14px}
.v2-table td.date small{display:inline;margin:0;font-size:11.5px}
.v2-table tr td:nth-child(2){grid-area:kind;align-self:center}
.v2-table tr td:nth-child(3){grid-area:name;line-height:1.6}
.v2-table tr td:nth-child(3) a{display:block;text-decoration:none}
.v2-table tr td:nth-child(3) a::after{content:"";position:absolute;inset:0}
.v2-table td.num{grid-area:days;align-self:center;font-size:12.5px;color:var(--v2-muted)}
.v2-table td.date::before{top:12px;bottom:12px}
.v2-banner__stats{flex-wrap:wrap;gap:14px 18px}
.v2-trust{grid-template-columns:1fr;gap:18px}
}
@media (min-width:960px) and (max-width:1159px){.v2-board-head{flex-direction:column;align-items:flex-start;gap:4px}}
@media (max-width:767px){
  .v2-home-hero{padding:20px 0 34px;gap:20px}
  .hero-illust{height:128px}
  .v2-banner{grid-template-columns:1fr;padding:20px 18px;gap:16px}
  .v2-banner__illust{width:64px;height:64px}
  .v2-banner__actions{flex-direction:column}
  .v2-banner__actions .v2-btn{width:100%}
  .v2-flow__num .il{width:48px;height:48px}
  .v2-home-hero h1{font-size:30px;line-height:1.45}
  .v2-home-search{flex-direction:column;gap:8px}.v2-home-search .v2-btn{width:100%}
  .v2-hero-guides__list{grid-template-columns:1fr;gap:8px}
  .v2-hero-guide{min-height:44px}
  .v2-field-grid{grid-template-columns:1fr 1fr;gap:8px}
  .v2-pick-grid{grid-template-columns:1fr;gap:12px}
  .v2-trust{grid-template-columns:1fr;padding:18px}
  .v2-update-row{grid-template-columns:1fr;gap:2px;padding:10px 0}.v2-update-row .date,.v2-update-row .qual{display:inline}
  .v2-board-row{grid-template-columns:64px minmax(0,1fr) 70px;gap:8px;padding:11px 12px}
  .v2-board-date{font-size:16px}
  .v2-trust-strip .v2-container{min-height:44px;font-size:12px}
}
`;

type HomeCard = {
  slug: string;
  name: string;
  alias: string;
  field: string;
  fieldKey: string;
  category: string;
  exam: string;
  examNote: string;
  deadline: string;
  deadlineNote: string;
  fee: string;
  feeNote: string;
  pass: string;
  passNote: string;
  passRate: number | null;
  status: string;
  statusClass: string;
};

function homeWeekday(value: string | null): string {
  if (!value) return '';
  const date = new Date(`${value.slice(0, 10)}T00:00:00+09:00`);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('ja-JP', {
    weekday: 'short',
    timeZone: 'Asia/Tokyo',
  }).format(date);
}

function homeMd(value: string | null): string {
  return value ? value.slice(5, 10).replace('-', '.') : '未確認';
}

/**
 * The **next upcoming** date, not the furthest one. Candidates are sorted
 * ascending and scanned for the first date on or after `today`; when every
 * date is already past, the most recent one wins so a finished cycle still
 * shows its real date instead of an empty card.
 *
 * Deliberately mirrors the selection in `renderV2ShikakuDirectory` so the
 * directory row and the home card can never disagree about the same
 * qualification (the old descending sort showed the *latest* announced year,
 * e.g. 2028, on the 2026 home page).
 */
function pickUpcomingEvent(
  events: readonly PublicCalendarEvent[],
  slug: string,
  type: 'exam' | 'application_deadline',
  today: string,
): PublicCalendarEvent | undefined {
  const candidates = events
    .filter((event) => {
      if (event.qualification.slug !== slug || !event.dateValue) return false;
      if (type === 'application_deadline')
        return event.type === 'application_deadline';
      return event.type === 'exam_date' || event.type === 'exam_period';
    })
    .sort((left, right) =>
      String(left.dateValue).localeCompare(String(right.dateValue)),
    );
  return (
    candidates.find((event) => String(event.dateValue) >= today) ??
    candidates[candidates.length - 1]
  );
}

/**
 * "最終データ更新" must mean the latest confirmed fact on the site, never
 * "today" (an unconfirmed site must not look freshly verified). The server
 * aggregation wins when present; the fetch only falls back to the newest
 * `verifiedAt` among the updates it actually received.
 */
function latestVerifiedAt(
  updates: readonly PublicUpdateEvent[],
  provided?: string | null,
): string {
  if (provided) return provided;
  let latest = '';
  for (const update of updates) {
    const value = update.verifiedAt ?? '';
    if (value > latest) latest = value;
  }
  return latest;
}

/**
 * The directory page's "最終確認" must come from the facts it is showing, not
 * from the wall clock: a directory with no confirmed facts should not claim it
 * was checked today.
 */
function latestFactVerifiedAt(facts: readonly PublicFact[]): string {
  let latest = '';
  for (const fact of facts) {
    const value = fact.verifiedAt ?? '';
    if (value > latest) latest = value;
  }
  return latest;
}

function buildHomeCard(
  item: QualificationDirectoryItem,
  facts: readonly PublicFact[],
  today: string,
  events: readonly PublicCalendarEvent[],
): HomeCard {
  const examEvent = pickUpcomingEvent(events, item.slug, 'exam', today);
  const deadlineEvent = pickUpcomingEvent(
    events,
    item.slug,
    'application_deadline',
    today,
  );
  const examFact = latestFact(facts, (fact) =>
    /^exam_(schedule|date)/.test(fact.factKey),
  );
  const deadlineFact = latestFact(facts, (fact) =>
    fact.factKey.startsWith('application_deadline'),
  );
  const factDate = (fact: PublicFact | null): string | null => {
    if (!fact) return null;
    const normalized = fact.normalizedValue;
    const candidates: unknown[] = [];
    if (typeof normalized === 'string') candidates.push(normalized);
    else if (normalized && typeof normalized === 'object') {
      candidates.push(
        (normalized as { date?: unknown }).date,
        (normalized as { start?: unknown }).start,
      );
    }
    const displayIso = String(fact.displayValue).match(
      /\d{4}-\d{2}-\d{2}/,
    )?.[0];
    if (displayIso) candidates.push(displayIso);
    for (const candidate of candidates) {
      if (typeof candidate !== 'string') continue;
      const match = candidate.match(/^(\d{4})-(\d{2})-(\d{2})/);
      if (match) return `${match[1]}-${match[2]}-${match[3]}`;
    }
    const japanese = String(fact.displayValue).match(
      /(\d{4})年(\d{1,2})月(\d{1,2})日/,
    );
    if (japanese) {
      return `${japanese[1]}-${japanese[2].padStart(2, '0')}-${japanese[3].padStart(2, '0')}`;
    }
    return null;
  };
  const factDisplay = (fact: PublicFact | null): string => {
    if (!fact) return '未確認';
    if (fact.normalizedValue === 'venue_defined') return '会場ごとに設定';
    return formatFactDisplayValue({
      factKey: fact.factKey,
      displayValue: fact.displayValue,
      normalizedValue: fact.normalizedValue,
    });
  };
  const examDate = examEvent?.dateValue ?? factDate(examFact);
  const deadlineDate = deadlineEvent?.dateValue ?? factDate(deadlineFact);
  const fee = summarizeQualificationFee(facts);
  const pass = latestFact(facts, (fact) => fact.factKey === 'pass_rate');
  const passMatch = pass
    ? String(pass.displayValue).match(/\d+(?:\.\d+)?%/)
    : null;
  const anytime =
    !examDate && facts.some((fact) => /随時|通年/.test(fact.displayValue));
  const venueDefined =
    !examDate && examFact?.normalizedValue === 'venue_defined';
  const examDays = daysUntil(examDate);
  let status = '未発表';
  let statusClass = '';
  if (examDays !== null) {
    if (examDays < 0) {
      status = '終了';
      statusClass = 'done';
    } else if (examDays === 0) {
      status = '今日';
      statusClass = 'today';
    } else {
      status = `あと${examDays}日`;
      statusClass = 'open';
    }
  } else if (anytime) {
    status = '随時受付';
    statusClass = 'open';
  }
  return {
    slug: item.slug,
    name: item.officialNameJa,
    alias: item.aliasesJa?.[0] ?? '',
    field: FIELD_LABELS[item.field] ?? item.field,
    fieldKey: item.field,
    category: CATEGORY_LABELS[item.category] ?? item.category,
    exam: examDate ? compactDate(examDate) : factDisplay(examFact),
    examNote: examDate
      ? [
          examEvent ? eventStage(examEvent) : null,
          `${examEvent?.examYear ?? examFact?.examYear ?? ''}年度${examDays !== null && examDays < 0 ? '・終了' : ''}`,
        ]
          .filter(Boolean)
          .join('・')
      : anytime
        ? '随時・通年'
        : venueDefined
          ? '会場別・日程未定'
          : '公式発表待ち',
    deadline: deadlineDate
      ? compactDate(deadlineDate)
      : factDisplay(deadlineFact),
    deadlineNote: deadlineDate
      ? `${deadlineEvent?.examYear ?? deadlineFact?.examYear ?? ''}年度`
      : '公式発表待ち',
    fee: fee?.display ?? '未確認',
    feeNote: `${jstToday().slice(0, 4)}年度`,
    pass: passMatch ? passMatch[0] : '未確認',
    passRate: passMatch ? Number.parseFloat(passMatch[0]) : null,
    passNote:
      passMatch && pass ? `${pass.examYear}年度・公式発表` : '公式統計は未取得',
    status,
    statusClass,
  };
}

const HERO_GUIDES: readonly { slug: string; icon: IconName }[] = [
  { slug: 'official-information-check', icon: 'officialSource' },
  { slug: 'annual-schedule-planning', icon: 'examDate' },
  { slug: 'application-checklist', icon: 'deadline' },
];

export function renderV2HomePage(
  calendarEvents: readonly PublicCalendarEvent[],
  updates: readonly PublicUpdateEvent[],
  factsBySlug: Record<string, readonly PublicFact[]>,
  directoryItems: readonly QualificationDirectoryItem[],
  siteLatestVerifiedAt?: string | null,
): string {
  const today = jstToday();
  // One value, one meaning, two places on the page (trust strip + banner):
  // an unconfirmed site shows the neutral "未確認", never today's date.
  const lastVerifiedLabel = escapeHtml(
    formatSiteDay(latestVerifiedAt(updates, siteLatestVerifiedAt)),
  );
  const upcoming = [...calendarEvents]
    .filter((event) => event.dateValue && event.dateValue >= today)
    .sort((left, right) =>
      String(left.dateValue).localeCompare(String(right.dateValue)),
    );
  const seen = new Set<string>();
  const board = upcoming
    .filter((event) => {
      const key = `${event.dateValue}|${event.qualification.slug}|${event.type}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 3);
  const tableRows = upcoming.slice(0, 5);
  const cardSlugs = [
    'takken',
    'it-passport',
    'fundamental-it-engineer',
    'bookkeeping',
    'gyoseishoshi',
    'kaigo-fukushishi',
  ];
  const cards = cardSlugs
    .map((slug) => directoryItems.find((item) => item.slug === slug))
    .filter((item): item is QualificationDirectoryItem => Boolean(item))
    .map((item) =>
      buildHomeCard(item, factsBySlug[item.slug] ?? [], today, calendarEvents),
    );

  const fields = new Map<string, number>();
  for (const item of directoryItems) {
    fields.set(item.field, (fields.get(item.field) ?? 0) + 1);
  }
  const fieldTiles = [...fields.entries()]
    .map(
      ([field, count]) =>
        `<a class="v2-field-tile" href="/shikaku/#field-${encodeURIComponent(field)}"><span class="v2-field-tile__icon">${illust(field as IllustName)}</span><span class="v2-field-tile__body"><b>${escapeHtml(FIELD_LABELS[field] ?? field)}</b></span><span class="v2-field-count">${count}<em>資格</em></span><span class="v2-field-arrow" aria-hidden="true">${icon('arrowRight', 'ic--sm')}</span></a>`,
    )
    .join('');

  const updateGroups = new Map<
    string,
    { day: string; slug: string; title: string; field: string; descs: string[] }
  >();
  for (const update of updates) {
    const day = update.verifiedAt.slice(0, 10);
    const key = `${day}|${update.qualification.slug}`;
    const existing = updateGroups.get(key);
    if (existing) {
      if (!existing.descs.includes(update.eventLabel)) {
        existing.descs.push(update.eventLabel);
      }
      continue;
    }
    if (updateGroups.size >= 5) break;
    const qualification = directoryItems.find(
      (item) => item.slug === update.qualification.slug,
    );
    updateGroups.set(key, {
      day,
      slug: update.qualification.slug,
      title: qualification?.officialNameJa ?? update.qualification.slug,
      field: qualification?.field ?? '',
      descs: [update.eventLabel],
    });
  }

  const boardRows = board
    .map((event) => {
      const isDeadline =
        event.type === 'application_deadline' ||
        event.type === 'booking_deadline';
      const days = daysUntil(event.dateValue);
      return `<a class="v2-board-row${isDeadline ? ' is-deadline' : ''}" href="/shikaku/${escapeHtml(event.qualification.slug)}/${event.examYear}/"><div class="v2-board-date">${homeMd(event.dateValue)}<small>${homeWeekday(event.dateValue)}・${event.examYear}</small></div><div><div class="v2-board-name">${icon(isDeadline ? 'deadline' : 'examDate', 'ic--sm')}${escapeHtml(event.qualification.officialNameJa)}</div><div class="v2-board-meta">${escapeHtml(event.label)}</div></div><div class="v2-board-days">${days === null ? '' : days === 0 ? '今日' : `あと${days}日`}</div></a>`;
    })
    .join('');

  const tableHtml = tableRows
    .map((event) => {
      const isDeadline =
        event.type === 'application_deadline' ||
        event.type === 'booking_deadline';
      const days = daysUntil(event.dateValue);
      const qualification = directoryItems.find(
        (item) => item.slug === event.qualification.slug,
      );
      return `<tr${isDeadline ? ' class="is-deadline"' : ''}><td class="date">${homeMd(event.dateValue)}<small>${homeWeekday(event.dateValue)}・${event.examYear}</small></td><td><span class="v2-kind${isDeadline ? ' is-deadline' : ''}">${icon(isDeadline ? 'deadline' : 'examDate', 'ic--sm')}${escapeHtml(event.label)}</span></td><td><a href="/shikaku/${escapeHtml(event.qualification.slug)}/${event.examYear}/"><b>${escapeHtml(event.qualification.officialNameJa)}</b><small>${escapeHtml(qualification?.aliasesJa?.[0] ?? event.label)}</small></a></td><td class="num">${days === null ? '' : days === 0 ? '今日' : `あと${days}日`}</td></tr>`;
    })
    .join('');

  const cardHtml = cards
    .map(
      (card) =>
        `<article class="v2-pick-card"><div class="tags"><span class="v2-tag">${icon(card.fieldKey as IconName, 'ic--sm')}${escapeHtml(card.field)}</span><span class="v2-tag v2-tag--plain">${escapeHtml(card.category)}</span></div><h3><a href="/shikaku/${escapeHtml(card.slug)}/">${escapeHtml(card.name)}</a></h3>${card.alias ? `<p class="alias">${escapeHtml(card.alias)}</p>` : ''}<div class="v2-mini-facts"><div><span>${icon('examDate', 'ic--sm')}試験日</span><b>${card.exam}</b><small>${escapeHtml(card.examNote)}</small></div><div><span>${icon('deadline', 'ic--sm')}申込締切</span><b>${card.deadline}</b><small>${escapeHtml(card.deadlineNote)}</small></div><div><span>${icon('fee', 'ic--sm')}受験料</span><b>${escapeHtml(card.fee)}</b><small>${escapeHtml(card.feeNote)}</small></div><div><span>${icon('passRate', 'ic--sm')}合格率</span><b>${escapeHtml(card.pass)}</b><small>${escapeHtml(card.passNote)}</small>${card.passRate === null ? '<div class="pass-bar is-empty" aria-hidden="true"></div>' : `<div class="pass-bar" aria-hidden="true"><svg viewBox="0 0 100 5" preserveAspectRatio="none"><rect class="pass-bar__fill" width="${card.passRate}" height="5"/></svg></div>`}</div></div><div class="v2-pick-foot"><span class="status ${card.statusClass}">${escapeHtml(card.status)}</span><a href="/shikaku/${escapeHtml(card.slug)}/">詳細を見る${icon('arrowRight', 'ic--sm')}</a></div></article>`,
    )
    .join('');

  const updateHtml = [...updateGroups.values()]
    .map(
      (update) =>
        `<div class="v2-update-row"><span class="date">${compactDate(update.day)}</span><span class="qual">${update.field ? icon(update.field as IconName, 'ic--sm') : ''}${escapeHtml(update.title)}</span><span class="desc">${icon('changed', 'ic--sm')}${escapeHtml(update.descs.slice(0, 3).join(' / '))}${update.descs.length > 3 ? `<span class="v2-update-more">ほか${update.descs.length - 3}件</span>` : ''}</span></div>`,
    )
    .join('');

  const heroGuideHtml = HERO_GUIDES.map(({ slug, icon: guideIcon }) => {
    const page = editorialGuidePage(slug);
    if (!page) return '';
    return `<li><a class="v2-hero-guide" href="/guide/${hrefAttr(slug)}/"><b>${icon(guideIcon, 'ic--sm')}<span>${escapeHtml(page.title)}</span></b><small>読了目安 ${guideMinutes(page)}分</small></a></li>`;
  }).join('');

  const main = `
<div class="v2-container">
  <section class="v2-home-hero">
    <div class="v2-hero-copy">
      <p class="v2-eyebrow">${icon('officialSource', 'ic--sm')}公式情報を資格別に整理</p>
      <h1>資格試験の日程・受験料を、<br class="v2-hero-br">合格率まで。</h1>
      <p class="v2-lead">試験日、申込条件、試験内容を、確認済みの公式情報にもとづいて掲載します。推測で空欄を埋めません。</p>
      <form class="v2-home-search" action="/shikaku/" role="search" data-ga-search><label class="field"><span class="v2-sr">資格名から探す</span>${icon('search')}<input name="q" type="search" placeholder="例：宅建、ITパスポート、簿記"></label><button class="v2-btn" type="submit">検索する</button></form>
      <div class="v2-popular"><span>主な資格</span><a href="/shikaku/takken/">宅建${icon('chevronRight', 'ic--sm')}</a><a href="/shikaku/it-passport/">ITパスポート${icon('chevronRight', 'ic--sm')}</a><a href="/shikaku/bookkeeping/">日商簿記${icon('chevronRight', 'ic--sm')}</a><a href="/shikaku/gyoseishoshi/">行政書士${icon('chevronRight', 'ic--sm')}</a></div>
    </div>
    <div class="hero-side"><aside class="v2-board" aria-label="直近の締切と試験"><div class="v2-board-head"><h2>${icon('examDate')}直近の締切・試験</h2><span>${today.slice(0, 4)}年${Number(today.slice(5, 7))}月・公式情報にもとづく</span></div>${boardRows || '<div class="v2-board-row"><div class="v2-board-date">—</div><div><div class="v2-board-name">直近の公式日程はありません</div><div class="v2-board-meta">公式発表があり次第更新します</div></div><div></div></div>'}<a class="v2-board-foot" href="/schedule/"><span>試験日程をすべて見る</span>${icon('arrowRight', 'ic--sm')}</a></aside><div class="hero-illust">${illust('hero')}</div></div>
    <div class="v2-hero-guides"><div class="v2-hero-guides__head"><h2>受験準備ガイド</h2><a class="v2-link" href="/guide/">すべて見る${icon('arrowRight', 'ic--sm')}</a></div><ul class="v2-hero-guides__list">${heroGuideHtml}</ul></div>
  </section>
</div>
<div class="v2-trust-strip"><div class="v2-container"><span class="ts">${icon('confirmed', 'ic--sm')}<b>公式情報のみを出典として掲載</b></span><span class="ts">${icon('pending', 'ic--sm is-indigo')}最終データ更新 <b>${lastVerifiedLabel}</b></span><span class="ts">${icon('unofficial', 'ic--sm is-muted')}非公式・個人運営</span><a href="/about/operator/">運営情報</a></div></div>
<section class="v2-section"><div class="v2-container">
  <div class="v2-section-head"><div><p class="v2-eyebrow">01 SCHEDULE</p><h2>これからの申込締切・試験日程</h2><p class="v2-section-note">${today.slice(0, 4)}年${Number(today.slice(5, 7))}月${Number(today.slice(8, 10))}日時点・承認済みの公式日程のみ表示しています。締切が近い順ではありません（日付順）。</p></div><a class="v2-link" href="/schedule/">すべて見る${icon('arrowRight', 'ic--sm')}</a></div>
  <div class="v2-table-wrap"><table class="v2-table"><thead><tr><th>日付</th><th>種別</th><th>資格・内容</th><th class="num">残り</th></tr></thead><tbody>${tableHtml || '<tr><td colspan="4">直近の公式日程はありません。</td></tr>'}</tbody></table></div>
</div></section>
<section class="v2-section v2-section--flush"><div class="v2-container">
  <div class="v2-banner"><div class="v2-banner__illust">${illust('banner')}</div><div class="v2-banner__body"><h2>確認済みの公式情報だけを、年度と出典つきで。</h2><p>未公表の値は推測で埋めず「公式発表待ち／未確認」と明示します。掲載範囲と最終更新日はこの場で確認できます。</p><div class="v2-banner__stats"><div><b>${directoryItems.length}</b><span>資格を掲載</span></div><div><b>${fields.size}</b><span>分野で分類</span></div><div><b>${lastVerifiedLabel}</b><span>最終データ更新</span></div></div></div><div class="v2-banner__actions"><a class="v2-btn" href="/schedule/">試験日程を見る</a><a class="v2-btn v2-btn--ghost" href="/about/sources/">情報源について</a></div></div>
</div></section>
<section class="v2-section"><div class="v2-container">
  <div class="v2-section-head"><div><p class="v2-eyebrow">02 FIELD</p><h2>分野から探す</h2><p class="v2-section-note">全${directoryItems.length}資格・${fields.size}分野。分野を選ぶと、該当する資格の一覧へ移動します。</p></div><a class="v2-link" href="/shikaku/">資格一覧（${directoryItems.length}資格）${icon('arrowRight', 'ic--sm')}</a></div>
  <div class="v2-field-grid">${fieldTiles}</div>
</div></section>
<section class="v2-section"><div class="v2-container">
  <div class="v2-section-head"><div><p class="v2-eyebrow">03 PICK UP</p><h2>注目の資格</h2><p class="v2-section-note">試験日・申込締切・受験料・合格率の4点を先に。欠損は「未確認／公式発表待ち」で明示します。</p></div><a class="v2-link" href="/shikaku/">すべての資格を見る${icon('arrowRight', 'ic--sm')}</a></div>
  <div class="v2-pick-grid">${cardHtml}</div>
</div></section>
<section class="v2-section"><div class="v2-container">
  <div class="v2-section-head"><div><p class="v2-eyebrow">04 UPDATES</p><h2>最近の公式更新</h2><p class="v2-section-note">公式発表にもとづく事実の登録・変更のみを記録します（表示は最新5件）。</p></div><a class="v2-link" href="/updates/">更新情報へ${icon('arrowRight', 'ic--sm')}</a></div>
  <div class="v2-update-rows">${updateHtml || '<p class="v2-muted">更新情報はありません。</p>'}</div>
</div></section>
<section class="v2-section"><div class="v2-container">
  <div class="v2-section-head"><div><p class="v2-eyebrow">05 TRUST</p><h2>データの扱い</h2><p class="v2-section-note">このサイトが「何を根拠に、どこまで」掲載しているかを、先に説明します。</p></div></div>
  <ol class="v2-flow" aria-label="事実掲載までの3ステップ"><li class="v2-flow__step"><div class="v2-flow__num"><b>01</b>${illust('flow1')}</div><h3>公式情報を確認</h3><p>試験実施機関の発表をもとに整理します。出典URLを各ページに残します。</p></li><li class="v2-flow__step"><div class="v2-flow__num"><b>02</b>${illust('flow2')}</div><h3>年度と確認日を明示</h3><p>いつの情報かを事実ごとに表示します。推測値は掲載しません。</p></li><li class="v2-flow__step"><div class="v2-flow__num"><b>03</b>${illust('flow3')}</div><h3>変更を履歴化</h3><p>公式発表による変更と訂正は、更新情報として記録します。</p></li></ol>
  <div class="v2-trust"><div><h2>非公式・個人運営の参考情報サイト</h2><p>本サイトは個人が運営する非公式の参考情報サイトであり、各試験実施機関の公式サイトではありません。掲載内容は公式発表を出典として整理したものです。</p><p>動的事実は、承認済みで公式スナップショットに紐づく内容のみ表示します。日付、費用、制度情報は試験実施機関の最新発表をご確認ください。</p></div><div><ul><li>${icon('confirmed', 'ic--sm')}公式情報のみを出典とし、確認日と出典URLを各ページに表示</li><li>${icon('confirmed', 'ic--sm')}未公表・未確認の値は推測で埋めず「公式発表待ち／未確認」と明示</li><li>${icon('confirmed', 'ic--sm')}「公式確認済み」は公式発表との照合済みを示し、実施機関による公認・背書を意味しません</li></ul><div class="v2-trust-links"><a href="/about/sources/">情報源について</a><a href="/about/editorial-policy/">編集方針・AI方針</a><a href="/about/operator/">運営者情報</a></div></div></div>
</div></section>`;

  return renderV2Document({
    title: '資格試験の日程・受験料・合格率｜シカクチェック（非公式）',
    description:
      '資格試験の日程、申込締切、受験料、合格率を公式情報にもとづいて整理。推測で空欄を埋めない、非公式の参考情報サイトです。',
    canonical: '/',
    current: 'home',
    main,
    css: homeCss,
    showCookie: Boolean(process.env.GA_MEASUREMENT_ID),
    structuredData: { type: 'website' },
  });
}

// ---------------------------------------------------------------- schedule
const SCHEDULE_TYPES: Record<string, string> = {
  application_open: '申込開始',
  application_deadline: '申込締切',
  booking_open: '予約開始',
  booking_deadline: '予約締切',
  exam_date: '試験',
  exam_period: '試験期間',
  result_date: '合格発表',
  effective_from: '適用開始',
  effective_until: '適用終了',
};

function weekdayJa(value: string): string {
  return new Intl.DateTimeFormat('ja-JP', {
    weekday: 'short',
    timeZone: 'Asia/Tokyo',
  }).format(new Date(`${value}T00:00:00+09:00`));
}

const scheduleCss = `
.v2-month-nav{display:flex;gap:6px;overflow-x:auto;padding:12px 0 14px;position:sticky;top:0;z-index:20;background:var(--v2-paper);border-bottom:1px solid var(--v2-rule-light);scrollbar-width:thin}
.v2-month-nav a{flex:none;min-height:38px;display:inline-flex;align-items:center;padding:0 13px;border:1px solid var(--v2-rule);background:var(--v2-surface);font-size:13px;color:var(--v2-text);text-decoration:none;white-space:nowrap}
.v2-month-nav a:hover{border-color:var(--v2-indigo);color:var(--v2-indigo)}
.v2-month-block{scroll-margin-top:8px}
.v2-sched-toolbar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;border:1px solid var(--v2-rule);background:var(--v2-surface);padding:14px}
.v2-sched-search{display:flex;align-items:center;gap:8px;min-height:44px;border:1px solid #B9C1CC;background:#fff;padding:0 10px;flex:1;min-width:220px}
.v2-sched-search .ic,.v2-compare-search .ic,.v2-rate-search .ic{width:16px;height:16px;color:var(--v2-muted);flex:none}
.v2-sched-search input{border:0;outline:0;background:transparent;font:inherit;font-size:14px;width:100%;min-width:0}
.v2-sched-tabs{display:flex;flex-wrap:wrap;gap:4px;margin:18px 0 0;border-bottom:1px solid var(--v2-rule)}
.v2-sched-tab{display:inline-flex;align-items:center;gap:5px;min-height:44px;padding:0 10px;border:0;border-bottom:2px solid transparent;background:transparent;color:var(--v2-text);font:inherit;font-size:13px;cursor:pointer}
.v2-sched-tab.is-current{color:var(--v2-indigo);border-bottom-color:var(--v2-indigo);font-weight:600}
.v2-sched-count{font-size:12px;color:var(--v2-muted)}
.v2-month-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:28px 0 0;padding:0 0 8px;border-bottom:2px solid var(--v2-indigo)}
.v2-month-head h2{font-family:var(--v2-serif);font-size:19px;margin:0;color:var(--v2-ink)}
.v2-month-head span{font-size:12px;color:var(--v2-muted)}
.v2-month-head a{font-size:12px;text-decoration:none}
.v2-event{display:grid;grid-template-columns:76px minmax(0,1fr) 90px 36px;gap:14px;align-items:center;padding:12px 0;border-bottom:1px solid var(--v2-rule)}
.v2-event.is-deadline{background:var(--v2-vermilion-soft,#FCF3F3)}
.v2-event-date b{display:block;font-family:var(--v2-serif);font-size:18px;line-height:1.2;color:var(--v2-ink)}
.v2-event-date small{display:block;font-size:12px;color:var(--v2-muted);margin-top:1px}
.v2-event-main h3{font-size:15px;line-height:1.5;margin:0;color:var(--v2-ink)}
.v2-event-main p{margin:2px 0 0;font-size:12px;line-height:1.6;color:var(--v2-muted)}
.v2-event-days{text-align:right;font-size:13px;line-height:1.4;color:var(--v2-text)}
.v2-event-days small{display:block;font-size:12px;color:var(--v2-muted)}
.v2-event.is-deadline .v2-event-date,.v2-event.is-deadline .v2-event-days{color:var(--v2-vermilion)}
.v2-event-ics{display:grid;place-items:center;width:44px;height:44px;border:1px solid var(--v2-rule);color:var(--v2-muted);text-decoration:none}
.v2-event-ics .ic{width:18px;height:18px}
.v2-event-ics:hover{background:var(--v2-indigo-soft);color:var(--v2-indigo)}
.v2-sched-empty{padding:48px 0;text-align:center;color:var(--v2-muted);border-top:1px solid var(--v2-rule)}
.v2-sched-note{font-size:12px;line-height:1.8;color:var(--v2-muted);margin:18px 0 0}
@media (max-width:767px){
  .v2-sched-toolbar{padding:10px;gap:8px}
  .v2-sched-search{min-width:0;flex-basis:100%}
  .v2-event{grid-template-columns:54px minmax(0,1fr) 64px;gap:8px;padding:10px 0;position:relative}
  .v2-event-main{grid-column:2;grid-row:1/3}
  .v2-event-main h3 a{display:block}
  .v2-event-main h3 a::after{content:"";position:absolute;inset:0}
  .v2-event-ics{position:relative;z-index:1}
  .v2-event-date{grid-column:1;grid-row:1}
  .v2-event-days{grid-column:3;grid-row:1;font-size:12px}
  .v2-event-ics{grid-column:3;grid-row:2;justify-self:end;width:44px;height:44px}
  .v2-event .v2-kind{font-size:12px}
}
`;

export function renderV2SchedulePage(
  events: PublicCalendarEvent[],
  params: { q?: string; noindex?: boolean } = {},
): string {
  const today = jstToday();
  const q = (params.q ?? '').trim();
  const upcoming = events
    .filter((event) => event.dateValue && event.dateValue >= today)
    .sort(
      (a, b) =>
        (a.dateValue ?? '').localeCompare(b.dateValue ?? '') ||
        a.qualification.officialNameJa.localeCompare(
          b.qualification.officialNameJa,
          'ja',
        ),
    );
  const typeCounts: Record<string, number> = { all: upcoming.length };
  for (const event of upcoming)
    typeCounts[event.type] = (typeCounts[event.type] ?? 0) + 1;
  const tabs: Array<[string, string]> = [
    ['all', 'すべて'],
    ['application_deadline', '申込締切'],
    ['exam_date', '試験日'],
    ['result_date', '合格発表'],
    ['exam_period', '試験期間'],
  ];
  const months = new Map<string, PublicCalendarEvent[]>();
  for (const event of upcoming) {
    const month = (event.dateValue ?? '').slice(0, 7);
    const list = months.get(month) ?? [];
    list.push(event);
    months.set(month, list);
  }
  const monthBlocks = [...months.entries()]
    .map(([month, rows]) => {
      const [year, monthNumber] = month.split('-');
      const monthLabel = `${year}年${Number(monthNumber)}月`;
      return `<div class="v2-month-block" data-month="${month}" id="m-${month}"><div class="v2-month-head"><div><h2>${monthLabel}</h2><span>${rows.length}件</span></div><a href="/ics/month/${month}.ics">月の予定をICSで追加 →</a></div>${rows
        .map((event) => {
          const kind = SCHEDULE_TYPES[event.type] ?? '日程';
          const days = daysUntil(event.dateValue);
          const dayText =
            days === null ? '' : days === 0 ? '今日' : `あと${days}日`;
          const searchText = `${event.qualification.officialNameJa} ${(event.qualification.aliasesJa ?? [])[0] ?? ''} ${event.label} ${event.displayValue} ${eventStage(event) ?? ''}`;
          return `<article class="v2-event${event.type === 'application_deadline' ? ' is-deadline' : ''}" data-type="${escapeHtml(event.type)}" data-search="${escapeHtml(searchText)}"><div class="v2-event-date"><b>${(event.dateValue ?? '').slice(5, 7)}.${(event.dateValue ?? '').slice(8, 10)}</b><small>${(event.dateValue ?? '').slice(0, 4)}・${weekdayJa(event.dateValue ?? '')}</small></div><div class="v2-event-main"><span class="v2-kind${event.type === 'application_deadline' ? ' is-deadline' : ''}">${kind}</span><h3><a href="/shikaku/${encodeURIComponent(event.qualification.slug)}/${event.examYear}/">${escapeHtml(event.qualification.officialNameJa)}</a></h3><p>${escapeHtml(event.label)}${event.label && event.label !== kind ? ' / ' : ''}${eventStage(event) ? `${escapeHtml(eventStage(event)!)} / ` : ''}${event.examYear}年度</p></div><div class="v2-event-days">${dayText}</div><a class="v2-event-ics" href="/ics/${encodeURIComponent(event.qualification.slug)}/${event.examYear}/${encodeURIComponent(event.id)}.ics" aria-label="${escapeHtml(event.qualification.officialNameJa)}の予定をカレンダーに追加">${icon('examDate', 'ic--sm')}</a></article>`;
        })
        .join('')}</div>`;
    })
    .join('');

  const monthKeys = [...months.keys()];
  const thisYear = today.slice(0, 4);
  const monthNav =
    monthKeys.length > 1
      ? `<nav class="v2-month-nav" aria-label="月の一覧">${monthKeys
          .map((month) => {
            const [year, monthNumber] = month.split('-');
            const label =
              year === thisYear
                ? `${Number(monthNumber)}月`
                : `${year}年${Number(monthNumber)}月`;
            return `<a href="#m-${month}">${label}</a>`;
          })
          .join('')}</nav>`
      : '';

  const main = `<div class="v2-container"><nav class="v2-breadcrumb" aria-label="パンくず"><a href="/">ホーム</a><span>›</span><span>試験日程</span></nav><section class="v2-intro"><p class="v2-eyebrow">申込締切・試験日・合格発表</p><h1>試験日程</h1><p class="v2-lead">公式確認済みの申込期間・試験日・合格発表を、月ごとの行で確認できます。表示は${formatDateOnlyJa(today)}時点の公式情報です。</p><div class="v2-meta"><span>${upcoming.length}件の日程</span><span>${formatDateOnlyJa(today)}以降</span><span>公式ソースは各行から確認</span></div></section>
<section class="v2-section"><div class="v2-sched-toolbar"><label class="v2-sched-search">${icon('search', 'ic--sm')}<span class="v2-sr">資格名で検索</span><input type="search" data-sched-search placeholder="資格名で検索（例：FP、秘書、保育）" value="${escapeHtml(q)}"></label><span class="v2-sched-count" data-sched-count>${upcoming.length}件を表示</span></div><div class="v2-sched-tabs" role="tablist" aria-label="日程の種類">${tabs
    .map(
      ([value, label], index) =>
        `<button class="v2-sched-tab${index === 0 ? ' is-current' : ''}" type="button" role="tab" aria-selected="${index === 0}" data-sched-type="${value}">${label}<span class="v2-sched-count">${typeCounts[value] ?? 0}</span></button>`,
    )
    .join(
      '',
    )}</div>${monthNav}${monthBlocks || '<p class="v2-sched-empty">該当する日程はありません。</p>'}<p class="v2-sched-note">このページの日程は<a href="/calendar/shikaku.ics">ICSカレンダー</a>と<a href="/data/apply-deadline.csv">CSV（申込締切一覧）</a>でも取得できます。未確認の日付はファイル内で「未確認」と表示します。</p><p class="v2-sched-note">日程は公式発表時点のものです。延期・中止・会場変更がある場合があります。申込前に必ず実施機関の公式サイトで最新情報をご確認ください。</p></div></section></div>`;

  const js = `
(function(){
  var rows=Array.prototype.slice.call(document.querySelectorAll('.v2-event'));
  var input=document.querySelector('[data-sched-search]');
  var count=document.querySelector('[data-sched-count]');
  var tabs=Array.prototype.slice.call(document.querySelectorAll('[data-sched-type]'));
  var active='all';
  function apply(){
    var q=(input&&input.value||'').trim().toLowerCase();
    var shown=0;
    rows.forEach(function(row){
      var okType=active==='all'||row.getAttribute('data-type')===active;
      var okText=!q||(row.getAttribute('data-search')||'').toLowerCase().indexOf(q)>=0;
      var show=okType&&okText; row.style.display=show?'':'none'; if(show) shown++;
    });
    document.querySelectorAll('.v2-month-block').forEach(function(block){
      var visible=Array.prototype.some.call(block.querySelectorAll('.v2-event'),function(row){return row.style.display!=='none';});
      block.style.display=visible?'':'none';
    });
    if(count) count.textContent=shown+'件を表示';
  }
  if(input) input.addEventListener('input',apply);
  tabs.forEach(function(tab){tab.addEventListener('click',function(){active=tab.getAttribute('data-sched-type')||'all';tabs.forEach(function(t){var on=t===tab;t.classList.toggle('is-current',on);t.setAttribute('aria-selected',on?'true':'false');});apply();});});
  apply();
})();`;
  return renderV2Document({
    title: '試験日程｜シカクチェック（非公式）',
    description:
      '資格試験の申込締切・試験日・合格発表を、公式確認済みの情報だけで月ごとに整理。',
    canonical: '/schedule/',
    current: 'schedule',
    main,
    css: scheduleCss,
    noindex: params.noindex === true,
    showCookie: Boolean(process.env.GA_MEASUREMENT_ID),
    structuredData: {
      type: 'webpage',
      breadcrumbs: [{ name: 'ホーム', path: '/' }, { name: '試験日程' }],
    },
  }).replace('</body>', '<script>' + js + '</script></body>');
}

// ---------------------------------------------------------------- compare
const compareCss = `
.v2-table{width:100%;border-collapse:collapse;font-size:13.5px;line-height:1.7}
.v2-table th{background:var(--v2-thead);text-align:left;font-size:12px;font-weight:600;color:var(--v2-muted);padding:9px 10px;border-bottom:1px solid var(--v2-rule);white-space:nowrap}
.v2-table td{padding:11px 10px;border-bottom:1px solid var(--v2-rule);vertical-align:middle}
.v2-table td b{display:block;font-size:13.5px;font-weight:600;color:var(--v2-ink)}
.v2-table td small{display:block;font-size:12px;color:var(--v2-muted);margin-top:1px}
.v2-compare-box{border:1px solid var(--v2-rule);background:var(--v2-surface);padding:18px}
.v2-compare-head{display:flex;justify-content:space-between;gap:12px;align-items:baseline;flex-wrap:wrap}
.v2-compare-head h2{font-family:var(--v2-serif);font-size:20px;margin:0}
.v2-compare-head span{font-size:12px;color:var(--v2-muted)}
.v2-compare-quick{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0}
.v2-compare-quick a{display:inline-flex;align-items:center;min-height:44px;padding:0 10px;border:1px solid var(--v2-sand);background:var(--v2-paper);font-size:12px;color:var(--v2-text);text-decoration:none}
.v2-compare-search{display:flex;align-items:center;gap:8px;min-height:44px;border:1px solid #B9C1CC;background:#fff;padding:0 10px}
.v2-compare-search input{border:0;outline:0;background:transparent;font:inherit;font-size:14px;width:100%;min-width:0}
.v2-compare-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
.v2-compare-chip{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0 9px;background:var(--v2-indigo-soft);color:var(--v2-indigo);font-size:12px}
.v2-compare-chip button{border:0;background:transparent;color:inherit;cursor:pointer;line-height:1;padding:0;width:32px;height:44px;display:grid;place-items:center;margin-right:-9px}
.v2-compare-chip button .ic{width:14px;height:14px}
.v2-compare-list{display:grid;grid-template-columns:1fr 1fr;gap:0 20px;max-height:330px;overflow:auto;margin-top:10px;border-top:1px solid var(--v2-rule)}
.v2-compare-choice{display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-bottom:1px solid var(--v2-rule-light);cursor:pointer}
.v2-compare-choice input{margin-top:3px;width:18px;height:18px;accent-color:var(--v2-indigo)}
.v2-compare-choice b{display:block;font-size:14px;color:var(--v2-ink);line-height:1.5}
.v2-compare-choice small{display:block;font-size:12px;color:var(--v2-muted);margin-top:1px}
.v2-compare-tray{position:sticky;bottom:0;display:flex;align-items:center;gap:12px;justify-content:space-between;padding:12px 0;margin-top:12px;background:var(--v2-surface);border-top:1px solid var(--v2-rule)}
.v2-compare-tray .state{font-size:12px;color:var(--v2-muted)}
.v2-compare-tray .state b{color:var(--v2-ink);font-size:14px}
.v2-compare-tray .actions{display:flex;gap:8px}
.v2-compare-share{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:14px;border-top:1px solid var(--v2-rule);padding-top:12px}
.v2-compare-share input{flex:1;min-width:220px;min-height:44px;border:1px solid var(--v2-sand);background:var(--v2-paper);font:inherit;font-size:12px;padding:0 10px;color:var(--v2-text)}
.v2-compare-copied{font-size:12px;color:var(--v2-moss)}
.v2-table--compare th:first-child,.v2-table--compare td:first-child{width:150px;color:var(--v2-muted);font-size:12px;white-space:nowrap}
.v2-table--compare th{font-size:12px}
.v2-table--compare td{vertical-align:top}
.v2-table--compare td b{font-size:13.5px;line-height:1.7}
.v2-table--compare td small{font-size:12px}
.v2-table--compare .scope{display:block;font-size:12px;color:var(--v2-muted);margin-top:2px}
.v2-compare-empty{border:1px dashed var(--v2-rule);background:var(--v2-surface);padding:42px 24px;text-align:center;color:var(--v2-muted)}
@media (max-width:767px){
  .v2-compare-list{grid-template-columns:1fr;max-height:330px}
  .v2-compare-tray{flex-wrap:wrap}
  .v2-compare-tray .actions{width:100%}.v2-compare-tray .actions .v2-btn{flex:1}
  .v2-table-wrap--compare{overflow-x:auto}
  .v2-table--compare{min-width:0}
  .v2-table--compare th,.v2-table--compare td{padding:8px 6px;font-size:12px}
  .v2-table--compare th:first-child,.v2-table--compare td:first-child{width:82px;font-size:12px}
  .v2-table--compare td b{font-size:12px}
  .v2-table--compare th a{font-size:12px}
}
`;

const COMPARE_MISSING_FALLBACK = '公式発表待ち';

function compareEntryScopeLabel(entry: {
  examLevelId?: string | null;
  examComponent?: string | null;
  deliveryMode?: string | null;
  examSession?: string | null;
  examYear?: number;
}): string {
  const stage = examStageLabel(entry);
  return [stage, entry.examYear ? `${entry.examYear}年度` : null]
    .filter(Boolean)
    .join('・');
}

/** One fee range plus its scope note; never a single unexplained number. */
function feeRangeLabel(entries: readonly { value: string }[]): {
  range: string;
  note: string;
} | null {
  const amounts = new Set<number>();
  for (const entry of entries) {
    for (const match of entry.value.matchAll(/([0-9][0-9,]*)\s*円/g)) {
      const amount = Number(match[1]!.replaceAll(',', ''));
      if (Number.isFinite(amount)) amounts.add(amount);
    }
  }
  if (!amounts.size) return null;
  const values = [...amounts].sort((left, right) => left - right);
  const format = (value: number): string =>
    `${value.toLocaleString('ja-JP')}円`;
  return {
    range:
      values.length > 1
        ? `${format(values[0]!)}〜${format(values[values.length - 1]!)}`
        : format(values[0]!),
    note:
      values.length > 1
        ? '級・方式・実施区分により異なる（詳細は各資格ページ）'
        : '公式発表の金額（詳細は各資格ページ）',
  };
}

export function renderV2ComparePage(
  comparison: PublicQualificationComparison,
  allQualifications: Qualification[],
): string {
  const selected = new Set(comparison.qualifications.map((item) => item.slug));
  const selectedCount = comparison.qualifications.length;
  const choices = allQualifications
    .map(
      (item) =>
        `<label class="v2-compare-choice" data-search="${escapeHtml(`${item.officialNameJa} ${item.aliasesJa.join(' ')}`)}"><input type="checkbox" name="qualification" value="${escapeHtml(item.slug)}"${selected.has(item.slug) ? ' checked' : ''}><span><b>${escapeHtml(item.officialNameJa)}</b><small>${escapeHtml(item.aliasesJa[0] ?? FIELD_LABELS[item.field] ?? '')} ・ ${escapeHtml(CATEGORY_LABELS[item.category] ?? '')}</small></span></label>`,
    )
    .join('');
  const chips = comparison.qualifications
    .map(
      (item) =>
        `<span class="v2-compare-chip">${escapeHtml(item.officialNameJa)}<button type="button" data-remove="${escapeHtml(item.slug)}" aria-label="${escapeHtml(item.officialNameJa)}を外す">${icon('closed', 'ic--sm')}</button></span>`,
    )
    .join('');
  const header = comparison.qualifications
    .map(
      (item) =>
        `<th scope="col"><a href="/shikaku/${encodeURIComponent(item.slug)}/">${escapeHtml(item.officialNameJa)}</a><small class="scope">${escapeHtml(CATEGORY_LABELS[item.category] ?? '')}</small></th>`,
    )
    .join('');
  const rows = comparison.rows
    .map((row) => {
      const cells = comparison.qualifications
        .map((item) => {
          const cell = row.cells[item.slug];
          if (!cell || !cell.entries.length) {
            const reason = missingReasonLabel(cell?.missingReason);
            return `<td><b>未確認</b><small>${escapeHtml(reason ?? COMPARE_MISSING_FALLBACK)}</small></td>`;
          }
          const scopes = [
            ...new Set(
              cell.entries
                .map((entry) => compareEntryScopeLabel(entry))
                .filter(Boolean),
            ),
          ].slice(0, 4);
          const scopeHtml = scopes.length
            ? `<span class="scope">${scopes.map((scope) => escapeHtml(scope)).join(' / ')}</span>`
            : '';
          if (row.key === 'fee') {
            const range = feeRangeLabel(cell.entries);
            if (range)
              return `<td><b>${escapeHtml(range.range)}</b><span class="scope">${escapeHtml(range.note)}</span>${scopeHtml}</td>`;
          }
          const values = [
            ...new Set(cell.entries.map((entry) => entry.value)),
          ].slice(0, 4);
          return `<td>${values.map((value) => `<b>${escapeHtml(value)}</b>`).join('')}${scopeHtml}${cell.scopeVaries ? '<span class="scope">実施区分により異なる</span>' : ''}</td>`;
        })
        .join('');
      return `<tr><th scope="row">${escapeHtml(row.label)}</th>${cells}</tr>`;
    })
    .join('');

  const table =
    selectedCount >= 2
      ? `<div class="v2-table-wrap v2-table-wrap--compare"><table class="v2-table v2-table--compare"><thead><tr><th scope="col">項目</th>${header}</tr></thead><tbody>${rows}</tbody></table></div><p class="v2-sched-note">同じ確認日・同じ年度の公式情報で比較しています。未確認の項目は推測で埋めていません。</p>`
      : `<div class="v2-compare-empty"><b>比較する資格を2〜3件選んでください。</b><p>選んだ資格の次回日程・申込締切・受験料・合格率を同じ表で並べます。</p></div>`;

  const sharePath =
    selectedCount > 0
      ? `/compare/?qualifications=${comparison.qualifications.map((item) => encodeURIComponent(item.slug)).join(',')}`
      : '';
  const shareUrl = sharePath ? siteAbsolute(sharePath) : '';
  const shareBlock = shareUrl
    ? `<div class="v2-compare-share"><label class="v2-sr" for="v2-compare-url">この比較のURL</label><input id="v2-compare-url" type="text" readonly value="${escapeHtml(shareUrl)}"><button class="v2-btn v2-btn--ghost" type="button" data-compare-copy>URLをコピー</button><span class="v2-compare-copied" data-compare-copied hidden>コピーしました</span></div>`
    : '';

  // GSC 2026-12-09: the static comparison guides were listed in sitemap.xml but
  // had no inbound link anywhere except themselves, so they stayed "discovered,
  // not indexed". The compare hub is their natural parent page; link them here.
  const guideLinks = editorialComparisonSlugs
    .map((slug) => {
      const guide = editorialComparisonPage(slug);
      return guide
        ? `<a href="/compare/${hrefAttr(slug)}/">${escapeHtml(guide.title)}</a>`
        : '';
    })
    .join('');

  const main = `<div class="v2-container"><nav class="v2-breadcrumb" aria-label="パンくず"><a href="/">ホーム</a><span>›</span><span>資格比較</span></nav><section class="v2-intro"><p class="v2-eyebrow">公式情報で横断比較</p><h1>資格を比較</h1><p class="v2-lead">2〜3件の資格を選ぶと、次回日程・申込締切・受験料・合格率を同じ条件で並べます。未確認の項目は推測せず、そのまま「未確認」と表示します。比較できるのは最大3件です。</p><div class="v2-meta"><span>${allQualifications.length}資格</span><span>最大3件まで比較</span><span>${formatDateOnlyJa(jstToday())}時点</span></div></section>
<section class="v2-section"><div class="v2-compare-box"><div class="v2-compare-head"><h2>比較する資格を選ぶ</h2><span>チェックした順に表示。3件まで。</span></div><div class="v2-compare-quick"><a href="/compare/?qualifications=takken,gyoseishoshi">宅建 × 行政書士</a><a href="/compare/?qualifications=fundamental-it-engineer,it-passport">基本情報 × ITパスポート</a><a href="/compare/?qualifications=kaigo-fukushishi,hoikushi">介護福祉士 × 保育士</a></div><label class="v2-compare-search">${icon('search', 'ic--sm')}<span class="v2-sr">資格名で検索</span><input type="search" data-compare-search placeholder="資格名・略称で検索（例：宅建、FP、簿記）"></label><div class="v2-compare-chips" data-compare-chips>${chips}</div><form method="get" action="/compare/" data-compare-form><div class="v2-compare-list" data-compare-list>${choices}</div><div class="v2-compare-tray"><span class="state"><b data-compare-count>${selectedCount}</b>件を選択中　<span data-compare-hint>${selectedCount >= 2 ? '比較できます' : 'あと' + Math.max(0, 2 - selectedCount) + '件'}</span></span><div class="actions"><button class="v2-btn v2-btn--ghost" type="button" data-compare-clear>クリア</button><button class="v2-btn" type="submit" data-compare-submit${selectedCount >= 2 ? '' : ' disabled'}>比較表を見る</button></div></div></form>${shareBlock}</div></section>
<section class="v2-section"><div class="v2-section-head"><div><p class="v2-eyebrow">COMPARE</p><h2>比較表</h2></div><span class="v2-sched-count">${selectedCount}件</span></div>${table}</div></section>${guideLinks ? `<section class="v2-section"><div class="v2-section-head"><div><p class="v2-eyebrow">GUIDE</p><h2>比較ガイド</h2></div></div><div class="v2-compare-quick">${guideLinks}</div></section>` : ''}</div>`;

  const js = `
(function(){
  var form=document.querySelector('[data-compare-form]');if(!form)return;
  var inputs=Array.prototype.slice.call(form.querySelectorAll('input[name=qualification]'));
  var submit=document.querySelector('[data-compare-submit]');
  var count=document.querySelector('[data-compare-count]');
  var hint=document.querySelector('[data-compare-hint]');
  var search=document.querySelector('[data-compare-search]');
  var choices=Array.prototype.slice.call(document.querySelectorAll('.v2-compare-choice'));
  var clear=document.querySelector('[data-compare-clear]');
  function sync(){
    var n=inputs.filter(function(i){return i.checked;}).length;
    if(count)count.textContent=n;
    if(hint)hint.textContent=n>=2?'比較できます':('あと'+Math.max(0,2-n)+'件');
    if(submit)submit.disabled=n<2;
    inputs.forEach(function(i){i.disabled=!i.checked&&n>=3;});
  }
  inputs.forEach(function(i){i.addEventListener('change',sync);});
  if(search)search.addEventListener('input',function(){var q=search.value.trim().toLowerCase();choices.forEach(function(c){var ok=!q||(c.getAttribute('data-search')||'').toLowerCase().indexOf(q)>=0;c.style.display=ok?'':'none';});});
  if(clear)clear.addEventListener('click',function(){inputs.forEach(function(i){i.checked=false;i.disabled=false;});sync();});
  var copy=document.querySelector('[data-compare-copy]');
  var copied=document.querySelector('[data-compare-copied]');
  if(copy)copy.addEventListener('click',function(){
    var field=document.getElementById('v2-compare-url');
    if(!field)return;
    function done(){if(copied)copied.hidden=false;}
    if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(field.value).then(done,function(){field.select();});}
    else{field.select();}
  });
  form.addEventListener('submit',function(e){var values=inputs.filter(function(i){return i.checked;}).map(function(i){return i.value;});if(values.length<2){e.preventDefault();return;}var hidden=document.createElement('input');hidden.type='hidden';hidden.name='qualifications';hidden.value=values.join(',');form.appendChild(hidden);inputs.forEach(function(i){i.disabled=false;});});
  sync();
})();`;
  return renderV2Document({
    title: '資格比較｜シカクチェック（非公式）',
    description:
      '資格の次回日程・申込締切・受験料・合格率を、公式確認済みの情報で横断比較。',
    canonical: '/compare/',
    current: 'compare',
    main,
    css: compareCss,
    // ADR 0002 §2: /compare/?qualifications=… is a parameter variant.
    noindex: selectedCount > 0,
    showCookie: Boolean(process.env.GA_MEASUREMENT_ID),
    structuredData: {
      type: 'webpage',
      breadcrumbs: [{ name: 'ホーム', path: '/' }, { name: '資格比較' }],
    },
  }).replace('</body>', '<script>' + js + '</script></body>');
}

// ---------------------------------------------------------------- pass rate
const passRateCss = `
.v2-rate-toolbar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;border:1px solid var(--v2-rule);background:var(--v2-surface);padding:14px}
.v2-rate-search{display:flex;align-items:center;gap:8px;min-height:44px;border:1px solid #B9C1CC;background:#fff;padding:0 10px;flex:1;min-width:220px}
.v2-rate-search input{border:0;outline:0;background:transparent;font:inherit;font-size:14px;width:100%;min-width:0}
.v2-rate-select{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--v2-muted)}
.v2-rate-select select{min-height:44px;border:1px solid #B9C1CC;background:#fff;padding:0 8px;font:inherit;font-size:13px;color:var(--v2-ink)}
.v2-rate-count{font-size:12px;color:var(--v2-muted);margin:12px 0 0}
.v2-rate-group{border:1px solid var(--v2-rule);background:var(--v2-surface);margin-top:14px}
.v2-rate-head{display:flex;align-items:baseline;justify-content:space-between;gap:12px;padding:12px 16px;border-bottom:1px solid var(--v2-rule);background:var(--v2-thead)}
.v2-rate-head h2{font-family:var(--v2-serif);font-size:17px;margin:0;color:var(--v2-ink)}
.v2-rate-head h2 a{color:inherit;text-decoration:none}
.v2-rate-head span{font-size:12px;color:var(--v2-muted);white-space:nowrap}
.v2-rate-row{display:grid;grid-template-columns:120px 80px minmax(0,1fr) minmax(0,1fr) 90px;gap:12px;align-items:center;padding:10px 16px;border-bottom:1px solid var(--v2-rule)}
.v2-rate-row:last-child{border-bottom:0}
.v2-rate-dim{font-size:12.5px;color:var(--v2-text)}
.v2-rate-cell span{display:block;font-size:12px;color:var(--v2-muted)}
.v2-rate-cell b{display:block;font-family:var(--v2-serif);font-size:15px;color:var(--v2-ink);font-weight:600;line-height:1.4}
.v2-rate-cell.rate b{color:var(--v2-moss)}
.v2-rate-note{font-size:12px;line-height:1.8;color:var(--v2-muted);margin:18px 0 0}
.v2-rate-empty{padding:42px 0;text-align:center;color:var(--v2-muted)}
@media (max-width:767px){
  .v2-rate-toolbar{padding:10px;gap:8px}
  .v2-rate-search{flex-basis:100%;min-width:0}
  .v2-rate-select{width:100%;justify-content:space-between}
  .v2-rate-select select{flex:1}
  .v2-rate-row{grid-template-columns:1fr 1fr;gap:6px 12px;padding:10px 12px}
  .v2-rate-dim{grid-column:1/-1;font-size:12px;color:var(--v2-muted)}
  .v2-rate-cell b{font-size:14px}
  .v2-rate-cell.rate{grid-column:1/-1;border-top:1px solid var(--v2-rule-light);padding-top:6px}
}
`;

export function renderV2PassRatePage(
  entries: PassRateRow[],
  options: { noindex?: boolean } = {},
): string {
  const groups = new Map<string, PassRateRow[]>();
  for (const row of entries) {
    const list = groups.get(row.slug) ?? [];
    list.push(row);
    groups.set(row.slug, list);
  }
  const yearsBySlug = new Map<string, Set<number>>();
  for (const row of entries) {
    const years = yearsBySlug.get(row.slug) ?? new Set<number>();
    for (const year of row.years?.length ? row.years : [row.year])
      years.add(year);
    yearsBySlug.set(row.slug, years);
  }
  const coverage: CoverageStats = {
    published: launchQualifications.length,
    withPassRate: groups.size,
    multiYearPassRate: [...yearsBySlug.values()].filter(
      (years) => years.size >= 2,
    ).length,
    currentYearSchedule: new Set(
      entries
        .filter((row) => row.hasCurrentYearSchedule)
        .map((row) => row.slug),
    ).size,
  };
  const years = [...new Set(entries.map((row) => row.year))].sort(
    (a, b) => b - a,
  );
  const blocks = [...groups.values()]
    .map((rows) => {
      const first = rows[0]!;
      const yearsInGroup = [...new Set(rows.map((row) => row.year))].sort(
        (a, b) => b - a,
      );
      const latest = yearsInGroup[0];
      return `<article class="v2-rate-group" data-search="${escapeHtml(`${first.name} ${rows.map((row) => row.dimension).join(' ')}`)}"><div class="v2-rate-head"><h2><a href="/shikaku/${encodeURIComponent(first.slug)}/pass-rate/">${escapeHtml(first.name)}</a></h2><span>${rows.length}件 ・ 最新 ${latest}</span></div>${rows
        .map(
          (row) =>
            `<div class="v2-rate-row" data-year="${row.year}"><div class="v2-rate-dim">${escapeHtml(row.dimension || '—')}</div><div class="v2-rate-cell"><span>年度</span><b>${row.year}</b></div><div class="v2-rate-cell"><span>受験者数</span><b>${escapeHtml(row.examinees ?? '未確認')}</b></div><div class="v2-rate-cell"><span>合格者数</span><b>${escapeHtml(row.passed ?? '未確認')}</b></div><div class="v2-rate-cell rate"><span>合格率</span><b>${escapeHtml(row.passRate ?? '未確認')}</b></div></div>`,
        )
        .join('')}</article>`;
    })
    .join('');
  const main = `<div class="v2-container"><nav class="v2-breadcrumb" aria-label="パンくず"><a href="/">ホーム</a><span>›</span><span>合格率データ</span></nav><section class="v2-intro"><p class="v2-eyebrow">公式発表の統計のみ</p><h1>合格率データ</h1><p class="v2-lead">資格ごとに、公式発表された合格率・受験者数・合格者数を年度別に確認できます。未発表・未取得の値は「未確認」と表示し、推測値は掲載しません。</p><div class="v2-meta"><span>${groups.size}資格</span><span>${entries.length}件の統計</span><span>${formatDateOnlyJa(jstToday())}時点</span></div></section>
${renderCoverageBar(coverage, Number(jstToday().slice(0, 4)))}
<section class="v2-section"><div class="v2-rate-toolbar"><label class="v2-rate-search">${icon('search', 'ic--sm')}<span class="v2-sr">資格名で検索</span><input type="search" data-rate-search placeholder="例：宅建、秘書、日商簿記"></label><label class="v2-rate-select">年度<select data-rate-year><option value="all">すべての年度</option>${years.map((year) => `<option value="${year}">${year}</option>`).join('')}</select></label></div><p class="v2-rate-count" data-rate-count>${groups.size}資格・${entries.length}件を表示</p>${blocks || '<p class="v2-rate-empty">公開できる合格率データはまだありません。</p>'}<p class="v2-rate-note">「合格率」は公式発表の受験者数・合格者数にもとづきます。実施回・級・方式により対象が異なるため、単純比較はご注意ください。最新情報は各資格の公式発表をご確認ください。</p></div></section></div>`;
  const js = `
(function(){
  var groups=Array.prototype.slice.call(document.querySelectorAll('.v2-rate-group'));
  var input=document.querySelector('[data-rate-search]');
  var year=document.querySelector('[data-rate-year]');
  var count=document.querySelector('[data-rate-count]');
  function apply(){
    var q=(input&&input.value||'').trim().toLowerCase();
    var y=year&&year.value||'all';
    var g=0,rows=0;
    groups.forEach(function(group){
      var ok=!q||(group.getAttribute('data-search')||'').toLowerCase().indexOf(q)>=0;
      var visible=0;
      Array.prototype.forEach.call(group.querySelectorAll('.v2-rate-row'),function(row){
        var show=ok&&(y==='all'||row.getAttribute('data-year')===y);row.style.display=show?'':'none';if(show)visible++;
      });
      group.style.display=visible?'':'none';if(visible){g++;rows+=visible;}
    });
    if(count)count.textContent=g+'資格・'+rows+'件を表示';
  }
  if(input)input.addEventListener('input',apply);
  if(year)year.addEventListener('change',apply);
  apply();
})();`;
  return renderV2Document({
    title: '合格率データ｜シカクチェック（非公式）',
    description:
      '資格ごとの合格率・受験者数・合格者数を、公式発表の統計だけで年度別に整理。',
    canonical: '/pass-rate/',
    current: 'pass-rate',
    main,
    css: passRateCss,
    // ADR 0002 §2: ?sort= / ?order= variants are parameter duplicates.
    noindex: options.noindex === true,
    showCookie: Boolean(process.env.GA_MEASUREMENT_ID),
    structuredData: {
      type: 'webpage',
      breadcrumbs: [{ name: 'ホーム', path: '/' }, { name: '合格率データ' }],
    },
  }).replace('</body>', '<script>' + js + '</script></body>');
}

// ---------------------------------------------------------------- detail
const detailCss = `
.v2-detail-head{display:block;border-bottom:1px solid var(--v2-rule);padding-bottom:26px}
.v2-detail-tags{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}
.v2-detail-tags span{border:1px solid var(--v2-rule);background:var(--v2-surface);padding:3px 9px;font-size:12px;color:var(--v2-muted)}
.v2-detail-head h1{font-family:var(--v2-serif);font-size:clamp(28px,3vw,38px);line-height:1.35;letter-spacing:.02em;margin:0 0 8px;color:var(--v2-ink)}
.v2-detail-alias{font-size:13px;color:var(--v2-muted);margin:0 0 12px}
.v2-detail-lead{font-size:14px;line-height:1.9;color:var(--v2-text);margin:0 0 16px;max-width:58ch}
.v2-detail-actions{display:flex;flex-wrap:wrap;gap:8px}
.v2-answer{border:1px solid var(--v2-ink);background:var(--v2-surface);margin:18px 0 0;padding:16px 18px}
.v2-answer h2{font-family:var(--v2-serif);font-size:17px;line-height:1.5;margin:0 0 8px;color:var(--v2-ink)}
.v2-answer dl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 20px;margin:0}
.v2-answer div{padding:8px 0;border-top:1px solid var(--v2-rule)}
.v2-answer dt{font-size:12px;color:var(--v2-muted);margin:0 0 2px}
.v2-answer dd{font-family:var(--v2-serif);font-size:15px;line-height:1.65;margin:0;color:var(--v2-ink);overflow-wrap:anywhere}
.v2-answer-note{display:block;font-family:var(--v2-sans);font-size:12px;line-height:1.6;color:var(--v2-muted);margin-top:2px}
.v2-answer p{font-size:12px;line-height:1.8;color:var(--v2-muted);margin:10px 0 0}
.v2-answer a{color:var(--v2-indigo)}
.v2-answer .v2-answer-lead{font-family:var(--v2-serif);font-size:15px;line-height:1.85;color:var(--v2-ink);margin:0 0 10px}
.v2-answer--year{margin-top:0}
.v2-faq{border-top:1px solid var(--v2-ink);margin:32px 0 0;padding-top:20px}
.v2-faq h2{font-family:var(--v2-serif);font-size:21px;margin:0 0 10px;color:var(--v2-ink)}
.v2-faq dl{margin:0}
.v2-faq div{padding:12px 0;border-bottom:1px solid var(--v2-rule)}
.v2-faq dt{font-family:var(--v2-serif);font-size:15px;line-height:1.7;color:var(--v2-ink);margin:0 0 4px}
.v2-faq dd{margin:0;font-size:13px;line-height:1.85;color:var(--v2-text)}
.v2-faq dd a{margin-left:6px;white-space:nowrap}
.v2-summary{border:1px solid var(--v2-ink);background:var(--v2-surface);align-self:start}
.v2-summary h2{font-family:var(--v2-serif);font-size:13px;margin:0;padding:9px 12px;border-bottom:1px solid var(--v2-rule);background:var(--v2-thead);color:var(--v2-muted);letter-spacing:.08em}
.v2-summary dl{display:grid;grid-template-columns:1fr;margin:0}
.v2-summary div{padding:10px 12px;border-bottom:1px solid var(--v2-rule)}
.v2-summary dt{font-size:12px;color:var(--v2-muted);margin:0 0 2px}
.v2-summary dd{font-family:var(--v2-serif);font-size:14px;line-height:1.6;margin:0;color:var(--v2-ink);word-break:normal;line-break:strict;overflow-wrap:anywhere}
.v2-summary-note{display:block;font-family:var(--v2-sans);font-size:12px;line-height:1.5;color:var(--v2-muted);margin-top:2px}
.v2-summary-ics{font-family:var(--v2-sans);font-size:12px;margin-left:4px}
.v2-summary p{font-size:12px;line-height:1.7;color:var(--v2-muted);margin:0;padding:10px 12px}
.v2-tabs{display:flex;gap:26px;overflow-x:auto;border-bottom:1px solid var(--v2-rule);margin:0 0 26px}
.v2-tabs a{flex:none;padding:12px 0;border-bottom:2px solid transparent;color:var(--v2-muted);text-decoration:none;font-size:13px;white-space:nowrap}
.v2-tabs a[aria-current="page"]{color:var(--v2-ink);border-color:var(--v2-ink);font-weight:600}
.v2-detail-body{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:32px;align-items:start}
.v2-detail-rail{display:flex;flex-direction:column;gap:16px;min-width:0}
.v2-fact-group{margin:0 0 28px}
.v2-fact-group h2{font-family:var(--v2-serif);font-size:21px;margin:0 0 4px;color:var(--v2-ink)}
.v2-fact-group .desc{font-size:12px;line-height:1.8;color:var(--v2-muted);margin:0 0 10px}
.v2-fact-table{width:100%;border-collapse:collapse;border-top:1px solid var(--v2-ink);font-size:13px}
.v2-fact-table th{width:126px;text-align:left;font-weight:500;color:var(--v2-muted);font-size:12px;padding:10px 8px 10px 0;border-bottom:1px solid var(--v2-rule);vertical-align:top}
.v2-fact-table td{padding:10px 0;border-bottom:1px solid var(--v2-rule);vertical-align:top}
.v2-fact-table td.val b{display:block;font-family:var(--v2-serif);font-size:15px;line-height:1.7;font-weight:600;color:var(--v2-ink)}
.v2-fact-table td.val > span:not([class]){display:block;font-size:12px;color:var(--v2-muted);margin-top:2px}
.v2-fact-table td.src{width:90px;text-align:right;font-size:12px}
.v2-fact-table td.src a{color:var(--v2-indigo);text-decoration:underline;text-underline-offset:3px}
.v2-ended{display:inline-flex;align-items:center;gap:4px;margin-left:6px;padding:1px 8px;font-size:12px;line-height:1.5;color:var(--v2-muted);border:1px solid var(--v2-rule);background:var(--v2-paper);white-space:nowrap}
.v2-ended::before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor;opacity:.8}
.v2-fact-ics{margin-left:6px;font-size:12px;color:var(--v2-indigo);display:inline-flex;align-items:center;gap:4px;text-decoration:none}
.v2-fact-ics .ic{width:14px;height:14px}
.v2-fact-ics:hover{text-decoration:underline}
.v2-detail-aside{display:flex;flex-direction:column;gap:16px}
.v2-detail-aside section{border:1px solid var(--v2-rule);background:var(--v2-surface);padding:14px}
.v2-detail-aside h2{font-family:var(--v2-serif);font-size:15px;margin:0 0 8px}
.v2-detail-aside p{font-size:12px;line-height:1.8;color:var(--v2-muted);margin:0}
.v2-detail-aside ul{list-style:none;margin:0;padding:0}
.v2-detail-aside li{border-top:1px solid var(--v2-rule);padding:8px 0;font-size:12px}
.v2-detail-aside li:first-child{border-top:0}
.v2-detail-aside a{color:var(--v2-ink);text-decoration:none;display:flex;justify-content:space-between;gap:8px}
.v2-detail-aside a::after{content:"→";color:var(--v2-muted)}
.v2-year-nav{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 18px}
.v2-year-nav a{border:1px solid var(--v2-rule);padding:5px 10px;font-size:12px;color:var(--v2-text);text-decoration:none;background:var(--v2-surface)}
.v2-year-nav a[aria-current="page"]{border-color:var(--v2-ink);color:var(--v2-ink);font-weight:600}
.v2-detail-empty{border:1px solid var(--v2-rule);background:var(--v2-surface);padding:34px 20px;text-align:center;color:var(--v2-muted);font-size:13px}
@media (max-width:1023px){.v2-detail-body{grid-template-columns:1fr;gap:20px}.v2-detail-rail{display:contents}.v2-summary{order:0;max-width:520px}.v2-detail-main{order:1}.v2-detail-aside{order:2}.v2-summary dd{font-size:14px}}
@media (max-width:767px){.v2-detail-head{padding-bottom:20px}.v2-tabs{gap:14px}.v2-tabs a{font-size:12px}.v2-detail-head h1{font-size:26px}.v2-tabs{gap:20px;margin-bottom:20px}.v2-answer{padding:14px;margin-top:14px}.v2-answer dl{grid-template-columns:1fr;gap:0}.v2-fact-table th{width:96px;font-size:12px}.v2-fact-table td.val b{font-size:14px}.v2-detail-aside{order:2}}
`;

const DETAIL_STATUS: Record<PublicQualificationView['status'], string> = {
  verified: '公式確認済み',
  partially_announced: '一部未発表',
  awaiting_official: '公式発表待ち',
  previous_year_reference: '前年度情報',
  changed_or_corrected: '変更・訂正あり',
  application_open: '受付中',
  application_closed: '受付終了',
  completed: '終了',
  suspended: '中止・延期',
  under_review: '再確認中',
};

const DETAIL_SECTIONS: {
  id: QualificationSection;
  title: string;
  href: (slug: string) => string;
}[] = [
  {
    id: 'overview',
    title: '概要',
    href: (slug) => `/shikaku/${encodeURIComponent(slug)}/`,
  },
  {
    id: 'annual',
    title: '日程',
    href: (slug) => `/shikaku/${encodeURIComponent(slug)}/`,
  },
  {
    id: 'application',
    title: '申込み・条件',
    href: (slug) => `/shikaku/${encodeURIComponent(slug)}/application/`,
  },
  {
    id: 'exam-content',
    title: '試験内容',
    href: (slug) => `/shikaku/${encodeURIComponent(slug)}/exam-content/`,
  },
  {
    id: 'pass-rate',
    title: '合格率',
    href: (slug) => `/shikaku/${encodeURIComponent(slug)}/pass-rate/`,
  },
];

function detailSectionOf(
  fact: PublicFact,
): 'schedule' | 'application' | 'exam' | 'pass' | 'other' {
  const key = fact.factKey;
  if (/^(exam_date|exam_dates|exam_period|exam_schedule|exam_year)/.test(key))
    return 'schedule';
  if (/^(application_|payment_|fee|eligibility)/.test(key))
    return 'application';
  if (/^(pass_rate|pass_)/.test(key)) return 'pass';
  if (
    /^(exam_|question_|passing_|pass_mark|scoring_|result_date|practical_|interview_|suspension_)/.test(
      key,
    )
  )
    return 'exam';
  return 'other';
}

function factValue(fact: PublicFact): string {
  return formatFactDisplayValue(fact);
}

function factVerifiedLabel(fact: PublicFact): string {
  const date = (fact.verifiedAt ?? '').slice(0, 10).replace(/-/g, '.');
  return `${fact.examYear}年度${date ? `・${date}確認` : ''}`;
}

const EXAM_FACT_KEY = /^exam_(date|dates|period|schedule)$/;

function factMatchesEvent(
  fact: PublicFact,
  event: PublicCalendarEvent,
): boolean {
  return (
    event.factKey === fact.factKey &&
    (event.providerId ?? '') === (fact.providerId ?? '') &&
    (event.examLevelId ?? '') === (fact.examLevelId ?? '') &&
    (event.examComponent ?? '') === (fact.examComponent ?? '') &&
    (event.deliveryMode ?? '') === (fact.deliveryMode ?? '') &&
    (event.paymentMethod ?? '') === (fact.paymentMethod ?? '')
  );
}

function factIcsLinks(
  fact: PublicFact,
  events: readonly PublicCalendarEvent[],
  slug: string,
): string {
  const matches = events
    .filter((event) => factMatchesEvent(fact, event))
    .sort((left, right) =>
      (left.dateValue ?? '').localeCompare(right.dateValue ?? ''),
    );
  if (!matches.length) return '';
  return matches
    .slice(0, 1)
    .map(
      (event) =>
        `<a class="v2-fact-ics" href="/ics/${encodeURIComponent(slug)}/${event.examYear}/${encodeURIComponent(event.id)}.ics" aria-label="${escapeHtml(event.label)}の予定をカレンダーに追加">${icon('examDate', 'ic--sm')}<span>ICS</span></a>`,
    )
    .join('');
}

type ExamSummaryItem = {
  label: string;
  value: string;
  note: string;
  icsHref: string | null;
};

/** Chronological, de-duplicated exam events for the given facts and year. */
function summaryExamEvents(
  facts: readonly PublicFact[],
  events: readonly PublicCalendarEvent[],
  year: number,
): PublicCalendarEvent[] {
  const seen = new Set<string>();
  return events
    .filter(
      (event) =>
        Boolean(event.dateValue) &&
        event.examYear === year &&
        facts.some((fact) => factMatchesEvent(fact, event)),
    )
    .sort(
      (left, right) =>
        left.dateValue!.localeCompare(right.dateValue!) ||
        (left.endValue ?? left.dateValue!).localeCompare(
          right.endValue ?? right.dateValue!,
        ),
    )
    .filter((event) => {
      const key = `${event.dateValue}|${event.endValue ?? ''}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

/** The next upcoming date, or the last one when every date has passed. */
function pickSummaryEvent(
  events: readonly PublicCalendarEvent[],
  today: string,
): PublicCalendarEvent | undefined {
  return (
    events.find((event) => event.dateValue! >= today) ??
    events[events.length - 1]
  );
}

/** One date or period; the complete list stays in the body table. */
function summaryEventValue(event: PublicCalendarEvent): string {
  const start = event.startValue ?? event.dateValue;
  if (!start) return event.displayValue;
  if (event.endValue) {
    return `${formatDateOnlyJa(start)}〜${formatDateOnlyJa(event.endValue)}`;
  }
  return formatDateOnlyJa(start);
}

function summaryNote(year: number, ended: boolean, extra: number): string {
  return [
    `${year}年度`,
    ended ? '終了' : '',
    extra > 0 ? `ほか${extra}日程` : '',
  ]
    .filter(Boolean)
    .join('・');
}

/**
 * One summary entry per stored exam stage. Different stages (筆記 / 実技 /
 * 第1次 / 第2次 …) are never merged into a single unlabeled 試験日. Each entry
 * shows the next date plus a count; the full schedule stays in the body table.
 */
function buildExamSummary(
  facts: PublicFact[],
  events: readonly PublicCalendarEvent[],
  today: string,
  slug: string,
): ExamSummaryItem[] {
  const groups = new Map<string, PublicFact[]>();
  for (const fact of facts) {
    if (!EXAM_FACT_KEY.test(fact.factKey)) continue;
    const key = factStage(fact) ?? '';
    const group = groups.get(key) ?? [];
    group.push(fact);
    groups.set(key, group);
  }
  const items: ExamSummaryItem[] = [];
  for (const [stage, group] of groups) {
    const latestYear = Math.max(...group.map((fact) => fact.examYear));
    const yearFacts = group
      .filter((fact) => fact.examYear === latestYear)
      .sort((left, right) => left.factKey.localeCompare(right.factKey));
    if (!stage) {
      // No stage dimension stored: never merge different facts into one
      // "試験日" line. Show each fact as its own row for data backfill.
      const seen = new Set<string>();
      for (const fact of yearFacts) {
        const factEvents = summaryExamEvents([fact], events, fact.examYear);
        const chosen = pickSummaryEvent(factEvents, today);
        const value = chosen
          ? summaryEventValue(chosen)
          : (formatExamTemporalValue(fact) ?? factValue(fact));
        if (seen.has(value)) continue;
        seen.add(value);
        const icsEvent =
          chosen ?? events.find((event) => factMatchesEvent(fact, event));
        items.push({
          label: '試験日',
          value,
          note: summaryNote(
            fact.examYear,
            factScheduleEnded(fact, today),
            Math.max(factEvents.length - 1, 0),
          ),
          icsHref: icsEvent
            ? `/ics/${encodeURIComponent(slug)}/${icsEvent.examYear}/${encodeURIComponent(icsEvent.id)}.ics`
            : null,
        });
      }
      continue;
    }
    const stageEvents = summaryExamEvents(yearFacts, events, latestYear);
    const chosen = pickSummaryEvent(stageEvents, today);
    const ended = yearFacts.every((fact) => factScheduleEnded(fact, today));
    const value = chosen
      ? summaryEventValue(chosen)
      : [
          ...new Set(
            yearFacts.map(
              (fact) => formatExamTemporalValue(fact) ?? factValue(fact),
            ),
          ),
        ].join('／');
    items.push({
      label: `試験日（${stage}）`,
      value,
      note: summaryNote(latestYear, ended, Math.max(stageEvents.length - 1, 0)),
      icsHref: chosen
        ? `/ics/${encodeURIComponent(slug)}/${chosen.examYear}/${encodeURIComponent(chosen.id)}.ics`
        : null,
    });
  }
  return items.sort((left, right) => {
    const leftEnded = left.note.includes('終了') ? 1 : 0;
    const rightEnded = right.note.includes('終了') ? 1 : 0;
    return (
      leftEnded - rightEnded || left.label.localeCompare(right.label, 'ja')
    );
  });
}

function renderFactTable(
  facts: PublicFact[],
  options: {
    events?: readonly PublicCalendarEvent[];
    slug?: string;
    today?: string;
  } = {},
): string {
  return `<table class="v2-fact-table"><tbody>${facts
    .map((fact) => {
      const stage = factStage(fact);
      const ended =
        options.today && factScheduleEnded(fact, options.today)
          ? '<span class="v2-ended">終了</span>'
          : '';
      const ics =
        options.events && options.slug
          ? factIcsLinks(fact, options.events, options.slug)
          : '';
      return `<tr data-fact-key="${escapeHtml(fact.factKey)}"><th scope="row">${escapeHtml(factLabel(fact.factKey))}</th><td class="val"><b>${escapeHtml(factValue(fact))}</b><span>${escapeHtml(factVerifiedLabel(fact))}${stage ? `・${escapeHtml(stage)}` : ''}${ended}${ics ? ` ${ics}` : ''}</span></td><td class="src">${fact.sourceUrl ? `<a href="${escapeHtml(fact.sourceUrl)}" target="_blank" rel="noopener noreferrer">公式</a>` : ''}</td></tr>`;
    })
    .join('')}</tbody></table>`;
}

type HoikushiOverviewSummary = {
  written: string | null;
  writtenEnded: boolean;
  practical: string | null;
  practicalEnded: boolean;
  application: string | null;
  applicationEnded: boolean;
  feeMain: string | null;
  feeNote: string | null;
  passRate: string | null;
};

/**
 * First-screen answer data for 保育士. Every value comes from an approved
 * public fact; a missing fact stays missing and is labelled instead of being
 * filled with a guessed date, fee or pass rate.
 */
function hoikushiOverviewSummary(
  facts: readonly PublicFact[],
  today: string,
): HoikushiOverviewSummary {
  const written = latestFact(
    facts,
    (fact) =>
      fact.factKey === 'exam_schedule' && fact.examComponent === 'written',
  );
  const practical = latestFact(
    facts,
    (fact) =>
      fact.factKey === 'exam_date' && fact.examComponent === 'practical',
  );
  const open = latestFact(facts, (fact) => fact.factKey === 'application_open');
  const deadline = latestFact(
    facts,
    (fact) => fact.factKey === 'application_deadline',
  );
  const fee = latestFact(facts, (fact) => fact.factKey === 'fee');
  const pass = latestFact(facts, (fact) =>
    fact.factKey.startsWith('pass_rate'),
  );

  const openText = open ? factValue(open) : null;
  const deadlineText = deadline ? factValue(deadline) : null;
  const feeText = fee ? factValue(fee) : null;
  const feeParts = feeText?.split('（');
  const passText = pass ? factValue(pass) : null;

  return {
    written: written
      ? (formatExamTemporalValue(written) ?? factValue(written))
      : null,
    writtenEnded: written ? factScheduleEnded(written, today) : false,
    practical: practical
      ? (formatExamTemporalValue(practical) ?? factValue(practical))
      : null,
    practicalEnded: practical ? factScheduleEnded(practical, today) : false,
    application:
      openText && deadlineText
        ? `${openText}〜${deadlineText}`
        : (openText ?? deadlineText),
    applicationEnded: deadline ? factScheduleEnded(deadline, today) : false,
    feeMain: feeParts?.[0] ?? feeText,
    feeNote:
      feeParts && feeParts.length > 1
        ? feeParts
            .slice(1)
            .join('（')
            .replace(/）\s*$/, '')
        : null,
    passRate: passText
      ? (passText.match(/\d+(?:\.\d+)?%/)?.[0] ?? passText)
      : null,
  };
}

function hoikushiPageCopy(
  summary: HoikushiOverviewSummary,
  activeYear: number,
): { title: string; description: string } {
  const title = `保育士試験の日程・申し込み・受験料【${activeYear}年度】｜シカクチェック`;
  const details = [
    summary.written ? `筆記${summary.written.replaceAll('、', '・')}` : '',
    summary.practical ? `実技${summary.practical}` : '',
    summary.feeMain ? `受験料${summary.feeMain}` : '',
  ]
    .filter(Boolean)
    .join('、');
  const application = summary.application
    ? summary.applicationEnded
      ? '申込受付は終了'
      : '申込受付中'
    : '申込情報は公式情報を確認中';
  const description = `${activeYear}年度の保育士試験の日程・申し込み・受験料を公式情報から整理。${details ? `${details}。` : ''}${application}。未確認の項目は推測せず表示します。`;
  return { title, description };
}

function renderHoikushiOverviewAnswer(
  summary: HoikushiOverviewSummary,
  activeYear: number,
  verified: string | null,
  slug: string,
): string {
  const row = (label: string, value: string, note: string | null): string =>
    `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}${
      note ? `<span class="v2-answer-note">${escapeHtml(note)}</span>` : ''
    }</dd></div>`;
  const yearNote = (ended: boolean): string =>
    `${activeYear}年度${ended ? '・終了' : ''}`;
  const rows = [
    row(
      '試験日程（筆記）',
      summary.written ?? '未確認',
      summary.written ? yearNote(summary.writtenEnded) : '公式情報を収集中',
    ),
    row(
      '実技試験日',
      summary.practical ?? '未確認',
      summary.practical ? yearNote(summary.practicalEnded) : '公式情報を収集中',
    ),
    row(
      '申し込み',
      summary.application ?? '未確認',
      summary.application
        ? `${activeYear}年度${summary.applicationEnded ? '・受付終了' : ''}`
        : '公式情報を収集中',
    ),
    row(
      '受験料',
      summary.feeMain ?? '未確認',
      summary.feeNote ?? (summary.feeMain ? null : '公式情報を収集中'),
    ),
    row(
      '合格率',
      summary.passRate ?? '未確認',
      summary.passRate ? `${activeYear}年度` : '公式情報を収集中',
    ),
  ].join('');
  const hrefSlug = encodeURIComponent(slug);
  return `<section class="v2-answer" aria-labelledby="v2-answer-title"><h2 id="v2-answer-title">保育士試験の日程・申し込み・受験料</h2><dl>${rows}</dl><p>${
    verified ? `${escapeHtml(verified)} 時点の公式情報` : '公式情報を確認中です'
  }。詳しい日程は<a href="/shikaku/${hrefSlug}/${activeYear}/">${activeYear}年度の日程</a>、申込方法・受験資格は<a href="/shikaku/${hrefSlug}/application/">申込み・条件</a>をご覧ください。</p></section>`;
}

type QualificationAnswerSummary = {
  institution: string | null;
  exam: ExamSummaryItem | null;
  application: string | null;
  applicationEnded: boolean;
  fee: string | null;
  feeNote: string | null;
  passRate: string | null;
  passYear: number | null;
  verified: string | null;
};

type QualificationFaqEntry = {
  question: string;
  answerHtml: string;
  answerText: string;
};

/**
 * First-screen answer values for any qualification. Every entry comes from an
 * approved public fact; missing values stay absent and are never guessed.
 */
function qualificationAnswerSummary(args: {
  facts: readonly PublicFact[];
  examItems: readonly ExamSummaryItem[];
  fee: ReturnType<typeof summarizeQualificationFee>;
  pass: PublicFact | null;
  passRate: string | null;
  verified: string | null;
  today: string;
}): QualificationAnswerSummary {
  const open = latestFact(args.facts, (fact) =>
    /^application_(open|start)/.test(fact.factKey),
  );
  const deadline = latestFact(
    args.facts,
    (fact) =>
      /^application_deadline/.test(fact.factKey) &&
      !fact.factKey.endsWith('_rule'),
  );
  const institution =
    latestFact(args.facts, (fact) => Boolean(fact.institutionName))
      ?.institutionName ?? null;
  const openText = open ? factValue(open) : null;
  const deadlineText = deadline ? factValue(deadline) : null;
  return {
    institution,
    exam: args.examItems[0] ?? null,
    application:
      openText && deadlineText
        ? `${openText}〜${deadlineText}`
        : (openText ?? deadlineText),
    applicationEnded: deadline
      ? factScheduleEnded(deadline, args.today)
      : false,
    fee: args.fee?.display ?? null,
    feeNote: args.fee?.hasScope ? '対象の級・方式により異なる' : null,
    passRate: args.passRate,
    passYear: args.pass?.examYear ?? null,
    verified: args.verified,
  };
}

function renderQualificationAnswerBlock(
  name: string,
  year: number,
  summary: QualificationAnswerSummary,
  slug: string,
  section: 'overview' | 'annual',
): string {
  const rows: { label: string; value: string; note: string | null }[] = [];
  if (summary.institution)
    rows.push({ label: '実施機関', value: summary.institution, note: null });
  if (summary.exam)
    rows.push({
      label: summary.exam.label,
      value: summary.exam.value,
      note: summary.exam.note,
    });
  if (summary.application)
    rows.push({
      label: '申し込み',
      value: summary.application,
      note: `${year}年度${summary.applicationEnded ? '・受付終了' : ''}`,
    });
  if (summary.fee)
    rows.push({ label: '受験料', value: summary.fee, note: summary.feeNote });
  if (summary.passRate)
    rows.push({
      label: '合格率',
      value: summary.passRate,
      note: summary.passYear ? `${summary.passYear}年度` : null,
    });
  if (!rows.length) return '';

  const lead = [
    summary.institution
      ? `${year}年度の${name}は${summary.institution}が実施します。`
      : `${year}年度の${name}について、公式情報を整理しています。`,
    summary.exam ? `${summary.exam.label}は${summary.exam.value}。` : '',
    summary.application ? `申し込みは${summary.application}。` : '',
    summary.fee ? `受験料は${summary.fee}。` : '',
  ].join('');
  const hrefSlug = encodeURIComponent(slug);
  const detailHref =
    section === 'overview'
      ? `/shikaku/${hrefSlug}/${year}/`
      : `/shikaku/${hrefSlug}/application/`;
  const detailLabel =
    section === 'overview' ? `${year}年度の日程` : '申込み・条件';
  const className =
    section === 'annual' ? 'v2-answer v2-answer--year' : 'v2-answer';
  return `<section class="${className}" aria-labelledby="v2-answer-title"><h2 id="v2-answer-title">${escapeHtml(name)}の試験概要</h2><p class="v2-answer-lead">${escapeHtml(lead)}</p><dl>${rows
    .map(
      (row) =>
        `<div><dt>${escapeHtml(row.label)}</dt><dd>${escapeHtml(row.value)}${
          row.note
            ? `<span class="v2-answer-note">${escapeHtml(row.note)}</span>`
            : ''
        }</dd></div>`,
    )
    .join('')}</dl><p>${
    summary.verified
      ? `${escapeHtml(summary.verified)} 時点の公式情報`
      : '公式情報を確認中です'
  }。詳しくは<a href="${detailHref}">${detailLabel}</a>をご覧ください。</p></section>`;
}

function qualificationFaqSource(
  fact: PublicFact | null,
  fallbackPath: string,
): { html: string; text: string } {
  if (fact?.sourceUrl) {
    return {
      html: `<a href="${escapeHtml(fact.sourceUrl)}" target="_blank" rel="noopener noreferrer">公式情報</a>`,
      text: `出典：${fact.sourceUrl}`,
    };
  }
  return {
    html: `<a href="${escapeHtml(fallbackPath)}">詳細ページ</a>`,
    text: `出典：${siteAbsolute(fallbackPath)}`,
  };
}

/**
 * 3–5 questions answered only from approved facts. A question with no approved
 * fact is omitted; when fewer than three facts exist the block is skipped
 * rather than padded with guesses.
 */
function buildQualificationFaq(args: {
  name: string;
  year: number;
  slug: string;
  facts: readonly PublicFact[];
  examItems: readonly ExamSummaryItem[];
  deadline: PublicFact | null;
  fee: ReturnType<typeof summarizeQualificationFee>;
  pass: PublicFact | null;
  passRate: string | null;
  today: string;
}): QualificationFaqEntry[] {
  const hrefSlug = encodeURIComponent(args.slug);
  const annualPath = `/shikaku/${hrefSlug}/${args.year}/`;
  const applicationPath = `/shikaku/${hrefSlug}/application/`;
  const passPath = `/shikaku/${hrefSlug}/pass-rate/`;
  const entries: QualificationFaqEntry[] = [];

  const exam = args.examItems[0];
  if (exam) {
    const text = `${args.year}年度の${args.name}の${exam.label}は${exam.value}です（${exam.note}）。`;
    const source = qualificationFaqSource(
      latestFact(args.facts, (fact) => EXAM_FACT_KEY.test(fact.factKey)),
      annualPath,
    );
    entries.push({
      question: `${args.name}の試験日はいつですか？`,
      answerHtml: `${escapeHtml(text)}${source.html}`,
      answerText: `${text}${source.text}`,
    });
  }

  if (args.deadline) {
    const typedDeadlines = args.facts.filter(
      (fact) =>
        /^application_deadline/.test(fact.factKey) &&
        !fact.factKey.endsWith('_rule'),
    );
    const ended = factScheduleEnded(args.deadline, args.today)
      ? '（受付終了）'
      : '';
    const scopeNote =
      typedDeadlines.length > 1 ? '（申込区分により異なる場合があります）' : '';
    const text = `${args.year}年度の${args.name}の申込締切は${factValue(args.deadline)}です${scopeNote}${ended}。`;
    const source = qualificationFaqSource(args.deadline, applicationPath);
    entries.push({
      question: `${args.name}の申込締切はいつですか？`,
      answerHtml: `${escapeHtml(text)}${source.html}`,
      answerText: `${text}${source.text}`,
    });
  }

  if (args.fee) {
    const scope = args.fee.hasScope ? '（対象の級・方式により異なります）' : '';
    const text = `${args.year}年度の${args.name}の受験料は${args.fee.display}です${scope}。`;
    const source = qualificationFaqSource(
      latestFact(args.facts, (fact) => /^fee/.test(fact.factKey)),
      applicationPath,
    );
    entries.push({
      question: `${args.name}の受験料はいくらですか？`,
      answerHtml: `${escapeHtml(text)}${source.html}`,
      answerText: `${text}${source.text}`,
    });
  }

  if (args.pass && args.passRate) {
    const text = `${args.pass.examYear}年度の公式発表では、${args.name}の合格率は${args.passRate}です。`;
    const source = qualificationFaqSource(args.pass, passPath);
    entries.push({
      question: `${args.name}の合格率はどのくらいですか？`,
      answerHtml: `${escapeHtml(text)}${source.html}`,
      answerText: `${text}${source.text}`,
    });
  }

  const eligibility = latestFact(
    args.facts,
    (fact) => fact.factKey === 'eligibility',
  );
  if (eligibility) {
    const text = `${args.name}の受験資格・受検資格は、${factValue(eligibility)}です。`;
    const source = qualificationFaqSource(eligibility, applicationPath);
    entries.push({
      question: `${args.name}の受験資格はありますか？`,
      answerHtml: `${escapeHtml(text)}${source.html}`,
      answerText: `${text}${source.text}`,
    });
  }

  const resultDate = latestFact(
    args.facts,
    (fact) => fact.factKey === 'result_date',
  );
  if (resultDate) {
    const text = `${args.year}年度の${args.name}の合格発表は${factValue(resultDate)}です。`;
    const source = qualificationFaqSource(resultDate, annualPath);
    entries.push({
      question: `${args.name}の合格発表はいつですか？`,
      answerHtml: `${escapeHtml(text)}${source.html}`,
      answerText: `${text}${source.text}`,
    });
  }

  const examContentPath = `/shikaku/${hrefSlug}/exam-content/`;
  const contentQuestions: {
    pattern: RegExp;
    label: string;
    question: string;
  }[] = [
    {
      pattern: /^exam_method$/,
      label: '試験方式',
      question: `${args.name}の試験方式は？`,
    },
    {
      pattern: /^exam_subjects$/,
      label: '試験科目',
      question: `${args.name}の試験科目は？`,
    },
    {
      pattern: /^exam_time$/,
      label: '試験時間',
      question: `${args.name}の試験時間は？`,
    },
    {
      pattern: /^passing_standard$/,
      label: '合格基準',
      question: `${args.name}の合格基準は？`,
    },
  ];
  for (const content of contentQuestions) {
    if (entries.length >= 5) break;
    const fact = latestFact(args.facts, (item) =>
      content.pattern.test(item.factKey),
    );
    if (!fact) continue;
    const text = `${args.year}年度の${args.name}の${content.label}は${factValue(fact)}です。`;
    const source = qualificationFaqSource(fact, examContentPath);
    entries.push({
      question: content.question,
      answerHtml: `${escapeHtml(text)}${source.html}`,
      answerText: `${text}${source.text}`,
    });
  }

  return entries.slice(0, 5);
}

function renderQualificationFaq(
  entries: readonly QualificationFaqEntry[],
): string {
  if (entries.length < 3) return '';
  return `<section class="v2-faq" aria-labelledby="v2-faq-title"><h2 id="v2-faq-title">よくある質問</h2><dl>${entries
    .map(
      (entry) =>
        `<div><dt>${escapeHtml(entry.question)}</dt><dd>${entry.answerHtml}</dd></div>`,
    )
    .join('')}</dl></section>`;
}

function qualificationPageCopy(args: {
  name: string;
  section: QualificationSection;
  year: number;
  summary: QualificationAnswerSummary;
}): { title: string; description: string } {
  const { name, section, year, summary } = args;
  const suffix = '｜シカクチェック';
  const detail = [
    summary.exam ? `${summary.exam.label}は${summary.exam.value}。` : '',
    summary.application ? `申し込みは${summary.application}。` : '',
    summary.fee ? `受験料は${summary.fee}。` : '',
  ].join('');
  const base = `${year}年度の${name}の公式情報を、出典と確認日つきで整理しています。`;
  if (section === 'overview') {
    return {
      title: `${name}の試験日・申込締切・受験料【${year}年度】${suffix}`,
      description: `${base}${detail}未確認の項目は推測せず表示します。`,
    };
  }
  if (section === 'annual') {
    return {
      title: `${name} ${year}年度の試験日程・申込期間${suffix}`,
      description: `${year}年度の${name}の申込開始・締切・試験日・合格発表を公式情報から整理。${detail}未確認の項目は推測せず表示します。`,
    };
  }
  if (section === 'application') {
    return {
      title: `${name}の申込方法・受験資格・受験料${suffix}`,
      description: `${name}の申込期間・手続き・受験資格・受験料を公式情報から整理。${detail}対象の級・方式が複数ある場合は分けて表示します。`,
    };
  }
  if (section === 'exam-content') {
    return {
      title: `${name}の試験科目・試験時間・合格基準${suffix}`,
      description: `${name}の試験方式・科目・試験時間・合格基準を公式情報から整理。${detail}未確認の項目は推測せず表示します。`,
    };
  }
  if (!summary.passRate) {
    // A page with no published statistics must not promise them in its title:
    // "◯◯の合格率" as the <title> while the body says "not published yet" is a
    // promise the page cannot keep (search snippet mismatch).
    return {
      title: `${name}の合格率（公式情報を確認中）${suffix}`,
      description: `${name}の合格率データは、実施機関の公式発表で確認できた数値のみ掲載します。現在は未確認のため、推測値は載せていません。`,
    };
  }
  return {
    title: `${name}の合格率${suffix}`,
    description: `${name}の合格率は${summary.passRate}（${summary.passYear}年度の公式発表）。年度・区分ごとの公式統計を出典つきで整理しています。`,
  };
}

/**
 * GSC 2026-12-09: `/shikaku/hoikushi/pass-rate/` was a ~500-character page in
 * "crawled - currently not indexed", because it carried nothing but the
 * "not published yet" line. This block states the publication policy and routes
 * the reader to the official source, the methodology guide and the pages that
 * do carry data. It deliberately adds no facts of its own.
 */
function renderPassRatePending(officialUrl: string | undefined): string {
  const official = officialUrl
    ? `<a href="${hrefAttr(officialUrl)}" target="_blank" rel="noopener noreferrer">実施機関の公式サイトで合格発表を確認する</a>`
    : '';
  return `<section class="v2-fact-group"><h2>合格率が「未確認」の理由</h2><p class="desc">この資格の合格率は、実施機関の公式発表で確認できた数値だけを掲載しています。確認できていない年度・区分は、推測値で埋めずに「未確認」と表示します。</p><div class="v2-chips">${official}<a href="/guide/how-to-read-pass-rates/">合格率の読み方</a><a href="/pass-rate/">公開済みの合格率データ</a><a href="/updates/">更新情報</a></div><p class="desc">公式に合格率が公表された時点で、このページと更新情報に反映します。</p></section>`;
}

export function renderV2QualificationPage(
  view: PublicQualificationView,
  section: QualificationSection,
  year?: number,
  options: { historyAllYears?: boolean; noindex?: boolean } = {},
): string {
  const { qualification, facts, officialVerifiedAt } = view;
  const slug = qualification.slug;
  const today = jstToday();
  const events = buildPublicCalendarEvents([qualification], facts);
  const deadline = latestFact(
    facts,
    (fact) => fact.factKey === 'application_deadline',
  );
  const fee = summarizeQualificationFee(facts);
  const pass = latestFact(facts, (fact) => /^pass_rate/.test(fact.factKey));
  const passMatch = pass ? factValue(pass).match(/\d+(?:\.\d+)?%/) : null;
  const years = [...new Set(facts.map((fact) => fact.examYear))].sort(
    (a, b) => b - a,
  );
  const activeYear = year ?? years[0] ?? 2026;
  const fieldLabel = FIELD_LABELS[qualification.field] ?? qualification.field;
  const categoryLabel =
    CATEGORY_LABELS[qualification.category] ?? qualification.category;
  const statusLabel = DETAIL_STATUS[view.status] ?? '公式情報';
  const alias = qualification.aliasesJa.filter(Boolean).join(' / ');
  const officialUrl = facts.find((fact) => fact.sourceUrl)?.sourceUrl;
  const missingReasons = view.missingReasons;

  const tabs = DETAIL_SECTIONS.map((tab) => {
    const current =
      section === tab.id || (tab.id === 'annual' && section === 'annual');
    const href =
      tab.id === 'annual'
        ? `/shikaku/${encodeURIComponent(slug)}/${activeYear}/`
        : tab.href(slug);
    return `<a href="${escapeHtml(href)}"${current ? ' aria-current="page"' : ''}>${tab.title}</a>`;
  }).join('');

  const emptyReason = (
    target: QualificationSection,
    fallback: string,
  ): string =>
    sectionMissingReason(missingReasons, DETAIL_SECTION_FIELDS[target]) ??
    fallback;

  let body = '';
  if (section === 'pass-rate') {
    const rows = buildPassRateRows([{ qualification, view }]);
    body = rows.length
      ? `<section class="v2-fact-group"><h2>合格率</h2><p class="desc">公式発表された受験者数・合格者数・合格率です。</p><table class="v2-fact-table"><thead><tr><th>実施区分</th><th>年度</th><th>受験者数</th><th>合格者数</th><th>合格率</th></tr></thead><tbody>${rows
          .map(
            (row) =>
              `<tr><td>${escapeHtml(row.dimension || '—')}</td><td>${row.year}</td><td>${escapeHtml(row.examinees ?? '未確認')}</td><td>${escapeHtml(row.passed ?? '未確認')}</td><td class="val"><b>${escapeHtml(row.passRate ?? '未確認')}</b></td></tr>`,
          )
          .join('')}</tbody></table></section>`
      : `<p class="v2-detail-empty">合格率データはまだ公開されていません（${escapeHtml(emptyReason('pass-rate', '公式情報を収集中'))}）。</p>${renderPassRatePending(officialUrl)}`;
  } else if (section === 'annual') {
    const annual = facts.filter(
      (fact) =>
        detailSectionOf(fact) === 'schedule' && fact.examYear === activeYear,
    );
    body = `<div class="v2-year-nav">${years.map((y) => `<a href="/shikaku/${encodeURIComponent(slug)}/${y}/"${y === activeYear ? ' aria-current="page"' : ''}>${y}年度</a>`).join('')}</div>${annual.length ? `<section class="v2-fact-group"><h2>${activeYear}年度の日程</h2><p class="desc">申込開始・締切・試験日・合格発表を公式情報から整理しています。終了した日程には「終了」を表示します。</p>${renderFactTable(annual, { events, slug, today })}</section>` : `<p class="v2-detail-empty">この年度の日程はまだ公開されていません（${escapeHtml(emptyReason('annual', '公式情報を収集中'))}）。</p>`}`;
  } else {
    const groups: {
      title: string;
      desc: string;
      kinds: string[];
      target: QualificationSection;
    }[] =
      section === 'application'
        ? [
            {
              title: '申込み・受験資格',
              desc: '申込期間・手続き・受験資格・費用の公式情報です。',
              kinds: ['application'],
              target: 'application',
            },
          ]
        : section === 'exam-content'
          ? [
              {
                title: '試験内容',
                desc: '試験方式・科目・時間・合格基準の公式情報です。',
                kinds: ['exam'],
                target: 'exam-content',
              },
            ]
          : [
              {
                title: '日程',
                desc: '試験日・申込期間・合格発表の公式情報です。',
                kinds: ['schedule'],
                target: 'annual',
              },
              {
                title: '申込み・受験資格',
                desc: '申込方法・受験資格・費用の公式情報です。',
                kinds: ['application'],
                target: 'application',
              },
              {
                title: '試験内容',
                desc: '試験方式・科目・合格基準の公式情報です。',
                kinds: ['exam'],
                target: 'exam-content',
              },
              {
                title: '合格率',
                desc: '公式発表された統計です。',
                kinds: ['pass'],
                target: 'pass-rate',
              },
              {
                title: 'その他の公式情報',
                desc: '上記以外の公式情報です。',
                kinds: ['other'],
                target: 'overview',
              },
            ];
    body =
      groups
        .map((group) => {
          const rows = facts.filter((fact) =>
            group.kinds.includes(detailSectionOf(fact)),
          );
          return rows.length
            ? `<section class="v2-fact-group"><h2>${group.title}</h2><p class="desc">${group.desc}</p>${renderFactTable(rows, { events, slug, today })}</section>`
            : '';
        })
        .join('') ||
      `<p class="v2-detail-empty">この項目の公式情報はまだ公開されていません（${escapeHtml(emptyReason(section, '公式情報を収集中'))}）。</p>`;
  }

  const examSummary = buildExamSummary(facts, events, today, slug);
  const examItems = examSummary.length
    ? examSummary
        .map((item) => {
          const note = item.note
            ? `<span class="v2-summary-note">${escapeHtml(item.note)}</span>`
            : '';
          const ics = item.icsHref
            ? ` <a class="v2-summary-ics" href="${escapeHtml(item.icsHref)}">ICS</a>`
            : '';
          return `<div><dt>${escapeHtml(item.label)}</dt><dd>${escapeHtml(item.value)}${note}${ics}</dd></div>`;
        })
        .join('')
    : `<div><dt>試験日</dt><dd>${escapeHtml(sectionMissingReason(missingReasons, ['exam_date']) ?? '未確認')}</dd></div>`;
  const deadlineLabel = deadline
    ? factValue(deadline)
    : (sectionMissingReason(missingReasons, ['application_deadline']) ??
      '未確認');
  const feeLabel = fee
    ? fee.display
    : (sectionMissingReason(missingReasons, ['fee']) ?? '未確認');
  const passLabel = passMatch
    ? passMatch[0]
    : (sectionMissingReason(missingReasons, ['pass_rate']) ?? '未確認');
  const verified = officialVerifiedAt
    ? formatDateOnlyJa(officialVerifiedAt.slice(0, 10))
    : null;

  const summaryFacts =
    section === 'annual'
      ? facts.filter((fact) => fact.examYear === activeYear)
      : facts;
  const summaryExamItems =
    section === 'annual'
      ? buildExamSummary(summaryFacts, events, today, slug)
      : examSummary;
  const summaryFee =
    section === 'annual' ? summarizeQualificationFee(summaryFacts) : fee;
  const summaryPass = latestFact(summaryFacts, (fact) =>
    /^pass_rate/.test(fact.factKey),
  );
  const summaryPassRate = summaryPass
    ? factValue(summaryPass).match(/\d+(?:\.\d+)?%/)
    : null;
  const summary = qualificationAnswerSummary({
    facts: summaryFacts,
    examItems: summaryExamItems,
    fee: summaryFee,
    pass: summaryPass,
    passRate: summaryPassRate?.[0] ?? null,
    verified,
    today,
  });

  const hoikushiSummary =
    qualification.slug === 'hoikushi' && section === 'overview'
      ? hoikushiOverviewSummary(facts, today)
      : null;
  const hoikushiCopy = hoikushiSummary
    ? hoikushiPageCopy(hoikushiSummary, activeYear)
    : null;
  const answerBlock = hoikushiSummary
    ? renderHoikushiOverviewAnswer(hoikushiSummary, activeYear, verified, slug)
    : section === 'overview' || section === 'annual'
      ? renderQualificationAnswerBlock(
          qualification.officialNameJa,
          activeYear,
          summary,
          slug,
          section,
        )
      : '';
  const faqEntries =
    section === 'overview' || section === 'annual'
      ? buildQualificationFaq({
          name: qualification.officialNameJa,
          year: activeYear,
          slug,
          facts: summaryFacts,
          examItems: summaryExamItems,
          deadline: latestFact(
            summaryFacts,
            (fact) =>
              /^application_deadline/.test(fact.factKey) &&
              !fact.factKey.endsWith('_rule'),
          ),
          fee: summaryFee,
          pass: summaryPass,
          passRate: summaryPassRate?.[0] ?? null,
          today,
        })
      : [];
  const faqBlock = renderQualificationFaq(faqEntries);
  const pageCopy =
    hoikushiCopy ??
    qualificationPageCopy({
      name: qualification.officialNameJa,
      section,
      year: activeYear,
      summary,
    });

  const annualYearLinkable =
    isAnnualYearIndexable(view, activeYear) &&
    qualificationSectionHasContent(view, 'annual', activeYear);
  const passSectionLinkable = qualificationSectionHasContent(view, 'pass-rate');
  const relatedLinks = [
    `<li><a href="/shikaku/${encodeURIComponent(slug)}/">${escapeHtml(qualification.officialNameJa)}の概要</a></li>`,
    annualYearLinkable
      ? `<li><a href="/shikaku/${encodeURIComponent(slug)}/${activeYear}/">${activeYear}年度の日程</a></li>`
      : '',
    passSectionLinkable
      ? `<li><a href="/shikaku/${encodeURIComponent(slug)}/pass-rate/">合格率データ</a></li>`
      : '',
    `<li><a href="/compare/?qualifications=${encodeURIComponent(slug)}">この資格を比較に追加</a></li>`,
    '<li><a href="/schedule/">試験日程をまとめて見る</a></li>',
    '<li><a href="/updates/">更新情報</a></li>',
  ]
    .filter(Boolean)
    .join('');

  const main = `<div class="v2-container">
<nav class="v2-breadcrumb" aria-label="パンくず"><a href="/">ホーム</a><span>›</span><a href="/shikaku/">資格を探す</a><span>›</span><span>${escapeHtml(qualification.officialNameJa)}</span></nav>
<div class="v2-detail-head"><div>
  <div class="v2-detail-tags"><span>${escapeHtml(fieldLabel)}</span><span>${escapeHtml(categoryLabel)}</span></div>
  <h1>${escapeHtml(qualification.officialNameJa)}</h1>
  ${alias ? `<p class="v2-detail-alias">${escapeHtml(alias)}</p>` : ''}
  <p class="v2-detail-lead">公式情報をもとに、試験日・申込締切・受験料・合格率を整理しています。試験が筆記・実技など複数ある場合は、区分ごとに分けて表示します。未確認の項目は推測せず、そのまま表示します。</p>
  <div class="v2-detail-actions">${officialUrl ? `<a class="v2-btn v2-btn--primary" href="${escapeHtml(officialUrl)}" target="_blank" rel="noopener noreferrer">公式サイトで確認 ↗</a>` : ''}<a class="v2-btn" href="/compare/?qualifications=${encodeURIComponent(slug)}">比較に追加</a></div>
</div></div>
${answerBlock}
<nav class="v2-tabs" aria-label="ページ内">${tabs}</nav>
<div class="v2-detail-body"><div class="v2-detail-main">${body}${faqBlock}</div><div class="v2-detail-rail">
  <section class="v2-summary"><h2>要点サマリー</h2><dl>
  ${examItems}
  <div><dt>申込締切</dt><dd>${escapeHtml(deadlineLabel)}</dd></div>
  <div><dt>受験料</dt><dd>${escapeHtml(feeLabel)}</dd></div>
  <div><dt>合格率</dt><dd>${escapeHtml(passLabel)}</dd></div>
</dl><p>${verified ? `${escapeHtml(verified)} 時点の公式情報` : '公式情報を確認中です'}</p></section>
  <aside class="v2-detail-aside">
  <section><h2>この資格について</h2><p>${escapeHtml(statusLabel)}。掲載内容は公式発表を出典として整理しています。最新情報は実施機関の公式サイトをご確認ください。</p></section>
  <section><h2>公式情報</h2><p>${officialUrl ? '出典URLは各項目の「公式」リンクから確認できます。' : '公式ソースは現在確認中です。'}</p></section>
  <section><h2>関連ページ</h2><ul>${relatedLinks}</ul></section>
  </aside>
</div></div>`;

  const path =
    section === 'annual'
      ? `/shikaku/${encodeURIComponent(slug)}/${activeYear}/`
      : section === 'overview'
        ? `/shikaku/${encodeURIComponent(slug)}/`
        : `/shikaku/${encodeURIComponent(slug)}/${section}/`;

  // ADR 0002 §2: mirror the legacy index rules this renderer replaced. An
  // empty section, an annual page older than the indexable window, and any
  // pass-rate ?year= variant must not be indexed (canonical stays clean).
  const emptySection = !qualificationSectionHasContent(view, section, year);
  const noindex =
    options.noindex === true ||
    emptySection ||
    (section === 'annual' &&
      year !== undefined &&
      !isAnnualYearIndexable(view, year)) ||
    (section === 'pass-rate' &&
      (year !== undefined || options.historyAllYears === true));

  return renderV2Document({
    title: pageCopy.title,
    description: pageCopy.description,
    canonical: path,
    current: 'shikaku',
    main,
    css: detailCss,
    noindex,
    showCookie: Boolean(process.env.GA_MEASUREMENT_ID),
    structuredData: {
      type: 'webpage',
      breadcrumbs: [
        { name: 'ホーム', path: '/' },
        { name: '資格を探す', path: '/shikaku/' },
        { name: qualification.officialNameJa },
      ],
      ...(faqEntries.length >= 3
        ? {
            faq: faqEntries.map((entry) => ({
              question: entry.question,
              answer: entry.answerText,
            })),
          }
        : {}),
    },
  });
}
