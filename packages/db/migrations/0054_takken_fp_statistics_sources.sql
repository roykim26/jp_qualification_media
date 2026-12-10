-- P1-3: register the official statistics sources for 宅建 and FP.
-- Additive only.  `packages/db/src/seed.ts` binds every source id to its
-- qualification through the `source:<slug>:` prefix.
INSERT INTO sources (id, institution_id, canonical_url, allowed_domain, source_type, active)
VALUES
  ('source:takken:retio-results', 'institution:retio', 'https://www.retio.or.jp/wp-content/uploads/2026/12/2026_10years_result.pdf', 'www.retio.or.jp', 'official_result_information', true),
  ('source:fp:jafp-syutoku', 'institution:jafp', 'https://www.jafp.or.jp/exam/syutoku/', 'www.jafp.or.jp', 'official_statistics', true)
ON CONFLICT (id) DO NOTHING;
