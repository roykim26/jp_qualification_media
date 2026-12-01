import type { Qualification } from './index.js';
import {
  launchQualificationIdentities,
  launchQualificationSlugs,
} from './qualification-manifest.js';

// Stable identity and aliases only. No dynamic dates, fees, rates, or exam facts.
// SC-01/SC-05: derived from the single manifest so this list cannot drift from
// the slug enum, the coverage contract, or the web directory order.
export const launchQualifications: Qualification[] =
  launchQualificationSlugs.map((slug) => ({
    slug,
    ...launchQualificationIdentities[slug],
  }));

export type QualificationSearchResult = Qualification & {
  matchedFields: string[];
};

export function normalizeQualificationSearchText(value: string): string {
  return value
    .normalize('NFKC')
    .toLocaleLowerCase('ja-JP')
    .replaceAll(/\s+/g, '');
}

export function qualificationSearchTokens(
  qualification: Qualification,
): string[] {
  return [
    qualification.officialNameJa,
    ...qualification.aliasesJa,
    qualification.slug,
  ];
}

export function searchQualifications(
  qualifications: readonly Qualification[],
  query: string,
): QualificationSearchResult[] {
  const normalizedQuery = normalizeQualificationSearchText(query);
  if (!normalizedQuery)
    return qualifications.map((qualification) => ({
      ...qualification,
      matchedFields: [],
    }));

  return qualifications
    .map((qualification) => {
      const matchedFields = qualificationSearchTokens(qualification).filter(
        (token) =>
          normalizeQualificationSearchText(token).includes(normalizedQuery),
      );
      return { ...qualification, matchedFields };
    })
    .filter((qualification) => qualification.matchedFields.length > 0);
}
