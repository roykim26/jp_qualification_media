"""Targeted DOM checks for prototype issues (read-only)."""
import json
import pathlib
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
PROTO = ROOT / "output" / "ui-prototype-2026-12"
OUT = PROTO / "eval"
OUT.mkdir(parents=True, exist_ok=True)
PAGES = {
    "home": (PROTO / "home.html").as_uri(),
    "detail": (PROTO / "detail-takken.html").as_uri(),
}

JS = r"""
() => {
  const q = (s, r=document) => r.querySelector(s);
  const qa = (s, r=document) => Array.from(r.querySelectorAll(s));
  const rect = el => { const r=el.getBoundingClientRect(); return {x:+r.x.toFixed(1),y:+r.y.toFixed(1),w:+r.width.toFixed(1),h:+r.height.toFixed(1),right:+r.right.toFixed(1),bottom:+r.bottom.toFixed(1)}; };
  const visible = el => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
  const overflowers = qa('body *').filter(el => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && (r.right > innerWidth + 1 || r.x < -1);
  }).slice(0, 25).map(el => ({tag: el.tagName, cls: el.className && String(el.className).slice(0,60), text: (el.innerText||'').trim().slice(0,40), rect: rect(el)}));
  const footer = qa('.footer-group').map(g => {
    const d=q('details',g), sum=q('summary',g), h3=q('h3',g), ul=q('ul',g);
    const links=qa('a',g);
    return {heading:h3?h3.innerText.trim():null, h3Visible:h3?visible(h3):null, detailsOpen:d?d.open:null,
      summaryVisible:sum?visible(sum):null, summaryDisplay:sum?getComputedStyle(sum).display:null,
      ulVisible:ul?visible(ul):null, linksVisible:links.filter(visible).length,
      detailsContentDisplay: d && d.firstElementChild ? getComputedStyle(d.lastElementChild).display : null,
      rect: rect(g)};
  });
  const menu=q('.mobile-menu');
  const cookie=q('.cookie-sheet');
  return {
    w: innerWidth, scrollW: document.documentElement.scrollWidth,
    overflowers,
    footer,
    mobileMenu: menu ? {display:getComputedStyle(menu).display, visible:visible(menu), rect:rect(menu), text:(menu.innerText||'').trim().slice(0,80)} : null,
    cookie: cookie ? {rect:rect(cookie), display:getComputedStyle(cookie).display} : null,
    bodyPadding: getComputedStyle(document.body).paddingBottom,
    nav: q('.main-nav') ? qa('.main-nav a').map(a=>({text:a.innerText, rect:rect(a), lines:Math.round(a.getBoundingClientRect().height/parseFloat(getComputedStyle(a).lineHeight||16))})) : null,
  };
}
"""

with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome", headless=True)
    data = {}
    for name, url in PAGES.items():
        data[name] = {}
        for w in (1440, 820, 390, 320):
            page = b.new_page(viewport={"width": w, "height": 900 if w >= 768 else 844}, locale="ja-JP")
            page.goto(url, wait_until="load")
            page.wait_for_timeout(200)
            data[name][str(w)] = page.evaluate(JS)
            if w == 320:
                page.screenshot(path=str(OUT / f"{name}-320-fold.png"))
            if w == 820:
                page.screenshot(path=str(OUT / f"{name}-820-header.png"), clip={"x":0,"y":0,"width":820,"height":80})
            page.close()
    b.close()

(OUT / "prototype-targeted.json").write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
for name in data:
    print(f"\n=== {name} ===")
    for w, d in data[name].items():
        print(f"\n-- {w} (scroll {d['scrollW']}) --")
        print("overflowers:", [(o['tag'], o['cls'], o['rect']['x'], o['rect']['right']) for o in d['overflowers'][:8]])
        print("menu:", d['mobileMenu'])
        print("footer:", [(f['heading'], f['h3Visible'], f['detailsOpen'], f['summaryDisplay'], f['ulVisible'], f['linksVisible']) for f in d['footer']])
        print("nav:", [(n['text'], n['rect']['h'], n['lines']) for n in (d['nav'] or [])])
        print("bodyPadding:", d['bodyPadding'], "cookie:", d['cookie']['rect'] if d['cookie'] else None)
