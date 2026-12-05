"""Draw numbered review callouts on UI screenshots (evidence only, no site changes).

A legend band sits above the screenshot and a 44px gutter on the left holds the
number badges, so no callout ever covers the UI itself.
"""

from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

SRC = Path("output/ui-review-2026-12")
OUT = SRC / "annotated"
OUT.mkdir(parents=True, exist_ok=True)

FONT_BOLD = "C:/Windows/Fonts/msyhbd.ttc"
FONT_REG = "C:/Windows/Fonts/msyh.ttc"

RED = (198, 40, 40)
ORANGE = (190, 105, 0)
BLUE = (30, 90, 160)
GREEN = (38, 104, 68)
INK = (22, 32, 46)
PAPER = (251, 250, 246)
GUTTER = 44


def font(path: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(path, size)


def chip(draw: ImageDraw.ImageDraw, xy: tuple[int, int], number: int, color, r: int = 15) -> None:
    x, y = xy
    draw.ellipse((x - r, y - r, x + r, y + r), fill=color, outline=(255, 255, 255), width=2)
    nf = font(FONT_BOLD, 18)
    tb = draw.textbbox((0, 0), str(number), font=nf)
    draw.text((x - (tb[2] - tb[0]) / 2, y - (tb[3] - tb[1]) / 2 - 2), str(number), font=nf, fill=(255, 255, 255))


def make(
    name: str,
    callouts: list[tuple[tuple[int, int, int, int], int, str, tuple[int, int, int]]],
    mobile: bool = False,
    band_h: int | None = None,
) -> None:
    src = Image.open(SRC / name).convert("RGB")
    w, h = src.size
    if band_h is None:
        band_h = (80 if len(callouts) > 2 else 50) if mobile else 62
    cw = w + GUTTER
    canvas = Image.new("RGB", (cw, h + band_h), PAPER)
    canvas.paste(src, (GUTTER, band_h))
    draw = ImageDraw.Draw(canvas, "RGBA")

    draw.line((0, band_h - 1, cw, band_h - 1), fill=(210, 202, 186), width=1)
    if mobile:
        cols = 2
        cell_w = cw / cols
        rows = 2 if len(callouts) > 2 else 1
        row_h = band_h / rows
        lf = font(FONT_BOLD, 13)
        for i, (_, number, label, color) in enumerate(callouts):
            cx = int((i % cols) * cell_w + 20)
            cy = int((i // cols) * row_h + row_h / 2)
            chip(draw, (cx, cy), number, color, r=12)
            draw.text((cx + 18, cy - 9), label, font=lf, fill=INK)
    else:
        cell_w = cw / len(callouts)
        lf = font(FONT_BOLD, 17)
        for i, (_, number, label, color) in enumerate(callouts):
            cx = int(i * cell_w + 26)
            cy = band_h // 2
            chip(draw, (cx, cy), number, color, r=14)
            draw.text((cx + 22, cy - 11), label, font=lf, fill=INK)

    for (x1, y1, x2, y2), number, _label, color in callouts:
        box = (x1 + GUTTER, y1 + band_h, x2 + GUTTER, y2 + band_h)
        draw.rectangle(box, outline=color, width=4)
        chip(draw, (GUTTER // 2, y1 + band_h + 24), number, color, r=17)

    out = OUT / name.replace(".png", "-annotated.png")
    canvas.save(out)
    print(out)


def main() -> int:
    make(
        "home-desktop-fold.png",
        [
            ((160, 166, 700, 352), 1, "眉+大标题：层级重复", GREEN),
            ((845, 104, 1318, 753), 2, "图库人像：违反自有规范", BLUE),
            ((830, 157, 1268, 704), 3, "信任卡与主 CTA 抢焦点", ORANGE),
            ((0, 819, 1439, 899), 4, "Cookie 81px 压住首屏", RED),
        ],
    )
    make(
        "home-mobile-fold.png",
        [
            ((30, 150, 360, 320), 1, "标题断成 4 行", GREEN),
            ((0, 663, 389, 780), 2, "Cookie 117px", RED),
            ((0, 780, 389, 843), 3, "底栏 64px", ORANGE),
        ],
        mobile=True,
    )
    make(
        "detail-takken-desktop-fold.png",
        [
            ((820, 220, 1318, 410), 1, "标题卡右侧大片空白", BLUE),
            ((145, 531, 690, 713), 2, "KPI 仅 173px 宽，日期换行", ORANGE),
            ((932, 460, 1318, 650), 3, "状态与日期重复", GREEN),
            ((0, 819, 1439, 899), 4, "Cookie 遮挡", RED),
        ],
    )
    make(
        "compare-mobile-fold.png",
        [((32, 295, 358, 843), 1, "22 项复选框，CTA 在屏幕外", RED)],
        mobile=True,
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
