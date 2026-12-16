#!/usr/bin/env python3
"""WD-05: each prompt window beside its reference picture, into design/audits/wd/wd-05/compare-*.jpg.

  python3 e2e/wd/sheets-prompt.py
Left: `design/reference/step-windows/proposed/`; right: the window as filmed, Dusk, 1440 (top, and the body scrolled to its end).
"""
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path("design/audits/wd/wd-05")
REF = Path("design/reference/step-windows/proposed")
H = 1500


def fit(path):
    img = Image.open(path).convert("RGB")
    return img.resize((max(1, int(img.width * H / img.height)), H))


def crop(path):
    img = Image.open(path).convert("RGB")
    box = img.crop((480, 30, 960, 870))  # the window, with a little of the page
    return box.resize((int(box.width * H / (2 * box.height)), H // 2))


def sheet(name, ref, ours, labels):
    parts = [fit(REF / ref)] + ours
    w = sum(p.width for p in parts) + 12 * len(parts)
    out = Image.new("RGB", (w, H + 20), (24, 24, 26))
    d = ImageDraw.Draw(out)
    x = 0
    for p, label in zip(parts, labels):
        d.text((x + 4, 4), label, fill=(220, 220, 220))
        out.paste(p, (x, 20))
        x += p.width + 12
    out.save(OUT / name, quality=88)


def stacked(top, low):
    a, b = crop(top), crop(low)
    out = Image.new("RGB", (a.width, a.height + b.height), (24, 24, 26))
    out.paste(a, (0, 0))
    out.paste(b, (0, a.height))
    return out


for theme in ("dusk", "exhibition"):
    sheet(f"compare-reader-{theme}-1440.jpg", "prompt-reader-with-tile.png", [stacked(OUT / f"step1-reader-{theme}-1440.png", OUT / f"step1-reader-lower-{theme}-1440.png")], ["reference", f"filmed, {theme} 1440 (top, then scrolled to the end)"])
    sheet(f"compare-builder-{theme}-1440.jpg", "prompt-builder-grown.png", [stacked(OUT / f"step1-builder-{theme}-1440.png", OUT / f"step1-builder-lower-{theme}-1440.png")], ["reference", f"filmed, {theme} 1440 (top, then scrolled to the end)"])
