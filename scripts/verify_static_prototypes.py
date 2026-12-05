#!/usr/bin/env python3
"""Acceptance checks for the guide / updates / about static prototypes."""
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


def page(browser, name: str, width: int):
    pg = browser.new_page(viewport={"width": width, "height": 900 if width > 500 else 844}, locale="ja-JP")
    errors: list[str] = []
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    pg.goto((OUT / name).as_uri())
    pg.wait_for_timeout(150)
    return pg, errors


def main() -> int:
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome", headless=True)

        for name in ("guide.html", "updates.html", "about.html"):
            for width in (1440, 1024, 900, 820, 768, 390, 360, 320):
                pg, errors = page(browser, name, width)
                check(f"{name} {width}: no overflow", pg.evaluate("()=>document.documentElement.scrollWidth<=innerWidth"), "")
                check(f"{name} {width}: one h1", pg.locator("h1").count() == 1, pg.locator("h1").count())
                check(f"{name} {width}: no JS error", len(errors) == 0, errors[:2])
                if width == 390:
                    small = pg.evaluate("""() => {
                      const out=[];
                      document.querySelectorAll('body *').forEach(el=>{
                        if(!el.children.length || ['A','BUTTON','SPAN','B','TIME','P','LI'].includes(el.tagName)){
                          if(el.closest('.proto-note')||el.closest('[aria-hidden=true]')||el.closest('script')||el.closest('style')) return;
                          const cs=getComputedStyle(el);
                          if(cs.display==='none'||cs.visibility==='hidden'||cs.opacity==='0') return;
                          const r=el.getBoundingClientRect(); if(r.width<1||r.height<1) return;
                          const fs=parseFloat(cs.fontSize);
                          if(fs>0 && fs<12) out.push(el.tagName+'.'+el.className+':'+fs+':'+el.textContent.trim().slice(0,18));
                        }
                      });
                      return out.slice(0,12);
                    }""")
                    check(f"{name} 390: no visible text <12px", len(small) == 0, small)
                pg.close()

        # guide
        pg, _ = page(browser, "guide.html", 1440)
        check("guide: 4 cards", pg.locator(".guide-card").count() == 4, pg.locator(".guide-card").count())
        check("guide: 3 principles", pg.locator(".principle").count() == 3, pg.locator(".principle").count())
        check("guide: 6 related quals", pg.locator(".qual-chips a").count() == 6, pg.locator(".qual-chips a").count())
        check("guide: 4 related pages", pg.locator(".related-links a").count() == 4, pg.locator(".related-links a").count())
        check("guide: cards have CTA", pg.locator(".guide-card .card-link").count() == 4, pg.locator(".guide-card .card-link").count())
        pg.close()

        # updates interactions
        pg, _ = page(browser, "updates.html", 1440)
        check("updates: 11 cards", pg.locator(".update-item").count() == 11, pg.locator(".update-item").count())
        check("updates: 20 changes in data", pg.evaluate("()=>[...document.querySelectorAll('.update-item')].reduce((a,e)=>a+Number(e.dataset.changes),0)") == 20, "")
        check("updates: 11 detail folds", pg.locator(".update-detail").count() == 11, pg.locator(".update-detail").count())
        check("updates: initial count", "20項目・11件" in pg.locator("#updatesCount").inner_text(), pg.locator("#updatesCount").inner_text())
        check("updates: 5 tabs", pg.locator(".update-tab").count() == 5, pg.locator(".update-tab").count())
        pg.locator('.update-tab[data-cat="seido"]').click()
        pg.wait_for_timeout(80)
        check("updates: 制度 filter 2 cards", pg.locator(".update-item:not([hidden])").count() == 2, pg.locator(".update-item:not([hidden])").count())
        check("updates: 制度 filter 8 changes", "8項目・2件" in pg.locator("#updatesCount").inner_text(), pg.locator("#updatesCount").inner_text())
        pg.locator('.update-tab[data-cat="all"]').click()
        pg.locator("#updatesSearch").fill("保育士")
        pg.wait_for_timeout(80)
        check("updates: search 保育士 8 cards", pg.locator(".update-item:not([hidden])").count() == 8, pg.locator(".update-item:not([hidden])").count())
        check("updates: search 保育士 16 changes", "16項目・8件" in pg.locator("#updatesCount").inner_text(), pg.locator("#updatesCount").inner_text())
        pg.locator("#updatesSearch").fill("2級建築")
        pg.wait_for_timeout(80)
        check("updates: search 2級建築 3 cards", pg.locator(".update-item:not([hidden])").count() == 3, pg.locator(".update-item:not([hidden])").count())
        pg.locator("#updatesSearch").fill("存在しない")
        pg.wait_for_timeout(80)
        check("updates: empty state", pg.locator("#updatesEmpty").is_visible(), "")
        check("updates: empty count", "0項目・0件" in pg.locator("#updatesCount").inner_text(), pg.locator("#updatesCount").inner_text())
        pg.locator("#updatesSearch").fill("")
        pg.locator('.update-tab[data-cat="all"]').click()
        pg.locator(".update-detail summary").first.click()
        pg.wait_for_timeout(60)
        check("updates: detail opens", pg.locator(".update-detail").first.get_attribute("open") is not None, "")
        check("updates: detail table rows", pg.locator(".update-detail").first.locator("tbody tr").count() == 7, pg.locator(".update-detail").first.locator("tbody tr").count())
        pg.close()

        # about
        pg, _ = page(browser, "about.html", 1440)
        check("about: 6 sections", pg.locator(".prose h2").count() == 6, pg.locator(".prose h2").count())
        check("about: 6 toc links", pg.locator(".toc a").count() == 6, pg.locator(".toc a").count())
        ids = pg.evaluate("()=>[...document.querySelectorAll('.prose h2')].map(h=>h.id)")
        toc = pg.evaluate("()=>[...document.querySelectorAll('.toc a')].map(a=>a.getAttribute('href'))")
        check("about: toc targets match", all(("#" + i) in toc for i in ids), {"ids": ids, "toc": toc})
        check("about: callout", pg.locator(".about-lead").is_visible(), "")
        check("about: aside", pg.locator(".about-aside").is_visible(), "")
        pg.close()

        # mobile static nav / no overflow already covered; check guide nav current in mobile menu
        pg, _ = page(browser, "guide.html", 390)
        pg.click("#menuOpen")
        pg.wait_for_timeout(80)
        check("guide 390: mobile menu current", pg.locator(".mobile-menu [aria-current=page]").count() >= 1, pg.locator(".mobile-menu [aria-current=page]").count())
        pg.close()

        browser.close()

    passed = sum(1 for r in results if r["ok"])
    failed = len(results) - passed
    (ACC / "static-acceptance.json").write_text(
        json.dumps({"checked_at": "2026-12-04", "passed": passed, "failed": failed, "results": results}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"\n{passed}/{len(results)} PASS" + (f" ({failed} fail)" if failed else ""))
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
