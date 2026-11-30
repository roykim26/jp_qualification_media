"""Controlled live capture for registered 第一種衛生管理者 official pages.

Capture-only: never connects to PostgreSQL or creates candidate facts.
"""

from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from hashlib import sha256
from pathlib import Path

from collector.capture_report import write_capture_report
from collector.http_policy import SafeFetcher, SourcePolicy
from collector.health_supervisor_first import HEALTH_SUPERVISOR_FIRST_SOURCES


CAPTURE_ROOT = Path("var/official-snapshots/health-supervisor-first")


def capture_registered_sources(
    output_root: str | Path = CAPTURE_ROOT,
) -> dict[str, object]:
    if os.getenv("NODE_ENV", "development") == "production":
        raise RuntimeError(
            "health-supervisor-first live capture refuses NODE_ENV=production"
        )
    if os.getenv("HEALTH_SUPERVISOR_FIRST_LIVE_AUTHORIZED") != "1":
        raise RuntimeError(
            "set HEALTH_SUPERVISOR_FIRST_LIVE_AUTHORIZED=1 to authorize official-page capture"
        )

    root = Path(output_root).resolve()
    root.mkdir(parents=True, exist_ok=True)
    results: list[dict[str, object]] = []
    for source_id, source in HEALTH_SUPERVISOR_FIRST_SOURCES.items():
        fetcher = SafeFetcher(
            SourcePolicy(
                source_id,
                frozenset({source["allowed_domain"]}),
                max_bytes=source.get("max_bytes", 5 * 1024 * 1024),
            )
        )
        try:
            fetched = fetcher.fetch(source["canonical_url"])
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
            suffix = "pdf" if source["format"] == "pdf" else "html"
            path = root / f"{source_id.rsplit(':', 1)[-1]}.{suffix}"
            path.write_bytes(fetched.body)
            item.update(
                content_hash=digest,
                bytes=len(fetched.body),
                snapshot_path=str(path),
                format=source["format"],
            )
        if fetched.error:
            item["error"] = fetched.error
        results.append(item)

    return write_capture_report(root, results, datetime.now(timezone.utc).isoformat())


if __name__ == "__main__":
    print(json.dumps(capture_registered_sources(), ensure_ascii=False, indent=2))
