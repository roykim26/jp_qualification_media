-- Shared apply body appended to every exported data-sync package.
-- It expects the sync_payload_* temp tables created by the exporter and must
-- run inside an explicit transaction owned by the caller.

-- 前置：目标库必须已有对应资格与来源（迁移 + seed），否则直接失败。
DO $do$
DECLARE missing text;
BEGIN
  SELECT string_agg(DISTINCT p.qualification_id, ', ') INTO missing
    FROM sync_payload_facts p
   WHERE NOT EXISTS (SELECT 1 FROM qualifications q WHERE q.id = p.qualification_id);
  IF missing IS NOT NULL THEN
    RAISE EXCEPTION 'missing qualification(s) on target: % — apply migrations and run db:seed first', missing;
  END IF;

  SELECT string_agg(DISTINCT c.source_id, ', ') INTO missing
    FROM sync_payload_candidate_facts c
   WHERE NOT EXISTS (SELECT 1 FROM sources s WHERE s.id = c.source_id);
  IF missing IS NOT NULL THEN
    RAISE EXCEPTION 'missing source(s) on target: % — apply migrations first', missing;
  END IF;

  SELECT string_agg(DISTINCT s.source_id, ', ') INTO missing
    FROM sync_payload_snapshots s
   WHERE NOT EXISTS (SELECT 1 FROM sources x WHERE x.id = s.source_id);
  IF missing IS NOT NULL THEN
    RAISE EXCEPTION 'missing source(s) referenced by snapshots: %', missing;
  END IF;
END
$do$;

-- 只对目标库不存在的事实建立新增范围；已存在的事实（含生产中较新的复核
-- revision）一律不更新。
CREATE TEMP TABLE sync_new_facts (id text PRIMARY KEY) ON COMMIT DROP;
INSERT INTO sync_new_facts (id)
SELECT p.id
  FROM sync_payload_facts p
 WHERE NOT EXISTS (SELECT 1 FROM facts f WHERE f.id = p.id);

CREATE TEMP TABLE sync_new_revisions (id text PRIMARY KEY) ON COMMIT DROP;
INSERT INTO sync_new_revisions (id)
SELECT p.current_revision_id
  FROM sync_payload_facts p
  JOIN sync_new_facts n ON n.id = p.id
 WHERE p.current_revision_id IS NOT NULL;

CREATE TEMP TABLE sync_new_candidates (id text PRIMARY KEY) ON COMMIT DROP;
INSERT INTO sync_new_candidates (id)
SELECT r.candidate_fact_id
  FROM sync_payload_fact_revisions r
  JOIN sync_new_revisions n ON n.id = r.id;

-- 自然键冲突（同维度不同 id）视为阻断，不静默跳过。
DO $do$
DECLARE conflict text;
BEGIN
  SELECT string_agg(p.id, ', ') INTO conflict
    FROM sync_payload_facts p
   WHERE NOT EXISTS (SELECT 1 FROM facts f WHERE f.id = p.id)
     AND EXISTS (
       SELECT 1
         FROM facts f
        WHERE f.qualification_id = p.qualification_id
          AND f.exam_level_id IS NOT DISTINCT FROM p.exam_level_id
          AND f.delivery_mode IS NOT DISTINCT FROM p.delivery_mode
          AND f.exam_year = p.exam_year
          AND f.fact_key = p.fact_key
     );
  IF conflict IS NOT NULL THEN
    RAISE EXCEPTION 'facts natural-key conflict with different id(s): %', conflict;
  END IF;
END
$do$;

-- 每个表先记录「预期新增行数」与「插入前总数」，插入后比对总数增量。
CREATE TEMP TABLE sync_expect (
  t text PRIMARY KEY,
  expected bigint NOT NULL,
  before_count bigint NOT NULL,
  after_count bigint
) ON COMMIT DROP;
INSERT INTO sync_expect (t, expected, before_count) VALUES
  ('capture_runs',
    (SELECT count(*) FROM sync_payload_capture_runs p
      WHERE NOT EXISTS (SELECT 1 FROM capture_runs x WHERE x.id = p.id)),
    (SELECT count(*) FROM capture_runs)),
  ('snapshots',
    (SELECT count(*) FROM sync_payload_snapshots p
      WHERE NOT EXISTS (SELECT 1 FROM snapshots x WHERE x.id = p.id)
        AND NOT EXISTS (
          SELECT 1 FROM snapshots x
           WHERE x.source_id = p.source_id AND x.content_hash = p.content_hash
        )),
    (SELECT count(*) FROM snapshots)),
  ('candidate_facts',
    (SELECT count(*) FROM sync_payload_candidate_facts p
       JOIN sync_new_candidates n ON n.id = p.id
      WHERE NOT EXISTS (SELECT 1 FROM candidate_facts x WHERE x.id = p.id)),
    (SELECT count(*) FROM candidate_facts)),
  ('fact_revisions',
    (SELECT count(*) FROM sync_payload_fact_revisions p
       JOIN sync_new_revisions n ON n.id = p.id
      WHERE NOT EXISTS (SELECT 1 FROM fact_revisions x WHERE x.id = p.id)),
    (SELECT count(*) FROM fact_revisions)),
  ('facts',
    (SELECT count(*) FROM sync_payload_facts p
       JOIN sync_new_facts n ON n.id = p.id
      WHERE NOT EXISTS (SELECT 1 FROM facts x WHERE x.id = p.id)),
    (SELECT count(*) FROM facts)),
  ('reviews',
    (SELECT count(*) FROM sync_payload_reviews p
       JOIN sync_new_candidates n ON n.id = p.candidate_fact_id
      WHERE NOT EXISTS (SELECT 1 FROM reviews x WHERE x.id = p.id)),
    (SELECT count(*) FROM reviews)),
  ('change_events',
    (SELECT count(*) FROM sync_payload_change_events p
       JOIN sync_new_facts n ON n.id = p.fact_id
      WHERE NOT EXISTS (SELECT 1 FROM change_events x WHERE x.id = p.id)),
    (SELECT count(*) FROM change_events));

-- 按外键顺序插入。
INSERT INTO capture_runs (id, started_at, finished_at, status, request_count, error_type, error_message, collector_version, created_at)
SELECT p.id, p.started_at, p.finished_at, p.status, p.request_count, p.error_type, p.error_message, p.collector_version, p.created_at
  FROM sync_payload_capture_runs p
 WHERE NOT EXISTS (SELECT 1 FROM capture_runs x WHERE x.id = p.id)
ON CONFLICT DO NOTHING;

INSERT INTO snapshots (id, source_id, content_hash, object_key, synthetic, retrieved_at, capture_run_id, original_url, final_url, http_status, retrieved_at_jst, title, etag, last_modified, response_headers, text_version, collector_version)
SELECT p.id, p.source_id, p.content_hash, p.object_key, p.synthetic, p.retrieved_at, p.capture_run_id, p.original_url, p.final_url, p.http_status, p.retrieved_at_jst, p.title, p.etag, p.last_modified, p.response_headers, p.text_version, p.collector_version
  FROM sync_payload_snapshots p
 WHERE NOT EXISTS (SELECT 1 FROM snapshots x WHERE x.id = p.id)
   AND NOT EXISTS (
     SELECT 1 FROM snapshots x
      WHERE x.source_id = p.source_id AND x.content_hash = p.content_hash
   )
ON CONFLICT DO NOTHING;

-- 新候选引用的快照 id 必须真实存在。若目标仅以相同 (source_id, content_hash)
-- 的另一个 id 存在，说明是别名冲突，直接阻断而不是让外键报错。
DO $do$
DECLARE missing text;
BEGIN
  SELECT string_agg(DISTINCT p.source_snapshot_id, ', ') INTO missing
    FROM sync_payload_candidate_facts p
    JOIN sync_new_candidates n ON n.id = p.id
   WHERE NOT EXISTS (
     SELECT 1 FROM snapshots s WHERE s.id = p.source_snapshot_id
   );
  IF missing IS NOT NULL THEN
    RAISE EXCEPTION 'new candidate(s) reference snapshot id(s) missing on target (hash alias?): %', missing;
  END IF;
END
$do$;

INSERT INTO candidate_facts (id, qualification_id, provider_id, exam_level_id, exam_component, delivery_mode, payment_method, exam_session, exam_year, fact_key, value_type, normalized_value, display_value, evidence_text, status, risk_level, source_id, source_snapshot_id, synthetic, created_at)
SELECT p.id, p.qualification_id, p.provider_id, p.exam_level_id, p.exam_component, p.delivery_mode, p.payment_method, p.exam_session, p.exam_year, p.fact_key, p.value_type, p.normalized_value, p.display_value, p.evidence_text, p.status, p.risk_level, p.source_id, p.source_snapshot_id, p.synthetic, p.created_at
  FROM sync_payload_candidate_facts p
  JOIN sync_new_candidates n ON n.id = p.id
 WHERE NOT EXISTS (SELECT 1 FROM candidate_facts x WHERE x.id = p.id)
ON CONFLICT DO NOTHING;

INSERT INTO fact_revisions (id, candidate_fact_id, status, normalized_value, display_value, valid_from, valid_to, verified_at, idempotency_key, verified_by, verification_note)
SELECT p.id, p.candidate_fact_id, p.status, p.normalized_value, p.display_value, p.valid_from, p.valid_to, p.verified_at, p.idempotency_key, p.verified_by, p.verification_note
  FROM sync_payload_fact_revisions p
  JOIN sync_new_revisions n ON n.id = p.id
 WHERE NOT EXISTS (SELECT 1 FROM fact_revisions x WHERE x.id = p.id)
ON CONFLICT DO NOTHING;

INSERT INTO facts (id, qualification_id, provider_id, exam_level_id, exam_component, delivery_mode, payment_method, exam_session, exam_year, fact_key, current_revision_id, status)
SELECT p.id, p.qualification_id, p.provider_id, p.exam_level_id, p.exam_component, p.delivery_mode, p.payment_method, p.exam_session, p.exam_year, p.fact_key, p.current_revision_id, p.status
  FROM sync_payload_facts p
  JOIN sync_new_facts n ON n.id = p.id
 WHERE NOT EXISTS (SELECT 1 FROM facts x WHERE x.id = p.id)
ON CONFLICT DO NOTHING;

INSERT INTO reviews (id, candidate_fact_id, decision, reviewer_id, reason, created_at)
SELECT p.id, p.candidate_fact_id, p.decision, p.reviewer_id, p.reason, p.created_at
  FROM sync_payload_reviews p
  JOIN sync_new_candidates n ON n.id = p.candidate_fact_id
 WHERE NOT EXISTS (SELECT 1 FROM reviews x WHERE x.id = p.id)
ON CONFLICT DO NOTHING;

INSERT INTO change_events (id, fact_id, event_type, previous_revision_id, new_revision_id, affected_pages, created_at, operator_id, reason)
SELECT p.id, p.fact_id, p.event_type, p.previous_revision_id, p.new_revision_id, p.affected_pages, p.created_at, p.operator_id, p.reason
  FROM sync_payload_change_events p
  JOIN sync_new_facts n ON n.id = p.fact_id
 WHERE NOT EXISTS (SELECT 1 FROM change_events x WHERE x.id = p.id)
ON CONFLICT DO NOTHING;

UPDATE sync_expect SET after_count = (SELECT count(*) FROM capture_runs) WHERE t = 'capture_runs';
UPDATE sync_expect SET after_count = (SELECT count(*) FROM snapshots) WHERE t = 'snapshots';
UPDATE sync_expect SET after_count = (SELECT count(*) FROM candidate_facts) WHERE t = 'candidate_facts';
UPDATE sync_expect SET after_count = (SELECT count(*) FROM fact_revisions) WHERE t = 'fact_revisions';
UPDATE sync_expect SET after_count = (SELECT count(*) FROM facts) WHERE t = 'facts';
UPDATE sync_expect SET after_count = (SELECT count(*) FROM reviews) WHERE t = 'reviews';
UPDATE sync_expect SET after_count = (SELECT count(*) FROM change_events) WHERE t = 'change_events';

DO $do$
DECLARE r record;
BEGIN
  FOR r IN SELECT * FROM sync_expect LOOP
    IF r.after_count - r.before_count <> r.expected THEN
      RAISE EXCEPTION 'table % inserted % row(s), expected %',
        r.t, r.after_count - r.before_count, r.expected;
    END IF;
  END LOOP;
END
$do$;

DO $do$
DECLARE bad int;
BEGIN
  SELECT count(*) INTO bad
    FROM sync_payload_snapshots p
   WHERE NOT EXISTS (SELECT 1 FROM snapshots x WHERE x.id = p.id)
     AND NOT EXISTS (
       SELECT 1 FROM snapshots x
        WHERE x.source_id = p.source_id AND x.content_hash = p.content_hash
     );
  IF bad > 0 THEN
    RAISE EXCEPTION '% snapshot(s) still missing after insert', bad;
  END IF;
END
$do$;

DO $do$
DECLARE bad int;
BEGIN
  SELECT count(*) INTO bad
    FROM sync_new_facts nf
    JOIN facts f ON f.id = nf.id
    JOIN fact_revisions fr ON fr.id = f.current_revision_id
    JOIN candidate_facts c ON c.id = fr.candidate_fact_id
    JOIN snapshots s ON s.id = c.source_snapshot_id
   WHERE f.status <> 'approved'
      OR fr.status <> 'approved'
      OR c.status <> 'approved'
      OR c.synthetic
      OR s.synthetic
      OR s.object_key LIKE 'ci://%'
      OR NOT EXISTS (
        SELECT 1 FROM reviews r
         WHERE r.candidate_fact_id = c.id
           AND r.decision = 'approve'
           AND r.created_at IS NOT NULL
      );
  IF bad > 0 THEN
    RAISE EXCEPTION 'provenance assertion failed for % new fact(s)', bad;
  END IF;
END
$do$;

SELECT json_build_object(
  'status', 'ok',
  'targetFactsApproved', (SELECT count(*) FROM facts WHERE status = 'approved'),
  'targetQualifications', (SELECT count(*) FROM qualifications),
  'payload', (SELECT json_build_object(
    'facts', (SELECT count(*) FROM sync_payload_facts),
    'snapshots', (SELECT count(*) FROM sync_payload_snapshots),
    'candidates', (SELECT count(*) FROM sync_payload_candidate_facts),
    'revisions', (SELECT count(*) FROM sync_payload_fact_revisions),
    'reviews', (SELECT count(*) FROM sync_payload_reviews),
    'changeEvents', (SELECT count(*) FROM sync_payload_change_events),
    'captureRuns', (SELECT count(*) FROM sync_payload_capture_runs)
  )),
  'newFacts', (SELECT count(*) FROM sync_new_facts),
  'inserted', (SELECT json_object_agg(t, after_count - before_count) FROM sync_expect),
  'expected', (SELECT json_object_agg(t, expected) FROM sync_expect),
  'factsApprovedAfter', (SELECT count(*) FROM facts WHERE status = 'approved')
) AS report;
