#!/usr/bin/env python3
"""P2 catalog + schedule acceptance (read-only)."""
from __future__ import annotations

import json
import pathlib

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / "output" / "ui-prototype-2026-12"
SHOTS = OUT / "eval"


def run() -> dict:
    result = {"checks": [], "errors": []}

    def check(name: str, ok: bool, detail: str = "") -> None:
        result["checks"].append({"name": name, "ok": bool(ok), "detail": detail})
        if not ok:
            result["errors"].append(f"{name} :: {detail}")

    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome", headless=True)
        for page_name in ("shikaku", "schedule"):
            url = (OUT / f"{page_name}.html").as_uri()
            for width, height in ((1440, 900), (1024, 900), (900, 900), (820, 900), (768, 900), (390, 844), (360, 844), (320, 844)):
                page = browser.new_page(viewport={"width": width, "height": height}, locale="ja-JP")
                errors: list[str] = []
                page.on("pageerror", lambda e: errors.append(str(e)))
                page.goto(url)
                page.wait_for_timeout(120)
                sw = page.evaluate("() => document.documentElement.scrollWidth")
                cw = page.evaluate("() => document.documentElement.clientWidth")
                h1 = page.locator("h1").count()
                check(f"{page_name} {width} no horizontal overflow", sw <= cw, f"{sw} > {cw}")
                check(f"{page_name} {width} exactly one h1", h1 == 1, f"h1={h1}")
                check(f"{page_name} {width} no JS errors", not errors, "; ".join(errors))
                if width in (1440, 390):
                    page.screenshot(path=str(SHOTS / f"p2-{page_name}-{width}-fold.png"))
                    page.screenshot(path=str(SHOTS / f"p2-{page_name}-{width}-full.png"), full_page=True)
                page.close()

            # desktop interaction checks
            page = browser.new_page(viewport={"width": 1440, "height": 900}, locale="ja-JP")
            page.goto(url)
            page.wait_for_timeout(120)
            if page_name == "shikaku":
                check("catalog 22 rows", page.locator(".catalog-row").count() == 22, str(page.locator(".catalog-row").count()))
                check("catalog count 22", page.locator("#catalogCount").inner_text() == "22")
                page.click('.status-tab[data-status="closed"]')
                page.wait_for_timeout(60)
                check("catalog closed count 8", page.locator("#catalogCount").inner_text() == "8")
                check("catalog closed rows 8", page.locator(".catalog-row:not([hidden])").count() == 8)
                page.click('.status-tab[data-status="all"]')
                page.fill("#catalogSearch", "宅建")
                page.wait_for_timeout(60)
                check("catalog search 宅建=1", page.locator("#catalogCount").inner_text() == "1")
                page.fill("#catalogSearch", "")
                page.select_option("#catalogCategory", "IT")
                page.wait_for_timeout(60)
                check("catalog category IT=4", page.locator("#catalogCount").inner_text() == "4")
                page.select_option("#catalogCategory", "all")
                page.select_option("#catalogSort", "fee")
                page.wait_for_timeout(60)
                first = page.locator("#catalogBody .catalog-row").first
                check("catalog fee sort first 通関士", "通関士" in first.inner_text(), first.inner_text()[:40])
                page.fill("#catalogSearch", "存在しない資格")
                page.wait_for_timeout(60)
                check("catalog empty visible", page.locator("#catalogEmpty").is_visible())
            else:
                check("schedule 31 events", page.locator(".event").count() == 31, str(page.locator(".event").count()))
                check("schedule count 31", page.locator("#scheduleCount").inner_text() == "31")
                check("schedule 4 months", page.locator(".month-group").count() == 4, str(page.locator(".month-group").count()))
                page.click('.type-tab[data-type="deadline"]')
                page.wait_for_timeout(60)
                visible = page.locator(".event:not([hidden])").count()
                check("schedule deadline events > 0", visible > 0, str(visible))
                check("schedule deadline count matches", page.locator("#scheduleCount").inner_text() == str(visible))
                page.click('.type-tab[data-type="all"]')
                page.select_option("#schedulePeriod", "30")
                page.wait_for_timeout(60)
                visible30 = page.locator(".event:not([hidden])").count()
                check("schedule 30d < 31", 0 < visible30 < 31, str(visible30))
                page.fill("#scheduleSearch", "存在しない資格")
                page.wait_for_timeout(60)
                check("schedule empty visible", page.locator("#scheduleEmpty").is_visible())
            page.close()

        browser.close()
    result["total"] = len(result["checks"])
    result["passed"] = sum(1 for c in result["checks"] if c["ok"])
    result["failed"] = result["total"] - result["passed"]
    return result


if __name__ == "__main__":
    data = run()
    target = OUT / "acceptance" / "p2-acceptance.json"
    target.parent.mkdir(exist_ok=True)
    target.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"{data['passed']}/{data['total']} passing")
    for err in data["errors"]:
        print("FAIL:", err)
