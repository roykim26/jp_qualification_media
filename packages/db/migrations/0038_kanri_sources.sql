-- D2-A-2: register the official 管理業務主任者 qualification sources.
-- Additive only. The qualification itself is written by the stable seed, which
-- also binds every `source:kanri-gyomu-shuninsha:*` row to its qualification.
INSERT INTO institutions (id, name_ja, official)
VALUES (
  'institution:mansion-kanri-gyogyo-kyokai',
  '一般社団法人マンション管理業協会',
  true
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO sources (id, institution_id, canonical_url, allowed_domain, source_type, active)
VALUES
  ('source:kanri-gyomu-shuninsha:detail', 'institution:mansion-kanri-gyogyo-kyokai', 'https://www.kanrikyo.or.jp/kanri/shiken_r08/shiken_detail_20260605.html', 'www.kanrikyo.or.jp', 'official_application', true),
  ('source:kanri-gyomu-shuninsha:r08-outline', 'institution:mansion-kanri-gyogyo-kyokai', 'https://www.kanrikyo.or.jp/kanri/shiken_r08/pdf/gaiyou.pdf', 'www.kanrikyo.or.jp', 'official_exam_information', true),
  ('source:kanri-gyomu-shuninsha:r08-application-guide', 'institution:mansion-kanri-gyogyo-kyokai', 'https://www.kanrikyo.or.jp/kanri/shiken_r08/pdf/annai.pdf', 'www.kanrikyo.or.jp', 'official_exam_information', true),
  ('source:kanri-gyomu-shuninsha:r08-applications', 'institution:mansion-kanri-gyogyo-kyokai', 'https://www.kanrikyo.or.jp/kanri/shiken_r08/pdf/moushikomikekka.pdf', 'www.kanrikyo.or.jp', 'official_statistics', true),
  ('source:kanri-gyomu-shuninsha:r07-results', 'institution:mansion-kanri-gyogyo-kyokai', 'https://www.kanrikyo.or.jp/kanri/shiken_r07/pdf/goukakugaiyou.pdf', 'www.kanrikyo.or.jp', 'official_result_information', true)
ON CONFLICT (id) DO NOTHING;
