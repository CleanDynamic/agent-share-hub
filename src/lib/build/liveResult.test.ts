// VW-04: which result opens, what a browser lets this page frame, and the app's two sizes.
import { describe, expect, it } from "vitest";

import { LIVE_RESULT } from "@/components/post/media/viewerRecipe";
import { N } from "../../../e2e/build-page/build";
import { LIVE_URL, viewerNodes } from "../../../e2e/viewers/fixture-viewers";
import { appFrameOf, canBeFramed, liveLinkOf } from "./liveResult";
import { nestNodes } from "./nodes";
import { readerResults } from "./readerSteps";
import type { NodeTree } from "./types";

const resultsOf = (change: Record<string, unknown> = {}) =>
  readerResults(nestNodes(viewerNodes.map((node) => (node.id === N[26] ? { ...node, payload: { ...node.payload, ...change } } : node)) as never) as NodeTree[]);

describe("the live result", () => {
  it("is a deployed one with an address, and names the step that made what was deployed", () => {
    const [result] = resultsOf();
    expect(liveLinkOf(result)).toMatchObject({ url: LIVE_URL, host: "desk.example" });
    const [without] = resultsOf({ uses: undefined });
    expect(result.from).toBeTruthy();
    expect(result.from).not.toBe(without.from);
  });
  it("is no other result", () => {
    expect(liveLinkOf(resultsOf({ url: undefined })[0])).toBeNull();
    expect(liveLinkOf(resultsOf({ kind: undefined })[0])).toBeNull();
    expect(liveLinkOf(null)).toBeNull();
  });
});

describe("what can be framed", () => {
  it("is anything but a plain http address on an https page", () => {
    expect(canBeFramed("https://desk.example/", "https:")).toBe(true);
    expect(canBeFramed("http://desk.example/", "https:")).toBe(false);
    expect(canBeFramed("http://desk.example/", "http:")).toBe(true);
  });
});

describe("the app's sizes", () => {
  const { edge } = LIVE_RESULT.phone;
  it("is 1280 wide on Desktop, scaled to fit, and fills the height", () => {
    const frame = appFrameOf("desktop", { width: 900, height: 700 }, LIVE_RESULT);
    expect(frame.width).toBe(1280);
    expect(frame.width * frame.scale).toBeLessThanOrEqual(900 - 2 * edge + 0.01);
    expect(frame.height * frame.scale).toBeCloseTo(700 - 2 * edge);
    expect(frame.left).toBeGreaterThanOrEqual(edge - 0.01);
  });
  it("is 390 wide on Phone, at its own size, in a rounded frame no taller than a phone", () => {
    const frame = appFrameOf("phone", { width: 900, height: 1200 }, LIVE_RESULT);
    expect(frame).toMatchObject({ width: 390, height: 844, scale: 1, radius: LIVE_RESULT.phone.radius, left: 255 });
    expect(appFrameOf("phone", { width: 900, height: 500 }, LIVE_RESULT).height).toBe(500 - 2 * edge);
    const narrow = appFrameOf("phone", { width: 320, height: 500 }, LIVE_RESULT);
    expect(narrow.scale).toBeLessThan(1);
    expect(narrow.width).toBe(390);
  });
  it("is as wide as a phone's own screen on one, its sides past the edges", () => {
    expect(appFrameOf("phone", { width: 390, height: 440 }, LIVE_RESULT, 0)).toMatchObject({ width: 390, scale: 1, left: 0, height: 440 - 2 * edge });
  });
  it("has no size before the stage is measured", () => {
    expect(appFrameOf("desktop", { width: 0, height: 0 }, LIVE_RESULT)).toMatchObject({ scale: 0, height: 0 });
  });
});
