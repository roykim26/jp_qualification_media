import { escapeHtml } from '../../../packages/ui/src/index.js';
import { icon, type IconName } from './assets-v3.js';
import { parseSiteOrigin } from './config.js';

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

const V2_NAV: readonly {
  href: string;
  label: string;
  key: string;
  icon: IconName;
}[] = [
  { href: '/shikaku/', label: '資格を探す', key: 'shikaku', icon: 'search' },
  { href: '/schedule/', label: '試験日程', key: 'schedule', icon: 'examDate' },
  { href: '/compare/', label: '比較する', key: 'compare', icon: 'passRate' },
  {
    href: '/pass-rate/',
    label: 'データ',
    key: 'pass-rate',
    icon: 'officialSource',
  },
  { href: '/updates/', label: '更新情報', key: 'updates', icon: 'refresh' },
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
  --v2-indigo-hover:#17304F;--v2-indigo-active:#0E1D30;
  --v2-rule-light:#EFEAE0;--v2-icon-size:20px;--v2-icon-stroke:1.8;--v2-illust-stroke:1.5;--v2-indigo-line:#B9C8DC;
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
:focus-visible{outline:2.5px solid var(--v2-indigo);outline-offset:2px}
.v2-container{max-width:1200px;margin:0 auto;padding:0 24px}
.v2-skip{position:absolute;left:-9999px;top:0;background:var(--v2-indigo);color:#fff;padding:12px 16px;z-index:100}
.v2-skip:focus{left:12px;top:12px}
.v2-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
.v2-muted{color:var(--v2-muted)}
.v2-topline{height:3px;background:var(--v2-indigo)}
.ic{width:var(--v2-icon-size);height:var(--v2-icon-size);flex:none;display:block;fill:none;stroke:currentColor;stroke-width:var(--v2-icon-stroke);stroke-linecap:round;stroke-linejoin:round}
.ic--sm{width:16px;height:16px}
.ic--lg{width:24px;height:24px}
.il{display:block;fill:none;stroke:currentColor;stroke-width:var(--v2-illust-stroke);stroke-linecap:round;stroke-linejoin:round}
.il .s{fill:none;stroke:currentColor}
.il .a{fill:var(--v2-indigo-soft);stroke:var(--v2-indigo)}
.il .b{fill:var(--v2-sand);stroke:var(--v2-sand)}
.il .c{fill:var(--v2-moss-soft);stroke:var(--v2-moss)}
.il .d{fill:var(--v2-vermilion-soft);stroke:var(--v2-vermilion)}
.il .w{fill:#fff;stroke:currentColor}
.il .k{fill:var(--v2-indigo);stroke:none}
.il .c2{fill:var(--v2-moss);stroke:var(--v2-moss)}
.il .d2{fill:var(--v2-vermilion);stroke:var(--v2-vermilion)}
.il .on-dark{fill:none;stroke:#fff}
.il .dash{stroke-dasharray:3 4}
.il .ink{color:var(--v2-indigo)}
.il--muted{color:var(--v2-indigo-line)}
.v2-header{background:var(--v2-surface);border-bottom:1px solid var(--v2-sand)}
.v2-header-inner{height:64px;display:flex;align-items:center;gap:24px}
.v2-brand{display:flex;align-items:center;gap:10px;text-decoration:none;color:var(--v2-ink);flex:none}
.v2-brand-mark{width:32px;height:32px;object-fit:contain;flex:none}
.v2-brand-name{font-family:var(--v2-serif);font-size:19px;font-weight:600;line-height:1;letter-spacing:.02em}
.v2-badge{font-size:12px;line-height:1.4;color:var(--v2-muted);border:1px solid var(--v2-sand);border-radius:999px;padding:2px 8px;white-space:nowrap}
.v2-nav{display:flex;gap:4px;margin-left:8px}
.v2-nav a{height:44px;display:flex;align-items:center;gap:6px;padding:0 12px;text-decoration:none;color:var(--v2-ink);font-weight:600;font-size:14px;border-bottom:2px solid transparent;white-space:nowrap}
.v2-nav a.is-current{color:var(--v2-indigo);border-bottom-color:var(--v2-indigo)}
.v2-search{margin-left:auto;display:flex;align-items:center;gap:8px;height:44px;border:1px solid var(--v2-sand);background:var(--v2-surface);padding:0 12px;width:240px}
.v2-search svg{width:16px;height:16px;color:var(--v2-muted);flex:none}
.v2-search input{border:0;background:transparent;font:inherit;font-size:13px;color:var(--v2-ink);width:100%;min-width:0;padding:0}
.v2-menu-btn{display:none;margin-left:auto;align-items:center;gap:8px}
.v2-icon-btn{width:44px;height:44px;display:grid;place-items:center;border:1px solid var(--v2-sand);background:var(--v2-surface);color:var(--v2-ink);text-decoration:none;cursor:pointer}
.v2-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:0 16px;border:1px solid var(--v2-indigo);background:var(--v2-indigo);color:#fff;text-decoration:none;font-weight:600;font-size:14px;line-height:1.2;cursor:pointer}
.v2-btn--ghost{background:var(--v2-surface);color:var(--v2-indigo)}
.v2-btn--text{background:transparent;border-color:transparent;color:var(--v2-indigo);padding:0;min-height:44px}
.v2-btn:hover{background:var(--v2-indigo-hover);border-color:var(--v2-indigo-hover)}
.v2-btn:active{background:var(--v2-indigo-active);border-color:var(--v2-indigo-active)}
.v2-btn--ghost:hover{background:var(--v2-indigo-soft);border-color:var(--v2-indigo-line);color:var(--v2-indigo)}
.v2-btn--ghost:active{background:#DCE8F4}
.v2-btn--text:hover{text-decoration:underline}
.v2-btn--text:active{color:var(--v2-ink)}
.v2-btn:disabled,.v2-btn[aria-disabled="true"],.v2-btn--ghost:disabled{background:var(--v2-paper);border-color:var(--v2-rule);color:var(--v2-muted);cursor:not-allowed;text-decoration:none}
.v2-icon-btn:hover,.v2-cookie-close:hover{background:var(--v2-paper);border-color:var(--v2-indigo-line)}
.v2-icon-btn:active,.v2-cookie-close:active{background:var(--v2-indigo-soft)}
.v2-icon-btn:disabled,.v2-cookie-close:disabled{background:var(--v2-paper);border-color:var(--v2-rule);color:var(--v2-muted);cursor:not-allowed}
.v2-nav a:hover:not(.is-current){color:var(--v2-indigo);border-bottom-color:var(--v2-rule)}
.v2-bottom-nav a:hover{color:var(--v2-indigo)}
.v2-search:hover,.v2-search-row:hover,.v2-shikaku-search:hover,.v2-sched-search:hover{border-color:var(--v2-indigo-line)}
.v2-search:focus-within,.v2-search-row:focus-within,.v2-shikaku-search:focus-within,.v2-sched-search:focus-within{border-color:var(--v2-indigo)}
input:disabled,select:disabled,textarea:disabled{background:var(--v2-paper);color:var(--v2-muted);cursor:not-allowed;opacity:1}
.v2-search input:disabled,.v2-search-row input:disabled,.v2-shikaku-search input:disabled,.v2-sched-search input:disabled,.v2-home-search input:disabled,.v2-shikaku-filters select:disabled{background:var(--v2-paper);color:var(--v2-muted);cursor:not-allowed}
input::placeholder{color:var(--v2-muted);opacity:1}
.v2-tab:hover,.v2-shikaku-tab:hover,.v2-sched-tab:hover{color:var(--v2-indigo);background:var(--v2-paper)}
.v2-tab:active,.v2-shikaku-tab:active,.v2-sched-tab:active{background:var(--v2-indigo-soft)}
.v2-footer-group a:hover,.v2-footer-link:hover,.v2-mobile-group a:hover,.v2-breadcrumb a:hover{color:var(--v2-ink);text-decoration:underline}
.v2-footer-group summary:hover{color:var(--v2-indigo)}
.v2-related a:hover,.v2-chips a:hover{background:var(--v2-paper);border-color:var(--v2-indigo-line);color:var(--v2-ink)}
.v2-main{min-height:40vh}
.v2-breadcrumb{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--v2-muted);margin-bottom:20px;flex-wrap:wrap}
.v2-breadcrumb a{color:var(--v2-indigo);text-decoration:none}
.v2-breadcrumb span{color:var(--v2-muted)}
.v2-eyebrow{font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--v2-muted);margin:0 0 8px}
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
.v2-section-head--spaced{margin-top:40px}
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
.v2-footer-note{font-size:12px;line-height:1.75;color:var(--v2-muted);margin:0 0 8px}
.v2-footer-link{appearance:none;border:0;background:transparent;color:var(--v2-muted);font-size:12px;line-height:1.75;padding:0;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
.v2-coverage{border-top:1px solid var(--v2-rule);border-bottom:1px solid var(--v2-rule);background:var(--v2-surface);margin:20px 0 0}
.v2-coverage .v2-container{padding-top:12px;padding-bottom:12px}
.v2-coverage-title{font-size:12px;letter-spacing:.12em;color:var(--v2-muted);margin:0 0 6px}
.v2-coverage dl{display:flex;flex-wrap:wrap;gap:6px 22px;margin:0}
.v2-coverage dl div{display:flex;align-items:baseline;gap:6px}
.v2-coverage dt{font-size:12px;color:var(--v2-muted)}
.v2-coverage dd{font-family:var(--v2-serif);font-size:16px;color:var(--v2-ink);margin:0}
.v2-coverage-note{font-size:12px;line-height:1.7;color:var(--v2-muted);margin:6px 0 0}
.v2-cookie{position:fixed;left:0;right:0;bottom:0;z-index:70;background:var(--v2-surface);border-top:1px solid var(--v2-sand)}
.v2-cookie-inner{max-width:1200px;margin:0 auto;padding:10px 24px;display:flex;align-items:center;gap:16px}
.v2-cookie-text{margin:0;font-size:12px;line-height:1.7;color:var(--v2-text);flex:1}
.v2-cookie-actions{display:flex;gap:8px;flex:none}
.v2-cookie-actions .v2-btn{min-height:44px;font-size:13px}
.v2-cookie-close{width:44px;height:44px;display:grid;place-items:center;border:1px solid var(--v2-sand);background:var(--v2-surface);cursor:pointer}
.v2-bottom-nav{display:none}
.v2-mobile-menu{position:fixed;inset:0;z-index:80;display:none;background:rgba(22,32,46,.4)}
.v2-mobile-menu.open{display:block}
.v2-mobile-panel{position:absolute;top:0;right:0;width:min(86vw,360px);height:100%;background:var(--v2-surface);padding:20px;overflow:auto}
.v2-mobile-head{display:flex;align-items:center;justify-content:space-between;gap:12px;border-bottom:1px solid var(--v2-rule);padding-bottom:12px;margin-bottom:12px}
.v2-mobile-head h2{font-family:var(--v2-serif);font-size:18px;margin:0}
.v2-mobile-group{border-bottom:1px solid var(--v2-rule);padding:12px 0}
.v2-mobile-group b{display:block;font-size:12px;letter-spacing:.1em;color:var(--v2-muted);margin-bottom:8px}
.v2-mobile-group a{display:flex;align-items:center;min-height:44px;text-decoration:none;color:var(--v2-ink);font-size:14px;border-bottom:1px solid var(--v2-rule)}
.v2-mobile-group a:last-child{border-bottom:0}
.v2-prose h2{font-family:var(--v2-serif);font-size:24px;line-height:1.45;color:var(--v2-ink);margin:40px 0 12px}
.v2-prose h2:first-child{margin-top:0}
.v2-prose p{margin:0 0 14px;font-size:15px;line-height:1.95;max-width:720px}
.v2-prose ul{margin:0 0 16px;padding-left:1.25em}
.v2-prose li{font-size:15px;line-height:1.9;margin-bottom:6px}
.v2-prose a{text-decoration:underline}
.v2-related{display:flex;flex-wrap:wrap;gap:8px}
.v2-related a{display:inline-flex;align-items:center;min-height:44px;padding:0 12px;border:1px solid var(--v2-sand);background:var(--v2-surface);text-decoration:none;font-size:13px;color:var(--v2-text)}
@media (max-width:1159px){
  .v2-nav,.v2-search{display:none}
  .v2-menu-btn{display:flex}
}
@media (min-width:960px) and (max-width:1159px){
  .v2-nav{display:flex}
  .v2-nav a{padding:0 10px;font-size:13px}
  .v2-search{display:none}
  .v2-menu-btn{display:flex}
  .v2-menu-btn #v2MenuOpen{display:none}
}
@media (max-width:1023px){
  .v2-intro h1{font-size:36px}
}
@media (max-width:900px){
  .v2-footer-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media (max-width:767px){
  body{padding-bottom:260px}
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
  .v2-footer-fold{display:inline-flex;align-items:center}
  .v2-footer-group details[open] .v2-footer-fold .ic{transform:rotate(90deg)}
  .v2-footer-group details:not([open]) > ul{display:none}
  .v2-footer-group ul{padding:0 0 12px}
  .v2-cookie{bottom:64px}
  .v2-cookie-inner{padding:10px 16px;flex-wrap:wrap;gap:8px}
  .v2-cookie-text{flex-basis:100%;font-size:12px}
  .v2-cookie-actions{width:100%}
  .v2-cookie-actions .v2-btn{flex:1;min-height:44px}
  .v2-cookie-close{width:44px;height:44px}
  .v2-bottom-nav{display:grid;grid-template-columns:repeat(5,1fr);position:fixed;left:0;right:0;bottom:0;z-index:75;background:var(--v2-surface);border-top:1px solid var(--v2-sand);padding-bottom:env(safe-area-inset-bottom)}
  .v2-bottom-nav a{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-height:64px;font-size:12px;line-height:1.2;text-decoration:none;color:var(--v2-text)}
  .v2-bottom-nav a.is-current{color:var(--v2-indigo);font-weight:600}
  .v2-bottom-nav span{font-size:12px;color:var(--v2-muted)}
  .v2-bottom-nav .ic{width:18px;height:18px}
  .v2-prose h2{font-size:20px;margin-top:32px}
  .v2-prose p,.v2-prose li{font-size:14px;line-height:1.9}
}
@media (max-width:360px){
  .v2-header-inner{gap:8px}
  .v2-brand{gap:8px}
  .v2-brand .v2-brand-name{font-size:16px}
  .v2-header .v2-badge{display:none}
  .v2-menu-btn{gap:4px}
  .v2-icon-btn{width:44px;height:44px}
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

function analyticsMeasurementId(): string {
  const measurementId = process.env.GA_MEASUREMENT_ID?.trim();
  if (!measurementId || !/^G-[A-Z0-9]{4,20}$/i.test(measurementId)) return '';
  return measurementId;
}

function searchConsoleVerification(): string {
  const token = process.env.GOOGLE_SITE_VERIFICATION?.trim();
  if (!token || !/^[A-Za-z0-9_-]{10,100}$/.test(token)) return '';
  return `<meta name="google-site-verification" content="${escapeHtml(token)}">`;
}

/** Absolute URL for canonical / OGP even when a caller passes a site-relative path. */
function absoluteUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  try {
    const origin = parseSiteOrigin(process.env.SITE_ORIGIN);
    return origin
      ? `${origin}${path.startsWith('/') ? path : `/${path}`}`
      : path;
  } catch {
    return path;
  }
}

function footer(hasAnalytics: boolean): string {
  const cookieSettings = hasAnalytics
    ? '<li><button class="v2-footer-link" type="button" data-cookie-settings>Cookie設定</button></li>'
    : '';
  return `<footer class="v2-footer"><div class="v2-container">
    <div class="v2-footer-grid">${V2_FOOTER.map(
      (group) =>
        `<div class="v2-footer-group"><h3>${group.title}</h3><details><summary>${group.title}<span class="v2-footer-fold" aria-hidden="true">${icon('chevronRight', 'ic--sm')}</span></summary><ul>${group.links
          .map((link) => `<li><a href="${link.href}">${link.label}</a></li>`)
          .join(
            '',
          )}${group.title === '法務・連絡' ? cookieSettings : ''}</ul></details></div>`,
    ).join('')}</div>
    <div class="v2-footer-brand"><a class="v2-brand" href="/"><img class="v2-brand-mark" src="/images/brand-mark.png" alt="" width="40" height="40"><span class="v2-brand-name">シカクチェック</span></a><span class="v2-badge">非公式・個人運営</span></div>
    <p class="v2-footer-note">本サイトは個人が運営する非公式の参考情報サイトであり、各試験実施機関の公式サイトではありません。掲載内容は公式発表を出典として整理したものです。「公式確認済み」は公式発表と照合・確認済みであることを示し、実施機関による公認・背書を意味しません。</p>
    <p class="v2-footer-note">© 2026 シカクチェック　<a href="/about/privacy/">プライバシー</a>・<a href="/about/terms/">利用規約</a>・<a href="/about/contact/">お問い合わせ</a></p>
  </div></footer>`;
}

function cookie(show: boolean): string {
  if (!show) return '';
  return `<div class="v2-cookie" id="v2Cookie" data-cookie-banner role="region" aria-label="Cookieの利用について" hidden><div class="v2-cookie-inner">
    <p class="v2-cookie-text">当サイトでは、利用状況の把握のためにGoogle Analytics 4を利用します。「すべて同意」を選ぶと、Cookie等により閲覧情報がGoogleへ送信されます。送信される情報と利用目的は<a href="/about/privacy/">プライバシーポリシー</a>をご確認ください。「必要なCookieのみ」または閉じるを選ぶと送信しません。</p>
    <div class="v2-cookie-actions"><button class="v2-btn v2-btn--ghost" type="button" id="v2CookieNecessary" data-cookie-decline>必要なCookieのみ</button><button class="v2-btn" type="button" id="v2CookieAll" data-cookie-accept>すべて同意</button><button class="v2-cookie-close" type="button" id="v2CookieClose" data-cookie-decline aria-label="閉じる">${icon('closed', 'ic--sm')}</button></div>
  </div></div>`;
}

function mobileMenu(current: string): string {
  return `<div class="v2-mobile-menu" id="v2Menu" role="dialog" aria-modal="true" aria-label="メニュー" aria-hidden="true"><div class="v2-mobile-panel">
    <div class="v2-mobile-head"><h2>メニュー</h2><button class="v2-icon-btn" type="button" id="v2MenuClose" aria-label="閉じる">${icon('closed', 'ic--sm')}</button></div>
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
    <a href="/shikaku/"${current === 'shikaku' ? ' class="is-current"' : ''}>${icon('search', 'ic--sm')}探す</a>
    <a href="/schedule/"${current === 'schedule' ? ' class="is-current"' : ''}>${icon('examDate', 'ic--sm')}日程</a>
    <a href="/compare/"${current === 'compare' ? ' class="is-current"' : ''}>${icon('changed', 'ic--sm')}比較</a>
    <a href="/pass-rate/"${current === 'pass-rate' ? ' class="is-current"' : ''}>${icon('passRate', 'ic--sm')}データ</a>
    <a href="/updates/"${current === 'updates' ? ' class="is-current"' : ''}>${icon('refresh', 'ic--sm')}更新</a>
  </nav>`;
}

export type V2Breadcrumb = { name: string; path?: string };

export type V2FaqItem = {
  question: string;
  answer: string;
};

export type V2StructuredData = {
  type: 'website' | 'webpage' | 'article';
  breadcrumbs?: readonly V2Breadcrumb[];
  articleSection?: string;
  faq?: readonly V2FaqItem[];
};

export type V2DocumentOptions = {
  title: string;
  description: string;
  canonical?: string;
  current: string;
  main: string;
  css?: string;
  showCookie?: boolean;
  noindex?: boolean;
  structuredData?: V2StructuredData;
};

function structuredDataScript(options: V2DocumentOptions): string {
  if (options.noindex || !options.structuredData) return '';
  const siteUrl = absoluteUrl('/');
  const pageUrl = options.canonical ? absoluteUrl(options.canonical) : siteUrl;
  const website = {
    '@type': 'WebSite',
    name: 'シカクチェック',
    url: siteUrl,
    inLanguage: 'ja',
  };
  const graph: Record<string, unknown>[] = [];
  if (options.structuredData.type === 'website') {
    graph.push(website);
  } else if (options.structuredData.type === 'article') {
    graph.push({
      '@type': 'Article',
      headline: options.title,
      description: options.description,
      inLanguage: 'ja',
      mainEntityOfPage: { '@type': 'WebPage', '@id': pageUrl },
      ...(options.structuredData.articleSection
        ? { articleSection: options.structuredData.articleSection }
        : {}),
      isPartOf: website,
    });
  } else {
    graph.push({
      '@type': 'WebPage',
      name: options.title,
      description: options.description,
      url: pageUrl,
      inLanguage: 'ja',
      isPartOf: website,
    });
  }
  if (options.structuredData.breadcrumbs?.length) {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: options.structuredData.breadcrumbs.map(
        (item, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: item.name,
          ...(item.path ? { item: absoluteUrl(item.path) } : {}),
        }),
      ),
    });
  }
  if (options.structuredData.faq?.length) {
    graph.push({
      '@type': 'FAQPage',
      '@id': `${pageUrl}#faq`,
      mainEntity: options.structuredData.faq.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.answer,
        },
      })),
    });
  }
  const json = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': graph,
  }).replace(/</g, '\\u003c');
  return `<script type="application/ld+json">${json}</script>`;
}

function openGraphTags(options: V2DocumentOptions, pageUrl: string): string {
  const image = absoluteUrl('/images/og-brand.png');
  return [
    `<meta property="og:type" content="${options.structuredData?.type === 'article' ? 'article' : 'website'}">`,
    '<meta property="og:site_name" content="シカクチェック">',
    `<meta property="og:title" content="${escapeHtml(options.title)}">`,
    `<meta property="og:description" content="${escapeHtml(options.description)}">`,
    '<meta property="og:locale" content="ja_JP">',
    `<meta property="og:url" content="${escapeHtml(pageUrl)}">`,
    `<meta property="og:image" content="${escapeHtml(image)}">`,
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    '<meta name="twitter:card" content="summary_large_image">',
    `<meta name="twitter:title" content="${escapeHtml(options.title)}">`,
    `<meta name="twitter:description" content="${escapeHtml(options.description)}">`,
    `<meta name="twitter:image" content="${escapeHtml(image)}">`,
  ].join('');
}

export function renderV2Document(options: V2DocumentOptions): string {
  const robots = options.noindex
    ? '<meta name="robots" content="noindex,nofollow">'
    : '';
  const canonical = options.canonical
    ? `<link rel="canonical" href="${escapeHtml(absoluteUrl(options.canonical))}">`
    : '';
  const analyticsEnabled = Boolean(analyticsMeasurementId());
  const pageUrl = options.canonical ? absoluteUrl(options.canonical) : '';
  const openGraph = openGraphTags(options, pageUrl);
  const structuredData = structuredDataScript(options);
  return `<!doctype html><html lang="ja"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(options.title)}</title>
<meta name="description" content="${escapeHtml(options.description)}">
${robots}
${canonical}
${openGraph}
${searchConsoleVerification()}
${structuredData}
<style>${v2BaseCss}${options.css ?? ''}</style>
</head><body>
<a class="v2-skip" href="#v2-main">本文へ</a>
<div class="v2-topline" aria-hidden="true"></div>
<header class="v2-header"><div class="v2-container v2-header-inner">
  <a class="v2-brand" href="/"><img class="v2-brand-mark" src="/images/brand-mark.png" alt="" width="40" height="40"><span class="v2-brand-name">シカクチェック</span></a>
  <span class="v2-badge">非公式</span>
  <nav class="v2-nav" aria-label="メインナビゲーション">${nav(options.current)}</nav>
  <form class="v2-search" action="/shikaku/" role="search" data-ga-search><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path></svg><label class="v2-sr" for="v2-q">資格名で検索</label><input id="v2-q" name="q" type="search" placeholder="資格名で検索（例：宅建）"></form>
  <div class="v2-menu-btn"><a class="v2-icon-btn" href="/shikaku/" aria-label="資格を探す">${icon('search', 'ic--sm')}</a><button class="v2-icon-btn" type="button" id="v2MenuOpen" aria-label="メニュー" aria-expanded="false" aria-controls="v2Menu">${icon('menu', 'ic--sm')}</button></div>
</div></header>
<main class="v2-main" id="v2-main">${options.main}</main>
${footer(analyticsEnabled)}
${cookie(Boolean(options.showCookie) && analyticsEnabled)}
${bottomNav(options.current)}
${mobileMenu(options.current)}
<script>${v2Script(analyticsMeasurementId())}</script>
</body></html>`;
}

function v2Script(measurementId: string): string {
  return `
(function(){
  var menu=document.getElementById('v2Menu');
  var open=document.getElementById('v2MenuOpen');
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
  window.addEventListener('resize',function(){if(window.innerWidth>959&&menu&&menu.classList.contains('open')) closeMenu();});
  function syncFooter(){
    var wide=window.matchMedia('(min-width:901px)').matches;
    var list=document.querySelectorAll('.v2-footer-group details');
    for(var i=0;i<list.length;i++) list[i].open=wide;
  }
  syncFooter();
  if(window.matchMedia('(min-width:901px)').addEventListener) window.matchMedia('(min-width:901px)').addEventListener('change',syncFooter);
  function track(name,params){
    if(window.gtag) window.gtag('event',name,params||{});
  }
  function queryParam(name){
    try{return new URLSearchParams(window.location.search).get(name)||'';}catch(error){return '';}
  }
  function qualificationPath(){
    var match=/^\\/shikaku\\/([^/]+)(?:\\/([^/]+))?\\/?$/.exec(window.location.pathname);
    if(!match) return null;
    var section=match[2]||'overview';
    if(/^[0-9]{4}$/.test(section)) section='annual';
    return {slug:decodeURIComponent(match[1]),section:section};
  }
  function onReady(callback){
    if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',callback);
    else callback();
  }
  // P0-3: the six events that make "value completed" measurable. They stay
  // silent until consent loads gtag, so no data leaves before a decision.
  // Page-view events are re-fired on consent so the first visit is not lost.
  function trackPageView(){
    var page=qualificationPath();
    if(page) track('qualification_view',{slug:page.slug,section:page.section});
    if(window.location.pathname.replace(/\\/$/,'')==='/compare'){
      var selected=queryParam('qualifications');
      if(selected) track('compare_complete',{slugs:selected.slice(0,300)});
    }
  }
  onReady(trackPageView);
  var GA_ID='';
  function loadAnalytics(){}
  function clearAnalyticsCookies(){
    var host=window.location.hostname;
    var domains=['',host];
    if(host.indexOf('.')!==-1){domains.push('.'+host);var parts=host.split('.');if(parts.length>2) domains.push('.'+parts.slice(-2).join('.'));}
    var cookies=document.cookie?document.cookie.split(';'):[];
    for(var i=0;i<cookies.length;i++){
      var name=cookies[i].split('=')[0].trim();
      if(name!=='_ga'&&name.indexOf('_ga_')!==0&&name!=='_gid'&&name.indexOf('_gid_')!==0) continue;
      for(var j=0;j<domains.length;j++){
        document.cookie=name+'=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/'+(domains[j]?';domain='+domains[j]:'');
      }
    }
  }
  function disableAnalytics(){
    if(GA_ID) window['ga-disable-'+GA_ID]=true;
    var scripts=document.querySelectorAll('script[src*="gtag/js"]');
    for(var i=0;i<scripts.length;i++){if(scripts[i].parentNode) scripts[i].parentNode.removeChild(scripts[i]);}
    window.__sqcGaLoaded=false;
    window.dataLayer=[];
    window.gtag=undefined;
    clearAnalyticsCookies();
  }
  ${measurementId ? `GA_ID='${measurementId}';\n  loadAnalytics=function(){\n    if(!GA_ID||window.__sqcGaLoaded) return;\n    window['ga-disable-'+GA_ID]=false;\n    window.__sqcGaLoaded=true;\n    window.dataLayer=window.dataLayer||[];\n    window.gtag=function(){window.dataLayer.push(arguments);};\n    window.gtag('js',new Date());\n    window.gtag('config',GA_ID);\n    var script=document.createElement('script');\n    script.async=true;\n    script.src='https://www.googletagmanager.com/gtag/js?id='+GA_ID;\n    document.head.appendChild(script);\n  };` : ''}
  var KEY='sqc-analytics-consent';
  function readConsent(){try{return localStorage.getItem(KEY);}catch(error){return null;}}
  function writeConsent(value){try{localStorage.setItem(KEY,value);}catch(error){}}
  var banner=document.getElementById('v2Cookie');
  function showBanner(){
    if(!banner) return;
    banner.hidden=false;
    document.body.classList.remove('v2-consent');
  }
  function hideBanner(){
    if(!banner) return;
    banner.hidden=true;
    document.body.classList.add('v2-consent');
  }
  if(banner){
    var accept=document.getElementById('v2CookieAll');
    var decline=document.getElementById('v2CookieNecessary');
    var dismiss=document.getElementById('v2CookieClose');
    if(accept) accept.addEventListener('click',function(){writeConsent('granted');hideBanner();loadAnalytics();trackPageView();});
    if(decline) decline.addEventListener('click',function(){writeConsent('denied');hideBanner();disableAnalytics();});
    if(dismiss) dismiss.addEventListener('click',function(){writeConsent('denied');hideBanner();disableAnalytics();});
  }
  var settings=document.querySelector('[data-cookie-settings]');
  if(settings) settings.addEventListener('click',function(){
    try{localStorage.removeItem(KEY);}catch(error){}
    if(banner){showBanner();var first=document.getElementById('v2CookieAll');if(first) first.focus();}
  });
  var consent=readConsent();
  if(consent==='granted'){hideBanner();loadAnalytics();}
  else if(consent==='denied'){hideBanner();disableAnalytics();}
  else if(banner){showBanner();}
  document.addEventListener('submit',function(e){
    var form=e.target;
    if(!form||!form.matches) return;
    if(form.matches('[data-ga-search]')){
      var input=form.querySelector('input[name=q]');
      track('search',{search_term:input&&input.value?input.value.slice(0,100):'unknown'});
    }
    if(form.matches('[data-compare-form]')){
      var count=form.querySelectorAll('input[name=qualification]:checked').length;
      track('compare_submit',{items:count});
    }
  });
  document.addEventListener('click',function(e){
    var target=e.target;
    if(!target||!target.closest) return;
    var filter=target.closest('[data-sched-type],[data-qual-tab],[data-tab]');
    if(filter) track('filter_apply',{filter:filter.getAttribute('data-sched-type')||filter.getAttribute('data-qual-tab')||filter.getAttribute('data-tab')||''});
    var external=target.closest('a[target="_blank"][rel*="noopener"]');
    if(external&&external.href) track('outbound_click',{link_url:String(external.href).slice(0,300)});
    var link=target.closest('a[href]');
    if(link){
      var href=link.getAttribute('href')||'';
      var ics=/^\\/ics\\/([^/]+)\\/([^/]+)\\/[^/]+\\.ics$/.exec(href);
      if(ics) track('ics_download',{slug:decodeURIComponent(ics[1]),year:decodeURIComponent(ics[2])});
      var factRow=target.closest('[data-fact-key]');
      if(factRow&&link.target==='_blank'){
        var page=qualificationPath();
        if(page) track('official_source_click',{slug:page.slug,fact_key:factRow.getAttribute('data-fact-key')||''});
      }
      if(window.location.pathname.indexOf('/guide/')===0){
        var toQualification=/^\\/shikaku\\/([^/]+)\\//.exec(href);
        var guide=(window.location.pathname.split('/')[2]||'').split('?')[0];
        if(guide&&toQualification){
          track('guide_to_qualification_click',{guide:decodeURIComponent(guide),slug:decodeURIComponent(toQualification[1]),transport_type:'beacon'});
        }
      }
      if(window.location.pathname.replace(/\\/$/,'')==='/shikaku'&&queryParam('q')){
        var row=link.closest('[data-qual-row]');
        if(row){
          var rows=document.querySelectorAll('[data-qual-row]');
          var position=0;
          for(var r=0;r<rows.length;r++){if(rows[r]===row){position=r+1;break;}}
          var selectedResult=/^\\/shikaku\\/([^/]+)\\//.exec(href);
          if(selectedResult) track('search_select',{query:queryParam('q').slice(0,100),slug:decodeURIComponent(selectedResult[1]),position:position,transport_type:'beacon'});
        }
      }
    }
  });
})();`;
}
