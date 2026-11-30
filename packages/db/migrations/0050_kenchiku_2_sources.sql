-- D3-7: register the official 2級建築施工管理技士 sources.
-- Additive only. The qualification itself is written by the stable seed, which
-- also binds every `source:kenchiku-2:*` row to it.
INSERT INTO institutions (id, name_ja, official)
VALUES (
  'institution:fcip',
  '一般財団法人建設業振興基金',
  true
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO sources (id, institution_id, canonical_url, allowed_domain, source_type, active)
VALUES
  ('source:kenchiku-2:overview', 'institution:fcip', 'https://www.fcip-shiken.jp/ken2/', 'www.fcip-shiken.jp', 'official_exam_information', true),
  ('source:kenchiku-2:first-guide', 'institution:fcip', 'https://www.fcip-shiken.jp/pdf/r08_2K_1jik_tebiki.pdf', 'www.fcip-shiken.jp', 'official_exam_guide', true),
  ('source:kenchiku-2:second-guide', 'institution:fcip', 'https://www.fcip-shiken.jp/pdf/r08_2K_2ji_tebiki.pdf', 'www.fcip-shiken.jp', 'official_exam_guide', true),
  ('source:kenchiku-2:questions', 'institution:fcip', 'https://www.fcip-shiken.jp/pdf/r08_2kg_mondai.pdf', 'www.fcip-shiken.jp', 'official_exam_questions', true),
  ('source:kenchiku-2:second-questions', 'institution:fcip', 'https://www.fcip-shiken.jp/pdf/r08_2kj_mondai.pdf', 'www.fcip-shiken.jp', 'official_exam_questions', true),
  ('source:kenchiku-2:new-guide', 'institution:fcip', 'https://www.fcip-shiken.jp/pdf/new-qualification-apply-2nd.pdf', 'www.fcip-shiken.jp', 'official_eligibility_guide', true)
ON CONFLICT (id) DO NOTHING;
