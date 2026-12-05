/**
 * Static preview mount for the reviewed V2 prototypes.
 *
 * This is deliberately not the SSR renderer: it exposes the exact HTML that
 * was reviewed and accepted, under `/v2/`, with `noindex` so it can never be
 * mistaken for the production page. The default routes keep using the current
 * renderer until each page is migrated.
 *
 * Disable with `UI_V2_PREVIEW=0`.
 */
export const V2_PREVIEW_PAGES = new Map<string, string>([
  ['/v2', 'home.html'],
  ['/v2/', 'home.html'],
  ['/v2/home/', 'home.html'],
  ['/v2/detail-takken/', 'detail-takken.html'],
  ['/v2/shikaku/', 'shikaku.html'],
  ['/v2/schedule/', 'schedule.html'],
  ['/v2/compare/', 'compare.html'],
  ['/v2/pass-rate/', 'pass-rate.html'],
  ['/v2/guide/', 'guide.html'],
  ['/v2/updates/', 'updates.html'],
  ['/v2/about/', 'about.html'],
]);

export function v2PreviewEnabled(): boolean {
  return process.env.UI_V2_PREVIEW !== '0';
}

export function v2PreviewFile(pathname: string): string | undefined {
  if (!v2PreviewEnabled()) return undefined;
  return V2_PREVIEW_PAGES.get(pathname);
}
