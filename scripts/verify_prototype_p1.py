"""P1 acceptance for the two UI prototypes (read-only checks)."""
import json
import pathlib
import re

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
PROTO = ROOT / "output" / "ui-prototype-2026-12"
OUT = PROTO / "acceptance"
OUT.mkdir(parents=True, exist_ok=True)

PAPER = (251, 250, 246)


def rgb(value):
    nums = [int(x) for x in re.findall(r"\d+", value)[:3]]
    return tuple(nums)


def lum(c):
    vals = []
    for x in c:
        x = x / 255
        vals.append(x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4)
    return 0.2126 * vals[0] + 0.7152 * vals[1] + 0.0722 * vals[2]


def contrast(fg, bg):
    a, b = lum(fg), lum(bg)
    hi, lo = max(a, b), min(a, b)
    return (hi + 0.05) / (lo + 0.05)


def main():
    checks = []

    def check(name, ok, detail=""):
        checks.append({"name": name, "ok": bool(ok), "detail": str(detail)})

    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome", headless=True)
        for filename, label in [("home.html", "home"), ("detail-takken.html", "detail")]:
            url = (PROTO / filename).as_uri()
            for width in [1440, 900, 820, 390, 360, 320]:
                page = browser.new_page(viewport={"width": width, "height": 900}, locale="ja-JP")
                errors = []
                page.on("pageerror", lambda e: errors.append(str(e)))
                page.goto(url)
                page.wait_for_timeout(120)
                m = page.evaluate(
                    """() => ({
                      sw: document.documentElement.scrollWidth,
                      cw: document.documentElement.clientWidth,
                      h1: document.querySelectorAll('h1').length,
                      menuDisplay: getComputedStyle(document.getElementById('mobileMenu')).display,
                      bodyPad: getComputedStyle(document.body).paddingBottom,
                      numColor: getComputedStyle(document.querySelector('.section-head .num')).color,
                    })"""
                )
                check(f"{label} {width}: no horizontal overflow", m["sw"] == m["cw"], f"{m['sw']}>{m['cw']}")
                check(f"{label} {width}: one h1", m["h1"] == 1, m["h1"])
                check(f"{label} {width}: no JS error", not errors, errors)
                if width > 900:
                    check(f"{label} {width}: menu closed by default", m["menuDisplay"] == "none", m["menuDisplay"])
                else:
                    check(f"{label} {width}: mobile menu available", m["menuDisplay"] == "none", m["menuDisplay"])

                # section rhythm (home only; detail sections are compact fact blocks)
                if label == "home":
                    secs = page.evaluate(
                        "() => [...document.querySelectorAll('.section')].map(s => [getComputedStyle(s).paddingTop, getComputedStyle(s).paddingBottom])"
                    )
                    expected = ("72px", "72px") if width > 767 else ("48px", "48px")
                    check(f"home {width}: section top spacing", all(s[0] == expected[0] for s in secs), secs)
                    check(f"home {width}: last section bottom spacing", secs[-1][1] == expected[1], secs[-1][1])

                # section number color and contrast
                fg = rgb(m["numColor"])
                ratio = contrast(fg, PAPER)
                check(f"{label} {width}: section number indigo-60", m["numColor"] == "rgb(82, 98, 122)", m["numColor"])
                check(f"{label} {width}: section number contrast >= 4.5", ratio >= 4.5, round(ratio, 2))

                # answer table semantics
                if label == "detail":
                    at = page.evaluate(
                        """() => ({role: document.querySelector('.answer-table').getAttribute('role'),
                                  items: document.querySelectorAll('.answer-table [role="listitem"]').length,
                                  tableCells: document.querySelectorAll('.answer-table [role="rowheader"]').length})"""
                    )
                    check("detail: AnswerTable role=list", at["role"] == "list", at)
                    check("detail: AnswerTable has 4 listitems", at["items"] == 4, at)
                    check("detail: no invalid rowheader roles", at["tableCells"] == 0, at)

                # all visible text is at least 12px on mobile
                if width <= 767:
                    small = page.evaluate(
                        """() => [...document.querySelectorAll('body *')]
                          .filter(el => el.offsetParent !== null)
                          .filter(el => !el.closest('.proto-note') && !el.classList.contains('check'))
                          .filter(el => [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()))
                          .map(el => ({tag: el.tagName, cls: typeof el.className === 'string' ? el.className : '',
                                       size: parseFloat(getComputedStyle(el).fontSize),
                                       text: el.textContent.trim().slice(0, 20)}))
                          .filter(x => x.size < 12)"""
                    )
                    check(f"{label} {width}: no visible text below 12px", not small, small[:5])

                # footer desktop/mobile state
                footer = page.evaluate(
                    """() => {
                      const g = document.querySelector('.footer-group');
                      return {open: g.querySelector('details').open,
                              summary: getComputedStyle(g.querySelector('summary')).display,
                              h3: getComputedStyle(g.querySelector('h3')).display,
                              link: g.querySelector('a').getBoundingClientRect().height};
                    }"""
                )
                if width > 767:
                    check(f"{label} {width}: footer links visible", footer["open"] and footer["summary"] == "none" and footer["link"] > 0, footer)
                else:
                    check(f"{label} {width}: footer collapsed", not footer["open"] and footer["h3"] == "none", footer)

                if width in (390, 320):
                    page.screenshot(path=str(OUT / f"p1-{label}-{width}-fold.png"))

                page.close()

            # cookie reserve + menu behavior
            page = browser.new_page(viewport={"width": 390, "height": 844}, locale="ja-JP")
            page.goto(url)
            page.wait_for_timeout(120)
            before = page.evaluate("() => getComputedStyle(document.body).paddingBottom")
            page.click("#cookieNecessary")
            page.wait_for_timeout(80)
            after = page.evaluate(
                """() => ({pad: getComputedStyle(document.body).paddingBottom,
                          hidden: getComputedStyle(document.getElementById('cookieSheet')).display === 'none',
                          consent: document.body.classList.contains('consent-done'),
                          h: document.documentElement.scrollHeight})"""
            )
            check(f"{label}: cookie before consent reserves 150px", before == "150px", before)
            check(f"{label}: cookie after consent leaves only nav 64px", after["pad"] == "64px", after)
            check(f"{label}: cookie hidden after choice", after["hidden"] and after["consent"], after)

            page.click("#menuOpen")
            page.wait_for_timeout(80)
            menu = page.evaluate(
                """() => ({open: document.getElementById('mobileMenu').classList.contains('open'),
                          active: document.activeElement.id,
                          overflow: getComputedStyle(document.body).overflow,
                          aria: document.getElementById('mobileMenu').getAttribute('aria-hidden'),
                          expanded: document.getElementById('menuOpen').getAttribute('aria-expanded'),
                          role: document.getElementById('mobileMenu').getAttribute('role'),
                          modal: document.getElementById('mobileMenu').getAttribute('aria-modal')})"""
            )
            check(f"{label}: menu opens", menu["open"], menu)
            check(f"{label}: focus moves to close button", menu["active"] == "menuClose", menu["active"])
            check(f"{label}: background scroll locked", menu["overflow"] == "hidden", menu["overflow"])
            check(f"{label}: menu modal semantics", menu["role"] == "dialog" and menu["modal"] == "true", menu)
            nested_dialogs = page.evaluate("document.querySelectorAll('#mobileMenu [role=dialog]').length")
            check(f"{label}: no nested dialog", nested_dialogs == 0, nested_dialogs)

            page.focus("#menuClose")
            page.keyboard.press("Shift+Tab")
            page.wait_for_timeout(50)
            loop_back = page.evaluate("() => document.activeElement.textContent.trim()")
            check(f"{label}: Shift+Tab wraps to last menu link", "プライバシーポリシー" in loop_back, loop_back)

            page.keyboard.press("Tab")  # now last -> first focusable (close)
            page.wait_for_timeout(50)
            loop_fwd = page.evaluate("() => document.activeElement.id")
            check(f"{label}: Tab wraps to close button", loop_fwd == "menuClose", loop_fwd)

            page.keyboard.press("Escape")
            page.wait_for_timeout(80)
            closed = page.evaluate(
                """() => ({open: document.getElementById('mobileMenu').classList.contains('open'),
                          overflow: getComputedStyle(document.body).overflow,
                          active: document.activeElement.id,
                          expanded: document.getElementById('menuOpen').getAttribute('aria-expanded')})"""
            )
            check(f"{label}: Esc closes and restores focus", not closed["open"] and closed["overflow"] == "visible" and closed["active"] == "menuOpen" and closed["expanded"] == "false", closed)

            page.click("#menuOpen")
            page.wait_for_timeout(60)
            page.set_viewport_size({"width": 1024, "height": 900})
            page.wait_for_timeout(120)
            resize = page.evaluate("() => ({open: document.getElementById('mobileMenu').classList.contains('open'), overflow: getComputedStyle(document.body).overflow})")
            check(f"{label}: desktop resize closes menu", not resize["open"] and resize["overflow"] == "visible", resize)

            page.screenshot(path=str(OUT / f"p1-{label}-390-footer-consented.png"), full_page=False)
            page.close()

        browser.close()

    passed = sum(1 for c in checks if c["ok"])
    result = {"total": len(checks), "passed": passed, "failed": len(checks) - passed, "checks": checks}
    (OUT / "p1-acceptance.json").write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    for c in checks:
        print(("PASS " if c["ok"] else "FAIL ") + c["name"] + (f"  [{c['detail']}]" if c["detail"] else ""))
    print(f"\n{passed}/{len(checks)} PASS")
    raise SystemExit(0 if passed == len(checks) else 1)


if __name__ == "__main__":
    main()
