"""Controlled live capture for registered 2級建築施工管理技士 sources.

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
from collector.kenchiku_2 import KENCHIKU_2_SOURCES


CAPTURE_ROOT = Path("var/official-snapshots/kenchiku-2")


def capture_registered_sources(
    output_root: str | Path = CAPTURE_ROOT,
) -> dict[str, object]:
    if os.getenv("NODE_ENV", "development") == "production":
        raise RuntimeError("kenchiku-2 live capture refuses NODE_ENV=production")
    if os.getenv("KENCHIKU_2_LIVE_AUTHORIZED") != "1":
        raise RuntimeError(
            "set KENCHIKU_2_LIVE_AUTHORIZED=1 to authorize official-page capture"
        )

    root = Path(output_root).resolve()
    root.mkdir(parents=True, exist_ok=True)
    results: list[dict[str, object]] = []
    for source_id, source in KENCHIKU_2_SOURCES.items():
        fetcher = SafeFetcher(
            SourcePolicy(
                source_id,
                frozenset({source["allowed_domain"]}),
                max_bytes=source.get("max_bytes", 10 * 1024 * 1024),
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
