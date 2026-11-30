import { describe, expect, it } from "vitest";

import { mapSandboxFixture } from "@/dev/fixtures/mapSandbox";

import { geometryOf } from "./mapGeometry";
import { boxes, drawnFrames, type MapLayout, type MapNode } from "./mapLayout";
import { phoneOrder } from "./mapOrder";
import { INBOX, box, fiftyLayout, inbox, layout, measureFor, region, split } from "./mapSandboxTestSupport";
import { MAP_VIEW, STACK_MIN_WIDTH, anchorLeaf, lineWords, minimapFrame, minimapOf, nearLeaves, nearRange, needsMinimap, scrollForMinimap, stackOrder, stackedLayout, tileCountOf } from "./mapView";

const fifty = mapSandboxFixture("fiftyTiles");
const inboxFixture = mapSandboxFixture("supportInbox");
const buildIndexOf = (name: "supportInbox" | "fiftyTiles") => {
  const fixture = name === "supportInbox" ? inboxFixture : fifty;
  const order = [...fixture.steps.map((step) => step.id), ...fixture.results.map((result) => result.id)];
  return (id: string) => order.indexOf(id);
};

describe("big builds", () => {
  it("a minimap appears over 20 tiles, or when the canvas is taller than two screens", () => {
    expect(MAP_VIEW.minimapOver).toBe(20);
    expect(needsMinimap(20, 1000, 900)).toBe(false);
    expect(needsMinimap(21, 1000, 900)).toBe(true);
    expect(needsMinimap(9, 1800, 900)).toBe(false);
    expect(needsMinimap(9, 1801, 900)).toBe(true);
    // An unknown view height says nothing about tallness.
    expect(needsMinimap(9, 99999, 0)).toBe(false);
  });

  it("what is near is the view and one screen above and below it", () => {
    expect(nearRange({ top: 1000, height: 600 })).toEqual({ from: 400, to: 2200 });
    const geometry = geometryOf(fiftyLayout(), measureFor("fiftyTiles"));
    const top = nearLeaves(geometry, { top: 0, height: 900 });
    expect(top.size).toBeGreaterThan(0);
    expect(top.size).toBeLessThan(geometry.leaves.length);
    // Every leaf near the top meets the first two screens, and every other leaf lies wholly below them.
    for (const id of geometry.leaves) {
      const rect = geometry.nodes[id];
      expect(top.has(id), id).toBe(rect.y <= 1800);
    }
    // Scrolled to the bottom, the top is far and the last box is near.
    const bottom = nearLeaves(geometry, { top: geometry.height - 900, height: 900 });
    expect(bottom.has(geometry.leaves[geometry.leaves.length - 1])).toBe(true);
    expect(bottom.has(geometry.leaves[0])).toBe(false);
  });

  it("the box at the top of the view is the anchor: the first whose bottom is below it", () => {
    const geometry = geometryOf(fiftyLayout(), measureFor("fiftyTiles"));
    expect(anchorLeaf(geometry, 0)).not.toBeNull();
    const id = anchorLeaf(geometry, geometry.height - 10) as string;
    expect(geometry.nodes[id].y + geometry.nodes[id].height).toBeGreaterThan(geometry.height - 10);
    expect(anchorLeaf(geometry, geometry.height + 100)).toBeNull();
  });

  it("the minimap draws every box as an outline in proportion, and the view as a frame, clamped", () => {
    const geometry = geometryOf(fiftyLayout(), measureFor("fiftyTiles"));
    const map = minimapOf(geometry);
    expect(map.width).toBeLessThanOrEqual(MAP_VIEW.minimapWidth + 0.001);
    expect(map.height).toBeLessThanOrEqual(MAP_VIEW.minimapMaxHeight + 0.001);
    expect(map.boxes).toHaveLength(geometry.leaves.length);
    const first = map.boxes[0];
    expect(first.width / geometry.nodes[first.id].width).toBeCloseTo(map.scale, 6);
    const frame = minimapFrame(map, { top: 0, height: 900 });
    expect(frame.y).toBe(0);
    expect(frame.height).toBeCloseTo(900 * map.scale, 6);
    const low = minimapFrame(map, { top: geometry.height * 2, height: 900 });
    expect(low.y).toBeLessThanOrEqual(map.height);
    expect(low.y + low.height).toBeLessThanOrEqual(map.height + 2);
  });

  it("a point on the minimap puts that part of the canvas in the middle of the view, within the canvas", () => {
    const geometry = geometryOf(fiftyLayout(), measureFor("fiftyTiles"));
    const map = minimapOf(geometry);
    const view = { top: 0, height: 900 };
    expect(scrollForMinimap(0, map, view, geometry.height)).toBe(0);
    expect(scrollForMinimap(map.height, map, view, geometry.height)).toBe(Math.round(geometry.height - 900));
    const middle = scrollForMinimap(map.height / 2, map, view, geometry.height);
    expect(middle).toBe(Math.round(geometry.height / 2 - 450));
  });

  it("counts the tiles a layout holds", () => {
    expect(tileCountOf(fiftyLayout())).toBe(50);
    expect(tileCountOf(inbox())).toBe(9);
  });
});

describe("the phone's stack", () => {
  it("is the order the geometry gives, from the build alone, on both fixtures", () => {
    const small = inbox();
    expect(stackOrder(small, buildIndexOf("supportInbox"))).toEqual(phoneOrder(small, geometryOf(small, INBOX)));
    const big = fiftyLayout();
    expect(stackOrder(big, buildIndexOf("fiftyTiles"))).toEqual(phoneOrder(big, geometryOf(big, measureFor("fiftyTiles"))));
  });

  it("a box with no tile comes after the box before it", () => {
    const text = layout(split("root", "down", [box("a", ["p1"]), box("note", []), box("b", ["f2"])]));
    expect(stackOrder(text, (id) => ["p1", "f2"].indexOf(id))).toEqual(["a", "note", "b"]);
  });

  it("puts every box one above the next at the phone's width, in Stack layout, once each", () => {
    const stacked = stackedLayout(inbox({ width: 960 }), buildIndexOf("supportInbox"), 343);
    expect(stacked.width).toBe(343);
    const geometry = geometryOf(stacked, INBOX);
    expect(geometry.width).toBe(343);
    const found = boxes(stacked);
    expect(found.map((each) => each.id)).toEqual(["m-s1", "m-s2", "m-s3", "m-result"]);
    expect(found.every((each) => each.layout === "stack" && each.notesSide === undefined && each.gridColumns === undefined)).toBe(true);
    // One column: every box is as wide as the canvas inside its frames, and none is beside another.
    const rects = found.map((each) => geometry.nodes[each.id]);
    for (let at = 1; at < rects.length; at += 1) expect(rects[at].y).toBeGreaterThanOrEqual(rects[at - 1].y + rects[at - 1].height);
    // Every tile of the stored layout is there exactly once, in build order.
    expect(found.flatMap((each) => each.tiles)).toEqual(["p1", "f2", "p3", "p4", "c5", "k6", "a7", "t8", "r9"]);
    // The stacked order is the reading order.
    expect(phoneOrder(stacked, geometry)).toEqual(["m-s1", "m-s2", "m-s3", "m-result"]);
  });

  it("keeps a frame round the boxes it held where they stand together, and the stored regions' ids", () => {
    const stacked = stackedLayout(inbox(), buildIndexOf("supportInbox"), 343);
    const frames = drawnFrames(stacked).frames;
    expect(frames.map((frame) => frame.id)).toEqual(["m-a", "m-b"]);
    const regionOf = (id: string) => {
      const found: string[] = [];
      const walk = (node: MapNode, path: string[]) => {
        if (node.kind === "box") {
          if (node.id === id) found.push(...path);
        }
        else if (node.kind === "region") walk(node.child, [...path, node.id]);
        else node.children.forEach((kid) => walk(kid, path));
      };
      walk(stacked.root, []);
      return found;
    };
    expect(regionOf("m-s1")).toEqual(["m-a"]);
    expect(regionOf("m-s2")).toEqual(["m-a"]);
    expect(regionOf("m-s3")).toEqual(["m-b"]);
    expect(regionOf("m-result")).toEqual(["m-b"]);
  });

  it("draws no frame round boxes another box's place in the order separates", () => {
    // A frame holds the first and the third box; the second, between them in reading order, is outside it.
    const split3 = layout(
      split("root", "across", [region("r", { part: "p" }, split("col", "down", [box("a", ["p1"]), box("c", ["k3"])])), box("b", ["f2"])]),
      { width: 960 },
    );
    const stacked = stackedLayout(split3, (id) => ["p1", "f2", "k3"].indexOf(id), 343);
    expect(boxes(stacked).map((each) => each.id)).toEqual(["a", "b", "c"]);
    expect(drawnFrames(stacked).frames).toEqual([]);
  });

  it("never goes under the narrowest stack, and keeps what is stored beside the tree", () => {
    const stored = inbox({ background: "paper", dotGrid: false, hiddenLinks: ["a>b:uses"] });
    const stacked = stackedLayout(stored, buildIndexOf("supportInbox"), 100);
    expect(stacked.width).toBe(STACK_MIN_WIDTH);
    expect(stacked.background).toBe("paper");
    expect(stacked.dotGrid).toBe(false);
    expect(stacked.hiddenLinks).toEqual(["a>b:uses"]);
    // The stored layout is not touched.
    expect(stored.width).toBe(960);
  });

  it("stacks all 50 tiles of the big build into one column", () => {
    const stacked: MapLayout = stackedLayout(fiftyLayout(), buildIndexOf("fiftyTiles"), 375);
    const geometry = geometryOf(stacked, measureFor("fiftyTiles"));
    expect(tileCountOf(stacked)).toBe(50);
    expect(Object.keys(geometry.tiles)).toHaveLength(50);
    const xs = new Set(Object.values(geometry.tiles).map((slot) => slot.x));
    // Frames inset the tiles, but there is one column of them: a tile's left edge is one of a few insets, never a second column.
    expect(xs.size).toBeLessThanOrEqual(6);
    expect(Math.max(...Object.values(geometry.tiles).map((slot) => slot.x + slot.width))).toBeLessThanOrEqual(375);
  });
});

describe("the words for lines", () => {
  it("lead with what a tile uses, from its own side", () => {
    expect(lineWords("Prompt 3", ["Prompt 3 uses Prompt 4"])).toEqual(["Uses Prompt 4"]);
    expect(lineWords("Check 5", ["Check 5 tests Prompt 4", "Check 5 uses File 2"])).toEqual(["Tests Prompt 4", "Uses File 2"]);
    expect(lineWords("Support inbox", ["Support inbox comes from Agent 7"])).toEqual(["Comes from Agent 7"]);
    // A sentence that doesn't start with the tile's name is said as it is.
    expect(lineWords("Prompt 3", ["something else"])).toEqual(["Something else"]);
  });
});
