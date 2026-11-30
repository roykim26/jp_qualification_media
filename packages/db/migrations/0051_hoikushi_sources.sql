-- D3-8: register the official 保育士試験 sources.
-- Additive only. The qualification itself is written by the stable seed, which
-- also binds every `source:hoikushi:*` row to it.
INSERT INTO institutions (id, name_ja, official)
VALUES (
  'institution:hoyokyo',
  '一般社団法人全国保育士養成協議会',
  true
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO sources (id, institution_id, canonical_url, allowed_domain, source_type, active)
VALUES
  ('source:hoikushi:overview', 'institution:hoyokyo', 'https://hoyokyo.or.jp/exam/?code=052154', 'hoyokyo.or.jp', 'official_exam_information', true),
  ('source:hoikushi:schedule', 'institution:hoyokyo', 'https://hoyokyo.or.jp/exam/schedule02.html', 'hoyokyo.or.jp', 'official_exam_schedule', true),
  ('source:hoikushi:fee', 'institution:hoyokyo', 'https://hoyokyo.or.jp/exam/Howto-payment.html', 'hoyokyo.or.jp', 'official_exam_fee', true),
  ('source:hoikushi:result', 'institution:hoyokyo', 'https://hoyokyo.or.jp/exam/result02.html', 'hoyokyo.or.jp', 'official_exam_result', true),
  ('source:hoikushi:eligible', 'institution:hoyokyo', 'https://hoyokyo.or.jp/exam/qualify/detail.html', 'hoyokyo.or.jp', 'official_eligibility', true),
  ('source:hoikushi:venue', 'institution:hoyokyo', 'https://hoyokyo.or.jp/exam/guidance/venue.html', 'hoyokyo.or.jp', 'official_exam_venue', true),
  ('source:hoikushi:written-guide', 'institution:hoyokyo', 'https://hoyokyo.or.jp/exam/guidance/writtenexam2.html', 'hoyokyo.or.jp', 'official_exam_guide', true)
ON CONFLICT (id) DO NOTHING;
