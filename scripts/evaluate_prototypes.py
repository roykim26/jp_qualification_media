"""Read-only evaluation of the two UI prototypes.

Measures layout, breakpoint overflow, cookie/footer behavior and captures
tablet + desktop evidence. Does not modify the prototypes.
"""
import json
import pathlib
import sys

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
PROTO = ROOT / "output" / "ui-prototype-2026-12"
OUT = PROTO / "eval"
OUT.mkdir(parents=True, exist_ok=True)

PAGES = {
    "home": (PROTO / "home.html").as_uri(),
    "detail": (PROTO / "detail-takken.html").as_uri(),
}
VIEWPORTS = [1440, 1024, 900, 820, 768, 390, 320]

JS = r"""
() => {
  const q = (s, r=document) => r.querySelector(s);
  const qa = (s, r=document) => Array.from(r.querySelectorAll(s));
  const rect = el => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return {x:+r.x.toFixed(1), y:+r.y.toFixed(1), w:+r.width.toFixed(1), h:+r.height.toFixed(1),
            bottom:+r.bottom.toFixed(1), right:+r.right.toFixed(1)};
  };
  const cs = el => el ? getComputedStyle(el) : null;
  const body = document.body;
  const html = document.documentElement;
  const cookie = q('.cookie-sheet');
  const nav = q('.bottom-nav');
  const header = q('.header-inner');
  const navMain = q('.main-nav');
  const search = q('.header-search');
  const brand = q('.brand');
  const out = {
    title: document.title,
    viewport: {w: innerWidth, h: innerHeight},
    scroll: {w: html.scrollWidth, h: html.scrollHeight, cw: html.clientWidth, ch: html.clientHeight},
    bodyPaddingBottom: cs(body).paddingBottom,
    overflowX: html.scrollWidth > html.clientWidth,
    header: {
      rect: rect(header),
      brand: rect(brand),
      nav: rect(navMain),
      search: rect(search),
      overflows: header ? header.scrollWidth > header.clientWidth + 1 : null,
      gap: header ? cs(header).gap : null,
    },
    cookie: cookie ? {
      display: cs(cookie).display,
      visibility: cs(cookie).visibility,
      rect: rect(cookie),
      height: +cookie.getBoundingClientRect().height.toFixed(1),
      bottom: cs(cookie).bottom,
      text: q('.cookie-text') ? q('.cookie-text').innerText.trim().length : 0,
      actions: rect(q('.cookie-actions')),
      bodyReserve: cs(body).paddingBottom,
    } : null,
    bottomNav: nav ? {display: cs(nav).display, rect: rect(nav), h: +nav.getBoundingClientRect().height.toFixed(1)} : null,
    footer: qa('.footer-group').map(g => {
      const d = q('details', g);
      const h3 = q('h3', g);
      const sum = q('summary', g);
      return {
        heading: h3 ? h3.innerText.trim() : null,
        h3Display: h3 ? cs(h3).display : null,
        detailsOpen: d ? d.open : null,
        summaryDisplay: sum ? cs(sum).display : null,
        summaryRect: rect(sum),
        ulDisplay: q('ul', g) ? cs(q('ul', g)).display : null,
        linkCount: qa('a', g).length,
        visibleLinks: qa('a', g).filter(a => a.getBoundingClientRect().height > 0).length,
        rect: rect(g),
      };
    }),
    sections: qa('.section').map(s => ({
      id: s.id,
      num: q('.num', s) ? q('.num', s).innerText.trim() : null,
      numColor: q('.num', s) ? cs(q('.num', s)).color : null,
      h2: q('h2', s) ? q('h2', s).innerText.trim() : null,
      rect: rect(s),
      padding: cs(s).padding,
      marginBottom: cs(s).marginBottom,
      table: rect(q('.fact-table', s)),
    })),
    cards: qa('.qual-card').map(c => {
      const titleWrap = q('.qual-card-title', c);
      const h3 = q('h3', c);
      return {
        title: h3 ? h3.innerText.trim() : null,
        hasTitleWrap: !!titleWrap,
        card: rect(c),
        h3: rect(h3),
        titleWrap: rect(titleWrap),
        answerGrid: rect(q('.answer-grid', c)),
        state: q('.state-badge', c) ? q('.state-badge', c).innerText.trim() : null,
      };
    }),
    answerTable: q('.answer-table') ? {
      rect: rect(q('.answer-table')),
      role: q('.answer-table').getAttribute('role'),
      cells: qa('.answer-cell').map(c => ({role: c.getAttribute('role'), rect: rect(c), text: c.innerText.trim().replace(/\s+/g, ' ')})),
    } : null,
    hero: q('.hero') ? {rect: rect(q('.hero')), h1: rect(q('h1')), board: rect(q('.board'))} : null,
    detailGrid: q('.detail-grid') ? {rect: rect(q('.detail-grid')), main: rect(q('.detail-main')), aside: rect(q('.detail-aside'))} : null,
    titleArea: q('.title-area') ? {rect: rect(q('.title-area')), h1: rect(q('.title-area h1'))} : null,
    tables: qa('.fact-table').map(t => ({rows: t.querySelectorAll('tr').length, rect: rect(t)})),
    longfolds: qa('details.longfold').map(d => ({open: d.open, summaryDisplay: cs(q('summary', d)).display, rect: rect(d)})),
    counts: {
      qualCards: qa('.qual-card').length,
      sections: qa('.section').length,
      factRows: qa('.fact-table tr').length,
      sources: qa('.source-list li').length,
      fieldTiles: qa('.field-tile').length,
      updateRows: qa('.update-row').length,
    },
  };
  return out;
}
"""

results = {}
with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome", headless=True)
    for name, url in PAGES.items():
        results[name] = {}
        for width in VIEWPORTS:
            page = browser.new_page(viewport={"width": width, "height": 900 if width >= 768 else 844},
                                    locale="ja-JP", timezone_id="Asia/Tokyo")
            page.goto(url, wait_until="load")
            page.wait_for_timeout(250)
            data = page.evaluate(JS)
            results[name][str(width)] = data
            if width in (1440, 820, 390):
                page.screenshot(path=str(OUT / f"{name}-{width}-fold.png"))
                page.screenshot(path=str(OUT / f"{name}-{width}-full.png"), full_page=True)
            page.close()
    browser.close()

(OUT / "prototype-eval.json").write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8")

for name in results:
    print(f"\n=== {name} ===")
    for width, d in results[name].items():
        hdr = d["header"]
        cookie = d["cookie"]
        print(
            f"{width:>4}: scroll={d['scroll']['w']}x{d['scroll']['h']} overflowX={d['overflowX']} "
            f"cookie={cookie['height'] if cookie else None} reserve={d['bodyPaddingBottom']} "
            f"headerOverflow={hdr['overflows']} search={hdr['search']['w'] if hdr['search'] else None} "
            f"footerVisible={[f['visibleLinks'] for f in d['footer']]} "
            f"cards={d['counts']['qualCards']} sections={d['counts']['sections']}"
        )
