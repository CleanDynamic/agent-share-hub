# LC-08 Part 3: puts each reference Proposed picture (left) beside the same view as built, 1440 Dusk (right).
# Run from the repo root after film.cjs: python3 design/audits/lc/lc-08/pair.py
from PIL import Image, ImageDraw
import os
REF = "design/reference/language/pictures"
OUT = "design/audits/lc/lc-08"
NAMES = ["c1-inputs", "c2-untitled", "c3-menu", "b1-step", "b1b-steps", "b2-window", "b2b-window", "b3-result", "p1-map", "p2-map", "m1-mv", "m2-mv", "m3-mv"]
for name in NAMES:
    left = Image.open(f"{REF}/{name}-proposed.jpg").convert("RGB")
    right = Image.open(f"{OUT}/{name}-1440-dusk.png").convert("RGB")
    h = max(left.height, right.height)
    both = Image.new("RGB", (left.width + 16 + right.width, h + 28), (40, 40, 40))
    both.paste(left, (0, 28)); both.paste(right, (left.width + 16, 28))
    d = ImageDraw.Draw(both)
    d.text((8, 8), f"{name}: Proposed (reference)", fill=(240, 240, 240)); d.text((left.width + 24, 8), f"{name}: as built, LC-08", fill=(240, 240, 240))
    both.save(f"{OUT}/{name}-proposed-vs-built.jpg", quality=85)
    print(name)
