-- D2-A: register the official 賃貸不動産経営管理士 qualification sources.
-- Additive only. The qualification itself is written by the stable seed, which
-- also binds every `source:chintai-kanrishi:*` row to its qualification.
INSERT INTO institutions (id, name_ja, official)
VALUES (
  'institution:chintai-kanrishi-kyogikai',
  '一般社団法人賃貸不動産経営管理士協議会',
  true
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO sources (id, institution_id, canonical_url, allowed_domain, source_type, active)
VALUES
  ('source:chintai-kanrishi:summary', 'institution:chintai-kanrishi-kyogikai', 'https://www.chintaikanrishi.jp/exam/summary/', 'www.chintaikanrishi.jp', 'official_annual_schedule', true),
  ('source:chintai-kanrishi:entry', 'institution:chintai-kanrishi-kyogikai', 'https://www.chintaikanrishi.jp/exam/entry/', 'www.chintaikanrishi.jp', 'official_application', true),
  ('source:chintai-kanrishi:statistics', 'institution:chintai-kanrishi-kyogikai', 'https://www.chintaikanrishi.jp/exam/statistics/', 'www.chintaikanrishi.jp', 'official_result_information', true),
  ('source:chintai-kanrishi:summary-pdf', 'institution:chintai-kanrishi-kyogikai', 'https://www.chintaikanrishi.jp/assets/common/else/examination---summary_2025_1.pdf', 'www.chintaikanrishi.jp', 'official_statistics', true),
  ('source:chintai-kanrishi:exam-info', 'institution:chintai-kanrishi-kyogikai', 'https://www.chintaikanrishi.jp/assets/common/else/exam_info.pdf', 'www.chintaikanrishi.jp', 'official_exam_information', true)
ON CONFLICT (id) DO NOTHING;
