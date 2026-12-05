"""Capture screenshots of the live site for a UI review.

Read-only: navigates the public production site, writes images under output/.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

BASE = "https://shikakucheck.com"
PAGES = {
    "home": "/",
    "catalog": "/shikaku/",
    "detail-takken": "/shikaku/takken/",
    "annual-takken": "/shikaku/takken/2026/",
    "application-takken": "/shikaku/takken/application/",
    "schedule": "/schedule/",
    "compare": "/compare/",
    "compare-pair": "/compare/takken-vs-gyoseishoshi/",
    "pass-rate": "/pass-rate/",
    "updates": "/updates/",
    "guide": "/guide/",
    "about-sources": "/about/sources/",
}
OUT = Path("output/ui-review-2026-12")
OUT.mkdir(parents=True, exist_ok=True)


def main() -> int:
    errors: list[str] = []
    metrics: dict[str, dict] = {}
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome", headless=True)
        for name, path in PAGES.items():
            for label, viewport in (
                ("desktop", {"width": 1440, "height": 900}),
                ("mobile", {"width": 390, "height": 844}),
            ):
                ctx = browser.new_context(
                    viewport=viewport,
                    locale="ja-JP",
                    timezone_id="Asia/Tokyo",
                    device_scale_factor=1,
                    is_mobile=label == "mobile",
                    has_touch=label == "mobile",
                )
                page = ctx.new_page()
                page_errors: list[str] = []
                page.on("pageerror", lambda exc: page_errors.append(str(exc)))
                resp = page.goto(BASE + path, wait_until="networkidle", timeout=60000)
                page.wait_for_timeout(400)
                status = resp.status if resp else None
                fold = OUT / f"{name}-{label}-fold.png"
                full = OUT / f"{name}-{label}-full.png"
                page.screenshot(path=str(fold), full_page=False)
                page.screenshot(path=str(full), full_page=True)
                box = page.evaluate(
                    """() => ({
                      scrollWidth: document.documentElement.scrollWidth,
                      clientWidth: document.documentElement.clientWidth,
                      scrollHeight: document.documentElement.scrollHeight,
                      title: document.title,
                      headerH: (document.querySelector('.site-header')||{}).offsetHeight || 0,
                      h1: (document.querySelector('h1')||{}).innerText || '',
                      fontFamily: getComputedStyle(document.body).fontFamily,
                      bodyBg: getComputedStyle(document.body).backgroundColor,
                    })"""
                )
                metrics[f"{name}-{label}"] = {
                    "status": status,
                    "path": path,
                    **box,
                    "pageErrors": page_errors,
                }
                if page_errors:
                    errors.append(f"{name}-{label}: {page_errors}")
                print(
                    f"{name:18s} {label:7s} status={status} "
                    f"sw={box['scrollWidth']} cw={box['clientWidth']} "
                    f"h={box['scrollHeight']} errors={len(page_errors)}"
                )
                ctx.close()
        browser.close()
    (OUT / "metrics.json").write_text(
        json.dumps(metrics, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(json.dumps(errors, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
