-- D3-4: register the official 第一種衛生管理者（JASH）sources.
-- Additive only. The qualification itself is written by the stable seed, which
-- also binds every `source:health-supervisor-first:*` row to it.
INSERT INTO institutions (id, name_ja, official)
VALUES (
  'institution:jash',
  '公益財団法人安全衛生技術試験協会',
  true
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO sources (id, institution_id, canonical_url, allowed_domain, source_type, active)
VALUES
  ('source:health-supervisor-first:intro', 'institution:jash', 'https://www.exam.or.jp/introduction/h_shokai502/', 'www.exam.or.jp', 'official_exam_information', true),
  ('source:health-supervisor-first:fee', 'institution:jash', 'https://www.exam.or.jp/h_tesuryo/', 'www.exam.or.jp', 'official_exam_fee', true),
  ('source:health-supervisor-first:schedule', 'institution:jash', 'https://www.exam.or.jp/schedule/h_nittei502/', 'www.exam.or.jp', 'official_exam_calendar', true)
ON CONFLICT (id) DO NOTHING;
