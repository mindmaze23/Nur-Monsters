"""Lay out every AR sticker on A4 pages for printing and cutting, as one PDF.

Run from the repository root:
  python tools/ar/sheets.py ../ar-stickers.pdf        the full cards (picture, name, QR), 6 cm wide, in colour
  python tools/ar/sheets.py --qr ../ar-qr.pdf         only the QR codes, 4.5 cm, black and white
  python tools/ar/sheets.py --qr ../ar-qr-new.pdf 01 03   only these monsters
Reads the monsters listed in media/ar/monsters.js. Every sticker has a dashed cut line, and under it the
monster's name and where it goes. Print at actual size (100%), not "fit to page".
A QR-only sticker opens the monster and its "on the floor" mode; "on the sticker" tracks the full card
(card-NN.mind is compiled from card-NN.png), so it needs the full card printed.
Needs: pip install qrcode pillow
"""
import json
import re
import sys

import qrcode
from PIL import Image, ImageDraw, ImageFont


# The same address as tools/ar/cards.py: printed stickers depend on it, so it never changes.
SITE = "https://mindmaze23.github.io/Nur-Monsters/ar.html"
DPI = 300
MM = DPI / 25.4
PAGE = (round(210 * MM), round(297 * MM))
FONT, FONT_BOLD = "C:/Windows/Fonts/arial.ttf", "C:/Windows/Fonts/arialbd.ttf"

QR_ONLY = "--qr" in sys.argv
OUT = [a for a in sys.argv[1:] if a != "--qr" and not re.fullmatch(r"\d{2}", a)][0]
ONLY = [a for a in sys.argv[1:] if re.fullmatch(r"\d{2}", a)]   # optional: just these monsters, e.g. a new batch
if QR_ONLY:
    # All of them on one page: 34 mm codes, five by five.
    TILE_W = TILE_H = round(34 * MM)
    COLS, ROWS = 5, 5
    INK = LINE = (0, 0, 0)
else:
    TILE_W = round(60 * MM)
    TILE_H = round(TILE_W * 1040 / 800)
    COLS, ROWS = 3, 3
    INK, LINE = (74, 51, 34), (150, 130, 105)
GAP_X, LABEL_H, GAP_Y = round(5 * MM), round((7 if QR_ONLY else 9) * MM), round(4 * MM)


def rtl(text):
    # Pillow draws left to right; the labels are plain Hebrew, so reversing them is enough.
    return text[::-1]


def dashed_rect(draw, box, dash, gap, width):
    x0, y0, x1, y1 = box
    for a, b, fixed, horizontal in ((x0, x1, y0, True), (x0, x1, y1, True), (y0, y1, x0, False), (y0, y1, x1, False)):
        p = a
        while p < b:
            q = min(p + dash, b)
            draw.line([(p, fixed), (q, fixed)] if horizontal else [(fixed, p), (fixed, q)], fill=LINE, width=width)
            p = q + gap


def fitted(draw, text, font_path, size_mm, width):
    size = size_mm * MM
    font = ImageFont.truetype(font_path, round(size))
    while draw.textlength(text, font=font) > width:
        size *= 0.95
        font = ImageFont.truetype(font_path, round(size))
    return font


def tile(mid):
    if not QR_ONLY:
        return Image.open(f"media/ar/card-{mid}.png").convert("RGB").resize((TILE_W, TILE_H), Image.LANCZOS)
    # The code with the monster's name in its middle, drawn by tools/ar/qr.py (the camera targets are made from it too).
    return Image.open(f"media/ar/qr-{mid}.png").convert("RGB").resize((TILE_W, TILE_H), Image.NEAREST)


source = open("kids/data.js", encoding="utf-8").read()
monsters = {m["id"]: m for m in json.loads(re.search(r"const MONSTERS = (\[.*?\]);", source, re.S).group(1))}
ids = sorted(re.findall(r'^\s*"(\d{2})": \{', open("media/ar/monsters.js", encoding="utf-8").read(), re.M))
if ONLY:
    ids = [i for i in ids if i in ONLY]

per_page = COLS * ROWS
grid_w = COLS * TILE_W + (COLS - 1) * GAP_X
left, top = (PAGE[0] - grid_w) // 2, round(23 * MM)
title_font = ImageFont.truetype(FONT_BOLD, round(4.2 * MM))
note_font = ImageFont.truetype(FONT, round(3 * MM))
pages = []
total = (len(ids) + per_page - 1) // per_page

for start in range(0, len(ids), per_page):
    page = Image.new("RGB", PAGE, "white")
    draw = ImageDraw.Draw(page)
    number = start // per_page + 1
    # Page numbers are single digits (45 monsters fill at most 5 pages), so reversing keeps them intact.
    title = rtl("מדבקות המפלצות של נור" + (f" · דף {number} מתוך {total}" if total > 1 else ""))
    draw.text(((PAGE[0] - draw.textlength(title, font=title_font)) / 2, round(8 * MM)), title, font=title_font, fill=INK)
    note = rtl("להדפיס בגודל מקורי, בלי התאמה לדף. לגזור לאורך הקו המקווקו ולהדביק ליד הבית של המפלצת.")
    draw.text(((PAGE[0] - draw.textlength(note, font=note_font)) / 2, round(14 * MM)), note, font=note_font, fill=LINE)

    for i, mid in enumerate(ids[start:start + per_page]):
        # Right to left, like the book: the first sticker of each row sits on the right.
        col, row = COLS - 1 - i % COLS, i // COLS
        x = left + col * (TILE_W + GAP_X)
        y = top + row * (TILE_H + LABEL_H + GAP_Y)
        page.paste(tile(mid), (x, y))
        dashed_rect(draw, (x - 6, y - 6, x + TILE_W + 6, y + TILE_H + 6), dash=22, gap=14, width=3)
        monster = monsters[int(mid)]
        # The name is on the sticker (on the card, or in the middle of the code); under the cut line goes where it lives.
        label_y = y + TILE_H + round(2 * MM)
        label = rtl(monster["where"])
        font = fitted(draw, label, FONT, 2.6 if not QR_ONLY else 2.2, TILE_W)
        draw.text((x + (TILE_W - draw.textlength(label, font=font)) / 2, label_y), label, font=font, fill=INK)
    pages.append(page if not QR_ONLY else page.convert("L"))

pages[0].save(OUT, save_all=True, append_images=pages[1:], resolution=DPI)
print(len(ids), "stickers on", len(pages), "pages:", OUT)
