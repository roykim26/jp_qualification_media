import type { QualificationSection } from './render.js';

const sitemapQualificationStatuses = new Set([
  'verified',
  'partially_announced',
]);

export type QualificationSitemapContent = {
  sections: readonly QualificationSection[];
  annualYears: readonly number[];
};

export type SitemapEntry = {
  path: string;
  /** JST `YYYY-MM-DD`, omitted when no approved fact can date the page. */
  lastmod?: string;
};

// A section without approved facts renders an empty state with noindex, so it
// must not be advertised in the sitemap either.
export function sitemapQualificationPaths(
  slug: string,
  status: string,
  content: QualificationSitemapContent,
): string[] {
  if (!sitemapQualificationStatuses.has(status)) return [];
  const has = (section: QualificationSection) =>
    content.sections.includes(section);
  return [
    ...(has('overview') ? [`/shikaku/${slug}/`] : []),
    ...content.annualYears.map((year) => `/shikaku/${slug}/${year}/`),
    ...(has('application') ? [`/shikaku/${slug}/application/`] : []),
    ...(has('exam-content') ? [`/shikaku/${slug}/exam-content/`] : []),
    ...(has('pass-rate') ? [`/shikaku/${slug}/pass-rate/`] : []),
  ];
}

/**
 * P0-2: attach `lastmod` to the paths this qualification advertises. The
 * timestamps come from `qualificationSitemapLastmod()` in render.ts, which
 * derives them from approved facts; a path without one stays undated.
 */
export function sitemapQualificationEntries(
  slug: string,
  status: string,
  content: QualificationSitemapContent,
  lastmodByPath: Readonly<Record<string, string>> = {},
): SitemapEntry[] {
  return sitemapQualificationPaths(slug, status, content).map((path) => {
    const lastmod = lastmodByPath[path];
    return lastmod ? { path, lastmod } : { path };
  });
}
