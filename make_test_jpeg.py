# -*- coding: utf-8 -*-
"""Создаёт тестовую JPEG-страницу для проверки генератора PDF."""
import io, os
from PIL import Image, ImageDraw

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "_test_page.jpg")

W, H = 1240, 1754
img = Image.new("RGB", (W, H), "white")
d = ImageDraw.Draw(img)
d.rectangle([0, 0, W, 16], fill=(8, 58, 117))
d.rectangle([80, 80, 600, 140], fill=(227, 30, 36))
d.rectangle([80, 200, 1100, 900], outline=(220, 227, 236), width=3)
d.text((100, 240), "TEST PAGE", fill=(26, 26, 26))
img.save(out, "JPEG", quality=90)
print("saved:", out, os.path.getsize(out), "bytes")
