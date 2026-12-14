// MV-01: the Map's keys in `making`, read defensively and written without touching another key; and the placement rules.
import { describe, expect, it } from "vitest";

import { DEFAULT_FILL } from "@/pages/site/compose/canvasRecipes";

import { DEFAULT_MAP_CANVAS, mapBoxOf, mapBoxesOf, mapCanvasOf, mapMomentsOf, mapWithOf, setMapBox, setMapCanvas, setMapMoments, setMapWith } from "./mapMoments";

const OTHER = { sessions: [], session_order: ["a", "b"], sessions_meta: { a: { tool: "claude", title: "One" } }, workstreams: [{ key: "w", name: "Part" }], map: { on: true } };

describe("reading the Map's keys (MV-01 Part 1)", () => {
  it("reads every key as empty or default when `making` is missing or not an object", () => {
    for (const making of [undefined, null, 3, "x", [], {}]) {
      expect(mapMomentsOf(making)).toEqual({});
      expect(mapWithOf(making)).toEqual({});
      expect(mapCanvasOf(making)).toBe(DEFAULT_MAP_CANVAS);
      expect(mapBoxesOf(making)).toEqual({});
      expect(mapBoxOf(making, "a")).toEqual({});
    }
  });

  it("keeps only rows of 1 and up, and drops strings where numbers belong", () => {
    expect(mapMomentsOf({ map_moments: { a: 1, b: "2", c: 0, d: -1, e: Number.NaN, f: 2.5, g: null, h: Infinity } })).toEqual({ a: 1, f: 2.5 });
    expect(mapMomentsOf({ map_moments: [1, 2] })).toEqual({});
    expect(mapMomentsOf({ map_moments: "1" })).toEqual({});
  });

  it("keeps a step sent with another, never with itself or with nothing", () => {
    expect(mapWithOf({ map_with: { a: "b", c: "c", d: 4, e: "" } })).toEqual({ a: "b" });
  });

  it("reads a preset as it is, a hex normalised, and anything else as the default", () => {
    expect(mapCanvasOf({ map_canvas: "paper" })).toBe("paper");
    expect(mapCanvasOf({ map_canvas: "#151a17" })).toBe("#151A17");
    expect(mapCanvasOf({ map_canvas: "abc" })).toBe("#AABBCC");
    expect(mapCanvasOf({ map_canvas: "#12345" })).toBe(DEFAULT_MAP_CANVAS);
    expect(mapCanvasOf({ map_canvas: "toString" })).toBe(DEFAULT_MAP_CANVAS);
    expect(mapCanvasOf({ map_canvas: 7 })).toBe(DEFAULT_MAP_CANVAS);
  });

  it("reads each box into the shape, an unknown fill as the default fill", () => {
    const making = {
      map_boxes: {
        a: { description: "Words", picture: "p.jpg", layout: "picture", align: "right", fill: "green", pictureSize: "l" },
        b: { fill: "pink", align: "middle", layout: "grid", pictureSize: "xl", description: 4 },
        c: "not a box",
      },
    };
    expect(mapBoxesOf(making)).toEqual({
      a: { description: "Words", picture: "p.jpg", layout: "picture", align: "right", fill: "green", pictureSize: "l" },
      b: { fill: DEFAULT_FILL },
      c: {},
    });
  });

  it("reads the source's layouts, which the MV-00 fixtures carry, as the nearest of the shape", () => {
    const boxes = mapBoxesOf({ map_boxes: { a: { layout: "picture-left" }, b: { layout: "stack" }, c: { layout: "centre" }, d: { layout: "centre", align: "left" } } });
    expect(boxes).toEqual({ a: { layout: "picture" }, b: { layout: "plain" }, c: { layout: "plain", align: "centre" }, d: { layout: "plain", align: "left" } });
  });
});

describe("writing the Map's keys (MV-01 Part 1)", () => {
  const making = { ...OTHER, map_moments: { s: 1 }, map_with: { x: "s" }, map_canvas: "slate", map_boxes: { a: { fill: "green" }, b: { align: "left" } } };
  const others = (next: Record<string, unknown>, key: string) => Object.fromEntries(Object.entries(next).filter(([k]) => k !== key));
  const before = JSON.parse(JSON.stringify(making));

  it("writes moments and leaves every other key as it was", () => {
    const next = setMapMoments(making, { s: 2, t: 3, u: 0 });
    expect(next.map_moments).toEqual({ s: 2, t: 3 });
    expect(others(next, "map_moments")).toEqual(others(making, "map_moments"));
  });

  it("writes Sent with and leaves every other key as it was", () => {
    const next = setMapWith(making, { y: "s" });
    expect(next.map_with).toEqual({ y: "s" });
    expect(others(next, "map_with")).toEqual(others(making, "map_with"));
  });

  it("writes the background, normalised, and leaves every other key as it was", () => {
    expect(setMapCanvas(making, "#abcdef").map_canvas).toBe("#ABCDEF");
    expect(setMapCanvas(making, "nonsense").map_canvas).toBe(DEFAULT_MAP_CANVAS);
    expect(others(setMapCanvas(making, "paper"), "map_canvas")).toEqual(others(making, "map_canvas"));
  });

  it("changes one box, takes a field set to undefined away, and keeps the other boxes", () => {
    const next = setMapBox(making, "a", { align: "centre", picture: "p.jpg" });
    expect(next.map_boxes).toEqual({ a: { fill: "green", align: "centre", picture: "p.jpg" }, b: { align: "left" } });
    expect(others(next, "map_boxes")).toEqual(others(making, "map_boxes"));
    expect((setMapBox(next, "a", { picture: undefined }).map_boxes as Record<string, unknown>).a).toEqual({ fill: "green", align: "centre" });
    expect(setMapBox(making, "b", { align: undefined }).map_boxes).toEqual({ a: { fill: "green" } });
    expect(setMapBox(null, "c", { fill: "blue" })).toEqual({ map_boxes: { c: { fill: "blue" } } });
  });

  it("never changes the `making` it was given", () => {
    setMapMoments(making, { s: 4 });
    setMapWith(making, {});
    setMapCanvas(making, "grey");
    setMapBox(making, "a", { fill: "none" });
    expect(making).toEqual(before);
  });
});
