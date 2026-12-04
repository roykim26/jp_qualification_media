import { escapeHtml } from '../../../packages/ui/src/index.js';
import { type EditorialPage } from './editorial.js';
import { formatUpdateDisplayValue } from './format.js';
import { formatSiteDay } from './time.js';
import { launchQualifications } from '../../../packages/schema/src/qualifications.js';
import type { PublicUpdateEvent } from '../../../packages/schema/src/updates.js';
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
