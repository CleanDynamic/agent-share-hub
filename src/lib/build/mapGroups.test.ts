// LP-11: where a group's lines go on the Map. The boxes: two side by side, then one under them.
import { describe, expect, it } from "vitest";

import { mapGroupLines, pathOf, type MapGroupLine, type MapLineGroup, type MapMeasured, type MapRect } from "./mapGroups";

const M = { rail: 8, step: 6, clear: 8, half: 12, boxDrop: 36, tileDrop: 24, turn: 9, radius: 6 };
const rect = (left: number, top: number, right: number, bottom: number): MapRect => ({ left, top, right, bottom });
const tile = (session: string, ...at: [number, number, number, number]) => ({ ...rect(...at), session });
const at: MapMeasured = {
  boxes: new Map([["a", { ...rect(0, 100, 488, 500), stage: 0 }], ["b", { ...rect(512, 100, 1000, 500), stage: 0 }], ["c", { ...rect(0, 560, 1000, 960), stage: 1 }]]),
  tiles: new Map([["a1", tile("a", 20, 160, 468, 220)], ["b1", tile("b", 532, 160, 980, 220)], ["join", tile("b", 532, 400, 980, 460)], ["c1", tile("c", 20, 620, 600, 680)], ["c2", tile("c", 20, 700, 600, 760)], ["c3", tile("c", 20, 780, 600, 840)]]),
  labels: new Map([["g", rect(20, 60, 300, 80)]]),
};
const group = (kind: "beside" | "loop", more: Partial<MapLineGroup>): MapLineGroup => ({ group: { id: "g", kind } as MapLineGroup["group"], above: { session: "a" }, steps: [], sessions: [], join: null, dashed: false, ...more });
/** Whether any part of a line is inside a tile. A line may end on a tile's edge. */
const crosses = (line: MapGroupLine): string[] =>
  line.points.slice(1).flatMap(([x, y], n) => {
    const [px, py] = line.points[n];
    return [...at.tiles].filter(([, one]) => Math.min(x, px) < one.right && Math.max(x, px) > one.left && Math.min(y, py) < one.bottom && Math.max(y, py) > one.top).map(([id]) => id);
  });

describe("LP-11: a group's lines", () => {
  it("a loop goes from its last turn back to its first, with a way in to each between", () => {
    const lines = mapGroupLines([group("loop", { steps: ["c1", "c2", "c3"], dashed: true })], at, M);
    expect(lines.map((line) => [line.key, line.points, line.arrow])).toEqual([["g-round", [[20, 804], [11, 804], [11, 644], [20, 644]], true], ["g-turn-2", [[11, 724], [20, 724]], false]]);
    expect(lines.every((line) => line.dashed)).toBe(true);
  });

  it("a loop of one turn, or with nothing measured, has no line", () => {
    expect(mapGroupLines([group("loop", { steps: ["c1"] })], at, M)).toEqual([]);
    expect(mapGroupLines([group("loop", { steps: ["c1", "c2"] })], { ...at, boxes: new Map() }, M)).toEqual([]);
  });

  it("a loop of whole sessions goes round their boxes", () => {
    const lines = mapGroupLines([group("loop", { sessions: ["a", "b", "c"] })], at, M);
    expect(lines.map((line) => line.key)).toEqual(["g-round", "g-turn-2"]);
    expect(lines[0].points).toEqual([[0, 596], [-8, 596], [-8, 136], [0, 136]]);
    expect(lines[1].points[lines[1].points.length - 1]).toEqual([512, 136]);
  });

  it("sessions beside each other: a line into each box, and one from each other box into the step", () => {
    const lines = mapGroupLines([group("beside", { sessions: ["a", "b", "c"], join: "join" })], at, M);
    expect(lines.map((line) => line.key)).toEqual(["g-into-a", "g-into-b", "g-into-c", "g-join-a", "g-join-c"]);
    expect(lines.slice(0, 3).map((line) => line.points[line.points.length - 1])).toEqual([[0, 136], [512, 136], [0, 596]]);
    // Its neighbour is level with the step: straight across. The one below goes round by the side the step is on.
    expect(lines[3].points).toEqual([[488, 424], [532, 424]]);
    expect(lines[4].points[0][0]).toBe(1000);
    expect(lines[4].points[lines[4].points.length - 1]).toEqual([980, 424]);
    expect(lines.flatMap(crosses)).toEqual([]);
  });

  it("with no step it came together in, there is the fork alone", () => {
    expect(mapGroupLines([group("beside", { sessions: ["a", "c"] })], at, M).every((line) => line.key.startsWith("g-into"))).toBe(true);
  });

  it("two groups' lines outside the boxes stand apart", () => {
    const other = { ...group("beside", { sessions: ["a", "c"] }), group: { id: "h", kind: "beside" } as MapLineGroup["group"] };
    const lines = mapGroupLines([group("beside", { sessions: ["a", "c"] }), other], { ...at, labels: new Map([...at.labels, ["h", rect(20, 30, 300, 50)]]) }, M);
    expect([...new Set(lines.map((line) => Math.min(...line.points.map(([x]) => x))))]).toEqual([-8, -14]);
  });

  it("rounds a corner no further than half its shorter side", () => {
    expect(pathOf([[0, 0], [10, 0], [10, 4]], 6)).toBe("M 0 0 L 8 0 Q 10 0 10 2 L 10 4");
    expect(pathOf([[0, 0]], 6)).toBe("");
  });
});
