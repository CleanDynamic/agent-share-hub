// PV-00 Part 1: the viewer's measures are the reference README's, and the recipe names no colour.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { STEP, VIEWER_ALT_INSET, VIEWER_CLOSE_INSET, VIEWER_DESKTOP, VIEWER_DESKTOP_FROM, VIEWER_PHONE, VIEWER_ROUND, VIEWER_TIMING } from "./viewerRecipe";

describe("viewerRecipe", () => {
  it("holds the phone's measures from the reference", () => {
    expect(VIEWER_DESKTOP_FROM).toBe(768);
    expect([VIEWER_ROUND, VIEWER_CLOSE_INSET, VIEWER_ALT_INSET]).toEqual([44, 16, 8]);
    expect(VIEWER_PHONE).toMatchObject({ pictureRoom: 72, side: 20, commentBottom: 12, actionsAbove: 12, stepAbove: 16, captionAbove: 12, pillHeight: 40, pillGap: 8, icon: 20, countSize: 16, countWeight: 600, captionSize: 16, captionLine: 22, captionWeight: 600, captionLines: 3 });
  });

  it("holds the desktop's measures from the reference", () => {
    expect(VIEWER_DESKTOP).toMatchObject({ panelWidth: 400, panelPadding: 24, rule: 1, stageSide: 88, stageEnd: 64, captionBelow: 12, captionSize: 17, captionLine: 24, stepBelow: 8, barBelow: 16, barInset: 4, barIcon: 22, barTarget: 44, barCount: 15, commentsBelow: 16 });
  });

  it("holds the step card's measures from the step viewer's reference", () => {
    expect(STEP.phoneCard).toMatchObject({ side: 16, top: 72, aboveBlock: 16, radius: 12, padding: 16, gap: 12, headSize: 13, textSize: 15, textLine: 22, boxPaddingY: 12, boxPaddingX: 14, responseLabel: 13, responseSize: 14, responseLine: 20, codeSize: 11, codeLine: 17 });
    expect(STEP.desktopCard).toMatchObject({ maxWidth: 720, stageSide: 104, stageEnd: 64, paddingY: 24, paddingX: 28, gap: 16, headSize: 14, textSize: 17, textLine: 26, boxPaddingY: 16, boxPaddingX: 18, responseSize: 15, responseLine: 22, codeSize: 13, codeLine: 20 });
    expect([STEP.frame.rule, STEP.frame.fileSize, STEP.cardFade]).toEqual([1, 12, 40]);
  });

  it("holds the step viewer's block, panel, links, sheet and Result", () => {
    expect(STEP.phoneBlock).toEqual({ side: 20, gap: 12, titleSize: 16, titleLine: 22, titleWeight: 600, titleLines: 2, placeSize: 13 });
    expect(STEP.panel).toEqual({ placeSize: 13, titleBelow: 8, titleSize: 17, titleLine: 24, titleWeight: 600, linksBelow: 16, headingBelow: 16, headingSize: 16, headingLine: 22, headingWeight: 600 });
    expect(STEP.links).toEqual({ labelPhone: 12, labelDesktop: 13, line: 24, columnGap: 12, rowGap: 8, pieceGap: 6 });
    expect(STEP.sheet).toEqual({ height: 0.72, radius: 16, handleWidth: 36, handleHeight: 4, side: 20, headingSize: 16, headingLine: 22, headingWeight: 600, topFade: 12 });
    expect(STEP.result).toMatchObject({ weight: 600, phoneSize: 20, phoneLine: 28 });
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
