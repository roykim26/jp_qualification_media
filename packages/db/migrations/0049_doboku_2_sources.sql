-- D3-6: register the official 2級土木施工管理技士 sources.
-- Additive only. The qualification itself is written by the stable seed, which
-- also binds every `source:doboku-2:*` row to it.
INSERT INTO institutions (id, name_ja, official)
VALUES
  ('institution:jctc', '一般財団法人全国建設研修センター', true),
  ('institution:mlit', '国土交通省', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO sources (id, institution_id, canonical_url, allowed_domain, source_type, active)
VALUES
  ('source:doboku-2:overview', 'institution:jctc', 'https://www.jctc.jp/exam/doboku-2/', 'www.jctc.jp', 'official_exam_information', true),
  ('source:doboku-2:first-guide', 'institution:jctc', 'https://www.jctc.jp/kentei/themes/tebiki_2d01_08.pdf', 'www.jctc.jp', 'official_exam_guide', true),
  ('source:doboku-2:second-guide', 'institution:jctc', 'https://www.jctc.jp/kentei/themes/tebiki_2d04_08_new.pdf', 'www.jctc.jp', 'official_exam_guide', true),
  ('source:doboku-2:questions', 'institution:jctc', 'https://www.jctc.jp/wjctcp/wp-content/uploads/2026/10/20261026d_mondaia1.pdf', 'www.jctc.jp', 'official_exam_questions', true),
  ('source:doboku-2:standard', 'institution:mlit', 'https://www.mlit.go.jp/tochi_fudousan_kensetsugyo/const/content/002046710.pdf', 'www.mlit.go.jp', 'official_pass_standard', true)
ON CONFLICT (id) DO NOTHING;
