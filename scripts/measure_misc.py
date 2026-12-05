from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(channel="chrome", headless=True)
    for url, sel in [("https://shikakucheck.com/pass-rate/", ".pass-rate-table"), ("https://shikakucheck.com/guide/", ".editorial-body"), ("https://shikakucheck.com/guide/", ".editorial-container")]:
        pg=b.new_page(viewport={"width":1440,"height":900}); pg.goto(url, wait_until="networkidle")
        print(url, sel, pg.evaluate("s=>{const e=document.querySelector(s); if(!e) return null; const r=e.getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height}}", sel))
        pg.close()
    b.close()
