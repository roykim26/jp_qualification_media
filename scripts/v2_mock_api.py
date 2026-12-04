"""Temporary local stand-in for /api/v1/updates while Postgres is unavailable.

Only used to verify the V2 SSR updates route end-to-end; not shipped.
"""

from __future__ import annotations

import json
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import urlparse

EVENTS = [
    {
        "id": "evt-hoiku-method",
        "eventType": "system_change",
        "eventLabel": "制度・方式の変更",
        "qualification": {"slug": "hoiku", "officialNameJa": "保育士"},
        "factKey": "exam_method",
        "factLabel": "試験方式",
        "examYear": 2026,
        "previousValue": "筆記試験のみ",
        "newValue": "筆記試験および実技試験",
        "createdAt": "2026-11-30T00:00:00.000Z",
        "affectedPages": [],
        "verifiedAt": "2026-11-30T00:00:00.000Z",
    },
    {
        "id": "evt-hoiku-questions",
        "eventType": "system_change",
        "eventLabel": "制度・方式の変更",
        "qualification": {"slug": "hoiku", "officialNameJa": "保育士"},
        "factKey": "question_count",
        "factLabel": "問題数",
        "examYear": 2026,
        "previousValue": "未登録",
        "newValue": "40問（必須22問・選択18問）",
        "createdAt": "2026-11-30T00:00:00.000Z",
        "affectedPages": [],
        "verifiedAt": "2026-11-30T00:00:00.000Z",
    },
    {
        "id": "evt-kensetsu-date",
        "eventType": "schedule_change",
        "eventLabel": "日程の変更",
        "qualification": {"slug": "kensetsu-2", "officialNameJa": "2級建築施工管理技士"},
        "factKey": "exam_date",
        "factLabel": "試験日",
        "examYear": 2026,
        "previousValue": "未登録",
        "newValue": "2026-10-24（土）・2026-10-25（日）の2日間",
        "createdAt": "2026-11-30T00:00:00.000Z",
        "affectedPages": [],
        "verifiedAt": "2026-11-30T00:00:00.000Z",
    },
]


class Handler(BaseHTTPRequestHandler):
    def do_GET(self) -> None:  # noqa: N802
        parsed = urlparse(self.path)
        if parsed.path == "/api/v1/updates":
            body = json.dumps(
                {"data": EVENTS, "pagination": {"hasMore": False}},
                ensure_ascii=False,
            ).encode("utf-8")
            self.send_response(200)
            self.send_header("content-type", "application/json; charset=utf-8")
            self.send_header("content-length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        self.send_response(404)
        self.end_headers()

    def log_message(self, fmt: str, *args: object) -> None:
        return


if __name__ == "__main__":
    HTTPServer(("127.0.0.1", 4101), Handler).serve_forever()
