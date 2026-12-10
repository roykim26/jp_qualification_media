"""Controlled live capture for the registered 宅建 official page.

This command is capture-only: it never connects to PostgreSQL or creates
candidate facts.
"""

from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from hashlib import sha256
from pathlib import Path

from collector.capture_report import write_capture_report
from collector.http_policy import SafeFetcher, SourcePolicy
from collector.takken import TAKKEN_SOURCE


CAPTURE_ROOT = Path("var/official-snapshots/takken")
DIRECTLY_CITED_REPORT = "directly-cited-capture-report.json"
DIRECTLY_CITED_DOCUMENT_REPORT = "directly-cited-document-capture-report.json"

DIRECTLY_CITED_CAPTURE_SOURCES = {
    "capture-only:takken:exam-detail": "https://www.retio.or.jp/exam/exam_detail",
    "capture-only:takken:schedule": "https://www.retio.or.jp/exam/schedule/",
    "capture-only:takken:postal-application": "https://www.retio.or.jp/exam/siken_postinfo/",
    "capture-only:takken:faq": "https://www.retio.or.jp/exam/faq/",
    "capture-only:takken:past-questions": "https://www.retio.or.jp/exam/past_ques_ans/other/",
    "capture-only:takken:registration-course": "https://www.retio.or.jp/exam/tourokukosyu/",
    # G-17 调研（docs/audit/G-17-TAKKEN-STATS-SOURCES.md §1.3）：此页实为《宅建
    # 業者と宅建士の統計概要》，只承载登记者/从业者规模，不是历年申込・受験・
    # 合格・合格率序列；合格率序列的官方入口是 /exam/ 页挂的「試験実施概況（過
    # 去10年間）」PDF。本条仅作 statistics_methodology/背景佐证，不支撑 pass_rate。
    "capture-only:takken:statistics-overview": "https://www.retio.or.jp/toukei/toukei/",
}
DIRECTLY_CITED_CAPTURE_DOCUMENTS = {
    "capture-only:takken:2026-internet-application-guide": (
        "https://www.retio.or.jp/wp-content/uploads/2026/05/R8インターネット申込試験案内.pdf",
        ".pdf",
    ),
}

STATISTICS_REPORT = "statistics-capture-report.json"
# The file name rolls each December (2025 → 2026 → …); keep this as the current
# official entry point and let the operator override it when RETIO renames it.
STATISTICS_CAPTURE_DOCUMENTS = {
    "source:takken:retio-results": (
        os.getenv(
            "TAKKEN_STATISTICS_URL",
            "https://www.retio.or.jp/wp-content/uploads/2026/12/2026_10years_result.pdf",
        ),
        ".pdf",
    ),
}


def capture_registered_source(output_root: str | Path = CAPTURE_ROOT) -> dict[str, object]:
    if os.getenv("NODE_ENV", "development") == "production":
        raise RuntimeError("takken live capture refuses NODE_ENV=production")
    if os.getenv("TAKKEN_LIVE_AUTHORIZED") != "1":
        raise RuntimeError("set TAKKEN_LIVE_AUTHORIZED=1 to authorize official-page capture")

    root = Path(output_root).resolve()
    root.mkdir(parents=True, exist_ok=True)
    fetcher = SafeFetcher(
        SourcePolicy(TAKKEN_SOURCE["id"], frozenset({TAKKEN_SOURCE["allowed_domain"]})),
    )
    try:
        fetched = fetcher.fetch(TAKKEN_SOURCE["canonical_url"])
    finally:
        fetcher.close()

    item: dict[str, object] = {
        "source_id": TAKKEN_SOURCE["id"],
        "url": fetched.url,
        "status": fetched.status,
        "status_code": fetched.status_code,
        "attempts": fetched.attempts,
        "captured_at": datetime.now(timezone.utc).isoformat(),
    }
    if fetched.body is not None and fetched.status in {"ok", "not_modified"}:
        digest = sha256(fetched.body).hexdigest()
        path = root / f"{digest}.html"
        if not path.exists():
            path.write_bytes(fetched.body)
        item.update(content_hash=digest, bytes=len(fetched.body), snapshot_path=str(path))
    if fetched.error:
        item["error"] = fetched.error

    return write_capture_report(root, [item], datetime.now(timezone.utc).isoformat())


def capture_directly_cited_sources(
    output_root: str | Path = CAPTURE_ROOT,
    source_ids: tuple[str, ...] = tuple(DIRECTLY_CITED_CAPTURE_SOURCES),
) -> dict[str, object]:
    """Capture only explicit same-domain links from the saved official root page."""
    if os.getenv("NODE_ENV", "development") == "production":
        raise RuntimeError("takken live capture refuses NODE_ENV=production")
    if os.getenv("TAKKEN_LIVE_AUTHORIZED") != "1":
        raise RuntimeError("set TAKKEN_LIVE_AUTHORIZED=1 to authorize official-page capture")
    unknown = set(source_ids) - set(DIRECTLY_CITED_CAPTURE_SOURCES)
    if unknown:
        raise ValueError(f"unregistered directly cited Takken source: {sorted(unknown)!r}")
    root = Path(output_root).resolve()
    root.mkdir(parents=True, exist_ok=True)
    results: list[dict[str, object]] = []
    for source_id in source_ids:
        fetcher = SafeFetcher(
            SourcePolicy(source_id, frozenset({TAKKEN_SOURCE["allowed_domain"]}))
        )
        try:
            fetched = fetcher.fetch(DIRECTLY_CITED_CAPTURE_SOURCES[source_id])
        finally:
            fetcher.close()
        item: dict[str, object] = {
            "source_id": source_id,
            "url": fetched.url,
            "status": fetched.status,
            "status_code": fetched.status_code,
            "attempts": fetched.attempts,
            "captured_at": datetime.now(timezone.utc).isoformat(),
        }
        if fetched.body is not None and fetched.status in {"ok", "not_modified"}:
            digest = sha256(fetched.body).hexdigest()
            path = root / f"{digest}.html"
            if not path.exists():
                path.write_bytes(fetched.body)
            item.update(content_hash=digest, bytes=len(fetched.body), snapshot_path=str(path))
        if fetched.error:
            item["error"] = fetched.error
        results.append(item)
    return write_capture_report(
        root,
        results,
        datetime.now(timezone.utc).isoformat(),
        DIRECTLY_CITED_REPORT,
    )


def capture_directly_cited_documents(output_root: str | Path = CAPTURE_ROOT) -> dict[str, object]:
    """Capture the explicitly authorized official PDF without creating facts."""
    if (
        os.getenv("NODE_ENV", "development") == "production"
        or os.getenv("TAKKEN_LIVE_AUTHORIZED") != "1"
    ):
        raise RuntimeError("explicit non-production Takken capture authorization required")
    root = Path(output_root).resolve()
    root.mkdir(parents=True, exist_ok=True)
    source_id, (url, suffix) = next(iter(DIRECTLY_CITED_CAPTURE_DOCUMENTS.items()))
    fetcher = SafeFetcher(
        SourcePolicy(source_id, frozenset({TAKKEN_SOURCE["allowed_domain"]}))
    )
    try:
        fetched = fetcher.fetch(url)
    finally:
        fetcher.close()
    item: dict[str, object] = {
        "source_id": source_id,
        "url": fetched.url,
        "status": fetched.status,
        "status_code": fetched.status_code,
        "attempts": fetched.attempts,
        "captured_at": datetime.now(timezone.utc).isoformat(),
    }
    if fetched.body is not None and fetched.status in {"ok", "not_modified"}:
        digest = sha256(fetched.body).hexdigest()
        path = root / f"{digest}{suffix}"
        if not path.exists():
            path.write_bytes(fetched.body)
        item.update(content_hash=digest, bytes=len(fetched.body), snapshot_path=str(path))
    if fetched.error:
        item["error"] = fetched.error
    return write_capture_report(
        root,
        [item],
        datetime.now(timezone.utc).isoformat(),
        DIRECTLY_CITED_DOCUMENT_REPORT,
    )


def capture_statistics_document(output_root: str | Path = CAPTURE_ROOT) -> dict[str, object]:
    """Capture the registered RETIO multi-year results PDF without creating facts."""
    if (
        os.getenv("NODE_ENV", "development") == "production"
        or os.getenv("TAKKEN_LIVE_AUTHORIZED") != "1"
    ):
        raise RuntimeError("explicit non-production Takken capture authorization required")
    root = Path(output_root).resolve()
    root.mkdir(parents=True, exist_ok=True)
    results: list[dict[str, object]] = []
    for source_id, (url, suffix) in STATISTICS_CAPTURE_DOCUMENTS.items():
        fetcher = SafeFetcher(
            SourcePolicy(source_id, frozenset({TAKKEN_SOURCE["allowed_domain"]}))
        )
        try:
            fetched = fetcher.fetch(url)
        finally:
            fetcher.close()
        item: dict[str, object] = {
            "source_id": source_id,
            "url": fetched.url,
            "status": fetched.status,
            "status_code": fetched.status_code,
            "attempts": fetched.attempts,
            "captured_at": datetime.now(timezone.utc).isoformat(),
        }
        if fetched.body is not None and fetched.status in {"ok", "not_modified"}:
            digest = sha256(fetched.body).hexdigest()
            path = root / f"{digest}{suffix}"
            if not path.exists():
                path.write_bytes(fetched.body)
            item.update(content_hash=digest, bytes=len(fetched.body), snapshot_path=str(path))
        if fetched.error:
            item["error"] = fetched.error
        results.append(item)
    return write_capture_report(
        root,
        results,
        datetime.now(timezone.utc).isoformat(),
        STATISTICS_REPORT,
    )


if __name__ == "__main__":
    print(json.dumps(capture_registered_source(), ensure_ascii=False, indent=2))
