#!/usr/bin/env python3
"""WD-07: each dataset builder window beside its reference picture, into design/audits/wd/wd-07/compare-*.jpg.

  python3 e2e/wd/sheets-dataset-builder.py
Left: `design/reference/step-windows/proposed/`; right: the window as filmed, 1440 (top, then the body scrolled to its end).
"""
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path("design/audits/wd/wd-07")
REF = Path("design/reference/step-windows/proposed")
H = 1500


def fit(path):
    img = Image.open(path).convert("RGB")
    return img.resize((max(1, int(img.width * H / img.height)), H))


def crop(path):
    img = Image.open(path).convert("RGB")
    box = img.crop((480, 30, 960, 870))
    return box.resize((int(box.width * H / (2 * box.height)), H // 2))


def stacked(top, low):
    a, b = crop(top), crop(low)
    out = Image.new("RGB", (a.width, a.height + b.height), (24, 24, 26))
    out.paste(a, (0, 0))
    out.paste(b, (0, a.height))
    return out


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


for theme in ("dusk", "exhibition"):
    at = f"{theme}-1440"
    sheet(f"compare-adding-{theme}-1440.jpg", "dataset-builder-new.png", [stacked(OUT / f"adding-empty-{at}.png", OUT / f"adding-file-lower-{at}.png")], ["reference", f"filmed, {theme} 1440: empty, then with a file, scrolled to the end"])
    sheet(f"compare-editing-{theme}-1440.jpg", "dataset-builder-edit.png", [stacked(OUT / f"editing-tickets-{at}.png", OUT / f"editing-tickets-lower-{at}.png")], ["reference", f"filmed, {theme} 1440 (top, then scrolled to the end)"])
