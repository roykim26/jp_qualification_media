"""Explicit localhost-only ingest for the captured 日本FP協会 statistics page."""

from __future__ import annotations

import hashlib
import json
import os
from pathlib import Path
from urllib.parse import urlsplit

import psycopg

from collector.fp_statistics import extract_candidates, snapshot_from_html


QUALIFICATION_ID = "qualification:fp"
SNAPSHOT_ROOT = Path("var/official-snapshots/fp").resolve()
SOURCE_ID = "source:fp:jafp-syutoku"
REPORT = "statistics-capture-report.json"
COLLECTOR_VERSION = "collector.capture_fp_statistics"


def capture_record(source_id: str, snapshot_path: Path) -> dict[str, object]:
    report = json.loads((SNAPSHOT_ROOT / REPORT).read_text(encoding="utf-8"))
    record = next(
        (item for item in report.get("results", []) if item.get("source_id") == source_id),
        None,
    )
    if not record or record.get("status") != "ok" or record.get("status_code") != 200:
        raise ValueError(f"capture report has no successful record for {source_id}")
    if Path(str(record.get("snapshot_path", ""))).resolve() != snapshot_path:
        raise ValueError("capture report snapshot path does not match ingest path")
    if not isinstance(record.get("content_hash"), str) or not isinstance(record.get("captured_at"), str):
        raise ValueError("capture report lacks hash or timestamp")
    if hashlib.sha256(snapshot_path.read_bytes()).hexdigest() != record["content_hash"]:
        raise ValueError("raw snapshot hash does not match capture report")
    return record


def approved_value_keys(cursor) -> set[tuple[str, ...]]:
    cursor.execute(
        """SELECT fact_key, provider_id, exam_level_id, exam_component, delivery_mode,
                  exam_year, exam_session, normalized_value::text, display_value
        FROM candidate_facts
        WHERE qualification_id=%s AND status='approved' AND synthetic=false""",
        (QUALIFICATION_ID,),
    )
    return {
        (
            row[0], row[1], row[2], row[3], row[4], str(row[5]), str(row[6]),
            json.dumps(json.loads(row[7]), sort_keys=True, ensure_ascii=False), row[8],
        )
        for row in cursor.fetchall()
    }


def candidate_id(
    snapshot_hash: str,
    provider_id: str,
    exam_level_id: str,
    exam_component: str,
    delivery_mode: str,
    exam_year: int,
    exam_session: str,
    fact_key: str,
    digest: str,
) -> str:
    return (
        f"candidate:fp:stats:{snapshot_hash}:{provider_id}:{exam_level_id}"
        f":{exam_component}:{delivery_mode}:{exam_year}:{exam_session}:{fact_key}:{digest}"
    )


def ingest_snapshot(
    database_url: str, snapshot_path: str | Path | None = None
) -> dict[str, int | str]:
    if os.getenv("NODE_ENV", "development") == "production":
        raise RuntimeError("FP statistics ingest refuses NODE_ENV=production")
    if os.getenv("FP_LOCAL_WRITE") != "1":
        raise RuntimeError("set FP_LOCAL_WRITE=1 to authorize local review-queue writes")
    if urlsplit(database_url).hostname not in {"localhost", "127.0.0.1"}:
        raise RuntimeError("FP statistics ingest only permits localhost databases")
    if snapshot_path is None:
        report = json.loads((SNAPSHOT_ROOT / REPORT).read_text(encoding="utf-8"))
        record = next(
            (item for item in report.get("results", []) if item.get("source_id") == SOURCE_ID),
            None,
        )
        if not record:
            raise ValueError(f"capture report has no record for {SOURCE_ID}")
        snapshot_path = record["snapshot_path"]
    path = Path(snapshot_path).resolve()
    if SNAPSHOT_ROOT not in path.parents or path.suffix.lower() != ".html":
        raise ValueError("snapshot must be HTML below var/official-snapshots/fp")
    record = capture_record(SOURCE_ID, path)
    # read_text() normalises CRLF and would break the raw-byte hash check.
    snapshot = snapshot_from_html(path.read_bytes().decode("utf-8"), synthetic=False)
    if snapshot.content_hash != record["content_hash"]:
        raise ValueError("adapter snapshot hash does not match capture report")
    candidates, issues = extract_candidates(snapshot)
    if issues:
        raise ValueError("snapshot parse failed: " + "; ".join(issue.code for issue in issues))

    snapshot_id = f"snapshot:fp:{snapshot.content_hash}"
    captured_at = str(record["captured_at"])
    capture_run_id = f"capture-run:fp:{snapshot.content_hash}"
    inserted = 0
    with psycopg.connect(database_url, connect_timeout=5) as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                """INSERT INTO capture_runs
                (id,started_at,finished_at,status,request_count,collector_version)
                VALUES (%s,%s,%s,'succeeded',%s,%s) ON CONFLICT (id) DO NOTHING""",
                (capture_run_id, captured_at, captured_at, int(record.get("attempts", 1)), COLLECTOR_VERSION),
            )
            cursor.execute(
                """INSERT INTO snapshots
                (id,source_id,content_hash,object_key,synthetic,retrieved_at,capture_run_id,original_url,final_url,http_status,retrieved_at_jst,collector_version)
                VALUES (%s,%s,%s,%s,false,%s,%s,%s,%s,%s,%s,%s)
                ON CONFLICT (source_id,content_hash) DO UPDATE SET
                  object_key=EXCLUDED.object_key,synthetic=EXCLUDED.synthetic,retrieved_at=EXCLUDED.retrieved_at,
                  capture_run_id=EXCLUDED.capture_run_id,original_url=EXCLUDED.original_url,final_url=EXCLUDED.final_url,
                  http_status=EXCLUDED.http_status,retrieved_at_jst=EXCLUDED.retrieved_at_jst,collector_version=EXCLUDED.collector_version
                RETURNING id""",
                (snapshot_id, SOURCE_ID, snapshot.content_hash, str(path), captured_at, capture_run_id,
                 record["url"], record["url"], record["status_code"], captured_at, COLLECTOR_VERSION),
            )
            snapshot_id = cursor.fetchone()[0]
            cursor.execute(
                """INSERT INTO source_checks
                (id,source_id,capture_run_id,snapshot_id,checked_at,status,http_status,message)
                VALUES (%s,%s,%s,%s,%s,'changed',%s,'Captured official statistics; candidate staging is pending review.')
                ON CONFLICT (id) DO NOTHING""",
                (f"source-check:fp:stats:{snapshot.content_hash}", SOURCE_ID, capture_run_id,
                 snapshot_id, captured_at, record["status_code"]),
            )
            approved = approved_value_keys(cursor)
            skipped = 0
            for c in candidates:
                key = (
                    c.fact_key, c.provider_id, c.exam_level_id, c.exam_component,
                    c.delivery_mode, str(c.exam_year), c.exam_session,
                    json.dumps(c.normalized_value, sort_keys=True, ensure_ascii=False),
                    c.display_value,
                )
                if key in approved:
                    skipped += 1
                    continue
                payload = json.dumps(
                    [c.fact_key, c.value_type, c.normalized_value, c.display_value, c.evidence_text],
                    ensure_ascii=False,
                )
                digest = hashlib.sha256(payload.encode()).hexdigest()[:12]
                row_id = candidate_id(
                    snapshot.content_hash, c.provider_id, c.exam_level_id, c.exam_component,
                    c.delivery_mode, c.exam_year, c.exam_session, c.fact_key, digest,
                )
                cursor.execute(
                    """INSERT INTO candidate_facts
                    (id,qualification_id,provider_id,exam_level_id,exam_component,delivery_mode,exam_session,exam_year,fact_key,value_type,normalized_value,display_value,evidence_text,status,risk_level,source_id,source_snapshot_id,synthetic)
                    VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s::jsonb,%s,%s,'pending_review',%s,%s,%s,false)
                    ON CONFLICT (id) DO UPDATE SET normalized_value=EXCLUDED.normalized_value,
                      display_value=EXCLUDED.display_value, evidence_text=EXCLUDED.evidence_text,
                      value_type=EXCLUDED.value_type
                    WHERE candidate_facts.status='pending_review'""",
                    (row_id, QUALIFICATION_ID, c.provider_id, c.exam_level_id, c.exam_component,
                     c.delivery_mode, c.exam_session, c.exam_year, c.fact_key, c.value_type,
                     json.dumps(c.normalized_value, ensure_ascii=False), c.display_value, c.evidence_text,
                     c.risk_level, SOURCE_ID, snapshot_id),
                )
                inserted += cursor.rowcount
    return {"source_id": SOURCE_ID, "candidates": inserted, "skipped_approved": skipped, "approval": "not_run"}


if __name__ == "__main__":
    database_url = os.getenv("DATABASE_URL")
    if not database_url:
        raise SystemExit("DATABASE_URL is required")
    print(json.dumps(ingest_snapshot(database_url), ensure_ascii=False, indent=2))
