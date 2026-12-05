"""Create annotated evidence images for the prototype review (read-only inputs)."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
EVAL = ROOT / "output" / "ui-prototype-2026-12" / "eval"
OUT = ROOT / "output" / "ui-prototype-2026-12" / "annotated"
OUT.mkdir(exist_ok=True)
FONT = "C:/Windows/Fonts/msyh.ttc"
BOLD = "C:/Windows/Fonts/msyhbd.ttc"
RED = (178, 58, 46)
INK = (22, 32, 46)
PAPER = (251, 250, 246)


def f(size, bold=False):
    return ImageFont.truetype(BOLD if bold else FONT, size)


def band(draw, box, text, size=18):
    x0, y0, x1, y1 = box
    draw.rectangle(box, fill=(255, 255, 255))
    draw.text((x0 + 14, y0 + 10), text, font=f(size), fill=INK)


# 1) Desktop footer + leaked mobile menu
src = Image.open(EVAL / "home-1440-full.png").convert("RGB")
crop = src.crop((0, 2670, 1440, 3135))
W, H = crop.size
canvas = Image.new("RGB", (W, H + 132), PAPER)
canvas.paste(crop, (0, 92))
d = ImageDraw.Draw(canvas)
d.rectangle((0, 0, W, 92), fill=(255, 255, 255))
d.text((24, 12), "桌面 1440px：页脚导航失效 + 移动菜单泄漏", font=f(22, True), fill=INK)
d.text((24, 48), "① 页脚同时显示 h3 与折叠 summary，链接默认收起；② 移动菜单未在桌面隐藏，裸文本出现在页脚之后。", font=f(15), fill=(90, 100, 112))
# footer group area in source coords: y 2736-2792 => crop y 66-122 (+92)
d.rectangle((120, 92 + 60, 1320, 92 + 130), outline=RED, width=3)
d.text((500, 100), "① footer: h3 + summary 重复，链接不可见", font=f(14, True), fill=RED)
# mobile menu in source: y 2959-3111 => crop y 289-441 (+92)
d.rectangle((0, 92 + 284, W - 1, 92 + 446), outline=RED, width=3)
d.text((24, 92 + 452), "② mobile menu: display:block at desktop, height 152px", font=f(14, True), fill=RED)
canvas.save(OUT / "proto-desktop-footer-menu.png")

# 2) Tablet header + 320 header
tab = Image.open(EVAL / "home-820-fold.png").convert("RGB").crop((0, 0, 820, 80))
narrow = Image.open(EVAL / "home-320-fold.png").convert("RGB").crop((0, 0, 320, 68)).resize((640, 136), Image.LANCZOS)
W = 860
H = 92 + 80 + 92 + 136 + 40
canvas = Image.new("RGB", (W, H), PAPER)
canvas.paste(tab, (20, 92))
canvas.paste(narrow, (20, 92 + 80 + 92))
d = ImageDraw.Draw(canvas)
d.rectangle((0, 0, W, 92), fill=(255, 255, 255))
d.text((20, 12), "中间宽度断点：820px 导航折行 / 320px 横向溢出", font=f(21, True), fill=INK)
d.text((20, 48), "820px 时 5 个导航项全部变成 2 行；320px 时菜单按钮被挤出屏幕，文档宽 353px。", font=f(14), fill=(90, 100, 112))
d.rectangle((20, 92, 800, 172), outline=RED, width=3)
d.text((24, 92 + 80 + 8), "820px: 資格を探す / 試験日程 / 比較する / データ / 更新情報 全部 2 行", font=f(14, True), fill=RED)
d.rectangle((20, 92 + 80 + 92, 660, 92 + 80 + 92 + 136), outline=RED, width=3)
d.text((24, 92 + 80 + 92 + 140), "320px: 右端の検索/メニューが画面外 (right=352.9)", font=f(14, True), fill=RED)
canvas.save(OUT / "proto-responsive-defects.png")

# 3) Past date labeled next exam
src = Image.open(EVAL / "detail-1440-fold.png").convert("RGB")
crop = src.crop((900, 120, 1320, 330))
W, H = crop.size
canvas = Image.new("RGB", (640, H + 150), PAPER)
canvas.paste(crop, (20, 40))
d = ImageDraw.Draw(canvas)
d.text((20, 8), "数据语义：过去日期仍标注「次回試験日」", font=f(18, True), fill=INK)
d.rectangle((20, 40, W + 20, H + 40), outline=RED, width=3)
d.text((20, H + 52), "「2026.10.18」已过去（页面日期 2026.12.04），却写作「次回試験日」。", font=f(14), fill=RED)
d.text((20, H + 78), "应改为「2026年度 試験日（終了）」或「次回日程は未発表」。", font=f(14), fill=(90, 100, 112))
canvas.save(OUT / "proto-data-next-exam.png")

print("saved:")
for p in sorted(OUT.glob("proto-*.png")):
    print(p)
