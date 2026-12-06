// 自动生成，请勿手改。来源：illustration-system.html（V3 插画与图标体系规范，2026-12-06）
// 生成命令：node docs/design-v3/extract-assets.js
//
// 约定：
//   - 全部为内联 SVG 片段，颜色一律走语义类（.s .a .b .c .d .w .c2 .d2 .on-dark .dash），
//     片段内不含任何硬编码色值；CSS 由 design-v2.ts 的 .ic / .il 规则提供。
//   - 图标描边 1.8px，插图描边 1.5px，均由 CSS 控制，此处不写 stroke-width。
//   - 渲染时必须加 aria-hidden="true"，图标与插图都不替代文字。

export type IconName =
  | 'law'
  | 'it'
  | 'accounting'
  | 'finance'
  | 'realestate'
  | 'care'
  | 'business'
  | 'construction'
  | 'security'
  | 'examDate'
  | 'deadline'
  | 'fee'
  | 'passRate'
  | 'confirmed'
  | 'pending'
  | 'closed'
  | 'changed'
  | 'officialSource'
  | 'unofficial'
  | 'search'
  | 'arrowRight'
  | 'chevronRight'
  | 'menu'
  | 'refresh';

export type IllustName =
  | 'hero'
  | 'banner'
  | 'flow1'
  | 'flow2'
  | 'flow3'
  | 'empty'
  | 'law'
  | 'it'
  | 'accounting'
  | 'finance'
  | 'realestate'
  | 'care'
  | 'business'
  | 'construction'
  | 'security';

const ICONS: Record<IconName, string> = {
  law: '<path d="M12 4v16M8 20h8"/><path d="M12 6 5 8M12 6l7 2"/><path d="M2.5 14a2.5 2.5 0 0 0 5 0L5 8Z"/><path d="M16.5 14a2.5 2.5 0 0 0 5 0L19 8Z"/>',
  it: '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 20h8M12 16v4"/><path d="M9.5 8.5 8 10l1.5 1.5M14.5 8.5 16 10l-1.5 1.5"/>',
  accounting:
    '<path d="M5 3h11a3 3 0 0 1 3 3v15H8a3 3 0 0 1-3-3Z"/><path d="M5 18a3 3 0 0 1 3-3h11"/><path d="M9 7h6M9 11h4"/>',
  finance:
    '<circle cx="9" cy="9" r="5.5"/><path d="M9 6.5v5M7.5 8.2h3M7.5 10.6h3"/><path d="M13 20l3.2-4 2.6 2L22 13"/>',
  realestate:
    '<path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9v11h13V9"/><path d="M10 20v-6h4v6"/>',
  care: '<path d="M12 20s-7.5-4.4-7.5-9.4A4.1 4.1 0 0 1 12 8a4.1 4.1 0 0 1 7.5 2.6C19.5 15.6 12 20 12 20Z"/><path d="M12 12.5v4M10 14.5h4"/>',
  business:
    '<rect x="3" y="7" width="18" height="13" rx="1.5"/><path d="M9 7V5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5v2"/><path d="M3 12h18"/>',
  construction:
    '<path d="M4 16a8 8 0 0 1 16 0"/><path d="M2 16h20v2a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1Z"/><path d="M12 8V5.5M9 9.2 10 6M15 9.2 14 6"/>',
  security: '<path d="M12 3.5 22 20H2Z"/><path d="M12 10v4.5M12 17.3v.2"/>',
  examDate:
    '<rect x="3" y="5" width="18" height="16" rx="1.5"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  deadline: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
  fee: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 7.5 12 12l3.5-4.5M12 12v5.5M9 12.8h6M9 15.2h6"/>',
  passRate: '<path d="M4 20V4M4 20h16"/><path d="M8 16v-4M12 16V8M16 16v-6"/>',
  confirmed:
    '<circle cx="12" cy="12" r="8.5"/><path d="m8 12.2 2.8 2.8L16 9.5"/>',
  pending: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
  closed: '<circle cx="12" cy="12" r="8.5"/><path d="M9 12h6"/>',
  changed: '<path d="M12 3.5 22 20H2Z"/><path d="M12 10v4.5M12 17.3v.2"/>',
  officialSource:
    '<path d="M6 3h8l4 4v14H6Z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
  unofficial:
    '<path d="M12 3l7.5 3v5.5c0 4.6-3.2 8.3-7.5 9.5-4.3-1.2-7.5-4.9-7.5-9.5V6Z"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  chevronRight: '<path d="M9 6l6 6-6 6"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v4.5h-4.5"/>',
};

const ILLUSTS: Record<IllustName, { viewBox: string; body: string }> = {
  hero: {
    viewBox: '0 0 420 176',
    body: '<path class="s dash" d="M14 156h392"/><rect class="b" x="20" y="50" width="92" height="98" rx="2"/><rect class="w" x="30" y="40" width="92" height="98" rx="2"/><path class="s" d="M44 60h64M44 76h64M44 92h64M44 108h40"/><path class="s" d="M132 90h24M150 84l6 6-6 6"/><rect class="w" x="166" y="26" width="132" height="126" rx="2"/><rect class="a" x="166" y="26" width="132" height="30"/><path class="s" d="M166 56h132M192 16v20M272 16v20"/><rect class="d2" x="182" y="70" width="26" height="22" rx="1"/><path class="on-dark" d="M190 76l10 10M200 76l-10 10"/><rect class="c2" x="218" y="70" width="26" height="22" rx="1"/><path class="on-dark" d="M226 81l4.5 4.5 8-9"/><path class="s" d="M254 70h26v22h-26zM182 106h26v22h-26zM218 106h26v22h-26zM254 106h26v22h-26z"/><path class="s" d="M306 90h24M324 84l6 6-6 6"/><circle class="c2" cx="368" cy="90" r="34"/><path class="on-dark" style="stroke-width:2.4" d="m352 91 11 11 21-24"/>',
  },
  banner: {
    viewBox: '0 0 96 96',
    body: '<rect class="b" x="12" y="30" width="50" height="58" rx="2"/><rect class="w" x="26" y="16" width="50" height="58" rx="2"/><path class="s" d="M36 32h30M36 44h30M36 56h18"/><circle class="c2" cx="68" cy="70" r="17"/><path class="on-dark" style="stroke-width:2.4" d="m60 70.5 6 6 11-13"/>',
  },
  flow1: {
    viewBox: '0 0 64 64',
    body: '<rect class="w" x="7" y="7" width="34" height="45" rx="2"/><path class="s" d="M15 19h18M15 28h18M15 37h11"/><circle class="a" cx="38" cy="39" r="14"/><path class="s" d="M47.5 48.5 57 58"/><path class="c2" d="M38 33.5a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11z"/><path class="on-dark" d="m35.2 39.2 2.2 2.2 4-4.6"/>',
  },
  flow2: {
    viewBox: '0 0 64 64',
    body: '<rect class="w" x="6" y="14" width="36" height="40" rx="2"/><rect class="a" x="6" y="14" width="36" height="11"/><path class="s" d="M15 9v10M33 9v10"/><rect class="d2" x="12" y="31" width="10" height="10" rx="1"/><path class="on-dark" d="M15.2 34.2l3.6 3.6M18.8 34.2l-3.6 3.6"/><path class="s" d="M27 31h9v10h-9zM12 46h9M27 46h9"/><rect class="c2" x="44" y="42" width="18" height="15" rx="2"/><path class="on-dark" d="M48.5 49.5h9"/>',
  },
  flow3: {
    viewBox: '0 0 64 64',
    body: '<rect class="w" x="5" y="12" width="30" height="42" rx="2"/><path class="s" d="M11 22h18M11 31h18M11 40h11"/><circle class="c2" cx="46" cy="38" r="14"/><path class="on-dark" d="M46 30.5V38l5.5 3.5"/><path class="s" d="M36 13.5 31.5 18l4.5 4.5"/>',
  },
  empty: {
    viewBox: '0 0 64 64',
    body: '<rect class="w dash" x="5" y="8" width="28" height="36" rx="2"/><path class="s dash" d="M11 18h16M11 26h16M11 34h9"/><circle class="b" cx="47" cy="42" r="13"/><path class="s" d="M47 35v7l5 3"/>',
  },
  law: {
    viewBox: '0 0 56 56',
    body: '<rect class="a" x="4" y="34" width="20" height="16" rx="1.5"/><path class="s" d="M9 34v16M12.5 39.5h8M12.5 44.5h5.5"/><path class="s" d="M37.5 13v33M30.5 46h14M26 19h23"/><path class="s" d="M26 19l-5 9M26 19l5 9M49 19l-5 9M49 19l5 9"/><path class="d" d="M20 28h12a6 4 0 0 1-12 0z"/><path class="a" d="M43 28h12a6 4 0 0 1-12 0z"/>',
  },
  it: {
    viewBox: '0 0 56 56',
    body: '<rect class="a" x="5" y="9" width="31" height="23" rx="1.5"/><path class="s" d="M15 16l-3.5 4.5L15 25M26 16l3.5 4.5L26 25"/><path class="s" d="M20.5 32v5M13 37h15"/><circle class="c" cx="45" cy="14" r="4.5"/><circle class="d" cx="47" cy="30" r="3.5"/><circle class="a" cx="39" cy="45" r="4"/><path class="s" d="M40.5 14H36M45 18.5v8M45 33.5l-4 7.5"/>',
  },
  accounting: {
    viewBox: '0 0 56 56',
    body: '<rect class="a" x="5" y="8" width="25" height="33" rx="1.5"/><path class="s" d="M11 8v33M15 15h11M15 21h11M15 27h7"/><rect class="c" x="35" y="35" width="5.5" height="11"/><rect class="d" x="42.5" y="27" width="5.5" height="19"/><rect class="a" x="50" y="18" width="5.5" height="28"/><path class="s" d="M33 46h22.5"/>',
  },
  finance: {
    viewBox: '0 0 56 56',
    body: '<circle class="d" cx="17" cy="19" r="11.5"/><circle class="s" cx="17" cy="19" r="7.5"/><path class="s" d="M14.6 15.2 17 19l2.4-3.8M17 19v5.2M14.4 19.6h5.2M14.4 22.4h5.2"/><rect class="a" x="29" y="27" width="23" height="21" rx="1.5"/><path class="s" d="M33 41l5-6 4.5 3.5 6-9M44 29.5h4.5V34"/>',
  },
  realestate: {
    viewBox: '0 0 56 56',
    body: '<path class="s" d="M5 24.5 19.5 11 34 24.5"/><rect class="a" x="8.5" y="24" width="22" height="21" rx="1"/><rect class="w" x="16.5" y="33" width="6" height="12"/><path class="s" d="M12 28.5h4.5V33H12zM4 50h26"/><circle class="d" cx="44.5" cy="33" r="5.5"/><circle class="s" cx="44.5" cy="33" r="2"/><path class="s" d="M44.5 38.5V50M44.5 44h4.5M44.5 48h3.5"/>',
  },
  care: {
    viewBox: '0 0 56 56',
    body: '<path class="a" d="M20 7l15 5.5V23c0 9.5-6.5 16-15 19-8.5-3-15-9.5-15-19V12.5z"/><path class="d" d="M20 30.5s-6-3.6-6-7.6a3.3 3.3 0 0 1 6-1.6 3.3 3.3 0 0 1 6 1.6c0 4-6 7.6-6 7.6z"/><rect class="c2" x="38" y="33" width="14" height="14" rx="1.5"/><path class="on-dark" d="M45 37v6M42 40h6"/>',
  },
  business: {
    viewBox: '0 0 56 56',
    body: '<rect class="a" x="5" y="21" width="29" height="20" rx="1.5"/><path class="s" d="M13.5 21v-4.5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2V21M5 31h29"/><rect class="w" x="16.5" y="28.5" width="6" height="5" rx="1"/><rect class="w" x="38" y="9" width="14" height="18" rx="1.5"/><path class="s" d="M41.5 15h7M41.5 19.5h7M41.5 24h4"/><rect class="c" x="38" y="38" width="4" height="8"/><rect class="d" x="44" y="34" width="4" height="12"/><rect class="a" x="50" y="30" width="4" height="16"/><path class="s" d="M36 46h18"/>',
  },
  construction: {
    viewBox: '0 0 56 56',
    body: '<path class="d" d="M5 30a14 14 0 0 1 28 0z"/><path class="s" d="M4 30h28v3.5H4zM19 16v-2.5"/><rect class="a" x="37" y="22" width="16" height="28" rx="1"/><path class="s" d="M37 31h16M37 40h16M42.5 50v-6h5v6"/>',
  },
  security: {
    viewBox: '0 0 56 56',
    body: '<path class="d2" d="M18 7 32 33H4z"/><path class="on-dark" d="M18 17v7.5M18 28.2v.6"/><rect class="a" x="38" y="25" width="14" height="22" rx="1.5"/><path class="s" d="M38 32h14M38 39h14M40.5 25v-3h9v3"/>',
  },
};

/** 线性图标。class 固定为 ic，可叠加 ic--sm(16) / ic(20) / ic--lg(24)。 */
export function icon(name: IconName, extraClass = ''): string {
  const cls = extraClass ? 'ic ' + extraClass : 'ic';
  return (
    '<svg class="' +
    cls +
    '" viewBox="0 0 24 24" aria-hidden="true">' +
    ICONS[name] +
    '</svg>'
  );
}

/** 插图。class 固定为 il，尺寸由外层容器或档位类决定。 */
export function illust(name: IllustName, extraClass = ''): string {
  const it = ILLUSTS[name];
  const cls = extraClass ? 'il ' + extraClass : 'il';
  const par = name === 'hero' ? ' preserveAspectRatio="xMidYMid meet"' : '';
  return (
    '<svg class="' +
    cls +
    '" viewBox="' +
    it.viewBox +
    '"' +
    par +
    ' aria-hidden="true">' +
    it.body +
    '</svg>'
  );
}
