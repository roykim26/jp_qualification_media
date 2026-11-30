-- D3-2: register the official 情報処理安全確保支援士（IPA SC）sources.
-- Additive only. The qualification itself is written by the stable seed, which
-- also binds every `source:information-security-specialist:*` row to it.
INSERT INTO institutions (id, name_ja, official)
VALUES (
  'institution:ipa',
  '独立行政法人情報処理推進機構',
  true
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO sources (id, institution_id, canonical_url, allowed_domain, source_type, active)
VALUES
  ('source:information-security-specialist:exam', 'institution:ipa', 'https://www.ipa.go.jp/shiken/kubun/sc.html', 'www.ipa.go.jp', 'official_exam_information', true),
  ('source:information-security-specialist:schedule', 'institution:ipa', 'https://www.ipa.go.jp/shiken/2026/ap_koudo_sc_kikan.html', 'www.ipa.go.jp', 'official_annual_schedule', true),
  ('source:information-security-specialist:application', 'institution:ipa', 'https://www.ipa.go.jp/shiken/mousikomi/moushikomi.html', 'www.ipa.go.jp', 'official_cbt_application', true),
  ('source:information-security-specialist:fee', 'institution:ipa', 'https://www.ipa.go.jp/shiken/mousikomi/schedule.html', 'www.ipa.go.jp', 'official_exam_calendar', true),
  ('source:information-security-specialist:outline-pdf', 'institution:ipa', 'https://www.ipa.go.jp/shiken/syllabus/rcu1hd00000141gq-att/youkou_ver5_6.pdf', 'www.ipa.go.jp', 'official_exam_outline_pdf', true),
  ('source:information-security-specialist:eligibility', 'institution:ipa', 'https://cbt-s.com/examinee/ap_koudo_sc_r8cbt-faq/detail/9114.html', 'cbt-s.com', 'official_cbt_operator', true),
  ('source:information-security-specialist:statistics', 'institution:ipa', 'https://www.ipa.go.jp/news/2025/shiken_20251225.html', 'www.ipa.go.jp', 'official_statistics', true)
ON CONFLICT (id) DO NOTHING;
