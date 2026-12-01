import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { qualificationSlugs } from '../packages/schema/src/index.js';
import {
  coverageRequiredLevels,
  validateDataCoverageContract,
} from '../packages/schema/src/data-coverage-contract.js';
import {
  launchQualificationIdentities,
  launchQualificationSlugs,
} from '../packages/schema/src/qualification-manifest.js';
import { launchQualifications } from '../packages/schema/src/qualifications.js';
import { launchSlugs } from '../apps/web/src/render.js';

// SC-01 / SC-05: one manifest, everything else derived. If any list is written
// by hand again, this file fails — that is the whole point of the test.
const baseline = JSON.parse(
  readFileSync('config/release-gate-baseline.json', 'utf8'),
) as { qualifications: Array<{ slug: string; expectedFacts?: number }> };
const contract = JSON.parse(
  readFileSync('config/data-coverage-contract.json', 'utf8'),
) as { qualifications: Array<{ slug: string }> };

describe('launch qualification manifest', () => {
  it('lists 22 launched qualifications once, in display order, without duplicates', () => {
    expect(launchQualificationSlugs).toHaveLength(22);
    expect(new Set(launchQualificationSlugs).size).toBe(22);
    // Order is user-visible (homepage cards + /shikaku/ directory), so it is
    // pinned here: appending is the only expected edit.
    expect(launchQualificationSlugs[0]).toBe('takken');
    expect(launchQualificationSlugs.at(-1)).toBe('hoikushi');
  });

  it('gives every slug an identity and no identity an extra slug', () => {
    expect(Object.keys(launchQualificationIdentities).sort()).toEqual(
      [...launchQualificationSlugs].sort(),
    );
    for (const slug of launchQualificationSlugs) {
      const identity = launchQualificationIdentities[slug];
      expect(identity.officialNameJa.length).toBeGreaterThan(0);
      expect(identity.aliasesJa.length).toBeGreaterThanOrEqual(0);
    }
  });

  it('derives the schema enum, the public list and the web directory from it', () => {
    expect(qualificationSlugs).toEqual(launchQualificationSlugs);
    expect(launchQualifications.map((item) => item.slug)).toEqual([
      ...launchQualificationSlugs,
    ]);
    expect(launchSlugs).toEqual([...launchQualificationSlugs]);
  });

  it('keeps the shipped data-coverage contract on the same list and order', () => {
    expect(contract.qualifications.map((item) => item.slug)).toEqual([
      ...launchQualificationSlugs,
    ]);
    const parsed = validateDataCoverageContract(contract);
    expect(parsed.qualifications).toHaveLength(launchQualificationSlugs.length);
    expect(coverageRequiredLevels.length).toBeGreaterThan(0);
  });

  it('keeps the release gate baseline on the same list and order', () => {
    expect(baseline.qualifications.map((item) => item.slug)).toEqual([
      ...launchQualificationSlugs,
    ]);
    expect(
      baseline.qualifications.every(
        (item) => typeof item.expectedFacts === 'number',
      ),
    ).toBe(true);
  });
});
