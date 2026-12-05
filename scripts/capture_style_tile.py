from pathlib import Path
from playwright.sync_api import sync_playwright

html = Path("output/ui-review-2026-12/style-tile.html").resolve().as_uri()
out = Path("output/ui-review-2026-12/style-tile.png")
with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome", headless=True)
    page = browser.new_page(viewport={"width": 1440, "height": 1100}, device_scale_factor=1)
    page.goto(html, wait_until="networkidle", timeout=60000)
    page.evaluate("document.fonts.ready")
    page.wait_for_timeout(1200)
    page.screenshot(path=str(out), full_page=True)
    print(out, page.evaluate("document.body.scrollHeight"))
    browser.close()
