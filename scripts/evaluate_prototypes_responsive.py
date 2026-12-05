"""Read-only responsive/data checks; prints ASCII only."""
import pathlib
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
PROTO = ROOT / "output" / "ui-prototype-2026-12"
URLS = {"home": (PROTO / "home.html").as_uri(), "detail": (PROTO / "detail-takken.html").as_uri()}

JS = r"""
() => {
  const out = {};
  const nav = Array.from(document.querySelectorAll('.main-nav a'));
  out.nav = nav.map(a => {
    const r = document.createRange(); r.selectNodeContents(a);
    const rects = Array.from(r.getClientRects());
    return {text: a.textContent.trim(), lines: rects.length, rects: rects.map(x => [Math.round(x.x), Math.round(x.y), Math.round(x.width), Math.round(x.height)])};
  });
  const fg = document.querySelector('.footer-group');
  if (fg) {
    const sum = fg.querySelector('summary');
    const ul = fg.querySelector('ul');
    const link = fg.querySelector('a');
    out.footer = {
      detailsOpen: fg.querySelector('details').open,
      summaryRects: Array.from(sum.getClientRects()).length,
      ulRects: Array.from(ul.getClientRects()).length,
      linkRects: link ? Array.from(link.getClientRects()).length : null,
      ulOffsetHeight: ul.offsetHeight,
      linkOffsetHeight: link ? link.offsetHeight : null,
    };
  }
  const menu = document.querySelector('.mobile-menu');
  out.menu = menu ? {display: getComputedStyle(menu).display, rects: Array.from(menu.getClientRects()).length, height: menu.offsetHeight} : null;
  out.cookie = document.querySelector('.cookie-sheet') ? {h: document.querySelector('.cookie-sheet').offsetHeight, bodyPad: getComputedStyle(document.body).paddingBottom} : null;
  return out;
}
"""

with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome", headless=True)
    for name, url in URLS.items():
        print("\n=== " + name + " ===")
        for w in (1440, 1024, 900, 820, 768, 390, 375, 360, 320):
            page = b.new_page(viewport={"width": w, "height": 900}, locale="ja-JP")
            page.goto(url, wait_until="load")
            page.wait_for_timeout(150)
            d = page.evaluate(JS)
            print(f"{w}: nav={[(n['text'], n['lines']) for n in d['nav']]} menu={d['menu']} footer={d.get('footer')} cookie={d['cookie']}")
            page.close()
        # consent-persisted body padding check at 390
        ctx = b.new_context(viewport={"width": 390, "height": 844}, locale="ja-JP")
        page = ctx.new_page()
        page.goto(url, wait_until="load")
        page.evaluate("localStorage.setItem('sc-consent','all')")
        page.reload(wait_until="load")
        page.wait_for_timeout(150)
        print("390 with consent:", page.evaluate("() => ({pad:getComputedStyle(document.body).paddingBottom, cookie:!!document.querySelector('.cookie-sheet'), display:document.querySelector('.cookie-sheet')?getComputedStyle(document.querySelector('.cookie-sheet')).display:null, scrollH:document.documentElement.scrollHeight})"))
        ctx.close()
    b.close()
