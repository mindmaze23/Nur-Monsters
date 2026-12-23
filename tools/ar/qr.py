"""Draw each AR monster's QR sticker exactly as tools/ar/sheets.py --qr prints it, as media/ar/qr-NN.png.

Run from the repository root:  python tools/ar/qr.py
The phone camera can then track the QR sticker itself (tools/ar/compile-mind.mjs puts it in card-NN.mind next to
the full card), so "on the sticker" works with the black-and-white stickers too.
"""
import re

import qrcode
from PIL import Image

SITE = "https://mindmaze23.github.io/Nur-Monsters/ar.html"   # the same as sheets.py and cards.py: never changes
SIZE = 532                                                     # 45 mm at 300 dpi, as printed

ids = sorted(re.findall(r'^\s*"(\d{2})": \{', open("media/ar/monsters.js", encoding="utf-8").read(), re.M))
for mid in ids:
    qr = qrcode.QRCode(border=2, box_size=10, error_correction=qrcode.constants.ERROR_CORRECT_M)
    qr.add_data(f"{SITE}#m{mid}")
    qr.make(fit=True)
    qr.make_image(fill_color="black", back_color="white").convert("L").resize((SIZE, SIZE), Image.NEAREST).save(f"media/ar/qr-{mid}.png", optimize=True)
print("qr", len(ids))
