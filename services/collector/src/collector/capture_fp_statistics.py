"""Capture the 日本FP協会 statistics page.

JAFP's edge returns a 421-byte "page not available" body to the Python/curl
TLS clients used elsewhere in this collector, even with browser-like headers.
The platform .NET client receives the real page.  This module records the raw
bytes and their hash in the standard capture-report shape; it never connects
to PostgreSQL.
"""

from __future__ import annotations

import base64
import json
import os
import subprocess
from datetime import datetime, timezone
from hashlib import sha256
from pathlib import Path

from collector.capture_report import write_capture_report


CAPTURE_ROOT = Path("var/official-snapshots/fp")
SOURCE_ID = "source:fp:jafp-syutoku"
URL = "https://www.jafp.or.jp/exam/syutoku/"
REPORT = "statistics-capture-report.json"
USER_AGENT = "jp-qualification-media/0.1 stage1-takken"


def _fetch_via_powershell(target: Path) -> int:
    if os.name != "nt":
        raise RuntimeError(
            "JAFP statistics capture currently requires the Windows .NET HTTP client"
        )
    script = (
        "$ErrorActionPreference='Stop'\n"
        "$h=@{'Accept'='text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8';"
        "'Accept-Language'='ja,en;q=0.9'}\n"
        f"$r=Invoke-WebRequest -Uri '{URL}' -UserAgent '{USER_AGENT}' "
        "-Headers $h -UseBasicParsing\n"
        f"[IO.File]::WriteAllBytes('{target}', $r.RawContentStream.ToArray())\n"
        "Write-Output $r.StatusCode\n"
    )
    encoded = base64.b64encode(script.encode("utf-16-le")).decode("ascii")
    completed = subprocess.run(
        ["powershell", "-NoProfile", "-EncodedCommand", encoded],
        capture_output=True,
        text=True,
        check=True,
    )
    return int(completed.stdout.strip().splitlines()[-1])


def capture_statistics(output_root: str | Path = CAPTURE_ROOT) -> dict[str, object]:
    if os.getenv("NODE_ENV", "development") == "production":
        raise RuntimeError("FP live capture refuses NODE_ENV=production")
    if os.getenv("FP_LIVE_AUTHORIZED") != "1":
        raise RuntimeError("set FP_LIVE_AUTHORIZED=1 to authorize official-page capture")

    root = Path(output_root).resolve()
    root.mkdir(parents=True, exist_ok=True)
    tmp = root / ".jafp-syutoku.tmp.html"
    try:
        status_code = _fetch_via_powershell(tmp)
        body = tmp.read_bytes()
    finally:
        tmp.unlink(missing_ok=True)

    decoded = body.decode("utf-8", "ignore")
    if status_code != 200 or len(body) < 5000 or "受検申請者数" not in decoded:
        raise RuntimeError(
            f"JAFP statistics page was not captured (status={status_code}, bytes={len(body)})"
        )

    digest = sha256(body).hexdigest()
    path = root / f"{digest}.html"
    if not path.exists():
        path.write_bytes(body)
    item: dict[str, object] = {
        "source_id": SOURCE_ID,
        "provider_id": "jafp",
        "url": URL,
        "status": "ok",
        "status_code": status_code,
        "attempts": 1,
        "captured_at": datetime.now(timezone.utc).isoformat(),
        "content_hash": digest,
        "bytes": len(body),
        "snapshot_path": str(path),
    }
    return write_capture_report(
        root, [item], datetime.now(timezone.utc).isoformat(), REPORT
    )


if __name__ == "__main__":
    print(json.dumps(capture_statistics(), ensure_ascii=False, indent=2))
