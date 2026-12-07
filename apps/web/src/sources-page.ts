import type { PublicSourceRow } from '../../../packages/schema/src/sources.js';
import { escapeHtml } from '../../../packages/ui/src/index.js';
import { renderV2Document } from './design-v2.js';
import { renderPublicDocument } from './layout.js';
import { formatSiteDay } from './time.js';

const FIELD_ORDER = [
  'law',
  'it',
  'accounting',
  'finance',
  'realestate',
  'business',
  'care',
  'construction',
  'security',
] as const;

const FIELD_LABELS: Record<string, string> = {
  law: '法律',
  it: 'IT',
  accounting: '会計',
  finance: '金融',
  realestate: '不動産',
  business: 'ビジネス',
  care: '介護・福祉',
  construction: '建設',
  security: '危険物',
};

const sourceTableCss = `
.sources-table-wrap{overflow-x:auto;margin:0 0 8px}
.sources-table{width:100%;border-collapse:collapse;font-size:13px;line-height:1.7}
.sources-table caption{text-align:left;font-size:12px;color:#666;padding:0 0 8px}
.sources-table th,.sources-table td{padding:10px;border-bottom:1px solid #d9d6cf;text-align:left;vertical-align:top}
.sources-table thead th{font-size:12px;color:#555;background:#f4f2ec;white-space:nowrap}
.sources-table th[scope=colgroup]{background:#eceae3;font-size:12.5px;letter-spacing:.05em}
.sources-table td a{overflow-wrap:anywhere}
.sources-table .sources-status{white-space:nowrap;color:#666}
@media (max-width:640px){.sources-table th,.sources-table td{padding:8px 6px;font-size:12px}}
`;

function cellLink(url: string | null): string {
  if (!url) return '<span class="sources-status">未登録</span>';
  return `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(url)}</a>`;
}

function cellDate(value: string | null): string {
  if (!value) return '<span class="sources-status">未確認</span>';
  return `<time datetime="${escapeHtml(value.slice(0, 10))}">${escapeHtml(formatSiteDay(value))}</time>`;
}

function ledgerTable(rows: readonly PublicSourceRow[]): string {
  const groups = FIELD_ORDER.map((field) => ({
    field,
    label: FIELD_LABELS[field] ?? field,
    rows: rows.filter((row) => row.field === field),
  })).filter((group) => group.rows.length > 0);
  const body = groups
    .map(
      (group) =>
        `<tr><th scope="colgroup" colspan="5">${escapeHtml(group.label)}</th></tr>` +
        group.rows
          .map(
            (row) =>
              `<tr><td><a href="/shikaku/${escapeHtml(row.qualificationSlug)}/">${escapeHtml(row.qualificationName)}</a></td><td>${row.institutionName ? escapeHtml(row.institutionName) : '<span class="sources-status">未登録</span>'}</td><td>${cellLink(row.officialUrl)}</td><td>${cellDate(row.referenceDate)}</td><td>${cellDate(row.lastConfirmedAt)}</td></tr>`,
          )
          .join(''),
    )
    .join('');
  return `<div class="sources-table-wrap"><table class="sources-table"><caption>${rows.length}資格の出典台帳（公式ページのみ）</caption><thead><tr><th scope="col">資格名称</th><th scope="col">実施機関</th><th scope="col">公式URL</th><th scope="col">参照日</th><th scope="col">最後確認日</th></tr></thead><tbody>${body}</tbody></table></div>`;
}

function notes(): string {
  return `<p>本ページは、各資格の実施機関・官公庁が公開する公式ページを出典とする台帳です。本サイトは非公式の参考情報サイトであり、実施機関による公認・提携・監修を受けたものではありません。</p>
<p>公式ページを保存記録として残し、差分を確認・承認した事実だけを掲載します。公式発表前の日付・料金・制度情報は掲載せず、確認できない値は「未確認」と表示します。</p>
<p>確認の頻度：公式発表の更新時期に合わせて定期確認し、変更や訂正があれば<a href="/updates/">更新情報</a>に記録します。訂正のご連絡は<a href="/about/corrections/">訂正のご連絡</a>からお願いします。</p>
<p>この台帳は機械可読形式（<a href="/about/sources/sources.json">sources.json</a>）でも取得できます。</p>`;
}

export function renderSourcesPage(
  rows: readonly PublicSourceRow[],
  options: { v2: boolean; canonical: string },
): string {
  const title =
    '情報源について｜出典・参照日・最後確認日の台帳｜シカクチェック';
  const description =
    '22資格の実施機関、公式ページURL、参照日、最後確認日を一覧できる出典台帳です。公式ページのみを出典とし、確認できない値は未確認と表示します。';
  if (options.v2) {
    const main = `<div class="v2-container">
    <nav class="v2-breadcrumb" aria-label="パンくず"><a href="/">ホーム</a><span>›</span><span>情報源について</span></nav>
    <div class="v2-intro"><p class="v2-eyebrow">運営・方針</p><h1>情報源について</h1><p class="v2-lead">${description}</p><div class="v2-meta"><span>22資格の出典台帳</span><span>公式ページのみ</span><span>非公式サイト</span></div></div>
    <div class="v2-callout"><b>このページの要点：</b>実施機関・官公庁の公式ページだけを出典とし、保存記録と差分を確認したうえで公開します。実施機関による公認・提携・監修を受けたものではありません。</div>
    <article class="v2-prose">${ledgerTable(rows)}${notes()}</article>
  </div>`;
    return renderV2Document({
      title,
      description,
      canonical: options.canonical,
      current: '',
      main,
      css: sourceTableCss,
      showCookie: Boolean(process.env.GA_MEASUREMENT_ID),
      structuredData: {
        type: 'webpage',
        breadcrumbs: [
          { name: 'ホーム', path: '/' },
          { name: '情報源について', path: '/about/sources/' },
        ],
      },
    });
  }
  return renderPublicDocument({
    title,
    description,
    currentNav: 'about',
    breadcrumbs: [{ label: 'ホーム', href: '/' }, { label: '情報源について' }],
    canonicalPath: '/about/sources/',
    body: `<div class="container reading-width"><header class="page-heading"><p class="eyebrow">運営・方針</p><h1>情報源について</h1><p>${description}</p></header><article class="editorial-body"><style>${sourceTableCss}</style>${ledgerTable(rows)}${notes()}</article></div>`,
  });
}

export function buildSourcesJson(rows: readonly PublicSourceRow[]): string {
  return JSON.stringify(
    {
      generatedBy: 'シカクチェック',
      unofficial: true,
      columns: [
        'qualification_slug',
        'qualification_name',
        'field',
        'category',
        'institution_name',
        'official_url',
        'reference_date',
        'last_confirmed_at',
      ],
      data: rows.map((row) => ({
        qualification_slug: row.qualificationSlug,
        qualification_name: row.qualificationName,
        field: row.field,
        category: row.category,
        institution_name: row.institutionName,
        official_url: row.officialUrl,
        reference_date: row.referenceDate,
        last_confirmed_at: row.lastConfirmedAt,
      })),
    },
    null,
    2,
  );
}
