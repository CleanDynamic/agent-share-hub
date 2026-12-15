#!/usr/bin/env python3
"""WD-02: contact sheets, so a review opens one picture per page, not one per variant.

  python3 e2e/wd/sheets.py site      -> design/audits/wd/wd-02/site/compare-<page>.jpg  (before left, after right)
  python3 e2e/wd/sheets.py windows   -> design/audits/wd/wd-02/compare/<window>.jpg     (wd-01 left, wd-02 right)
"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path("design/audits/wd/wd-02")
PAD = 12


def load(path, width):
    if not path.exists():
        img = Image.new("RGB", (width, int(width * 0.6)), (60, 20, 20))
        ImageDraw.Draw(img).text((8, 8), f"missing {path.name}", fill=(255, 255, 255))
        return img
    img = Image.open(path).convert("RGB")
    return img.resize((width, max(1, int(img.height * width / img.width))))


def row(images, labels):
    h = max(i.height for i in images) + 16
    w = sum(i.width for i in images) + PAD * (len(images) - 1)
    out = Image.new("RGB", (w, h), (24, 24, 26))
    d = ImageDraw.Draw(out)
    x = 0
    for img, label in zip(images, labels):
        d.text((x + 2, 2), label, fill=(220, 220, 220))
        out.paste(img, (x, 16))
        x += img.width + PAD
    return out


def stack(rows):
    w = max(r.width for r in rows)
    h = sum(r.height for r in rows) + PAD * (len(rows) - 1)
    out = Image.new("RGB", (w, h), (24, 24, 26))
    y = 0
    for r in rows:
        out.paste(r, (0, y))
        y += r.height + PAD
    return out


def sheet(left_dir, right_dir, left_name, right_name, stem, themes=("dusk", "exhibition")):
    rows = []
    for theme in themes:
        a, b = left_dir / f"{stem}-{theme}-1440.jpg", right_dir / f"{stem}-{theme}-1440.jpg"
        rows.append(row([load(a, 620), load(b, 620)], [f"{left_name} {theme} 1440", f"{right_name} {theme} 1440"]))
    narrow, labels = [], []
    for theme in themes:
        for d, n in ((left_dir, left_name), (right_dir, right_name)):
            narrow.append(load(d / f"{stem}-{theme}-390.jpg", 300))
            labels.append(f"{n} {theme} 390")
    rows.append(row(narrow, labels))
    return stack(rows)


def main():
    mode = sys.argv[1]
    if mode == "site":
        base = ROOT / "site"
        for page in ["home", "builds", "build", "composer", "openbuilds", "library", "settings"]:
            sheet(base / "before", base / "after", "before", "after", page).save(base / f"compare-{page}.jpg", quality=80)
            print("sheet", page)
    else:
        old = Path("design/audits/wd/wd-01")
        out = ROOT / "compare"
        out.mkdir(parents=True, exist_ok=True)
        stems = sorted({p.name.rsplit("-", 2)[0] for p in ROOT.glob("*-dusk-1440.jpg")})
        for stem in stems:
            sheet(old, ROOT, "wd-01", "wd-02", stem, themes=("dusk",)).save(out / f"{stem}.jpg", quality=80)
        print(len(stems), "sheets")


main()
