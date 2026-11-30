-- D2-C: register the official ビジネス実務法務検定 qualification sources.
-- Additive only. The qualification itself is written by the stable seed, which
-- also binds every `source:business-law-kentei:*` row to its qualification.
INSERT INTO institutions (id, name_ja, official)
VALUES (
  'institution:tokyo-cci',
  '東京商工会議所',
  true
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO sources (id, institution_id, canonical_url, allowed_domain, source_type, active)
VALUES
  ('source:business-law-kentei:exam', 'institution:tokyo-cci', 'https://kentei.tokyo-cci.or.jp/houmu/exam-info/', 'kentei.tokyo-cci.or.jp', 'official_exam_information', true),
  ('source:business-law-kentei:grade1-pdf', 'institution:tokyo-cci', 'https://kentei.tokyo-cci.or.jp/houmu/pdf/houmu-1Q.pdf', 'kentei.tokyo-cci.or.jp', 'official_exam_information', true),
  ('source:business-law-kentei:guide-pdf', 'institution:tokyo-cci', 'https://kentei.tokyo-cci.or.jp/houmu/pdf/houmu-gaiyou.pdf', 'kentei.tokyo-cci.or.jp', 'official_exam_information', true),
  ('source:business-law-kentei:statistics', 'institution:tokyo-cci', 'https://kentei.tokyo-cci.or.jp/houmu/about/data.html', 'kentei.tokyo-cci.or.jp', 'official_statistics', true)
ON CONFLICT (id) DO NOTHING;
