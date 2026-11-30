-- D2-A-4: register the official 介護福祉士 qualification sources.
-- Additive only. The qualification itself is written by the stable seed, which
-- also binds every `source:kaigo-fukushishi:*` row to its qualification.
INSERT INTO institutions (id, name_ja, official)
VALUES (
  'institution-shakai-fukushi-shiken-center',
  '公益財団法人社会福祉振興・試験センター',
  true
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO sources (id, institution_id, canonical_url, allowed_domain, source_type, active)
VALUES
  ('source:kaigo-fukushishi:exam', 'institution-shakai-fukushi-shiken-center', 'https://www.sssc.or.jp/kaigo/tetsuzuki.html', 'www.sssc.or.jp', 'official_exam_information', true),
  ('source:kaigo-fukushishi:criteria', 'institution-shakai-fukushi-shiken-center', 'https://www.sssc.or.jp/kaigo/kijun/kijun_02.html', 'www.sssc.or.jp', 'official_exam_information', true),
  ('source:kaigo-fukushishi:part', 'institution-shakai-fukushi-shiken-center', 'https://www.sssc.or.jp/kaigo/info/info_part.html', 'www.sssc.or.jp', 'official_exam_information', true),
  ('source:kaigo-fukushishi:r07-results', 'institution-shakai-fukushi-shiken-center', 'https://www.sssc.or.jp/kaigo/past_exam/pdf/no38/k_happyou.pdf', 'www.sssc.or.jp', 'official_result_information', true),
  ('source:kaigo-fukushishi:r07-criteria', 'institution-shakai-fukushi-shiken-center', 'https://www.sssc.or.jp/kaigo/past_exam/pdf/no38/k_kijun_seitou.pdf', 'www.sssc.or.jp', 'official_result_information', true)
ON CONFLICT (id) DO NOTHING;
