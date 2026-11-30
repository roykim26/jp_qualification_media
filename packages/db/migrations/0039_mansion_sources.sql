-- D2-A-3: register the official マンション管理士 qualification sources.
-- Additive only. The qualification itself is written by the stable seed, which
-- also binds every `source:mansion-kanrishi:*` row to its qualification.
INSERT INTO institutions (id, name_ja, official)
VALUES (
  'institution:mansion-kanri-center',
  '公益財団法人マンション管理センター',
  true
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO sources (id, institution_id, canonical_url, allowed_domain, source_type, active)
VALUES
  ('source:mansion-kanrishi:exam', 'institution:mansion-kanri-center', 'https://www.mankan.org/', 'www.mankan.org', 'official_exam_information', true),
  ('source:mansion-kanrishi:r08-guide', 'institution:mansion-kanri-center', 'https://www.mankan.org/pdf/2026_webannai.pdf', 'www.mankan.org', 'official_exam_information', true),
  ('source:mansion-kanrishi:r08-applications', 'institution:mansion-kanri-center', 'https://www.mankan.org/pdf/R8_moushikomijokyo.pdf', 'www.mankan.org', 'official_statistics', true),
  ('source:mansion-kanrishi:r07-results', 'institution:mansion-kanri-center', 'https://www.mankan.org/pdf/R7_goukakusyagaiyo.pdf', 'www.mankan.org', 'official_result_information', true),
  ('source:mansion-kanrishi:kanpo', 'institution:mansion-kanri-center', 'https://www.mankan.org/pdf/kanpo.pdf', 'www.mankan.org', 'official_exam_information', true)
ON CONFLICT (id) DO NOTHING;
