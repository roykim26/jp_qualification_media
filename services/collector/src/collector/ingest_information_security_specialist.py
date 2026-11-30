"""Explicit local ingest for 情報処理安全確保支援士 official snapshots.

Writes only non-production, pending-review candidates. Approval is performed
separately by the local admin review service.
"""

from __future__ import annotations

import json
import os
from hashlib import sha256
from pathlib import Path
from urllib.parse import urlsplit

import psycopg

from collector.information_security_specialist import (
    CURRENT_EXAM_YEAR,
    extract_candidates,
    snapshot_from_bytes,
)


QUALIFICATION_ID = "qualification:information-security-specialist"
SNAPSHOT_ROOT = Path("var/official-snapshots/information-security-specialist").resolve()
COLLECTOR_VERSION = "collector.capture_information_security_specialist"


def capture_record(source_id: str, snapshot_path: Path) -> dict[str, object]:
    report = json.loads(
        (SNAPSHOT_ROOT / "capture-report.json").read_text(encoding="utf-8")
    )
    record = next(
        (
            item
            for item in report.get("results", [])
            if item.get("source_id") == source_id
        ),
        None,
    )
    if not record or record.get("status") != "ok" or record.get("status_code") != 200:
        raise ValueError(f"capture report has no successful record for {source_id}")
    if Path(str(record.get("snapshot_path", ""))).resolve() != snapshot_path:
        raise ValueError("capture report snapshot path does not match ingest path")
    if not isinstance(record.get("content_hash"), str) or not isinstance(
        record.get("captured_at"), str
    ):
        raise ValueError("capture report lacks hash or timestamp")
    if sha256(snapshot_path.read_bytes()).hexdigest() != record["content_hash"]:
        raise ValueError("raw snapshot hash does not match capture report")
    return record


def ingest_snapshot(
    database_url: str,
    source_id: str,
    snapshot_path: str | Path,
    exam_year: int = CURRENT_EXAM_YEAR,
) -> dict[str, int | str]:
    if os.getenv("NODE_ENV", "development") == "production":
        raise RuntimeError("情報処理安全確保支援士 snapshot ingest refuses production")
    if os.getenv("INFORMATION_SECURITY_SPECIALIST_LOCAL_WRITE") != "1":
        raise RuntimeError(
            "set INFORMATION_SECURITY_SPECIALIST_LOCAL_WRITE=1 to authorize local "
            "review-queue writes"
        )
    if urlsplit(database_url).hostname not in {"localhost", "127.0.0.1"}:
        raise RuntimeError(
            "情報処理安全確保支援士 ingest only permits localhost databases"
        )
    if exam_year < 2000 or exam_year > 2100:
        raise ValueError("exam_year must be explicit and within 2000..2100")
    path = Path(snapshot_path).resolve()
    if (
        SNAPSHOT_ROOT not in path.parents
        or path.suffix.lower() not in {".html", ".pdf"}
    ):
        raise ValueError(
            "snapshot_path must be HTML/PDF below "
            "var/official-snapshots/information-security-specialist"
        )
    record = capture_record(source_id, path)
    snapshot = snapshot_from_bytes(source_id, path.read_bytes(), synthetic=False)
    if snapshot.content_hash != record["content_hash"]:
        raise ValueError("adapter snapshot hash does not match capture report")
    candidates, issues = extract_candidates(snapshot, exam_year=exam_year)
    if issues:
        raise ValueError(
            "snapshot parse failed: " + "; ".join(issue.code for issue in issues)
        )
    snapshot_id = f"snapshot:information-security-specialist:{snapshot.content_hash}"
    captured_at = str(record["captured_at"])
    capture_run_id = (
        f"capture-run:information-security-specialist:{snapshot.content_hash}"
    )
    inserted_candidates = 0
    with psycopg.connect(database_url, connect_timeout=5) as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                """INSERT INTO capture_runs
                (id,started_at,finished_at,status,request_count,collector_version)
                VALUES (%s,%s,%s,'succeeded',%s,%s)
                ON CONFLICT (id) DO NOTHING""",
                (
                    capture_run_id,
                    captured_at,
                    captured_at,
                    int(record.get("attempts", 1)),
                    COLLECTOR_VERSION,
                ),
            )
            cursor.execute(
                """INSERT INTO snapshots
                (id,source_id,content_hash,object_key,synthetic,retrieved_at,capture_run_id,original_url,final_url,http_status,retrieved_at_jst,collector_version)
                VALUES (%s,%s,%s,%s,false,%s,%s,%s,%s,%s,%s,%s)
                ON CONFLICT (source_id,content_hash) DO UPDATE SET
                  object_key=EXCLUDED.object_key,synthetic=EXCLUDED.synthetic,retrieved_at=EXCLUDED.retrieved_at,
                  capture_run_id=EXCLUDED.capture_run_id,original_url=EXCLUDED.original_url,final_url=EXCLUDED.final_url,
                  http_status=EXCLUDED.http_status,retrieved_at_jst=EXCLUDED.retrieved_at_jst,collector_version=EXCLUDED.collector_version""",
                (
                    snapshot_id,
                    source_id,
                    snapshot.content_hash,
                    str(path),
                    captured_at,
                    capture_run_id,
                    record["url"],
                    record["url"],
                    record["status_code"],
                    captured_at,
                    COLLECTOR_VERSION,
                ),
            )
            cursor.execute(
                """INSERT INTO source_checks
                (id,source_id,capture_run_id,snapshot_id,checked_at,status,http_status,message)
                VALUES (%s,%s,%s,%s,%s,'changed',%s,'Captured official page; candidate staging is pending review.')
                ON CONFLICT (id) DO NOTHING""",
                (
                    f"source-check:information-security-specialist:{snapshot.content_hash}",
                    source_id,
                    capture_run_id,
                    snapshot_id,
                    captured_at,
                    record["status_code"],
                ),
            )
            for candidate in candidates:
                session_part = candidate.exam_session or "current"
                level_part = candidate.exam_level_id or "all"
                component_part = candidate.exam_component or "none"
                mode_part = candidate.delivery_mode or "none"
                cursor.execute(
                    """INSERT INTO candidate_facts
                    (id, qualification_id, exam_level_id, exam_component, delivery_mode, exam_year, exam_session, fact_key, value_type, normalized_value,
                     display_value, evidence_text, status, risk_level, source_id, source_snapshot_id, synthetic)
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb, %s, %s, 'pending_review', %s, %s, %s, false)
                    ON CONFLICT DO NOTHING""",
                    (
                        f"candidate:information-security-specialist:{snapshot.content_hash}:{session_part}:{level_part}:{component_part}:{mode_part}:{candidate.fact_key}",
                        QUALIFICATION_ID,
                        candidate.exam_level_id,
                        candidate.exam_component,
                        candidate.delivery_mode,
                        candidate.exam_year,
                        candidate.exam_session,
                        candidate.fact_key,
                        candidate.value_type,
                        json.dumps(candidate.normalized_value, ensure_ascii=False),
                        candidate.display_value,
                        candidate.evidence_text,
                        candidate.risk_level,
                        source_id,
                        snapshot_id,
                    ),
                )
                inserted_candidates += cursor.rowcount
    return {
        "status": "inserted",
        "snapshots": 1,
        "candidates": inserted_candidates,
        "approval": "not_run",
    }


if __name__ == "__main__":
    database_url = os.getenv("DATABASE_URL")
    snapshot = os.getenv("INFORMATION_SECURITY_SPECIALIST_SNAPSHOT")
    source_id = os.getenv(
        "INFORMATION_SECURITY_SPECIALIST_SOURCE_ID",
        "source:information-security-specialist:exam",
    )
    if not database_url or not snapshot:
        raise SystemExit(
            "DATABASE_URL and INFORMATION_SECURITY_SPECIALIST_SNAPSHOT are required"
        )
    print(
        json.dumps(
            ingest_snapshot(
                database_url,
                source_id,
                snapshot,
                int(
                    os.getenv(
                        "INFORMATION_SECURITY_SPECIALIST_EXAM_YEAR",
                        str(CURRENT_EXAM_YEAR),
                    )
                ),
            ),
            ensure_ascii=False,
        )
    )
