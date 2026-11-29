-- D2-A follow-up: the official 実施要領 PDF is the source for the written exam method.
INSERT INTO sources (id, institution_id, canonical_url, allowed_domain, source_type, active)
VALUES (
  'source:chintai-kanrishi:exam-info',
  'institution:chintai-kanrishi-kyogikai',
  'https://www.chintaikanrishi.jp/assets/common/else/exam_info.pdf',
  'www.chintaikanrishi.jp',
  'official_exam_information',
  true
)
ON CONFLICT (id) DO NOTHING;
