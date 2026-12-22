"""Print cards for the AR monsters: picture, name and a QR code that opens ar.html#mNN.

Run from the repository root:  python tools/ar/cards.py 09 10 13
Writes media/ar/card-NN.png (800x1040, printed 6 cm wide by ar-print.html).
The same picture is the image the camera tracks, so compile card-NN.mind after any change to it.
Needs: pip install qrcode pillow
"""
import json
import re
import sys

import qrcode
from PIL import Image, ImageDraw, ImageFont

SITE = "https://mindmaze23.github.io/Nur-Monsters/ar.html"
FONT = "C:/Windows/Fonts/arialbd.ttf"
W, H = 800, 1040

source = open("kids/data.js", encoding="utf-8").read()
monsters = json.loads(re.search(r"const MONSTERS = (\[.*?\]);", source, re.S).group(1))
names = {m["id"]: m["name"] for m in monsters}

for arg in sys.argv[1:]:
    mid = int(arg)
    card = Image.new("RGB", (W, H), (255, 246, 223))
    draw = ImageDraw.Draw(card)
    draw.rounded_rectangle([8, 8, W - 9, H - 9], radius=46, outline=(107, 74, 46), width=10)

    sticker = Image.open(f"kids/assets/m/{mid:02d}/sticker.webp").convert("RGBA")
    sticker.thumbnail((440, 460))
    card.paste(sticker, ((W - sticker.width) // 2, 40 + (460 - sticker.height) // 2), sticker)

    # Pillow draws left to right, so a Hebrew name is reversed; names are single words without points.
    font = ImageFont.truetype(FONT, 74)
    text = names[mid][::-1]
    draw.text(((W - draw.textlength(text, font=font)) / 2, 512), text, font=font, fill=(107, 74, 46))

    qr = qrcode.QRCode(border=2, box_size=10, error_correction=qrcode.constants.ERROR_CORRECT_M)
    qr.add_data(f"{SITE}#m{mid:02d}")
    qr.make(fit=True)
    code = qr.make_image(fill_color=(40, 28, 18), back_color=(255, 255, 255)).convert("RGB")
    card.paste(code.resize((380, 380), Image.NEAREST), ((W - 380) // 2, 620))

    card.save(f"media/ar/card-{mid:02d}.png")
    print("card", f"{mid:02d}", names[mid])
