import { escapeHtml } from '../../../packages/ui/src/index.js';

export type V2PageKey =
  | 'guide'
  | 'updates'
  | 'about'
  | 'shikaku'
  | 'home'
  | 'schedule'
  | 'compare'
  | 'pass-rate'
  | 'detail'
  | 'comparison-guide'
  | 'guide-detail';

const V2_NAV = [
  { href: '/shikaku/', label: '資格を探す', key: 'shikaku' },
  { href: '/schedule/', label: '試験日程', key: 'schedule' },
  { href: '/compare/', label: '比較する', key: 'compare' },
  { href: '/pass-rate/', label: 'データ', key: 'pass-rate' },
  { href: '/updates/', label: '更新情報', key: 'updates' },
] as const;

const V2_FOOTER = [
  {
    title: '資格情報',
    links: [
      { href: '/shikaku/', label: '資格を探す' },
      { href: '/schedule/', label: '試験日程' },
      { href: '/guide/', label: '資格試験ガイド' },
    ],
  },
  {
    title: 'データツール',
    links: [
      { href: '/compare/', label: '資格比較' },
      { href: '/pass-rate/', label: '合格率データ' },
    ],
  },
  {
    title: '運営・方針',
    links: [
      { href: '/about/operator/', label: '運営者情報' },
      { href: '/about/sources/', label: '情報源について' },
      { href: '/about/editorial-policy/', label: '編集方針・AI方針' },
      { href: '/about/ai-policy/', label: 'AI利用方針' },
    ],
  },
  {
    title: '法務・連絡',
    links: [
      { href: '/about/privacy/', label: 'プライバシーポリシー' },
      { href: '/about/terms/', label: '利用規約' },
      { href: '/about/advertising-policy/', label: '広告・PR方針' },
      { href: '/about/contact/', label: 'お問い合わせ' },
      { href: '/about/corrections/', label: '訂正のご連絡' },
      { href: '/updates/', label: '更新情報' },
    ],
  },
] as const;

export function v2PageEnabled(page: V2PageKey): boolean {
  const raw = process.env.UI_V2_PAGE?.trim();
  if (!raw) return false;
  const values = raw
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  return values.includes('all') || values.includes(page);
}

export const v2BaseCss = `
:root{
  --v2-paper:#FBFAF6;--v2-surface:#FFFFFF;--v2-ink:#16202E;--v2-text:#3A4656;
  --v2-muted:#5F6B7A;--v2-indigo:#1F3A5F;--v2-indigo-soft:#EAF0F7;
  --v2-vermilion:#B23A2E;--v2-vermilion-soft:#FBEDEA;--v2-moss:#2E6B52;
  --v2-moss-soft:#EAF4EF;--v2-sand:#D9D2C3;--v2-rule:#E4DED2;--v2-thead:#F6F3EC;
  --v2-sans:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI","Hiragino Sans","Yu Gothic UI","Yu Gothic",Meiryo,sans-serif;
  --v2-serif:"Yu Mincho","Hiragino Mincho ProN","Noto Serif JP",serif;
}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--v2-paper);color:var(--v2-text);font-family:var(--v2-sans);font-size:16px;line-height:1.85;line-break:strict;padding-bottom:88px}
body.v2-menu-open{overflow:hidden}
a{color:var(--v2-indigo);text-underline-offset:3px}
img{max-width:100%;height:auto}
button{font:inherit}
:focus-visible{outline:3px solid rgba(31,58,95,.35);outline-offset:2px}
.v2-container{max-width:1200px;margin:0 auto;padding:0 24px}
.v2-skip{position:absolute;left:-9999px;top:0;background:var(--v2-indigo);color:#fff;padding:12px 16px;z-index:100}
.v2-skip:focus{left:12px;top:12px}
.v2-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
.v2-muted{color:var(--v2-muted)}
.v2-topline{height:3px;background:var(--v2-indigo)}
.v2-header{background:var(--v2-surface);border-bottom:1px solid var(--v2-sand)}
.v2-header-inner{height:64px;display:flex;align-items:center;gap:24px}
.v2-brand{display:flex;align-items:center;gap:10px;text-decoration:none;color:var(--v2-ink);flex:none}
.v2-brand-mark{width:32px;height:32px;object-fit:contain;flex:none}
.v2-brand-name{font-family:var(--v2-serif);font-size:19px;font-weight:600;line-height:1;letter-spacing:.02em}
.v2-badge{font-size:11px;line-height:1.4;color:var(--v2-muted);border:1px solid var(--v2-sand);border-radius:999px;padding:2px 8px}
.v2-nav{display:flex;gap:4px;margin-left:8px}
.v2-nav a{height:44px;display:flex;align-items:center;padding:0 12px;text-decoration:none;color:var(--v2-ink);font-weight:600;font-size:14px;border-bottom:2px solid transparent}
.v2-nav a.is-current{color:var(--v2-indigo);border-bottom-color:var(--v2-indigo)}
.v2-search{margin-left:auto;display:flex;align-items:center;gap:8px;height:42px;border:1px solid var(--v2-sand);background:var(--v2-surface);padding:0 12px;width:240px}
.v2-search svg{width:16px;height:16px;color:var(--v2-muted);flex:none}
.v2-search input{border:0;background:transparent;font:inherit;font-size:13px;color:var(--v2-ink);width:100%;min-width:0;padding:0}
.v2-menu-btn{display:none;margin-left:auto;align-items:center;gap:8px}
.v2-icon-btn{width:44px;height:44px;display:grid;place-items:center;border:1px solid var(--v2-sand);background:var(--v2-surface);color:var(--v2-ink);text-decoration:none;cursor:pointer}
.v2-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:0 16px;border:1px solid var(--v2-indigo);background:var(--v2-indigo);color:#fff;text-decoration:none;font-weight:600;font-size:14px;line-height:1.2;cursor:pointer}
.v2-btn--ghost{background:var(--v2-surface);color:var(--v2-indigo)}
.v2-btn--text{background:transparent;border-color:transparent;color:var(--v2-indigo);padding:0;min-height:36px}
.v2-main{min-height:40vh}
.v2-breadcrumb{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--v2-muted);margin-bottom:20px;flex-wrap:wrap}
.v2-breadcrumb a{color:var(--v2-indigo);text-decoration:none}
.v2-breadcrumb span{color:var(--v2-sand)}
.v2-eyebrow{font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:var(--v2-muted);margin:0 0 8px}
.v2-intro{padding:48px 0 36px;border-bottom:1px solid var(--v2-rule)}
.v2-intro h1{font-family:var(--v2-serif);font-size:44px;line-height:1.35;font-weight:600;letter-spacing:.01em;color:var(--v2-ink);margin:0 0 14px}
.v2-lead{margin:0;max-width:760px;font-size:16px;line-height:1.9;color:var(--v2-text)}
.v2-meta{display:flex;flex-wrap:wrap;gap:8px 24px;margin-top:20px;font-size:12.5px;color:var(--v2-muted);font-variant-numeric:tabular-nums}
.v2-band{background:var(--v2-indigo-soft);border-bottom:1px solid var(--v2-rule)}
.v2-band-inner{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px;padding:24px 0}
.v2-band-item .n{display:block;font-size:12px;color:var(--v2-muted);letter-spacing:.12em;margin-bottom:6px}
.v2-band-item b{display:block;font-size:15px;color:var(--v2-ink);margin-bottom:4px}
.v2-band-item p{margin:0;font-size:12.5px;color:var(--v2-text);line-height:1.7}
.v2-section{padding:48px 0 0}
.v2-section:last-of-type{padding-bottom:72px}
.v2-section-head{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;margin-bottom:18px;padding-bottom:10px;border-bottom:1px solid var(--v2-rule)}
.v2-section-head h2{font-family:var(--v2-serif);font-size:24px;line-height:1.4;font-weight:600;color:var(--v2-ink);margin:0}
.v2-section-head .count{font-size:13px;color:var(--v2-muted);white-space:nowrap}
.v2-section-head a{font-size:13px;text-decoration:none}
.v2-footer{border-top:1px solid var(--v2-sand);margin-top:72px;padding:48px 0 20px;background:var(--v2-surface)}
.v2-footer-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:24px;padding-bottom:36px}
.v2-footer-group h3{font-size:12px;letter-spacing:.1em;color:var(--v2-muted);margin:0 0 12px;font-weight:600}
.v2-footer-group summary{display:none}
.v2-footer-group ul{list-style:none;margin:0;padding:0}
.v2-footer-group li{margin:0 0 10px}
.v2-footer-group a{font-size:13px;color:var(--v2-text);text-decoration:none}
.v2-footer-brand{border-top:1px solid var(--v2-rule);padding-top:20px;display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:12px}
.v2-footer-note{font-size:11.5px;line-height:1.75;color:var(--v2-muted);margin:0 0 8px}
.v2-proto-note{font-size:11px;color:var(--v2-vermilion);margin:8px 0 0}
.v2-cookie{position:fixed;left:0;right:0;bottom:0;z-index:70;background:var(--v2-surface);border-top:1px solid var(--v2-sand)}
.v2-cookie-inner{max-width:1200px;margin:0 auto;padding:10px 24px;display:flex;align-items:center;gap:16px}
.v2-cookie-text{margin:0;font-size:12px;line-height:1.7;color:var(--v2-text);flex:1}
.v2-cookie-actions{display:flex;gap:8px;flex:none}
.v2-cookie-actions .v2-btn{min-height:40px;font-size:13px}
.v2-cookie-close{width:40px;height:40px;border:1px solid var(--v2-sand);background:var(--v2-surface);cursor:pointer}
.v2-bottom-nav{display:none}
.v2-mobile-menu{position:fixed;inset:0;z-index:80;display:none;background:rgba(22,32,46,.4)}
.v2-mobile-menu.open{display:block}
.v2-mobile-panel{position:absolute;top:0;right:0;width:min(86vw,360px);height:100%;background:var(--v2-surface);padding:20px;overflow:auto}
.v2-mobile-head{display:flex;align-items:center;justify-content:space-between;gap:12px;border-bottom:1px solid var(--v2-rule);padding-bottom:12px;margin-bottom:12px}
.v2-mobile-head h2{font-family:var(--v2-serif);font-size:18px;margin:0}
.v2-mobile-group{border-bottom:1px solid var(--v2-rule);padding:12px 0}
.v2-mobile-group b{display:block;font-size:11px;letter-spacing:.1em;color:var(--v2-muted);margin-bottom:8px}
.v2-mobile-group a{display:flex;align-items:center;min-height:44px;text-decoration:none;color:var(--v2-ink);font-size:14px;border-bottom:1px solid var(--v2-rule)}
.v2-mobile-group a:last-child{border-bottom:0}
.v2-prose h2{font-family:var(--v2-serif);font-size:24px;line-height:1.45;color:var(--v2-ink);margin:40px 0 12px}
.v2-prose h2:first-child{margin-top:0}
.v2-prose p{margin:0 0 14px;font-size:15px;line-height:1.95;max-width:720px}
.v2-prose ul{margin:0 0 16px;padding-left:1.25em}
.v2-prose li{font-size:15px;line-height:1.9;margin-bottom:6px}
.v2-prose a{text-decoration:underline}
.v2-related{display:flex;flex-wrap:wrap;gap:8px}
.v2-related a{display:inline-flex;align-items:center;min-height:40px;padding:0 12px;border:1px solid var(--v2-sand);background:var(--v2-surface);text-decoration:none;font-size:13px;color:var(--v2-text)}
@media (max-width:1023px){
  .v2-nav a{padding:0 8px;font-size:13px}
  .v2-search{width:180px}
  .v2-intro h1{font-size:36px}
}
@media (max-width:900px){
  .v2-nav,.v2-search{display:none}
  .v2-menu-btn{display:flex}
  .v2-footer-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media (max-width:767px){
  body{padding-bottom:150px}
  body.v2-consent{padding-bottom:64px}
  .v2-container{padding:0 16px}
  .v2-header-inner{height:56px;gap:12px}
  .v2-brand-name{font-size:17px}
  .v2-brand-mark{width:30px;height:30px}
  .v2-intro{padding:32px 0 24px}
  .v2-intro h1{font-size:28px;line-height:1.4}
  .v2-lead{font-size:15px;line-height:1.85}
  .v2-band-inner{grid-template-columns:1fr;gap:12px;padding:18px 0}
  .v2-section{padding:48px 0 0}
  .v2-section:last-of-type{padding-bottom:48px}
  .v2-section-head h2{font-size:20px}
  .v2-footer{margin-top:48px;padding:28px 0 16px}
  .v2-footer-grid{grid-template-columns:1fr;gap:0;padding-bottom:16px}
  .v2-footer-group h3{display:none}
  .v2-footer-group{border-bottom:1px solid var(--v2-rule)}
  .v2-footer-group summary{display:flex;align-items:center;justify-content:space-between;min-height:44px;font-size:13px;font-weight:600;cursor:pointer;list-style:none}
  .v2-footer-group summary::-webkit-details-marker{display:none}
  .v2-footer-group summary::after{content:"+";color:var(--v2-muted)}
  .v2-footer-group details[open] summary::after{content:"−"}
  .v2-footer-group details:not([open]) > ul{display:none}
  .v2-footer-group ul{padding:0 0 12px}
  .v2-cookie{bottom:64px}
  .v2-cookie-inner{padding:10px 16px;flex-wrap:wrap;gap:8px}
  .v2-cookie-text{flex-basis:100%;font-size:12px}
  .v2-cookie-actions{width:100%}
  .v2-cookie-actions .v2-btn{flex:1;min-height:40px}
  .v2-cookie-close{width:40px;height:40px}
  .v2-bottom-nav{display:grid;grid-template-columns:repeat(4,1fr);position:fixed;left:0;right:0;bottom:0;z-index:75;background:var(--v2-surface);border-top:1px solid var(--v2-sand);padding-bottom:env(safe-area-inset-bottom)}
  .v2-bottom-nav a{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-height:64px;font-size:12px;line-height:1.2;text-decoration:none;color:var(--v2-text)}
  .v2-bottom-nav a.is-current{color:var(--v2-indigo);font-weight:600}
  .v2-bottom-nav span{font-size:11px;color:var(--v2-muted)}
  .v2-prose h2{font-size:20px;margin-top:32px}
  .v2-prose p,.v2-prose li{font-size:14px;line-height:1.9}
}
@media (max-width:360px){
  .v2-header-inner{gap:8px}
  .v2-brand{gap:8px}
  .v2-brand .v2-brand-name{font-size:16px}
  .v2-header .v2-badge{display:none}
  .v2-menu-btn{gap:4px}
  .v2-icon-btn{width:40px;height:40px}
}
@media (min-width:901px){
  .v2-footer-group details:not([open]) > ul{display:block}
}
@media (prefers-reduced-motion:reduce){
  *{scroll-behavior:auto !important;transition:none !important;animation:none !important}
}
`;

function nav(current: string): string {
  return V2_NAV.map(
    (item) =>
      `<a href="${item.href}"${item.key === current ? ' class="is-current" aria-current="page"' : ''}>${item.label}</a>`,
  ).join('');
}

function footer(): string {
  return `<footer class="v2-footer"><div class="v2-container">
    <div class="v2-footer-grid">${V2_FOOTER.map(
      (group) =>
        `<div class="v2-footer-group"><h3>${group.title}</h3><details><summary>${group.title}</summary><ul>${group.links
          .map((link) => `<li><a href="${link.href}">${link.label}</a></li>`)
          .join('')}</ul></details></div>`,
    ).join('')}</div>
    <div class="v2-footer-brand"><a class="v2-brand" href="/"><img class="v2-brand-mark" src="/images/brand-mark.png" alt="" width="40" height="40"><span class="v2-brand-name">シカクチェック</span></a><span class="v2-badge">非公式・個人運営</span></div>
    <p class="v2-footer-note">本サイトは個人が運営する非公式の参考情報サイトであり、各試験実施機関の公式サイトではありません。掲載内容は公式発表を出典として整理したものです。「公式確認済み」は公式発表と照合・確認済みであることを示し、実施機関による公認・背書を意味しません。</p>
    <p class="v2-footer-note">© 2026 シカクチェック　<a href="/about/privacy/">プライバシー</a>・<a href="/about/terms/">利用規約</a>・<a href="/about/contact/">お問い合わせ</a></p>
    <p class="v2-proto-note">UIプロトタイプ v2（2026.12・実装） — データは2026-12-04時点の承認済み事実にもとづく表示例です。</p>
  </div></footer>`;
}

function cookie(show: boolean): string {
  if (!show) return '';
  return `<div class="v2-cookie" id="v2Cookie" role="region" aria-label="Cookieの利用について"><div class="v2-cookie-inner">
    <p class="v2-cookie-text">当サイトでは、利用状況の把握のためにGoogle Analytics 4を利用します。「すべて同意」を選ぶと、Cookie等により閲覧情報がGoogleへ送信されます。送信される情報と利用目的は<a href="/about/privacy/">プライバシーポリシー</a>をご確認ください。</p>
    <div class="v2-cookie-actions"><button class="v2-btn v2-btn--ghost" type="button" id="v2CookieNecessary">必要なCookieのみ</button><button class="v2-btn" type="button" id="v2CookieAll">すべて同意</button><button class="v2-cookie-close" type="button" id="v2CookieClose" aria-label="閉じる">×</button></div>
  </div></div>`;
}

function mobileMenu(current: string): string {
  return `<div class="v2-mobile-menu" id="v2Menu" role="dialog" aria-modal="true" aria-label="メニュー" aria-hidden="true"><div class="v2-mobile-panel">
    <div class="v2-mobile-head"><h2>メニュー</h2><button class="v2-icon-btn" type="button" id="v2MenuClose" aria-label="閉じる">×</button></div>
    <div class="v2-mobile-group"><b>資格・ツール</b>${V2_NAV.map(
      (item) =>
        `<a href="${item.href}"${item.key === current ? ' aria-current="page"' : ''}>${item.label}</a>`,
    ).join('')}</div>
    <div class="v2-mobile-group"><b>ガイド・運営</b><a href="/guide/">資格試験ガイド</a><a href="/about/operator/">運営者情報</a><a href="/about/sources/">情報源について</a><a href="/about/editorial-policy/">編集方針・AI方針</a></div>
    <div class="v2-mobile-group"><b>連絡・法務</b><a href="/about/contact/">お問い合わせ</a><a href="/about/privacy/">プライバシーポリシー</a><a href="/about/terms/">利用規約</a></div>
  </div></div>`;
}

function bottomNav(current: string): string {
  return `<nav class="v2-bottom-nav" aria-label="モバイルナビゲーション">
    <a href="/shikaku/"${current === 'shikaku' ? ' class="is-current"' : ''}><span aria-hidden="true">⌕</span>探す</a>
    <a href="/schedule/"${current === 'schedule' ? ' class="is-current"' : ''}><span aria-hidden="true">□</span>日程</a>
    <a href="/compare/"${current === 'compare' ? ' class="is-current"' : ''}><span aria-hidden="true">||</span>比較</a>
    <a href="#" id="v2MenuBottom"><span aria-hidden="true">≡</span>メニュー</a>
  </nav>`;
}

export type V2DocumentOptions = {
  title: string;
  description: string;
  canonical?: string;
  current: string;
  main: string;
  css?: string;
  showCookie?: boolean;
  noindex?: boolean;
};

export function renderV2Document(options: V2DocumentOptions): string {
  const robots = options.noindex
    ? '<meta name="robots" content="noindex,nofollow">'
    : '';
  const canonical = options.canonical
    ? `<link rel="canonical" href="${escapeHtml(options.canonical)}">`
    : '';
  return `<!doctype html><html lang="ja"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(options.title)}</title>
<meta name="description" content="${escapeHtml(options.description)}">
${robots}
${canonical}
<style>${v2BaseCss}${options.css ?? ''}</style>
</head><body>
<a class="v2-skip" href="#v2-main">本文へ</a>
<div class="v2-topline" aria-hidden="true"></div>
<header class="v2-header"><div class="v2-container v2-header-inner">
  <a class="v2-brand" href="/"><img class="v2-brand-mark" src="/images/brand-mark.png" alt="" width="40" height="40"><span class="v2-brand-name">シカクチェック</span></a>
  <span class="v2-badge">非公式</span>
  <nav class="v2-nav" aria-label="メインナビゲーション">${nav(options.current)}</nav>
  <form class="v2-search" action="/shikaku/" role="search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path></svg><label class="v2-sr" for="v2-q">資格名で検索</label><input id="v2-q" name="q" type="search" placeholder="資格名で検索（例：宅建）"></form>
  <div class="v2-menu-btn"><a class="v2-icon-btn" href="/shikaku/" aria-label="資格を探す">⌕</a><button class="v2-icon-btn" type="button" id="v2MenuOpen" aria-label="メニュー" aria-expanded="false" aria-controls="v2Menu">≡</button></div>
</div></header>
<main class="v2-main" id="v2-main">${options.main}</main>
${footer()}
${cookie(options.showCookie ?? false)}
${bottomNav(options.current)}
${mobileMenu(options.current)}
<script>${v2Script()}</script>
</body></html>`;
}

function v2Script(): string {
  return `
(function(){
  var menu=document.getElementById('v2Menu');
  var open=document.getElementById('v2MenuOpen');
  var bottom=document.getElementById('v2MenuBottom');
  var close=document.getElementById('v2MenuClose');
  var lastFocus=null;
  function focusables(){return Array.prototype.slice.call(menu.querySelectorAll('a[href],button:not([disabled])')).filter(function(el){return el.offsetParent!==null;});}
  function openMenu(trigger){
    if(!menu) return;
    lastFocus=trigger||document.activeElement;
    menu.classList.add('open');menu.setAttribute('aria-hidden','false');
    if(open) open.setAttribute('aria-expanded','true');
    document.body.classList.add('v2-menu-open');
    var first=focusables()[0];if(first) first.focus();
  }
  function closeMenu(){
    if(!menu) return;
    menu.classList.remove('open');menu.setAttribute('aria-hidden','true');
    if(open) open.setAttribute('aria-expanded','false');
    document.body.classList.remove('v2-menu-open');
    if(lastFocus&&lastFocus.focus) lastFocus.focus();
  }
  if(open) open.addEventListener('click',function(){openMenu(open);});
  if(bottom) bottom.addEventListener('click',function(e){e.preventDefault();openMenu(bottom);});
  if(close) close.addEventListener('click',closeMenu);
  if(menu) menu.addEventListener('click',function(e){if(e.target===menu) closeMenu();});
  document.addEventListener('keydown',function(e){
    if(e.key==='Escape'&&menu&&menu.classList.contains('open')){closeMenu();return;}
    if(e.key!=='Tab'||!menu||!menu.classList.contains('open')) return;
    var f=focusables();if(!f.length) return;
    var first=f[0],last=f[f.length-1];
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
  });
  window.addEventListener('resize',function(){if(window.innerWidth>900&&menu&&menu.classList.contains('open')) closeMenu();});
  function syncFooter(){
    var wide=window.matchMedia('(min-width:901px)').matches;
    var list=document.querySelectorAll('.v2-footer-group details');
    for(var i=0;i<list.length;i++) list[i].open=wide;
  }
  syncFooter();
  window.matchMedia('(min-width:901px)').addEventListener('change',syncFooter);
  var cookie=document.getElementById('v2Cookie');
  function hide(){if(!cookie) return;cookie.style.display='none';document.body.classList.add('v2-consent');}
  ['v2CookieAll','v2CookieNecessary','v2CookieClose'].forEach(function(id){var b=document.getElementById(id);if(b) b.addEventListener('click',hide);});
})();`;
}
