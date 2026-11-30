-- D3-3: register the official 第二種電気工事士（ECEE）sources.
-- Additive only. The qualification itself is written by the stable seed, which
-- also binds every `source:electrician-second:*` row to it.
INSERT INTO institutions (id, name_ja, official)
VALUES (
  'institution:ecee',
  '一般財団法人電気技術者試験センター',
  true
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO sources (id, institution_id, canonical_url, allowed_domain, source_type, active)
VALUES
  ('source:electrician-second:exam', 'institution:ecee', 'https://www.shiken.or.jp/construction/second/', 'www.shiken.or.jp', 'official_exam_information', true),
  ('source:electrician-second:department', 'institution:ecee', 'https://www.shiken.or.jp/construction/second/department/', 'www.shiken.or.jp', 'official_exam_outline', true),
  ('source:electrician-second:guide-pdf', 'institution:ecee', 'https://www.shiken.or.jp/construction/upload/r8kmousikomiannai2.pdf', 'www.shiken.or.jp', 'official_exam_outline_pdf', true)
ON CONFLICT (id) DO NOTHING;
