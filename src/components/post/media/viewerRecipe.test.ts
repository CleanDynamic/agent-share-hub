// PV-00 Part 1: the viewer's measures are the reference README's, and the recipe names no colour.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { VIEWER_ALT_INSET, VIEWER_CLOSE_INSET, VIEWER_DESKTOP, VIEWER_DESKTOP_FROM, VIEWER_PHONE, VIEWER_ROUND, VIEWER_TIMING } from "./viewerRecipe";

describe("viewerRecipe", () => {
  it("holds the phone's measures from the reference", () => {
    expect(VIEWER_DESKTOP_FROM).toBe(768);
    expect([VIEWER_ROUND, VIEWER_CLOSE_INSET, VIEWER_ALT_INSET]).toEqual([44, 16, 8]);
    expect(VIEWER_PHONE).toMatchObject({ pictureRoom: 72, side: 20, commentBottom: 12, actionsAbove: 12, stepAbove: 16, captionAbove: 12, pillHeight: 40, pillGap: 8, icon: 20, countSize: 16, countWeight: 600, captionSize: 16, captionLine: 22, captionWeight: 600, captionLines: 3 });
  });

  it("holds the desktop's measures from the reference", () => {
    expect(VIEWER_DESKTOP).toMatchObject({ panelWidth: 400, panelPadding: 24, rule: 1, stageSide: 88, stageEnd: 64, captionBelow: 12, captionSize: 17, captionLine: 24, stepBelow: 8, barBelow: 16, barInset: 4, barIcon: 22, barTarget: 44, barCount: 15, commentsBelow: 16 });
  });

  it("times every change between 200 and 300 ms", () => {
    for (const ms of Object.values(VIEWER_TIMING)) {
      expect(ms).toBeGreaterThanOrEqual(200);
      expect(ms).toBeLessThanOrEqual(300);
    }
  });

  it("names no colour", () => {
    const code = readFileSync(resolve(__dirname, "viewerRecipe.ts"), "utf8");
    expect(code).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/);
  });
});
