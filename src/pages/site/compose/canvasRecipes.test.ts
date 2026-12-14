import { describe, expect, it } from "vitest";

import { MAP_FILLS } from "@/lib/build/mapLayout";
import { contrast, over, parse } from "@/lib/theme/luminance";
import { resolveToken } from "@/lib/theme/resolve";

import { BOX_EXPLANATION, BOX_TITLE, CANVAS_BACKGROUNDS, FILE_COLOURS, fileInk, backgroundOf, canvasReadable, canvasScope, fillFor, inkFor, themeScope, type CanvasBackground } from "./canvasRecipes";

const PRESETS = Object.keys(CANVAS_BACKGROUNDS) as CanvasBackground[];
/** A token's value in the ink's theme, on a ground: composited first when it is translucent. */
const inkOn = (background: string, token: string, ground: string) => {
  const value = resolveToken(inkFor(background).theme, token);
  return parse(value)[3] === 1 ? value : over(value, ground);
};
const tokenOf = (reference: string) => (/^var\(--([a-z0-9-]+)\)$/.exec(reference) as RegExpExecArray)[1];

describe("canvas paint", () => {
  it("presets map to the README's colours; a custom colour is kept; anything else is grey", () => {
    expect(backgroundOf("dusk")).toBe("#141416");
    expect(backgroundOf("#aabbcc")).toBe("#AABBCC");
    expect(backgroundOf("purple")).toBe(CANVAS_BACKGROUNDS.grey);
  });

  it("light ink on the dark presets, dark ink on paper", () => {
    expect(PRESETS.map((preset) => inkFor(preset).theme)).toEqual(["dusk", "dusk", "dusk", "noon"]);
    expect(inkFor("#F0F0F0").theme).toBe("noon");
  });

  it("the canvas re-declares every token from its ink's theme", () => {
    const scope = canvasScope("paper") as Record<string, string>;
    expect(scope["--text"]).toBe(resolveToken("noon", "text"));
    expect(scope.background).toBe(CANVAS_BACKGROUNDS.paper);
    expect((canvasScope("grey") as Record<string, string>)["--text"]).toBe(resolveToken("dusk", "text"));
  });

  /** The MS-05 check, spelled out: every fill on a background, tile text and explanations 4.5:1, titles 3:1, card text 4.5:1. */
  const everyFillReads = (background: string) => {
    const ink = inkFor(background);
    for (const fill of MAP_FILLS) {
      const box = fillFor(fill, background);
      const text = inkOn(background, tokenOf(ink.text), box);
      const explanation = inkOn(background, tokenOf(BOX_EXPLANATION.color as string), box);
      const title = inkOn(background, tokenOf(BOX_TITLE.color as string), box);
      expect(contrast(text, box), `${fill} text on ${background}`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(explanation, box), `${fill} explanation on ${background}`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(title, box), `${fill} title on ${background}`).toBeGreaterThanOrEqual(3);
      // The List's tile card sits on the box: its text reads on the card, the card's edge is the theme's own.
      const card = inkOn(background, "module", box);
      expect(contrast(inkOn(background, "text", card), card)).toBeGreaterThanOrEqual(4.5);
    }
  };

  it.each(PRESETS)("every fill on %s: tile text 4.5:1, box titles 3:1", (preset) => {
    everyFillReads(preset);
    expect(canvasReadable(preset)).toBe(true);
  });

  // MS-12: the hex field accepts a colour only when `canvasReadable` says every fill reads on it, so every colour it accepts
  // passes the same check. A sweep of colours across the range, light and dark, saturated and grey.
  const SWEEP = Array.from({ length: 6 }, (_, r) => Array.from({ length: 6 }, (_, g) => Array.from({ length: 6 }, (_, b) => `#${[r, g, b].map((v) => (v * 51).toString(16).padStart(2, "0")).join("")}`.toUpperCase()))).flat(2);
  const accepted = SWEEP.filter(canvasReadable);

  it("every custom colour the hex field accepts passes the check; some are refused", () => {
    expect(accepted.length).toBeGreaterThan(20);
    expect(accepted.length).toBeLessThan(SWEEP.length);
    for (const hex of accepted) everyFillReads(hex);
  });

  it("a mid grey is refused: neither ink reaches 4.5:1 on every tint", () => {
    expect(canvasReadable("#808080")).toBe(false);
    expect(canvasReadable("#000000")).toBe(true);
    expect(canvasReadable("#FFFFFF")).toBe(true);
  });
});

describe("CS-16: a tile reads the page's theme, whatever the paint", () => {
  it("re-declares every token from the page's theme, so a Noon page's tiles are Noon tiles on the grey paint", () => {
    const noon = themeScope("noon") as Record<string, string>;
    expect(noon["--text"]).toBe(resolveToken("noon", "text"));
    expect(noon["--notepad"]).toBe(resolveToken("noon", "notepad"));
    expect(noon.colorScheme).toBe("light");
    expect((canvasScope("grey") as Record<string, string>)["--text"]).not.toBe(noon["--text"]);
    expect((themeScope("dusk") as Record<string, string>)["--text"]).toBe(resolveToken("dusk", "text"));
  });
});

describe("file colours (MV-03)", () => {
  it("six pairs, each ink reaching 3:1 on the tile and on the tab's ground in its theme", () => {
    expect(FILE_COLOURS).toHaveLength(6);
    for (const [index] of FILE_COLOURS.entries())
      for (const theme of ["dusk", "noon"] as const)
        for (const token of ["module", "bg"]) {
          const ground = resolveToken(theme, token);
          const opaque = parse(ground)[3] === 1 ? ground : over(ground, resolveToken(theme, "bg"));
          expect(contrast(fileInk(index, theme), opaque), `${theme} ${index} on ${token}`).toBeGreaterThanOrEqual(3);
        }
  });

  it("picks the Dusk ink first and the Noon ink second, wrapping past six", () => {
    expect(fileInk(0, "dusk")).toBe(FILE_COLOURS[0][0]);
    expect(fileInk(0, "noon")).toBe(FILE_COLOURS[0][1]);
    expect(fileInk(7, "noon")).toBe(FILE_COLOURS[1][1]);
  });
});
