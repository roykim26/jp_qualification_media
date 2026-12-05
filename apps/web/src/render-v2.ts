import { escapeHtml } from '../../../packages/ui/src/index.js';
import { type EditorialPage } from './editorial.js';
import { formatFactDisplayValue, formatUpdateDisplayValue } from './format.js';
import { formatSiteDay } from './time.js';
import { launchQualifications } from '../../../packages/schema/src/qualifications.js';
import {
  buildPublicCalendarEvents,
  type PublicCalendarEvent,
} from '../../../packages/schema/src/calendar.js';
import { summarizeQualificationFee } from '../../../packages/schema/src/fee.js';
import type { PublicFact } from '../../../packages/schema/src/index.js';
import type { PublicUpdateEvent } from '../../../packages/schema/src/updates.js';
import type { QualificationDirectoryItem } from './render.js';
import { renderV2Document } from './design-v2.js';

const guideCss = `
.v2-guide-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px}
.v2-guide-card{border:1px solid var(--v2-rule);background:var(--v2-surface);padding:20px;display:flex;flex-direction:column;gap:10px}
.v2-guide-card .cat{font-size:11px;color:var(--v2-muted);letter-spacing:.08em}
.v2-guide-card h2{font-family:var(--v2-serif);font-size:20px;line-height:1.5;color:var(--v2-ink);margin:0}
.v2-guide-card h2 a{text-decoration:none;color:inherit}
.v2-guide-card p{margin:0;font-size:14px;line-height:1.85}
.v2-guide-meta{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:6px 18px;font-size:12.5px;color:var(--v2-muted)}
.v2-guide-meta li{display:flex;align-items:center;gap:5px}
.v2-guide-meta li::before{content:"・";color:var(--v2-sand)}
.v2-guide-card .v2-btn{align-self:flex-start;margin-top:auto}
.v2-chips{display:flex;flex-wrap:wrap;gap:8px}
.v2-chips a{display:inline-flex;align-items:center;min-height:40px;padding:0 12px;border:1px solid var(--v2-sand);background:var(--v2-surface);text-decoration:none;font-size:13px;color:var(--v2-text)}
@media (max-width:767px){
  .v2-guide-grid{grid-template-columns:1fr;gap:14px}
  .v2-guide-card{padding:16px}
  .v2-guide-card h2{font-size:18px}
}
`;

const updatesCss = `
.v2-toolbar{border:1px solid var(--v2-rule);background:var(--v2-surface);padding:16px}
.v2-search-row{display:flex;align-items:center;gap:10px;height:46px;border:1px solid var(--v2-sand);padding:0 12px;background:var(--v2-surface)}
.v2-search-row svg{width:16px;height:16px;color:var(--v2-muted);flex:none}
.v2-search-row input{border:0;background:transparent;font:inherit;font-size:14px;width:100%;padding:0}
.v2-tabs{display:flex;flex-wrap:wrap;gap:4px;margin-top:14px;border-bottom:1px solid var(--v2-rule)}
.v2-tab{appearance:none;border:0;background:transparent;border-bottom:2px solid transparent;min-height:42px;padding:0 12px;font-size:13px;color:var(--v2-text);cursor:pointer;display:inline-flex;align-items:center;gap:5px}
.v2-tab .n{font-size:11px;color:var(--v2-muted)}
.v2-tab.is-active{border-bottom-color:var(--v2-indigo);color:var(--v2-indigo);font-weight:600}
.v2-update-count{display:flex;justify-content:space-between;gap:12px;font-size:12.5px;color:var(--v2-muted);margin:18px 0 8px}
.v2-update-item{display:grid;grid-template-columns:150px minmax(0,1fr) 110px;gap:24px;padding:20px 0;border-bottom:1px solid var(--v2-rule)}
.v2-update-item[hidden]{display:none}
.v2-update-cat{font-size:12px;color:var(--v2-muted);padding-top:2px}
.v2-update-main h2{font-family:var(--v2-serif);font-size:18px;line-height:1.55;margin:0 0 6px;color:var(--v2-ink)}
.v2-update-main p{margin:0 0 8px;font-size:13.5px;line-height:1.8;color:var(--v2-text)}
.v2-update-main details{margin-top:4px}
.v2-update-main summary{font-size:12.5px;color:var(--v2-indigo);cursor:pointer;min-height:36px;display:flex;align-items:center}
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
.v2-shikaku-filters select{flex:1;height:42px;border:1px solid var(--v2-sand);background:var(--v2-surface);font:inherit;font-size:13px;padding:0 10px}
.v2-shikaku-tabs{display:flex;flex-wrap:wrap;gap:4px;margin-top:14px;border-bottom:1px solid var(--v2-rule)}
.v2-shikaku-tab{appearance:none;border:0;background:transparent;border-bottom:2px solid transparent;min-height:42px;padding:0 12px;font-size:13px;color:var(--v2-text);cursor:pointer;display:inline-flex;align-items:center;gap:5px}
.v2-shikaku-tab .n{font-size:11px;color:var(--v2-muted)}
.v2-shikaku-tab.is-active{border-bottom-color:var(--v2-indigo);color:var(--v2-indigo);font-weight:600}
.v2-shikaku-count{display:flex;justify-content:space-between;gap:12px;font-size:12.5px;color:var(--v2-muted);margin:18px 0 8px}
.v2-qual-table{width:100%;border-collapse:collapse;table-layout:fixed}
.v2-qual-table th{font-size:11px;font-weight:600;letter-spacing:.06em;color:var(--v2-muted);text-align:left;padding:8px 12px;background:var(--v2-thead);border-top:1px solid var(--v2-rule);border-bottom:1px solid var(--v2-rule)}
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
.v2-qual-tags span{font-size:11px;color:var(--v2-muted);border:1px solid var(--v2-rule);padding:1px 6px;background:var(--v2-paper)}
.v2-qual-date b{display:block;font-size:14px;font-weight:600;color:var(--v2-ink);font-variant-numeric:tabular-nums;white-space:nowrap}
.v2-qual-date small,.v2-qual-fee small,.v2-qual-pass small{display:block;font-size:11px;color:var(--v2-muted);margin-top:2px}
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
.v2-qual-note{font-size:11.5px;line-height:1.7;color:var(--v2-muted);margin:10px 0 0}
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
.v2-toc a{display:flex;gap:10px;align-items:center;min-height:40px;text-decoration:none;font-size:12.5px;color:var(--v2-text)}
.v2-toc a::before{content:counter(toc,decimal-leading-zero);font-size:11px;color:var(--v2-muted)}
.v2-aside-card{border:1px solid var(--v2-rule);background:var(--v2-surface);padding:16px;margin-top:16px}
.v2-aside-card b{display:block;font-size:12px;color:var(--v2-muted);margin-bottom:8px}
.v2-aside-card a{display:flex;align-items:center;justify-content:space-between;min-height:40px;text-decoration:none;font-size:13px;border-top:1px solid var(--v2-rule)}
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
  });
}

export function renderV2EditorialPage(
  page: EditorialPage,
  kind: 'guide' | 'about',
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
  const crumbs =
    kind === 'guide'
      ? `<a href="/">ホーム</a><span>›</span><a href="/guide/">ガイド</a><span>›</span><span>${escapeHtml(page.title)}</span>`
      : `<a href="/">ホーム</a><span>›</span><span>${escapeHtml(page.title)}</span>`;
  const main = `<div class="v2-container">
    <nav class="v2-breadcrumb" aria-label="パンくず">${crumbs}</nav>
    <div class="v2-intro"><p class="v2-eyebrow">${escapeHtml(page.eyebrow)}</p><h1>${escapeHtml(page.title)}</h1><p class="v2-lead">${escapeHtml(page.description)}</p></div>
    <div class="v2-section"><article class="v2-prose">${sections}</article><div class="v2-section-head" style="margin-top:40px"><h2>関連ページ</h2></div><div class="v2-related">${related}</div></div>
  </div>`;
  return renderV2Document({
    title: `${page.title}｜シカクチェック`,
    description: page.description,
    canonical,
    current: kind === 'guide' ? 'guide' : '',
    main,
    css: guideCss + aboutCss,
    showCookie: Boolean(process.env.GA_MEASUREMENT_ID),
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
  title: string;
  date: string;
  changes: number;
  rows: { label: string; before: string | null; after: string }[];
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
            `<tr><th scope="row">${escapeHtml(row.label)}</th><td>${row.before ? escapeHtml(row.before) : '<span class="v2-muted">未登録</span>'}</td><td>${escapeHtml(row.after)}</td></tr>`,
        )
        .join('');
      const first = group.rows[0];
      const summary = first
        ? `${first.label}を ${first.before ? `${first.before} → ` : ''}${first.after} に更新`
        : '';
      return `<article class="v2-update-item" data-cat="${escapeHtml(group.tab)}" data-search="${escapeHtml(`${group.qualification} ${group.title} ${group.category} ${group.rows.map((row) => row.label).join(' ')}`)}" data-changes="${group.changes}"><div class="v2-update-cat">${escapeHtml(group.category)}</div><div class="v2-update-main"><h2>${escapeHtml(group.qualification)}の${escapeHtml(group.title)}を更新${group.changes > 1 ? `（${group.changes}項目）` : ''}</h2><p>${escapeHtml(summary)}</p><details><summary>変更内容 ${group.changes}項目を表示</summary><table class="v2-update-table"><thead><tr><th scope="col">項目</th><th scope="col">変更前</th><th scope="col">変更後</th></tr></thead><tbody>${rows}</tbody></table></details></div><div class="v2-update-side"><b>${group.changes}項目</b><span>${escapeHtml(formatSiteDay(group.date))}</span></div></article>`;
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
    <div class="v2-intro"><p class="v2-eyebrow">公式事実の変更・訂正</p><h1>更新情報</h1><p class="v2-lead">承認済みの公式事実に変更や訂正があった場合に、変更前後の値、対象資格、影響ページ、公式ソースを記録します。単なるページ確認やデザイン変更は掲載しません。</p><div class="v2-meta"><span>${totalChanges}項目の変更</span><span>${groups.length}件の更新</span><span>掲載日 ${groups[0] ? escapeHtml(formatSiteDay(groups[0].date)) : '—'}</span></div>${filteredNote}</div>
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
    showCookie: Boolean(process.env.GA_MEASUREMENT_ID),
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
          right.verifiedAt.localeCompare(left.verifiedAt),
      )[0] ?? null
  );
}

export function renderV2ShikakuDirectory(
  items: readonly QualificationDirectoryItem[],
  query = '',
  canonical?: string,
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

  const today = jstToday();
  const fields = [...new Set(items.map((item) => item.field))];
  const fieldOptions = fields
    .map(
      (field) =>
        `<option value="${escapeHtml(field)}">${escapeHtml(FIELD_LABELS[field] ?? field)}</option>`,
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

  const rows: Row[] = items.map((item) => {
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
    const examNote = exam
      ? exam.type === 'exam_period'
        ? dateTimeNote(exam)
        : `${exam.examYear}年度${closed ? '・終了' : ''}`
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
    <div class="v2-meta"><span>${items.length}資格</span><span>${fields.length}分野</span><span>最終確認 ${escapeHtml(formatSiteDay(new Date().toISOString()))}</span><span>公式ソースは各詳細ページに掲載</span></div>
  </div>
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
  var rows=Array.prototype.slice.call(root.querySelectorAll('[data-qual-row]'));
  var body=root.querySelector('[data-qual-body]');
  var q=root.querySelector('[data-qual-q]');
  var field=root.querySelector('[data-qual-field]');
  var sort=root.querySelector('[data-qual-sort]');
  var count=root.querySelector('[data-qual-count]');
  var empty=root.querySelector('[data-qual-empty]');
  var tabs=Array.prototype.slice.call(root.querySelectorAll('[data-qual-tab]'));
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
    noindex: Boolean(query.trim()),
  }).replace('</body>', `<script>${js}</script></body>`);
}
