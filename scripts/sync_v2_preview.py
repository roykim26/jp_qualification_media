#!/usr/bin/env python3
"""Copy the reviewed /v2 prototypes into the web app as a noindex preview.

The preview is intentionally a *static mount*, not the SSR implementation:
it lets the team open the exact reviewed pages from the real web process
before the renderer is migrated page by page. `UI_V2_PREVIEW=0` disables it.

Run from the repository root:
    python scripts/sync_v2_preview.py
"""
from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "output" / "ui-prototype-2026-12"
DST = ROOT / "apps" / "web" / "public" / "v2"

PAGES = {
    "home.html": "home.html",
    "detail-takken.html": "detail-takken.html",
    "shikaku.html": "shikaku.html",
    "schedule.html": "schedule.html",
    "compare.html": "compare.html",
    "pass-rate.html": "pass-rate.html",
    "guide.html": "guide.html",
    "updates.html": "updates.html",
    "about.html": "about.html",
}

LANDING = ("shikaku", "schedule", "compare", "pass-rate", "guide", "updates")
LANDING_URL = re.compile(
    r'(?P<attr>href|action)="/(?P<name>' + "|".join(LANDING) + r')/'
    r'(?P<tail>[?#][^"]*)?"'
)
ROBOTS = '<meta name="robots" content="noindex,nofollow">'


def rewrite(html: str) -> str:
    # Only the exact landing pages move into /v2/; deep links (for example
    # /shikaku/takken/) keep pointing at the production page until that page
    # is migrated too.
    html = LANDING_URL.sub(
        lambda m: f'{m.group("attr")}="/v2/{m.group("name")}/'
        f'{m.group("tail") or ""}"',
        html,
    )
    html = html.replace('href="/"', 'href="/v2/"')
    html = html.replace('action="/"', 'action="/v2/"')
    html = html.replace('href="/about/sources/"', 'href="/v2/about/"')
    if ROBOTS not in html:
        html = html.replace("<head>", f"<head>\n  {ROBOTS}", 1)
    return html


def main() -> None:
    DST.mkdir(parents=True, exist_ok=True)
    for source, target in PAGES.items():
        html = (SRC / source).read_text(encoding="utf-8")
        out = rewrite(html)
        (DST / target).write_text(out, encoding="utf-8")
        print(f"{source} -> {DST / target} ({len(out)} chars)")


if __name__ == "__main__":
    main()
