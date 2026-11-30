-- D3-1: register the official 通関士 qualification sources.
-- Additive only. The qualification itself is written by the stable seed, which
-- also binds every `source:tsukanshi:*` row to its qualification.
INSERT INTO institutions (id, name_ja, official)
VALUES (
  'institution:customs',
  '税関',
  true
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO sources (id, institution_id, canonical_url, allowed_domain, source_type, active)
VALUES
  ('source:tsukanshi:exam', 'institution:customs', 'https://www.customs.go.jp/tsukanshi/60_shiken.htm', 'www.customs.go.jp', 'official_exam_information', true),
  ('source:tsukanshi:guide-pdf', 'institution:customs', 'https://www.customs.go.jp/tsukanshi/60_shiken/60_annai.pdf', 'www.customs.go.jp', 'official_exam_outline', true),
  ('source:tsukanshi:statistics', 'institution:customs', 'https://www.customs.go.jp/tsukanshi/60_shiken/60shiken_kekka.pdf', 'www.customs.go.jp', 'official_result_information', true)
ON CONFLICT (id) DO NOTHING;
