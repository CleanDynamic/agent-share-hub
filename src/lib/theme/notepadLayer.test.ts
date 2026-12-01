// CS-01: the notepad layer under a step's key text. The key text keeps `--text`, so it must read at 4.5:1 on `--notepad` in
// both themes, and the layer's recipe must paint with the two notepad tokens and nothing else.

import { describe, expect, it } from "vitest";

import { KEY_TEXT_LAYER, KEY_TEXT_LAYER_PHONE } from "@/pages/site/compose/tileRecipes";

import { contrast } from "./luminance";
import { resolveToken, type ThemeKey } from "./resolve";
import { t } from "./tokens";

const THEMES: readonly ThemeKey[] = ["noon", "dusk"];

describe("the notepad layer (CS-01)", () => {
  for (const theme of THEMES) {
    it(`--text on --notepad reaches 4.5:1 in ${theme}`, () => {
      expect(contrast(resolveToken(theme, "text"), resolveToken(theme, "notepad"))).toBeGreaterThanOrEqual(4.5);
    });
  }

  it("paints with --notepad and the --notepad-edge ring", () => {
    for (const layer of [KEY_TEXT_LAYER, KEY_TEXT_LAYER_PHONE]) {
      expect(layer.background).toBe(t.notepad);
      expect(layer.boxShadow).toBe(`inset 0 0 0 1px ${t.notepadEdge}`);
    }
  });
});
