#!/usr/bin/env python3
"""WD-02 Part 4: checks.json -> the table in design/audits/wd/wd-02-before.md under "Part 4: checks"."""
import json
from collections import Counter
from pathlib import Path

CHECKS = ["A-11", "A-14", "A-15", "A-16", "A-17", "A-18", "A-19", "A-20", "A-21", "A-22", "A-23", "A-25"]
data = json.loads(Path("design/audits/wd/wd-02/checks.json").read_text())["windows"]
wins = sorted({w["window"] for w in data})
by = {(w["window"], w["width"]): w["checks"] for w in data}

lines = ["## Part 4: checks", ""]
lines += ["Measured in the browser by `e2e/wd/film-windows.spec.ts` (`e2e/wd/measure.ts`), at 1440 Dusk (A-22 at 390 Dusk), into `design/audits/wd/wd-02/checks.json`. Each cell is holds (H), partly (P) or open (O).", ""]
lines += ["| Window | " + " | ".join(CHECKS) + " |", "| --- |" + " --- |" * len(CHECKS)]
short = {"holds": "H", "partly": "P", "open": "O"}
totals = {c: Counter() for c in CHECKS}
notes = []
for w in wins:
    cells = []
    for c in CHECKS:
        width = 390 if c == "A-22" else 1440
        r = by.get((w, width), {}).get(c)
        if not r:
            cells.append("-")
            continue
        cells.append(short[r["status"]])
        totals[c][r["status"]] += 1
        if r["status"] != "holds":
            notes.append((w, c, r["status"], width, r["detail"]))
    lines.append(f"| `{w}` | " + " | ".join(cells) + " |")
lines += ["", "Totals, windows per status:", "", "| Check | Holds | Partly | Open |", "| --- | --- | --- | --- |"]
for c in CHECKS:
    t = totals[c]
    lines.append(f"| {c} | {t['holds']} | {t['partly']} | {t['open']} |")
lines += [""]
for w, c, status, width, detail in notes:
    lines.append(f"- `{w}` {c} {status} (at {width}): {detail}")

doc = Path("design/audits/wd/wd-02-before.md")
text = doc.read_text()
if "## Part 4: checks" in text:
    text = text[: text.index("## Part 4: checks")].rstrip() + "\n\n"
else:
    text = text.rstrip() + "\n\n"
doc.write_text(text + "\n".join(lines) + "\n")
print(len(wins), "windows,", len(notes), "notes")
