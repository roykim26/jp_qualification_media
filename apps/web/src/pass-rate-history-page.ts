import type { PassRateHistoryRow } from '../../../packages/schema/src/pass-rate-assets.js';
import { escapeHtml } from '../../../packages/ui/src/index.js';
import { renderV2Document } from './design-v2.js';
import { renderPublicDocument } from './layout.js';
import {
  PASS_RATE_CITATION_NOTE,
  PASS_RATE_READING_NOTES,
} from './pass-rate-notes.js';

const historyTableCss = `
.pass-rate-history-wrap{overflow-x:auto}
.pass-rate-history{width:100%;border-collapse:collapse;font-size:13px;line-height:1.7}
.pass-rate-history th,.pass-rate-history td{padding:9px 8px;border-bottom:1px solid #d9d6cf;text-align:left;white-space:nowrap}
.pass-rate-history thead th{font-size:12px;color:#555;background:#f4f2ec}
.pass-rate-history td.num{text-align:right}
.pass-rate-history .unconfirmed{color:#666}
.pass-rate-history a{overflow-wrap:anywhere}
@media (max-width:640px){.pass-rate-history th,.pass-rate-history td{padding:7px 6px;font-size:12px}}
`;

function value(text: string | null): string {
  return text ? escapeHtml(text) : '<span class="unconfirmed">未確認</span>';
}

function sourceCell(row: PassRateHistoryRow): string {
  if (!row.sourceUrl) return '<span class="unconfirmed">未確認</span>';
  return `<a href="${escapeHtml(row.sourceUrl)}" target="_blank" rel="noopener noreferrer">公式</a>`;
}

function table(rows: readonly PassRateHistoryRow[]): string {
  const body = rows
    .map(
      (row) =>
        `<tr><th scope="row"><a href="/shikaku/${escapeHtml(row.qualificationSlug)}/pass-rate/">${escapeHtml(row.qualificationName)}</a>${row.dimension ? `<span class="unconfirmed">（${escapeHtml(row.dimension)}）</span>` : ''}</th><td>${row.examYear}年</td><td>${escapeHtml(row.examSession)}</td><td class="num">${value(row.applicants)}</td><td class="num">${value(row.examinees)}</td><td class="num">${value(row.passed)}</td><td class="num">${value(row.passRate)}</td><td>${sourceCell(row)}</td><td>${value(row.confirmedDate)}</td></tr>`,
    )
    .join('');
  return `<div class="pass-rate-history-wrap"><table class="pass-rate-history"><caption>${rows.length}件の公式統計（年度・回別）</caption><thead><tr><th scope="col">資格・区分</th><th scope="col">年度</th><th scope="col">回・期間</th><th scope="col">申込者数</th><th scope="col">受験者数</th><th scope="col">合格者数</th><th scope="col">合格率</th><th scope="col">出典</th><th scope="col">確認日</th></tr></thead><tbody>${body}</tbody></table></div>`;
}

function notes(): string {
  return `<section class="pass-rate-notes"><h2>この表の読み方</h2><ul>${PASS_RATE_READING_NOTES.map((note) => `<li>${escapeHtml(note)}</li>`).join('')}</ul><p>${escapeHtml(PASS_RATE_CITATION_NOTE)}</p><p>分母の口径は、各資格・各回の公式発表に基づきます。公式に公表されていない数値は「未確認」と表示し、推測値は掲載しません。</p></section>`;
}

const description =
  '資格ごとの合格率・申込者数・受験者数・合格者数を年度別・回別に一覧できる公式統計の履歴です。各数値から出典と確認日を確認できます。';

export function renderPassRateHistoryPage(
  rows: readonly PassRateHistoryRow[],
  options: { v2: boolean; canonical: string },
): string {
  const title = '合格率の年度別データ｜資格・回別の公式統計｜シカクチェック';
  const assets = `<p class="pass-rate-download"><a href="/data/pass-rate.csv" type="text/csv">合格率データをCSVでダウンロード</a></p>`;
  if (options.v2) {
    const main = `<div class="v2-container">
    <nav class="v2-breadcrumb" aria-label="パンくず"><a href="/">ホーム</a><span>›</span><a href="/pass-rate/">合格率データ</a><span>›</span><span>全年度</span></nav>
    <div class="v2-intro"><p class="v2-eyebrow">データツール</p><h1>合格率の年度別データ</h1><p class="v2-lead">${description}</p><div class="v2-meta"><span>${rows.length}件</span><span>公式発表のみ</span><span>未確認は補完しません</span></div></div>
    <article class="v2-prose">${assets}${table(rows)}${notes()}<p><a href="/pass-rate/">合格率データの一覧に戻る</a></p></article>
  </div>`;
    return renderV2Document({
      title,
      description,
      canonical: options.canonical,
      current: 'data',
      main,
      css: historyTableCss,
      showCookie: Boolean(process.env.GA_MEASUREMENT_ID),
      structuredData: {
        type: 'webpage',
        breadcrumbs: [
          { name: 'ホーム', path: '/' },
          { name: '合格率データ', path: '/pass-rate/' },
          { name: '年度別データ', path: '/pass-rate/history/' },
        ],
      },
    });
  }
  return renderPublicDocument({
    title,
    description,
    currentNav: 'data',
    canonicalPath: '/pass-rate/history/',
    breadcrumbs: [
      { label: 'ホーム', href: '/' },
      { label: '合格率データ', href: '/pass-rate/' },
      { label: '年度別データ' },
    ],
    body: `<div class="container"><header class="page-heading"><p class="eyebrow">データツール</p><h1>合格率の年度別データ</h1><p>${description}</p></header><style>${historyTableCss}</style>${assets}${table(rows)}${notes()}<p><a href="/pass-rate/">合格率データの一覧に戻る</a></p></div>`,
  });
}
