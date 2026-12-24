"""Draw every monster's QR sticker, its Hebrew name in a box in the middle of the code, as media/ar/qr-NN.png.

Run from the repository root:  python tools/ar/qr.py
All 45 monsters get one: ar.html#mNN shows a monster with a 3D model on its sticker, and sends the others to their page
in the monster book until they have one. The code uses the highest error correction (H, up to 30% may be covered),
so the name in the middle (about 8% of it) leaves it readable; each one is checked with OpenCV's QR reader.
tools/ar/sheets.py --qr lays them out on A4 pages, and tools/ar/compile-mind.mjs makes the camera targets from them.
The first printing (no name, error correction M) is kept as qr-NN-v1.png, so those stickers keep working.
"""
import json
import re

import cv2
import numpy as np
import qrcode
from PIL import Image, ImageDraw, ImageFont

SITE = "https://mindmaze23.github.io/Nur-Monsters/ar.html"   # the same as sheets.py and cards.py: never changes
SIZE = 532                                                     # 45 mm at 300 dpi, as printed
FONT_BOLD = "C:/Windows/Fonts/arialbd.ttf"


def rtl(text):
    # Pillow draws left to right; the names are plain Hebrew, so reversing them is enough.
    return text[::-1]


def sticker(mid, name):
    qr = qrcode.QRCode(border=2, box_size=10, error_correction=qrcode.constants.ERROR_CORRECT_H)
    qr.add_data(f"{SITE}#m{mid}")
    qr.make(fit=True)
    img = qr.make_image(fill_color="black", back_color="white").convert("L").resize((SIZE, SIZE), Image.NEAREST)
    draw = ImageDraw.Draw(img)
    # The name box: a white rounded box with a thin frame, 44% wide and 17% high, in the very middle.
    w, h = round(SIZE * .44), round(SIZE * .17)
    box = ((SIZE - w) // 2, (SIZE - h) // 2, (SIZE + w) // 2, (SIZE + h) // 2)
    draw.rounded_rectangle(box, radius=round(h * .3), fill="white", outline="black", width=4)
    text, size = rtl(name), h * .62
    font = ImageFont.truetype(FONT_BOLD, round(size))
    while draw.textlength(text, font=font) > w * .88:
        size *= .94
        font = ImageFont.truetype(FONT_BOLD, round(size))
    left, top, right, bottom = draw.textbbox((0, 0), text, font=font)
    draw.text(((SIZE - (right - left)) / 2 - left, (SIZE - (bottom - top)) / 2 - top), text, font=font, fill="black")
    return img


source = open("kids/data.js", encoding="utf-8").read()
monsters = json.loads(re.search(r"const MONSTERS = (\[.*?\]);", source, re.S).group(1))
reader = cv2.QRCodeDetector()
bad = []
for m in monsters:
    mid = f"{m['id']:02d}"
    img = sticker(mid, m["name"])
    img.save(f"media/ar/qr-{mid}.png", optimize=True)
    # Read it back as a phone would: the picture a little smaller, on a grey background.
    small = img.resize((300, 300), Image.LANCZOS)
    page = Image.new("L", (420, 420), 200)
    page.paste(small, (60, 60))
    text, _, _ = reader.detectAndDecode(np.array(page.convert("RGB")))
    if text != f"{SITE}#m{mid}":
        bad.append(mid)
print("qr", len(monsters), "unreadable:", bad or "none")
