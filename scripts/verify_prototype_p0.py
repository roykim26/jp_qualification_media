"""P0 acceptance checks for the two UI prototypes.

Read-only: opens the local HTML files in Chrome, asserts the five P0 fixes and
writes acceptance screenshots. No production files are touched.
"""
from __future__ import annotations

import json
import pathlib
import sys

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
PROTO = ROOT / "output" / "ui-prototype-2026-12"
OUT = PROTO / "acceptance"
OUT.mkdir(parents=True, exist_ok=True)

PAGES = {
    "home": PROTO / "home.html",
    "detail": PROTO / "detail-takken.html",
}
WIDTHS = [1440, 1024, 901, 900, 820, 768, 390, 360, 320]
FAILS: list[str] = []
RESULTS: list[dict] = []


def check(cond: bool, label: str, detail: str = "") -> None:
    RESULTS.append({"label": label, "pass": bool(cond), "detail": detail})
    if not cond:
        FAILS.append(f"{label} {detail}".strip())
    print(("PASS  " if cond else "FAIL  ") + label + (f"  [{detail}]" if detail else ""))


def open_page(browser, url: pathlib.Path, width: int, height: int = 900):
    page = browser.new_page(viewport={"width": width, "height": height}, locale="ja-JP")
    errors: list[str] = []
    page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
    page.on("console", lambda m: errors.append(f"console.{m.type}: {m.text}") if m.type == "error" else None)
    page.goto(url.as_uri(), wait_until="load")
    page.wait_for_timeout(80)
    return page, errors


with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome", headless=True)

    for name, path in PAGES.items():
        print(f"\n=== {name} ===")
        for width in WIDTHS:
            page, errors = open_page(browser, path, width)
            m = page.evaluate(
                """() => {
                  const nav = [...document.querySelectorAll('.main-nav a')];
                  const menuBtn = document.querySelector('.header-menu-btn');
                  const mobileMenu = document.getElementById('mobileMenu');
                  const header = document.querySelector('.header-inner');
                  return {
                    docW: document.documentElement.scrollWidth,
                    winW: window.innerWidth,
                    headerSW: header.scrollWidth,
                    headerCW: header.clientWidth,
                    navLines: nav.map(a => a.getClientRects().length),
                    menuBtn: getComputedStyle(menuBtn).display,
                    mobileMenu: getComputedStyle(mobileMenu).display,
                    h1: document.querySelectorAll('h1').length,
                  };
                }"""
            )
            check(m["docW"] <= m["winW"], f"{name} {width}: no horizontal overflow", f"{m['docW']}>{m['winW']}")
            check(m["headerSW"] <= m["headerCW"], f"{name} {width}: header fits", f"{m['headerSW']}>{m['headerCW']}")
            if width <= 900:
                check(m["menuBtn"] != "none", f"{name} {width}: menu button visible")
                check(all(n == 0 for n in m["navLines"]), f"{name} {width}: desktop nav hidden", str(m["navLines"]))
            else:
                check(m["menuBtn"] == "none", f"{name} {width}: menu button hidden")
                check(m["navLines"] and all(n == 1 for n in m["navLines"]), f"{name} {width}: nav on one line", str(m["navLines"]))
            if width >= 1024:
                check(m["mobileMenu"] == "none", f"{name} {width}: mobile menu not leaking")
            check(m["h1"] == 1, f"{name} {width}: one h1", str(m["h1"]))
            check(not errors, f"{name} {width}: no JS/console errors", "; ".join(errors[:2]))
            page.close()

        # Desktop footer: open, summary hidden, links visible
        page, errors = open_page(browser, path, 1440)
        footer = page.evaluate(
            """() => [...document.querySelectorAll('.footer-group')].map(g => {
              const d = g.querySelector('details');
              const s = g.querySelector('summary');
              const a = g.querySelector('ul a');
              return { open: d.open, summary: getComputedStyle(s).display,
                       summaryH: s.getBoundingClientRect().height,
                       linkH: a ? a.getBoundingClientRect().height : 0 };
            })"""
        )
        check(all(x["open"] for x in footer), f"{name} 1440: footer details open")
        check(all(x["summary"] == "none" and x["summaryH"] == 0 for x in footer), f"{name} 1440: footer summary hidden")
        check(all(x["linkH"] > 0 for x in footer), f"{name} 1440: footer links visible", str([x["linkH"] for x in footer]))
        page.screenshot(path=str(OUT / f"{name}-1440-footer.png"))
        page.close()

        # Mobile footer: collapsed summary, opens on click
        page, errors = open_page(browser, path, 390)
        page.evaluate("document.getElementById('cookieNecessary').click()")
        page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
        before = page.evaluate(
            """() => { const g=document.querySelector('.footer-group'); const d=g.querySelector('details');
              return {open:d.open, h3:getComputedStyle(g.querySelector('h3')).display,
                      summary:getComputedStyle(g.querySelector('summary')).display,
                      linkH:g.querySelector('ul a').getBoundingClientRect().height}; }"""
        )
        check(before["open"] is False, f"{name} 390: footer collapsed")
        check(before["h3"] == "none", f"{name} 390: footer h3 hidden")
        check(before["summary"] == "flex", f"{name} 390: footer summary shown")
        page.click(".footer-group summary")
        after = page.evaluate(
            """() => { const g=document.querySelector('.footer-group'); const d=g.querySelector('details');
              return {open:d.open, linkH:g.querySelector('ul a').getBoundingClientRect().height}; }"""
        )
        check(after["open"] is True and after["linkH"] > 0, f"{name} 390: footer opens")
        page.screenshot(path=str(OUT / f"{name}-390-footer-open.png"))
        page.close()

        # Mobile/tablet menu opens and closes
        for width in (900, 820, 768, 390, 320):
            page, errors = open_page(browser, path, width)
            page.click("#menuOpen")
            page.wait_for_timeout(80)
            opened = page.evaluate(
                """() => { const m=document.getElementById('mobileMenu'); const r=m.getBoundingClientRect();
                  const panel=document.querySelector('.mobile-menu-panel').getBoundingClientRect();
                  return {display:getComputedStyle(m).display, w:r.width, panelW:panel.width,
                          aria:m.getAttribute('aria-hidden'), expanded:document.getElementById('menuOpen').getAttribute('aria-expanded')}; }"""
            )
            check(opened["display"] == "block" and opened["panelW"] > 0, f"{name} {width}: menu opens", json.dumps(opened))
            check(opened["aria"] == "false" and opened["expanded"] == "true", f"{name} {width}: menu aria state")
            page.keyboard.press("Escape")
            page.wait_for_timeout(80)
            closed = page.evaluate(
                """() => { const m=document.getElementById('mobileMenu');
                  return {display:getComputedStyle(m).display, aria:m.getAttribute('aria-hidden')}; }"""
            )
            check(closed["display"] == "none" and closed["aria"] == "true", f"{name} {width}: menu closes on Esc")
            page.screenshot(path=str(OUT / f"{name}-{width}-menu.png"))
            if width <= 390:
                page.click("#menuOpenBottom")
                page.wait_for_timeout(80)
                bottom_open = page.evaluate(
                    """() => ({display:getComputedStyle(document.getElementById('mobileMenu')).display,
                               expanded:document.getElementById('menuOpen').getAttribute('aria-expanded')})"""
                )
                check(bottom_open["display"] == "block" and bottom_open["expanded"] == "true", f"{name} {width}: bottom nav opens menu")
                page.click("#menuClose")
                page.wait_for_timeout(80)
                check(
                    page.evaluate("getComputedStyle(document.getElementById('mobileMenu')).display") == "none",
                    f"{name} {width}: close button works",
                )
            page.close()

        # Data semantics: no past 2026 date labelled "次回試験日"
        page, errors = open_page(browser, path, 1440)
        bad = page.evaluate(
            """() => [...document.querySelectorAll('.answer-cell')].filter(c => {
                  const b=c.querySelector('b'); const v=c.querySelector('.v');
                  return b && /次回試験日/.test(b.textContent) && v && /^2026\\./.test(v.textContent.trim());
                }).map(c => c.textContent.trim())"""
        )
        check(not bad, f"{name}: no past 2026 date labelled 次回試験日", str(bad))
        if name == "detail":
            label = page.evaluate("""() => document.querySelector('.answer-cell b').textContent""")
            check(label == "2026年度 試験日", f"{name}: exam-date label corrected", label)
        else:
            future = page.evaluate(
                """() => [...document.querySelectorAll('.answer-cell')].filter(c => {
                      const b=c.querySelector('b'); const v=c.querySelector('.v');
                      return b && /次回試験日/.test(b.textContent) && v && /^2027\\./.test(v.textContent.trim());
                    }).length"""
            )
            check(future == 2, f"{name}: future 2027 dates keep 次回試験日", str(future))
        page.close()

    # 320 header target specifically in viewport
    for name, path in PAGES.items():
        page, errors = open_page(browser, path, 320)
        right = page.evaluate(
            """() => { const b=document.querySelector('#menuOpen').getBoundingClientRect();
              return {right:b.right, win:window.innerWidth}; }"""
        )
        check(right["right"] <= right["win"], f"{name} 320: menu button inside viewport", json.dumps(right))
        page.close()

    browser.close()

(OUT / "acceptance.json").write_text(json.dumps({"results": RESULTS, "fails": FAILS}, ensure_ascii=False, indent=2), encoding="utf-8")
print("\n" + ("ALL PASS" if not FAILS else f"FAILED: {len(FAILS)}"))
for f in FAILS:
    print(" -", f)
sys.exit(1 if FAILS else 0)
