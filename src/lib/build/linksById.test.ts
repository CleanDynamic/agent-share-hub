// TR-04 Part 5: every link holds ids, and every number is read from where a piece stands now. A step added before Step 5 renumbers the
// inputs, Used in, Before you send it and the Map's lines, and none of them points at another piece.
import { describe, expect, it } from "vitest";

import { bringRows } from "@/pages/site/build/BeforeYouSend";
import { buildPieceDirectory } from "@/pages/site/build/commentPieces";
import { changedSince } from "@/lib/social/work";

import { readerMap, readerSteps } from "./readerSteps";
import { tileLinksOf } from "./sessionMap";
import { stepEdgesOf, usersOf, type EdgeContext } from "./stepEdges";
import type { NodeTree } from "./types";

const node = (id: string, type: string, payload: Record<string, unknown>, position: number, children: NodeTree[] = [], parent: string | null = null): NodeTree =>
  ({ id, build_id: "b", parent_id: parent, type, title: null, note: null, payload, position, source_ref: null, event_id: null, children }) as unknown as NodeTree;
const prompt = (id: string, at: number, uses: { kind: string; node_id: string }[] = [], children: NodeTree[] = []) => node(id, "prompt", { text: `Prompt ${id}`, session: "s1", uses }, at, children);
const file = (id: string) => ({ kind: "file", node_id: id });

/** Six steps. Step 5 makes five pieces, one of them a command; Step 6 takes in 5.4, the command, and a piece of Step 2. */
const base: NodeTree[] = [
  prompt("p1", 10),
  prompt("p2", 20),
  node("a1", "document", { title: "config-audit.md", made_by: "p2" }, 21),
  prompt("p3", 30, [file("a1")]),
  prompt("p4", 40),
  prompt("p5", 50, [file("a1")], [node("k1", "command", { command: "npx vitest run" }, 1, [], "p5")]),
  node("b0", "code", { filename: "src/index.ts", language: "typescript", source: "i", made_by: "p5" }, 50.5),
  node("b1", "code", { filename: "src/a.ts", language: "typescript", source: "a", made_by: "p5" }, 51),
  node("b2", "code", { filename: "src/b.ts", language: "typescript", source: "b", made_by: "p5" }, 52),
  node("b3", "document", { title: "plan.md", made_by: "p5" }, 53),
  prompt("p6", 60, [file("b3"), { kind: "output", node_id: "k1" }, file("a1")]),
];
/** The same build with a step added before Step 5, as the composer adds one: a new node, and nothing else is written. */
const added: NodeTree[] = [...base, prompt("new", 45)].sort((x, y) => (x.position ?? 0) - (y.position ?? 0));

const read = (tree: NodeTree[]) => {
  const reader = readerSteps(tree, null);
  const steps = reader.map((entry) => entry.step);
  const map = readerMap(tree, null);
  const ctx: EdgeContext = { steps, names: {}, outputs: map.outputs };
  return { reader, steps, map, ctx, of: (id: string) => stepEdgesOf(steps.find((step) => step.id === id) as never, ctx).inputs, numberOf: (id: string) => Object.values(map.outputs ?? {}).flat().find((piece) => piece.id === id)?.number };
};
const before = read(base);
const after = read(added);

describe("adding a step before Step 5", () => {
  it("5.4 is 6.4, and is the same piece", () => {
    expect(before.numberOf("b3")).toBe("5.4");
    expect(after.numberOf("b3")).toBe("6.4");
    expect(after.numberOf("a1")).toBe("2.1");
  });

  it("every input keeps its piece and reads its new number", () => {
    const rows = (of: typeof before) => of.of("p6").map((row) => [row.id, row.number]);
    expect(rows(before)).toEqual([["b3", "5.4"], ["k1", before.numberOf("k1")], ["a1", "2.1"]]);
    expect(rows(after)).toEqual([["b3", "6.4"], ["k1", after.numberOf("k1")], ["a1", "2.1"]]);
    expect(after.numberOf("k1")).toBe(before.numberOf("k1")?.replace(/^5/, "6"));
  });

  it("Used in names the same steps by their new numbers", () => {
    expect(usersOf(before.ctx, "a1")).toEqual(["3", "5", "6"]);
    expect(usersOf(after.ctx, "a1")).toEqual(["3", "6", "7"]);
    expect(usersOf(after.ctx, "b3")).toEqual(["7"]);
  });

  it("Before you send it lists the same pieces for the same steps", () => {
    const rows = (of: typeof before) => bringRows(of.reader).map((row) => [row.id, row.verb, row.stepNumber, row.number]);
    expect(rows(before)).toEqual([["a1", "paste", "3", "2.1"], ["a1", "paste", "5", "2.1"], ["b3", "paste", "6", "5.4"], ["k1", "paste", "6", before.numberOf("k1")], ["a1", "paste", "6", "2.1"]]);
    expect(rows(after)).toEqual([["a1", "paste", "3", "2.1"], ["a1", "paste", "6", "2.1"], ["b3", "paste", "7", "6.4"], ["k1", "paste", "7", after.numberOf("k1")], ["a1", "paste", "7", "2.1"]]);
  });

  it("the Map joins the same steps, a command's maker to the step that takes it in too, and every piece sits in its step's box", () => {
    const lines = (of: typeof before) => tileLinksOf(of.steps, of.map.files).map((line) => [line.from, line.to, line.carries]).sort();
    expect(lines(after)).toEqual(lines(before));
    expect(lines(after)).toContainEqual(["p2", "p3", "a1"]);
    // One line between two steps: Step 6 takes in two pieces of Step 5.
    expect(lines(after)).toContainEqual(["p5", "p6", "b3"]);
    // A command is joined to the step that takes it in, as a file is.
    const command = read([base[4], base[5], prompt("p6", 60, [{ kind: "output", node_id: "k1" }])]);
    expect(lines(command)).toEqual([["p5", "p6", "k1"]]);
    for (const piece of after.map.files) expect(piece.madeBy, piece.name).toBe(piece.id === "a1" ? "p2" : "p5");
    expect(after.map.files.find((piece) => piece.id === "b3")?.number).toBe("6.4");
  });

  it("a comment on 5.4 is on 6.4: the comment holds the piece's id", () => {
    const directory = (of: typeof before) => buildPieceDirectory({ steps: of.reader, groups: of.map.groups ?? [], making: null, build: { id: "b", title: "Build", slug: "build" }, files: of.map.files, outputs: of.map.outputs });
    const at = { kind: "step", id: "b3" } as const;
    expect(directory(before).get(at)?.name).toContain("5.4");
    expect(directory(after).get(at)?.name).toContain("6.4");
  });
});

describe("a comment's snapshot of a session", () => {
  const session = (steps: { number: string; title: string }[]) => ({ type: "session", title: "Plan", payload: {}, steps });

  it("has not changed when its steps only take new numbers", () => {
    expect(changedSince(session([{ number: "5", title: "Fix" }]), session([{ number: "6", title: "Fix" }]))).toBe("same");
  });

  it("has changed when a step is added, taken out, renamed or moved", () => {
    const kept = session([{ number: "5", title: "Fix" }, { number: "6", title: "Check" }]);
    expect(changedSince(kept, session([{ number: "5", title: "Fix" }]))).toBe("changed");
    expect(changedSince(kept, session([{ number: "5", title: "Fix it" }, { number: "6", title: "Check" }]))).toBe("changed");
    expect(changedSince(kept, session([{ number: "5", title: "Check" }, { number: "6", title: "Fix" }]))).toBe("changed");
  });
});
