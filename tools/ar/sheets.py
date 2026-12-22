"""Lay out every AR sticker on A4 pages for printing and cutting, as one PDF.

Run from the repository root:  python tools/ar/sheets.py ../ar-stickers.pdf
Reads the monsters listed in media/ar/monsters.js and their media/ar/card-NN.png.
Each card prints 6 cm wide, like ar-print.html, with a dashed cut line and where it goes.
Print at actual size (100%), not "fit to page".
Needs: pip install pillow
"""
import json
import re
import sys

from PIL import Image, ImageDraw, ImageFont

DPI = 300
MM = DPI / 25.4
PAGE = (round(210 * MM), round(297 * MM))
CARD_W = round(60 * MM)
CARD_H = round(CARD_W * 1040 / 800)
COLS, ROWS = 3, 3
GAP_X, LABEL_H, GAP_Y = round(5 * MM), round(9 * MM), round(4 * MM)
INK, LINE = (74, 51, 34), (150, 130, 105)
FONT, FONT_BOLD = "C:/Windows/Fonts/arial.ttf", "C:/Windows/Fonts/arialbd.ttf"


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


source = open("kids/data.js", encoding="utf-8").read()
monsters = {m["id"]: m for m in json.loads(re.search(r"const MONSTERS = (\[.*?\]);", source, re.S).group(1))}
ids = sorted(re.findall(r'^\s*"(\d{2})": \{', open("media/ar/monsters.js", encoding="utf-8").read(), re.M))

per_page = COLS * ROWS
grid_w = COLS * CARD_W + (COLS - 1) * GAP_X
grid_h = ROWS * (CARD_H + LABEL_H) + (ROWS - 1) * GAP_Y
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
    title = rtl(f"מדבקות המפלצות של נור · דף {number} מתוך {total}")
    draw.text(((PAGE[0] - draw.textlength(title, font=title_font)) / 2, round(8 * MM)), title, font=title_font, fill=INK)
    note = rtl("להדפיס בגודל מקורי, בלי התאמה לדף. לגזור לאורך הקו המקווקו ולהדביק ליד הבית של המפלצת.")
    draw.text(((PAGE[0] - draw.textlength(note, font=note_font)) / 2, round(14 * MM)), note, font=note_font, fill=LINE)

    for i, mid in enumerate(ids[start:start + per_page]):
        # Right to left, like the book: the first card of each row sits on the right.
        col, row = COLS - 1 - i % COLS, i // COLS
        x = left + col * (CARD_W + GAP_X)
        y = top + row * (CARD_H + LABEL_H + GAP_Y)
        card = Image.open(f"media/ar/card-{mid}.png").convert("RGB").resize((CARD_W, CARD_H), Image.LANCZOS)
        page.paste(card, (x, y))
        dashed_rect(draw, (x - 6, y - 6, x + CARD_W + 6, y + CARD_H + 6), dash=22, gap=14, width=3)
        label = rtl(monsters[int(mid)]["where"])
        size = 2.6 * MM
        label_font = ImageFont.truetype(FONT, round(size))
        while draw.textlength(label, font=label_font) > CARD_W:
            size *= 0.95
            label_font = ImageFont.truetype(FONT, round(size))
        draw.text((x + (CARD_W - draw.textlength(label, font=label_font)) / 2, y + CARD_H + round(2.5 * MM)),
                  label, font=label_font, fill=INK)
    pages.append(page)

pages[0].save(sys.argv[1], save_all=True, append_images=pages[1:], resolution=DPI)
print(len(ids), "stickers on", len(pages), "pages:", sys.argv[1])
