"""Measure specific layout facts for the UI review report (read-only)."""

from __future__ import annotations

import json
from pathlib import Path

from playwright.sync_api import sync_playwright

BASE = "https://shikakucheck.com"
OUT = Path("output/ui-review-2026-12")
TARGETS = {
    "home": "/",
    "catalog": "/shikaku/",
    "detail": "/shikaku/takken/",
    "schedule": "/schedule/",
    "compare": "/compare/",
    "pass-rate": "/pass-rate/",
}


def measure(page):
    return page.evaluate(
        r"""
() => {
  const rect = (sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: Math.round(r.x), y: Math.round(r.y + scrollY), w: Math.round(r.width), h: Math.round(r.height) };
  };
  const css = (sel, props) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const s = getComputedStyle(el);
    const out = {};
    for (const p of props) out[p] = s.getPropertyValue(p);
    return out;
  };
  const count = (sel) => document.querySelectorAll(sel).length;
  const cookie = rect('.cookie-banner');
  const nav = rect('.mobile-bottom-nav');
  return {
    cookie,
    mobileNav: nav,
    viewport: { w: innerWidth, h: innerHeight },
    hero: rect('.home-hero'),
    heroTitle: rect('.home-hero h1'),
    heroTitleFont: css('.home-hero h1', ['font-family', 'font-size', 'line-height', 'font-weight', 'letter-spacing']),
    bodyFont: css('body', ['font-family', 'font-size', 'line-height', 'color', 'background-color']),
    h1Font: css('h1', ['font-family', 'font-size', 'line-height', 'font-weight', 'letter-spacing']),
    cardCount: count('.home-qualification'),
    directoryCount: count('.directory-card'),
    scheduleEvents: count('.schedule-event'),
    compareChoices: count('.compare-choice'),
    passRateRows: count('.pass-rate-table tbody tr'),
    factCards: count('.fact'),
    verifiedBadges: [...document.querySelectorAll('.badge, .tag, [class*=verified]')].filter(e => (e.textContent || '').includes('公式確認済み')).length,
    scheduleEvent: rect('.schedule-event'),
    scheduleEventInner: rect('.schedule-event > div'),
    detailHero: rect('.page-hero'),
    detailHeroTitle: rect('.detail-hero h1'),
    detailKpi: rect('.detail-kpi'),
    firstFoldBottom: scrollY + innerHeight,
    officialNotice: [...document.querySelectorAll('p,span')].map(e => e.textContent.trim()).filter(t => t.includes('非公式')).slice(0, 5),
  };
}
"""
    )


def main() -> int:
    data = {}
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome", headless=True)
        for label, path in TARGETS.items():
            for vp_name, vp in (("desktop", {"width": 1440, "height": 900}), ("mobile", {"width": 390, "height": 844})):
                ctx = browser.new_context(viewport=vp, locale="ja-JP", timezone_id="Asia/Tokyo")
                page = ctx.new_page()
                page.goto(BASE + path, wait_until="networkidle", timeout=60000)
                data[f"{label}:{vp_name}"] = measure(page)
                ctx.close()
        browser.close()
    (OUT / "layout-facts.json").write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(data, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
