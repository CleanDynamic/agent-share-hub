// CS-16 Part 2: the notepad layer and the tile, measured in both themes from the declared tokens (css-parity.test.ts holds
// semantics.ts to src/index.css). Text on the notepad must reach 4.5:1. The tile on the page and the notepad's edge are
// shade, not text or a control, so they are pinned at what was measured (a ratchet: they may rise, never fall) and the
// numbers are in design/audits/connected/cs-16-audit.md.

import { describe, expect, it } from "vitest";

import { contrast } from "./luminance";
import { resolveToken, type ThemeKey } from "./resolve";

const TEXT_FLOOR = 4.5;
const THEMES: readonly ThemeKey[] = ["noon", "dusk"];
const measure = (theme: ThemeKey, a: string, b: string) => contrast(resolveToken(theme, a), resolveToken(theme, b));

/** Measured at CS-16. */
const PINNED: Record<ThemeKey, Record<string, number>> = {
  noon: { "tile|surface": 1.12, "notepad-edge|tile": 1.39, "notepad-edge|notepad": 1.37 },
  dusk: { "tile|surface": 1.1, "notepad-edge|tile": 1.46, "notepad-edge|notepad": 1.42 },
};

describe("the notepad layer and the tile (CS-16)", () => {
  for (const theme of THEMES) {
    it(`${theme}: text and text2 on the notepad reach 4.5:1`, () => {
      expect(measure(theme, "text", "notepad")).toBeGreaterThanOrEqual(TEXT_FLOOR);
      expect(measure(theme, "text2", "notepad")).toBeGreaterThanOrEqual(TEXT_FLOOR);
    });

    it(`${theme}: text and text2 on the tile reach 4.5:1`, () => {
      expect(measure(theme, "text", "tile")).toBeGreaterThanOrEqual(TEXT_FLOOR);
      expect(measure(theme, "text2", "tile")).toBeGreaterThanOrEqual(TEXT_FLOOR);
    });

    it(`${theme}: the tile on the page and the notepad's edge do not fall below what was measured`, () => {
      for (const [pair, floor] of Object.entries(PINNED[theme])) {
        const [a, b] = pair.split("|");
        expect(Math.round(measure(theme, a, b) * 100) / 100, pair).toBeGreaterThanOrEqual(floor);
      }
    });
  }
});
