-- D3-5: register the official 危険物取扱者（乙種第4類）sources.
-- Additive only. The qualification itself is written by the stable seed, which
-- also binds every `source:kikenbutsu-otsu-4:*` row to it.
INSERT INTO institutions (id, name_ja, official)
VALUES (
  'institution:jssc',
  '一般財団法人消防試験研究センター',
  true
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO sources (id, institution_id, canonical_url, allowed_domain, source_type, active)
VALUES
  ('source:kikenbutsu-otsu-4:overview', 'institution:jssc', 'https://www.shoubo-shiken.or.jp/kikenbutsu/', 'www.shoubo-shiken.or.jp', 'official_exam_information', true),
  ('source:kikenbutsu-otsu-4:method', 'institution:jssc', 'https://www.shoubo-shiken.or.jp/kikenbutsu/annai/way.html', 'www.shoubo-shiken.or.jp', 'official_exam_method', true),
  ('source:kikenbutsu-otsu-4:subject', 'institution:jssc', 'https://www.shoubo-shiken.or.jp/kikenbutsu/annai/subject.html', 'www.shoubo-shiken.or.jp', 'official_exam_subjects', true)
ON CONFLICT (id) DO NOTHING;
