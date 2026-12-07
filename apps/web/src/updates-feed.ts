import type { PublicUpdateEvent } from '../../../packages/schema/src/updates.js';

function xml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

/**
 * R4: RSS 2.0 over the most recent visible updates. The GUID is the stable
 * `change_events.id`, so a reader never duplicates an entry when the page is
 * re-fetched. `isNoOpUpdate` filtering already happened in the API reader.
 */
export function buildUpdatesRss(
  events: readonly PublicUpdateEvent[],
  origin: string,
): string {
  const items = events
    .map((event) => {
      const link = `${origin}/updates/${encodeURIComponent(event.id)}/`;
      const title = `${event.qualification.officialNameJa} ${event.eventLabel}`;
      const description = [
        `${event.factLabel}: ${event.previousValue ?? '未登録'} → ${event.newValue}`,
        event.isCorrection ? '訂正' : '',
        event.reason ?? '',
      ]
        .filter(Boolean)
        .join(' / ');
      return `<item><title>${xml(title)}</title><link>${xml(link)}</link><guid isPermaLink="false">${xml(event.id)}</guid><pubDate>${new Date(event.createdAt).toUTCString()}</pubDate><description>${xml(description)}</description></item>`;
    })
    .join('');
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>シカクチェック 更新情報</title><link>${xml(`${origin}/updates/`)}</link><description>承認済みの公式事実の変更・訂正の履歴です。変更前後の値と出典を記録します。</description><language>ja</language><lastBuildDate>${new Date().toUTCString()}</lastBuildDate>${items}</channel></rss>`;
}
