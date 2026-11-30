-- D2-C: register the official 秘書検定 qualification sources.
-- Additive only. The qualification itself is written by the stable seed, which
-- also binds every `source:hisho-kentei:*` row to its qualification.
INSERT INTO institutions (id, name_ja, official)
VALUES (
  'institution:jitsumu-gino-kentei',
  '一般財団法人実務技能検定協会',
  true
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO sources (id, institution_id, canonical_url, allowed_domain, source_type, active)
VALUES
  ('source:hisho-kentei:guide', 'institution:jitsumu-gino-kentei', 'https://jitsumu-ginou-kentei.jp/HS/guide', 'jitsumu-ginou-kentei.jp', 'official_exam_information', true),
  ('source:hisho-kentei:statistics', 'institution:jitsumu-gino-kentei', 'https://jitsumu-ginou-kentei.jp/HS/totalize/3050', 'jitsumu-ginou-kentei.jp', 'official_statistics', true)
ON CONFLICT (id) DO NOTHING;
