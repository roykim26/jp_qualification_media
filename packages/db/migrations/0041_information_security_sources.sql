-- D2-B: register the official 情報セキュリティマネジメント qualification sources.
-- Additive only. The qualification itself is written by the stable seed, which
-- also binds every `source:information-security-management:*` row to its
-- qualification.
INSERT INTO institutions (id, name_ja, official)
VALUES (
  'institution:ipa',
  '独立行政法人情報処理推進機構',
  true
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO sources (id, institution_id, canonical_url, allowed_domain, source_type, active)
VALUES
  ('source:information-security-management:exam', 'institution:ipa', 'https://www.ipa.go.jp/shiken/kubun/sg.html', 'www.ipa.go.jp', 'official_exam_information', true),
  ('source:information-security-management:criteria', 'institution:ipa', 'https://www.ipa.go.jp/shiken/kubun/sg/outline.html', 'www.ipa.go.jp', 'official_exam_information', true),
  ('source:information-security-management:schedule', 'institution:ipa', 'https://www.ipa.go.jp/shiken/mousikomi/cbt_sg_fe.html', 'www.ipa.go.jp', 'official_annual_schedule', true),
  ('source:information-security-management:fee', 'institution:ipa', 'https://www.ipa.go.jp/shiken/kubun/sg/about.html', 'www.ipa.go.jp', 'official_exam_information', true),
  ('source:information-security-management:cbt', 'institution:ipa', 'https://cbt-s.com/examinee/examination/sg', 'cbt-s.com', 'official_cbt_exam_information', true),
  ('source:information-security-management:statistics', 'institution:ipa', 'https://www.ipa.go.jp/shiken/reports/ps6vr7000001lzik-att/202610_sg_toukei.pdf', 'www.ipa.go.jp', 'official_statistics', true)
ON CONFLICT (id) DO NOTHING;
