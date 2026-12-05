#!/usr/bin/env python3
"""Acceptance checks for the compare + pass-rate prototypes (read-only)."""
from __future__ import annotations

import json
import pathlib
import sys

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "output" / "ui-prototype-2026-12"
ACC = OUT / "acceptance"
ACC.mkdir(parents=True, exist_ok=True)
results: list[dict] = []


def check(name: str, ok: bool, detail=""):
    results.append({"name": name, "ok": bool(ok), "detail": detail})
    print(("PASS " if ok else "FAIL ") + name + (f"  [{detail}]" if detail else ""))


def metrics(pg):
    return pg.evaluate(
        """() => ({
          w: document.documentElement.clientWidth,
          sw: document.documentElement.scrollWidth,
          h: document.documentElement.scrollHeight,
          h1: document.querySelectorAll('h1').length
        })"""
    )


def new_page(browser, name: str, width: int):
    pg = browser.new_page(viewport={"width": width, "height": 900 if width > 500 else 844}, locale="ja-JP")
    errors: list[str] = []
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    pg.goto((OUT / name).as_uri())
    pg.wait_for_timeout(180)
    return pg, errors


def main() -> int:
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome", headless=True)

        # ---------- layout / baseline ----------
        for name in ("compare.html", "pass-rate.html"):
            for width in (1440, 1024, 900, 820, 768, 390, 360, 320):
                pg, errors = new_page(browser, name, width)
                m = metrics(pg)
                check(f"{name} {width}: no horizontal overflow", m["sw"] <= m["w"], f"{m['sw']}>{m['w']}")
                check(f"{name} {width}: one h1", m["h1"] == 1, m["h1"])
                check(f"{name} {width}: no JS error", len(errors) == 0, errors[:2])
                if width >= 901:
                    check(f"{name} {width}: desktop nav current", pg.locator(".main-nav [aria-current=page]").count() >= 1, "")
                pg.close()

        # ---------- compare interactions (1440) ----------
        pg, errors = new_page(browser, "compare.html", 1440)
        check("compare: 22 pick items", pg.locator(".pick").count() == 22, pg.locator(".pick").count())
        check("compare: 2 default selected", pg.locator(".pick input:checked").count() == 2, pg.locator(".pick input:checked").count())
        check("compare: default table has 2 columns", pg.locator(".compare-table thead th").count() == 3, pg.locator(".compare-table thead th").count())
        check("compare: table has 7 fact rows", pg.locator(".compare-table tbody tr").count() == 7, pg.locator(".compare-table tbody tr").count())
        check("compare: tray shows 2", "2件" in pg.locator("#trayCount").inner_text(), pg.locator("#trayCount").inner_text())
        check("compare: show button enabled", pg.locator("#showBtn").is_enabled(), "")

        # select a third
        pg.locator(".pick").nth(0).locator("input").check(force=True)
        pg.wait_for_timeout(80)
        check("compare: 3 selected", pg.locator(".pick input:checked").count() == 3, pg.locator(".pick input:checked").count())
        check("compare: 3-column table", pg.locator(".compare-table thead th").count() == 4, pg.locator(".compare-table thead th").count())
        check("compare: 4th unchecked disabled", pg.locator(".pick input:not(:checked)").first.is_disabled(), "")
        check("compare: max message", "3件まで" in pg.locator("#compareMessage").inner_text(), pg.locator("#compareMessage").inner_text())

        # remove via chip
        pg.locator(".selected-chip button[data-remove='行政書士']").click()
        pg.wait_for_timeout(80)
        check("compare: chip remove -> 2 selected", pg.locator(".pick input:checked").count() == 2, pg.locator(".pick input:checked").count())
        check("compare: chip remove -> 2-column table", pg.locator(".compare-table thead th").count() == 3, pg.locator(".compare-table thead th").count())

        # popular pair
        pg.locator(".pair-btn").nth(1).click()
        pg.wait_for_timeout(80)
        heads = pg.locator(".compare-table thead .head-name").all_inner_texts()
        check("compare: popular pair switches table", heads == ["基本情報技術者", "ITパスポート"], heads)
        check("compare: popular pair 2 selected", pg.locator(".pick input:checked").count() == 2, pg.locator(".pick input:checked").count())

        # search
        pg.locator("#compareSearch").fill("宅建")
        pg.wait_for_timeout(80)
        visible = pg.locator(".pick:not([hidden])").count()
        check("compare: search narrows list", visible == 1, visible)
        pg.locator("#compareSearch").fill("")
        pg.wait_for_timeout(80)
        check("compare: clearing search restores 22", pg.locator(".pick:not([hidden])").count() == 22, pg.locator(".pick:not([hidden])").count())

        # clear
        pg.locator("#clearBtn").click()
        pg.wait_for_timeout(80)
        check("compare: clear -> 0 selected", pg.locator(".pick input:checked").count() == 0, pg.locator(".pick input:checked").count())
        check("compare: clear -> empty visible", pg.locator("#compareEmpty").is_visible(), "")
        check("compare: clear -> show disabled", not pg.locator("#showBtn").is_enabled(), "")
        check("compare: no JS error on compare", len(errors) == 0, errors[:2])
        pg.close()

        # ---------- pass-rate baseline / interactions ----------
        pg, errors = new_page(browser, "pass-rate.html", 1440)
        check("rate: 12 groups", pg.locator(".rate-group").count() == 12, pg.locator(".rate-group").count())
        check("rate: 21 rows", pg.locator(".rate-row").count() == 21, pg.locator(".rate-row").count())
        check("rate: 5 columns", pg.locator(".rate-table thead th").count() == 5, pg.locator(".rate-table thead th").count())
        check("rate: default count 21", "21" in pg.locator("#rateCount").inner_text(), pg.locator("#rateCount").inner_text())
        check("rate: missing values labelled", pg.locator(".rate-row .missing").count() > 0, pg.locator(".rate-row .missing").count())
        check("rate: latest is year not rate", "最新 2026" in pg.locator(".rate-group-head").first.inner_text(), pg.locator(".rate-group-head").first.inner_text())

        pg.locator("#rateSearch").fill("秘書")
        pg.wait_for_timeout(80)
        check("rate: search 秘書 -> 4 rows", pg.locator(".rate-row:not(.hidden)").count() == 4, pg.locator(".rate-row:not(.hidden)").count())
        check("rate: search 秘書 -> 1 group", pg.locator(".rate-group:not(.hidden)").count() == 1, pg.locator(".rate-group:not(.hidden)").count())
        check("rate: search count text", "4" in pg.locator("#rateCount").inner_text(), pg.locator("#rateCount").inner_text())

        pg.locator("#rateSearch").fill("")
        pg.locator("#rateYear").select_option("2026")
        pg.wait_for_timeout(80)
        check("rate: 2026 -> 14 rows", pg.locator(".rate-row:not(.hidden)").count() == 14, pg.locator(".rate-row:not(.hidden)").count())
        pg.locator("#rateYear").select_option("2025")
        pg.wait_for_timeout(80)
        check("rate: 2025 -> 7 rows", pg.locator(".rate-row:not(.hidden)").count() == 7, pg.locator(".rate-row:not(.hidden)").count())
        pg.locator("#rateYear").select_option("all")
        pg.locator("#rateSearch").fill("存在しない資格")
        pg.wait_for_timeout(80)
        check("rate: empty state", pg.locator("#rateEmpty").is_visible(), "")
        check("rate: empty count 0", "0" in pg.locator("#rateCount").inner_text(), pg.locator("#rateCount").inner_text())
        check("rate: no JS error on pass-rate", len(errors) == 0, errors[:2])
        pg.close()

        # ---------- mobile compare visual contract ----------
        pg, _ = new_page(browser, "compare.html", 390)
        check("compare 390: tray within viewport", pg.evaluate("()=>{var r=document.getElementById('showBtn').getBoundingClientRect();return r.right<=innerWidth&&r.left>=0}"), "")
        check("compare 390: table fits", pg.evaluate("()=>{var t=document.querySelector('.compare-table');return t.scrollWidth<=t.clientWidth}"), "")
        pg.close()

        pg, _ = new_page(browser, "pass-rate.html", 390)
        check("rate 390: group cards", pg.locator(".rate-group").count() == 12, pg.locator(".rate-group").count())
        check("rate 390: no horizontal overflow", pg.evaluate("()=>document.documentElement.scrollWidth<=innerWidth"), "")
        pg.close()

        browser.close()

    passed = sum(1 for r in results if r["ok"])
    failed = len(results) - passed
    payload = {
        "checked_at": "2026-12-04",
        "passed": passed,
        "failed": failed,
        "results": results,
    }
    (ACC / "p3-acceptance.json").write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\n{passed}/{len(results)} PASS" + (f" ({failed} fail)" if failed else ""))
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
