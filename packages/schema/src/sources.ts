import type { Qualification } from './index.js';

/**
 * R3: one machine-readable row per launched qualification, shared by the API
 * and the /about/sources/ ledger so the page and sources.json cannot drift.
 *
 * A null field means "not recorded yet". It is never filled with a guess: the
 * page renders it as 未登録 / 未確認, and a consumer can tell the difference
 * between "no source" and an empty string.
 */
export type PublicSourceRow = {
  qualificationSlug: string;
  qualificationName: string;
  field: Qualification['field'];
  category: Qualification['category'];
  institutionName: string | null;
  officialUrl: string | null;
  /** Latest capture time (`snapshots.retrieved_at`) of an approved fact. */
  referenceDate: string | null;
  /** Latest review approval time (`reviews.created_at`). */
  lastConfirmedAt: string | null;
};
