// MV-04 Part 1: the same-time line, from measured tiles and boxes.
import { describe, expect, it } from "vitest";

import { sameTimeLines, type SameTimeTile } from "./sameTime";

const M = { inset: 12, drop: 22, level: 4, apart: 8 };
const box = (left: number, right: number) => ({ top: 0, left, right });
const tile = (id: string, session: string, moment: number, top: number, at: { left: number; right: number }): SameTimeTile => ({ id, session, moment, tile: { top, left: at.left + 20, right: at.right - 20 }, box: box(at.left, at.right) });
const LEFT = { left: 0, right: 400 };
const RIGHT = { left: 424, right: 824 };

describe("sameTimeLines", () => {
  it("joins two level steps in neighbouring boxes with one line, in the gap", () => {
    const lines = sameTimeLines([tile("b", "s2", 3, 101, RIGHT), tile("a", "s1", 3, 100, LEFT)], M);
    expect(lines).toEqual([{ x1: 388, x2: 436, y: 122, from: "a", to: "b" }]);
  });

  it("draws none between two steps in one box", () => {
    expect(sameTimeLines([tile("a", "s1", 3, 100, LEFT), tile("b", "s1", 3, 100, LEFT)], M)).toEqual([]);
  });

  it("draws none between steps more than 4px out of level", () => {
    expect(sameTimeLines([tile("a", "s1", 3, 100, LEFT), tile("b", "s2", 3, 105, RIGHT)], M)).toEqual([]);
  });

  it("draws none between boxes less than 8px apart", () => {
    expect(sameTimeLines([tile("a", "s1", 3, 100, LEFT), tile("b", "s2", 3, 100, { left: 405, right: 800 })], M)).toEqual([]);
  });

  it("draws none between steps on different rows", () => {
    expect(sameTimeLines([tile("a", "s1", 3, 100, LEFT), tile("b", "s2", 4, 100, RIGHT)], M)).toEqual([]);
  });

  it("joins three lanes left to right, two lines", () => {
    const far = { left: 848, right: 1248 };
    const lines = sameTimeLines([tile("c", "s3", 1, 50, far), tile("a", "s1", 1, 50, LEFT), tile("b", "s2", 1, 50, RIGHT)], M);
    expect(lines.map((line) => `${line.from}-${line.to}`)).toEqual(["a-b", "b-c"]);
  });
});
