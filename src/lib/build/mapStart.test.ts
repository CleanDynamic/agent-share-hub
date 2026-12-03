import { describe, expect, it } from "vitest";

import { MAP_SANDBOX_NAMES, mapSandboxFixture, type MapSandboxName } from "@/dev/fixtures/mapSandbox";

import { groupKey, groupOfStep } from "./graph";
import { geometryOf, type Measure } from "./mapGeometry";
import { boxes, mapLayoutRefusal, nodeById, placedTiles, setExplanation, splitBox, updateBox, type MapBox, type MapNode } from "./mapLayout";
import { orderFacts, orderRefusal, readingOrder } from "./mapOrder";
import { HEAD, HEIGHTS, MIN_TILE, NOTE_WIDTH } from "./mapSandboxTestSupport";
import { childBadge, mapNumbers, restartFromBuild, startFromBuild } from "./mapStart";
import { workstreamsOf } from "./workstreams";

const measure: Measure = { tile: () => ({ height: HEIGHTS.prompt, minWidth: MIN_TILE }), chrome: (node) => ({ head: node.kind === "box" ? HEAD : 0, noteWidth: NOTE_WIDTH }) };
const start = (name: MapSandboxName) => {
  const fixture = mapSandboxFixture(name);
  return { fixture, layout: startFromBuild(fixture.steps, fixture.groups, fixture.making, fixture.results) };
};

/** The tree with ids and sizes left out: what kind of node, what it holds. */
const shape = (node: MapNode): unknown =>
  node.kind === "box" ? node.tiles : node.kind === "region" ? { of: node.of, child: shape(node.child) } : { [node.dir]: node.children.map(shape) };

describe("startFromBuild", () => {
  it.each(MAP_SANDBOX_NAMES)("%s: valid, in order, every top-level tile once", (name) => {
    const { fixture, layout } = start(name);
    const parts = workstreamsOf(fixture.making, fixture.groups.filter((group) => !group.implicit).map(groupKey));
    const partOf = (session: string) => parts.find((part) => part.sessions.includes(session))?.key;
    expect(mapLayoutRefusal(layout, partOf)).toBeNull();
    const facts = orderFacts(fixture.steps, fixture.groups, fixture.files, fixture.results);
    expect(orderRefusal(layout, geometryOf(layout, measure), facts)).toBeNull();
    const placed = placedTiles(layout);
    expect([...placed].sort()).toEqual([...fixture.steps.map((step) => step.id), ...fixture.results.map((result) => result.id)].sort());
    expect(layout).toMatchObject({ width: 960, background: "grey", dotGrid: false, numbers: "build", hiddenLinks: [], twoWay: [], twoWayDismissed: [], linkGutters: {} });
  });

  it("is the same on every render", () => {
    expect(start("fiftyTiles").layout).toEqual(start("fiftyTiles").layout);
  });

  it("support inbox: Part A with S1 and S2 side by side, Part B with S3 and its Result in S3's region", () => {
    const { layout } = start("supportInbox");
    expect(shape(layout.root)).toEqual({
      down: [
        { of: { part: "ws-a" }, child: { across: [{ of: { session: "typed-s1" }, child: ["p1", "f2", "p3"] }, { of: { session: "typed-s2" }, child: ["p4", "c5", "k6"] }] } },
        { of: { part: "ws-b" }, child: { of: { session: "typed-s3" }, child: { down: [["a7", "t8"], ["r9"]] } } },
      ],
    });
    expect(layout.outlines).toEqual([]);
  });

  it("support inbox reads 1 and 4, then 2 and 5, then 3 and 6, then 7, 8 and 9", () => {
    const { layout } = start("supportInbox");
    expect(readingOrder(geometryOf(layout, measure))).toEqual(["p1", "p4", "f2", "c5", "p3", "k6", "a7", "t8", "r9"]);
  });

  it("one part: no part region; sessions one after another stack", () => {
    const { layout } = start("legacy");
    expect(shape(layout.root)).toEqual({ down: [{ of: { session: "typed-legacy-1" }, child: ["l1", "l2"] }, { of: { session: "typed-legacy-2" }, child: ["l3"] }] });
    const { layout: side } = start("noUses");
    expect(shape(side.root)).toEqual({ across: [{ of: { session: "typed-u1" }, child: ["u1"] }, { of: { session: "typed-u2" }, child: ["u2"] }, { of: { session: "typed-u3" }, child: ["u3"] }] });
  });

  it("a Result whose session sits beside another goes after the row, and the session is outlined", () => {
    const fixture = mapSandboxFixture("supportInbox");
    const layout = startFromBuild(fixture.steps, fixture.groups, fixture.making, [{ id: "r9", from: "3" }]);
    expect(shape(layout.root)).toEqual({
      down: [
        { of: { part: "ws-a" }, child: { down: [{ across: [{ of: { session: "typed-s1" }, child: ["p1", "f2", "p3"] }, { of: { session: "typed-s2" }, child: ["p4", "c5", "k6"] }] }, ["r9"]] } },
        { of: { part: "ws-b" }, child: { of: { session: "typed-s3" }, child: ["a7", "t8"] } },
      ],
    });
    expect(layout.outlines).toEqual(["typed-s1"]);
  });

  it("an old build's implicit group gets a box at the very top with no region", () => {
    const fixture = mapSandboxFixture("legacy");
    const groups = [{ key: "typed-legacy-0", kind: "legacy" as const, implicit: true, sessionId: null, number: 0, tool: null, model: null, startedAt: "typed here", stepNumbers: ["1"] }, { ...fixture.groups[0], stepNumbers: ["2"] }, fixture.groups[1]];
    expect(groupOfStep(groups, fixture.steps[0])).toBeUndefined();
    const layout = startFromBuild(fixture.steps, groups, fixture.making);
    expect(shape(layout.root)).toEqual({ down: [["l1"], { of: { session: "typed-legacy-1" }, child: ["l2"] }, { of: { session: "typed-legacy-2" }, child: ["l3"] }] });
  });

  it("a build with no tiles is one empty box", () => {
    expect(startFromBuild([], [], {}).root).toMatchObject({ kind: "box", tiles: [] });
  });
});

describe("mapNumbers (MS-12 Part 3, README Decision 11)", () => {
  const fifty = mapSandboxFixture("fiftyTiles");
  const numbersOf = (scheme: "build" | "session" | "part") => mapNumbers(fifty.steps, fifty.groups, fifty.making, scheme);
  const agent = fifty.steps[fifty.steps.length - 1];

  it("Build: no badges, every card shows its own number", () => {
    expect(numbersOf("build").size).toBe(0);
  });

  it("Session: S<session>·<position>, and an agent's children keep their 3.1 form under their parent", () => {
    const numbers = numbersOf("session");
    expect(numbers.get(fifty.steps[0].id)).toBe("S1·1");
    expect(numbers.get(fifty.steps[7].id)).toBe("S2·1");
    expect(numbers.get(agent.id)).toBe("S8·5");
    expect(agent.children.map((child) => numbers.get(child.id))).toEqual(["S8·5.1", "S8·5.2", "S8·5.3"]);
    // Every top-level tile has one, and no two are the same.
    const top = fifty.steps.map((step) => numbers.get(step.id));
    expect(top.every(Boolean)).toBe(true);
    expect(new Set(top).size).toBe(fifty.steps.length);
  });

  it("Part: <part mark>·S<session>·<position>, the children too (this build's parts are marked 1, 2, 3)", () => {
    const numbers = numbersOf("part");
    expect(numbers.get(fifty.steps[0].id)).toBe("1·S1·1");
    expect(numbers.get(fifty.steps.find((step) => step.session === "typed-f4")?.id as string)).toBe("2·S4·1");
    expect(numbers.get(agent.id)).toBe("3·S8·5");
    expect(numbers.get(agent.children[0].id)).toBe("3·S8·5.1");
  });

  it("childBadge only rewrites a number under its parent's", () => {
    expect(childBadge("S2·3", "7", "7.1")).toBe("S2·3.1");
    expect(childBadge("S2·3", "7", "7.1.2")).toBe("S2·3.1.2");
    expect(childBadge("S2·3", "7", "70.1")).toBe("70.1");
  });
});

describe("restartFromBuild (MS-12 Part 6)", () => {
  const { fixture, layout: plain } = start("supportInbox");
  const facts = orderFacts(fixture.steps, fixture.groups, fixture.files, fixture.results);
  const S1 = "m-box-typed-s1";
  const S2 = "m-box-typed-s2";

  it("keeps notes, Show, indents, titles, explanations, styles, region words and the canvas settings", () => {
    // The maker's map: S2's box split in two, both dressed; S1 restyled with a note; Part A explained; a paper canvas.
    const ids = ["m-new", "m-new-split"];
    let made = splitBox(plain, S2, "down", 0.5, ["k6"], { newId: () => ids.shift() as string });
    if (made.ok === false) throw new Error(made.reason);
    let old = made.layout;
    made = updateBox(old, S1, (each) => ({ ...each, title: "Classify first", explanation: "Sorted by intent.", style: { fill: "green", corners: 4 }, notes: { p1: "From March." }, notesSide: "left", show: { p1: ["text", "settings"] }, indent: { f2: 1 } }));
    if (made.ok === false) throw new Error(made.reason);
    old = made.layout;
    made = updateBox(old, "m-new", (each) => ({ ...each, title: "The check", style: { border: "dashed" } }));
    if (made.ok === false) throw new Error(made.reason);
    old = made.layout;
    made = setExplanation(old, "m-part-ws-a", "Two sessions side by side.");
    if (made.ok === false) throw new Error(made.reason);
    old = { ...made.layout, background: "paper", dotGrid: true, numbers: "session", width: 1200, outlines: ["typed-s3"], hiddenLinks: ["p1>p4:uses"], linkGutters: { "p1>p4:uses": 1 } };
    const fresh = restartFromBuild(old, plain, measure, facts);

    const box1 = boxes(fresh).find((each) => each.id === S1) as MapBox;
    expect(box1).toMatchObject({ title: "Classify first", explanation: "Sorted by intent.", style: { fill: "green", corners: 4 }, notes: { p1: "From March." }, notesSide: "left", show: { p1: ["text", "settings"] }, indent: { f2: 1 } });
    // S2's tiles are one box again, with the dress of its first old box: the split-off box's words go with nothing.
    const box2 = boxes(fresh).find((each) => each.id === S2) as MapBox;
    expect(box2.tiles).toEqual(["p4", "c5", "k6"]);
    expect(box2.title).toBeUndefined();
    expect(boxes(fresh).some((each) => each.title === "The check")).toBe(false);
    expect(nodeById(fresh, "m-part-ws-a")).toMatchObject({ explanation: "Two sessions side by side." });
    expect(fresh).toMatchObject({ background: "paper", dotGrid: true, numbers: "session", width: 1200, hiddenLinks: ["p1>p4:uses"], linkGutters: {} });
    expect(fresh.outlines).toContain("typed-s3");
    // It is the plain arrangement in every other way.
    expect(shape(fresh.root)).toEqual(shape(plain.root));
    expect(orderRefusal(fresh, geometryOf(fresh, measure), facts)).toBeNull();
  });

  it("keeps a two-way arrow still allowed and level, and drops one that isn't", () => {
    // p1 (S1) and p4 (S2) ran side by side: level on the plain arrangement. p1 and a7 (S3, which uses S2) are in sequence.
    const old = { ...plain, twoWay: [{ a: { tile: "p1" }, b: { tile: "p4" } }, { a: { tile: "p1" }, b: { tile: "a7" } }] };
    expect(restartFromBuild(old, plain, measure, facts).twoWay).toEqual([{ a: { tile: "p1" }, b: { tile: "p4" } }]);
    expect(restartFromBuild(old, plain, null, facts).twoWay).toEqual([]);
  });
});
