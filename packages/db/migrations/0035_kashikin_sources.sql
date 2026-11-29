-- D1 pilot: register the official 貸金業務取扱主任者 qualification sources.
-- Additive only. The qualification itself is written by the stable seed, which
-- also binds every `source:kashikin-shuninsha:*` row to its qualification.
INSERT INTO institutions (id, name_ja, official)
VALUES ('institution:j-fsa', '日本貸金業協会', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO sources (id, institution_id, canonical_url, allowed_domain, source_type, active)
VALUES
  ('source:kashikin-shuninsha:home', 'institution:j-fsa', 'https://www.j-fsa.or.jp/chief/qualifying_exam/', 'www.j-fsa.or.jp', 'official_exam_information', true),
  ('source:kashikin-shuninsha:enforcement', 'institution:j-fsa', 'https://www.j-fsa.or.jp/chief/qualifying_exam/enforcement.php', 'www.j-fsa.or.jp', 'official_exam_information', true),
  ('source:kashikin-shuninsha:schedule', 'institution:j-fsa', 'https://www.j-fsa.or.jp/chief/qualifying_exam/exam/', 'www.j-fsa.or.jp', 'official_annual_schedule', true),
  ('source:kashikin-shuninsha:guide', 'institution:j-fsa', 'https://www.j-fsa.or.jp/chief/qualifying_exam/imp_guidance.php', 'www.j-fsa.or.jp', 'official_exam_guide', true),
  ('source:kashikin-shuninsha:application', 'institution:j-fsa', 'https://www.j-fsa.or.jp/chief/qualifying_exam/app/', 'www.j-fsa.or.jp', 'official_application', true),
  ('source:kashikin-shuninsha:result', 'institution:j-fsa', 'https://www.j-fsa.or.jp/chief/qualifying_exam/result.php', 'www.j-fsa.or.jp', 'official_result_information', true),
  ('source:kashikin-shuninsha:faq', 'institution:j-fsa', 'https://www.j-fsa.or.jp/chief/faq/qualifying_exam.php', 'www.j-fsa.or.jp', 'official_faq', true),
  ('source:kashikin-shuninsha:item-range', 'institution:j-fsa', 'https://www.j-fsa.or.jp/chief/qualifying_exam/item_range/', 'www.j-fsa.or.jp', 'official_exam_outline', true),
  ('source:kashikin-shuninsha:topics-21', 'institution:j-fsa', 'https://www.j-fsa.or.jp/chief/topics/20261116_2.php', 'www.j-fsa.or.jp', 'official_result_information', true),
  ('source:kashikin-shuninsha:result-20', 'institution:j-fsa', 'https://www.j-fsa.or.jp/chief/qualifying_exam/exam_result/20th/announce1.php', 'www.j-fsa.or.jp', 'official_statistics', true),
  ('source:kashikin-shuninsha:result-19', 'institution:j-fsa', 'https://www.j-fsa.or.jp/chief/qualifying_exam/exam_result/19th/announce1.php', 'www.j-fsa.or.jp', 'official_statistics', true),
  ('source:kashikin-shuninsha:result-3', 'institution:j-fsa', 'https://www.j-fsa.or.jp/chief/qualifying_exam/exam_result/3rd/announce1.php', 'www.j-fsa.or.jp', 'official_statistics', true),
  ('source:kashikin-shuninsha:result-2', 'institution:j-fsa', 'https://www.j-fsa.or.jp/chief/qualifying_exam/exam_result/2nd/announce1.php', 'www.j-fsa.or.jp', 'official_statistics', true),
  ('source:kashikin-shuninsha:result-1', 'institution:j-fsa', 'https://www.j-fsa.or.jp/chief/qualifying_exam/exam_result/1st/announce1.php', 'www.j-fsa.or.jp', 'official_statistics', true)
ON CONFLICT (id) DO NOTHING;
