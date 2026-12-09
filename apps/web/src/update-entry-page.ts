import type { PublicUpdateEvent } from '../../../packages/schema/src/updates.js';
import { escapeHtml } from '../../../packages/ui/src/index.js';
import { renderV2Document } from './design-v2.js';
import { formatUpdateDisplayValue } from './format.js';
import { renderPublicDocument } from './layout.js';
import { formatSiteDateAttribute, formatSiteDateTime } from './time.js';

function isHistoryKey(factKey: string): boolean {
  return (
    factKey === 'applicants' ||
    factKey === 'examinees' ||
    factKey === 'passed' ||
    factKey.startsWith('pass_rate') ||
    factKey === 'statistics_methodology'
  );
}

function targetHref(event: PublicUpdateEvent): string {
  return isHistoryKey(event.factKey)
    ? `/shikaku/${encodeURIComponent(event.qualification.slug)}/pass-rate/?year=${event.examYear}`
    : `/shikaku/${encodeURIComponent(event.qualification.slug)}/${event.examYear}/`;
}

function beforeValue(event: PublicUpdateEvent): string {
  return event.previousValue
    ? formatUpdateDisplayValue(event.factKey, event.previousValue)
    : '未登録';
}

function afterValue(event: PublicUpdateEvent): string {
  return formatUpdateDisplayValue(event.factKey, event.newValue);
}

function correctionBadge(event: PublicUpdateEvent): string {
  return event.isCorrection
    ? '<span class="update-correction">訂正</span>'
    : '';
}

function detailMarkup(event: PublicUpdateEvent): string {
  const source = event.sourceUrl
    ? `<a href="${escapeHtml(event.sourceUrl)}" target="_blank" rel="noopener noreferrer">公式ソース</a>`
    : '<span>公式ソース未指定</span>';
  const affected = event.affectedPages.length
    ? event.affectedPages
        .map((page) => `<span class="tag">${escapeHtml(page)}</span>`)
        .join('')
    : '<span class="tag">該当ページ未指定</span>';
  const reason = event.reason
    ? `<p><b>変更理由：</b>${escapeHtml(event.reason)}</p>`
    : '';
  return `<dl class="update-entry-meta">
  <div><dt>対象資格</dt><dd><a href="/shikaku/${escapeHtml(event.qualification.slug)}/">${escapeHtml(event.qualification.officialNameJa)}</a></dd></div>
  <div><dt>年度</dt><dd>${event.examYear}年度</dd></div>
  <div><dt>変更の種類</dt><dd>${correctionBadge(event)}${escapeHtml(event.eventLabel)}</dd></div>
  <div><dt>項目</dt><dd>${escapeHtml(event.factLabel || event.factKey)}</dd></div>
  <div><dt>変更前</dt><dd>${escapeHtml(beforeValue(event))}</dd></div>
  <div><dt>変更後</dt><dd>${escapeHtml(afterValue(event))}</dd></div>
  <div><dt>掲載日時</dt><dd><time datetime="${escapeHtml(formatSiteDateAttribute(event.createdAt))}">${escapeHtml(formatSiteDateTime(event.createdAt))}</time></dd></div>
  <div><dt>公式情報確認</dt><dd>${event.verifiedAt ? escapeHtml(formatSiteDateTime(event.verifiedAt)) : '確認記録未移行'}</dd></div>
  <div><dt>出典</dt><dd>${source}</dd></div>
  <div><dt>影響ページ</dt><dd class="tag-row">${affected}</dd></div>
</dl>${reason}`;
}

export function renderUpdateEntryPage(
  event: PublicUpdateEvent,
  options: { v2: boolean; canonical: string },
): string {
  const titleText = `${event.qualification.officialNameJa} ${event.eventLabel}`;
  const title = `${titleText}｜更新情報｜シカクチェック`;
  const description = `${event.qualification.officialNameJa}の${event.factLabel}が${beforeValue(event)}から${afterValue(event)}に変わりました。変更理由・出典・確認日を記録しています。`;
  const backLink = `<p class="update-entry-back"><a href="/updates/">更新情報の一覧に戻る</a></p>`;
  const currentLink = `<p><a href="${escapeHtml(targetHref(event))}">現在の掲載値を確認する</a></p>`;
  if (options.v2) {
    const main = `<div class="v2-container">
    <nav class="v2-breadcrumb" aria-label="パンくず"><a href="/">ホーム</a><span>›</span><a href="/updates/">更新情報</a><span>›</span><span>${escapeHtml(titleText)}</span></nav>
    <div class="v2-intro"><p class="v2-eyebrow">更新情報</p><h1>${correctionBadge(event)}${escapeHtml(titleText)}</h1><p class="v2-lead">${escapeHtml(description)}</p></div>
    <article class="v2-prose">${detailMarkup(event)}${currentLink}${backLink}</article>
  </div>`;
    return renderV2Document({
      title,
      description,
      canonical: options.canonical,
      current: 'updates',
      main,
      // ADR 0002 §7: a per-fact change record is not a search landing page.
      noindex: true,
      showCookie: Boolean(process.env.GA_MEASUREMENT_ID),
      structuredData: {
        type: 'webpage',
        breadcrumbs: [
          { name: 'ホーム', path: '/' },
          { name: '更新情報', path: '/updates/' },
          { name: titleText },
        ],
      },
    });
  }
  return renderPublicDocument({
    title,
    description,
    currentNav: 'updates',
    canonicalPath: `/updates/${encodeURIComponent(event.id)}/`,
    noindex: true,
    breadcrumbs: [
      { label: 'ホーム', href: '/' },
      { label: '更新情報', href: '/updates/' },
      { label: titleText },
    ],
    body: `<div class="container reading-width"><header class="page-heading"><p class="eyebrow">更新情報</p><h1>${correctionBadge(event)}${escapeHtml(titleText)}</h1><p>${escapeHtml(description)}</p></header>${detailMarkup(event)}${currentLink}${backLink}</div>`,
  });
}
