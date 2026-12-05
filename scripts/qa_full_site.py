#!/usr/bin/env python3
"""Full-site QA for the six data prototypes."""
from __future__ import annotations

import json
import pathlib
import sys

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "output" / "ui-prototype-2026-12"
ACC = OUT / "acceptance"
ACC.mkdir(parents=True, exist_ok=True)
PAGES = ["home.html", "detail-takken.html", "shikaku.html", "schedule.html", "compare.html", "pass-rate.html"]
WIDTHS = [1440, 1024, 900, 820, 768, 390, 360, 320]
results: list[dict] = []


def check(name, ok, detail=""):
    results.append({"name": name, "ok": bool(ok), "detail": str(detail)[:200]})
    print(("PASS " if ok else "FAIL ") + name + (f"  [{str(detail)[:120]}]" if detail != "" else ""))


def open_page(browser, name, width):
    pg = browser.new_page(viewport={"width": width, "height": 900 if width > 500 else 844}, locale="ja-JP")
    errors: list[str] = []
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    pg.add_init_script("try{localStorage.clear()}catch(e){}")
    pg.goto((OUT / name).as_uri())
    pg.wait_for_timeout(120)
    return pg, errors


def main() -> int:
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome", headless=True)
        titles: dict[str, str] = {}
        descs: dict[str, str] = {}

        for name in PAGES:
            for width in WIDTHS:
                pg, errors = open_page(browser, name, width)
                check(f"{name} {width}: no horizontal overflow",
                      pg.evaluate("()=>document.documentElement.scrollWidth<=innerWidth"), "")
                check(f"{name} {width}: one h1", pg.locator("h1").count() == 1, pg.locator("h1").count())
                check(f"{name} {width}: no JS error", len(errors) == 0, errors[:2])
                if width == 1440:
                    dom = pg.evaluate("""() => {
                      const ids=[...document.querySelectorAll('[id]')].map(e=>e.id);
                      const dup=ids.filter((x,i)=>ids.indexOf(x)!==i);
                      const empty=[...document.querySelectorAll('a')].filter(a=>{
                        const h=a.getAttribute('href'); return !h || h==='#' || h.trim()==='';
                      }).length;
                      const noalt=[...document.querySelectorAll('img')].filter(i=>!i.hasAttribute('alt')).length;
                      const noname=[...document.querySelectorAll('button')].filter(b=>!(b.textContent||'').trim() && !b.getAttribute('aria-label') && !b.getAttribute('title')).length;
                      const hs=[...document.querySelectorAll('h1,h2,h3,h4')].map(h=>Number(h.tagName[1]));
                      let jump=0; for(let i=1;i<hs.length;i++){ if(hs[i]-hs[i-1]>1) jump++; }
                      return {dup:[...new Set(dup)],empty,noalt,noname,jump};
                    }""")
                    check(f"{name}: no duplicate ids", len(dom["dup"]) == 0, dom["dup"])
                    check(f"{name}: no empty links", dom["empty"] == 0, dom["empty"])
                    check(f"{name}: images have alt", dom["noalt"] == 0, dom["noalt"])
                    check(f"{name}: buttons named", dom["noname"] == 0, dom["noname"])
                    check(f"{name}: no heading level jump", dom["jump"] == 0, dom["jump"])
                    titles[name] = pg.title()
                    descs[name] = pg.locator('meta[name="description"]').get_attribute("content") or ""
                pg.close()

        check("unique titles", len(set(titles.values())) == len(titles), titles)
        check("all pages have description", all(len(v.strip()) > 20 for v in descs.values()), {k: len(v) for k, v in descs.items()})

        # content counts / nav current at desktop
        expected_current = {
            "home.html": "資格を探す", "detail-takken.html": "資格を探す",
            "shikaku.html": "資格を探す", "schedule.html": "試験日程",
            "compare.html": "比較する", "pass-rate.html": "データ",
        }
        counts = {
            "home.html": (".qual-card", 6), "detail-takken.html": (".fact-table", 3),
            "shikaku.html": (".catalog-row", 22), "schedule.html": (".event", 31),
            "compare.html": (".pick", 22), "pass-rate.html": (".rate-row", 21),
        }
        for name, (sel, want) in counts.items():
            pg, _ = open_page(browser, name, 1440)
            check(f"{name}: {sel} count={want}", pg.locator(sel).count() == want, pg.locator(sel).count())
            cur = pg.locator(".main-nav [aria-current=page]").first
            check(f"{name}: nav current {expected_current[name]}", cur.count() == 1 and expected_current[name] in cur.inner_text(), cur.inner_text() if cur.count() else "none")
            pg.close()

        # shared cookie / menu on home + detail
        for name in ("home.html", "detail-takken.html"):
            pg, _ = open_page(browser, name, 390)
            pg.locator("#cookieAll").click()
            pg.wait_for_timeout(80)
            check(f"{name} 390: consent hides cookie", not pg.locator(".cookie-sheet").is_visible(), "")
            check(f"{name} 390: consent removes reserve", pg.evaluate("()=>getComputedStyle(document.body).paddingBottom") == "64px", pg.evaluate("()=>getComputedStyle(document.body).paddingBottom"))
            pg.close()

            pg, _ = open_page(browser, name, 820)
            check(f"{name} 820: main nav hidden", not pg.locator(".main-nav").is_visible(), "")
            pg.locator("#menuOpen").click()
            pg.wait_for_timeout(80)
            check(f"{name} 820: menu dialog visible", pg.locator("#mobileMenu").is_visible(), "")
            check(f"{name} 820: body locked", pg.evaluate("()=>document.body.classList.contains('menu-open')"), "")
            if name != "home.html":
                check(f"{name} 820: menu has current", pg.locator("#mobileMenu [aria-current=page]").count() >= 1, pg.locator("#mobileMenu [aria-current=page]").count())
            pg.keyboard.press("Escape")
            pg.wait_for_timeout(80)
            check(f"{name} 820: Esc closes menu", not pg.locator("#mobileMenu").is_visible(), "")
            pg.close()

        # desktop footer links visible
        for name in ("home.html", "detail-takken.html", "shikaku.html", "schedule.html", "compare.html", "pass-rate.html"):
            pg, _ = open_page(browser, name, 1440)
            check(f"{name}: footer desktop link visible", pg.locator(".footer-group a").first.is_visible(), "")
            check(f"{name}: footer summary hidden on desktop", pg.locator(".footer-group summary:visible").count() == 0, pg.locator(".footer-group summary:visible").count())
            pg.close()

        browser.close()

    passed = sum(1 for r in results if r["ok"])
    failed = len(results) - passed
    (ACC / "full-site-qa.json").write_text(
        json.dumps({"checked_at": "2026-12-04", "pages": PAGES, "widths": WIDTHS, "passed": passed, "failed": failed, "results": results}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"\n{passed}/{len(results)} PASS" + (f" ({failed} fail)" if failed else ""))
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
