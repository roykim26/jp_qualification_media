"""Read-only UI metrics audit for shikakucheck.com.

Collects evidence for the December 2026 design review:
- tiny text (< 13px) usage
- interactive targets below 44px / below 24px
- heading structure
- image alt text
- approximate text contrast against nearest opaque ancestor background
- 320px horizontal overflow

Run: python scripts/ui_audit_metrics.py
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

BASE = "https://shikakucheck.com"
OUT = Path("output/ui-review-2026-12")
PAGES = {
    "home": "/",
    "catalog": "/shikaku/",
    "detail": "/shikaku/takken/",
    "schedule": "/schedule/",
    "compare": "/compare/",
    "pass-rate": "/pass-rate/",
    "updates": "/updates/",
    "guide": "/guide/",
}

JS = r"""
() => {
  const visible = (el) => {
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0 && parseFloat(s.opacity) > 0;
  };
  const directText = (el) => [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join(' ').trim();

  const tiny = [];
  for (const el of document.querySelectorAll('body *')) {
    if (!visible(el)) continue;
    const t = directText(el);
    if (!t) continue;
    const fs = parseFloat(getComputedStyle(el).fontSize);
    if (fs < 13) tiny.push({ tag: el.tagName.toLowerCase(), cls: el.className && el.className.toString().slice(0, 60), text: t.slice(0, 40), fs });
  }

  const smallTargets = [];
  for (const el of document.querySelectorAll('a[href], button, summary, select, input:not([type=hidden]), textarea')) {
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    const label = (el.getAttribute('aria-label') || el.textContent || el.value || '').trim().replace(/\s+/g, ' ').slice(0, 48);
    const item = { tag: el.tagName.toLowerCase(), cls: (el.className || '').toString().slice(0, 60), label, w: Math.round(r.width), h: Math.round(r.height) };
    if (r.width < 44 || r.height < 44) smallTargets.push({ ...item, lt44: true });
    if (r.width < 24 || r.height < 24) smallTargets.push({ ...item, lt24: true });
  }

  const headings = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')]
    .filter(visible)
    .map(h => ({ level: +h.tagName[1], text: h.textContent.trim().replace(/\s+/g, ' ').slice(0, 60) }));

  const imgs = [...document.images].map(i => ({ src: i.currentSrc.slice(-60), alt: i.getAttribute('alt'), w: i.naturalWidth, h: i.naturalHeight }));

  const parse = (c) => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(',').map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const lum = ({ r, g, b }) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const bgOf = (el) => {
    let n = el;
    const stack = [];
    while (n) {
      const c = parse(getComputedStyle(n).backgroundColor);
      if (c && c.a > 0) {
        stack.push(c);
        if (c.a >= 0.999) break;
      }
      n = n.parentElement;
    }
    if (!stack.length) return { r: 255, g: 255, b: 255 };
    let out = stack[stack.length - 1];
    for (let i = stack.length - 2; i >= 0; i--) {
      const top = stack[i];
      out = { r: top.r * top.a + out.r * (1 - top.a), g: top.g * top.a + out.g * (1 - top.a), b: top.b * top.a + out.b * (1 - top.a) };
    }
    return out;
  };
  const ratio = (a, b) => {
    const l1 = lum(a), l2 = lum(b);
    return Math.round(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)) * 100) / 100;
  };
  const contrast = [];
  const seen = new Set();
  for (const el of document.querySelectorAll('body *')) {
    if (!visible(el)) continue;
    const t = directText(el);
    if (!t || t.length < 2) continue;
    const s = getComputedStyle(el);
    const fs = parseFloat(s.fontSize);
    const fw = parseInt(s.fontWeight, 10) || 400;
    const fg = parse(s.color);
    if (!fg) continue;
    const bg = bgOf(el);
    const cr = ratio(fg, bg);
    const large = fs >= 24 || (fs >= 18.66 && fw >= 700);
    const need = large ? 3 : 4.5;
    if (cr < need) {
      const key = `${s.color}|${fs}|${t.slice(0, 20)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      contrast.push({ text: t.slice(0, 40), cls: (el.className || '').toString().slice(0, 60), fs, fw, fg: s.color, bg: `rgb(${Math.round(bg.r)}, ${Math.round(bg.g)}, ${Math.round(bg.b)})`, ratio: cr, need });
    }
  }

  return {
    nodeCount: document.querySelectorAll('*').length,
    docHeight: document.documentElement.scrollHeight,
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    tiny, smallTargets, headings, imgs, contrast,
  };
}
"""


def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    report: dict[str, object] = {}
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome", headless=True)
        for label, path in PAGES.items():
            for viewport_name, viewport in (("desktop", {"width": 1440, "height": 900}), ("mobile", {"width": 390, "height": 844}), ("narrow", {"width": 320, "height": 720})):
                ctx = browser.new_context(viewport=viewport, locale="ja-JP", timezone_id="Asia/Tokyo")
                page = ctx.new_page()
                page.goto(BASE + path, wait_until="networkidle", timeout=60000)
                if viewport_name != "narrow":
                    data = page.evaluate(JS)
                else:
                    data = {
                        "docHeight": page.evaluate("document.documentElement.scrollHeight"),
                        "scrollWidth": page.evaluate("document.documentElement.scrollWidth"),
                        "clientWidth": page.evaluate("document.documentElement.clientWidth"),
                    }
                report[f"{label}:{viewport_name}"] = data
                print(f"{label:10s} {viewport_name:7s} nodes={data.get('nodeCount', '-'):>5} h={data.get('docHeight'):>5} sw={data.get('scrollWidth')} cw={data.get('clientWidth')}")
                ctx.close()
        browser.close()

    # aggregate view
    summary = {}
    for key, data in report.items():
        if not isinstance(data, dict) or "tiny" not in data:
            continue
        tiny = data["tiny"]
        small = data["smallTargets"]
        summary[key] = {
            "tinyCount": len(tiny),
            "tinySamples": tiny[:8],
            "smallTargetCount": len(small),
            "smallTargetLt24Count": sum(1 for x in small if x.get("lt24")),
            "smallTargetSamples": small[:10],
            "h1": [h["text"] for h in data["headings"] if h["level"] == 1],
            "headingOutline": data["headings"][:18],
            "imageAltMissing": [i for i in data["imgs"] if i["alt"] is None],
            "contrastFailCount": len(data["contrast"]),
            "contrastSamples": data["contrast"][:12],
        }
    (OUT / "audit-summary.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    (OUT / "audit-raw.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print("\nWrote", OUT / "audit-summary.json")
    return 0


if __name__ == "__main__":
    sys.exit(main())
