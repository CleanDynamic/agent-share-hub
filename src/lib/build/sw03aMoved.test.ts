// SW-03a P3: in a rebuild draft, a tile `matchNodes` pairs with a tile in another source group is Moved, "From Step 2.2".
//
// The claims: a tile moved from one step's group to another reads Moved with the number it had in the source; a tile edited where it
// stands reads Changed, not Moved; a pair made by place alone stays "not sure"; and the composer's mark says the words.

import { describe, expect, it } from "vitest";

import { treatmentWords } from "@/components/compose/rebuildTreatment";
import { groupedTree } from "@/dev/fixtures/grouped";

import { rebuildMarks } from "./rebuild";
import type { Build, BuildRecord, NodeTree } from "./types";

const record = (id: string, tree: NodeTree[]): BuildRecord => ({ build: { id, title: "Ticket router", outcome: null, making: {} } as unknown as Build, tree, tray: [], events: [], nodeTypes: [] }) as BuildRecord;

/** Every node carries its source's identity (`source_ref`), as a rebuild's copy does. */
const carried = (tree: NodeTree[]): NodeTree[] => tree.map((node) => ({ ...node, source_ref: { turn: node.id }, children: carried(node.children ?? []) }));
const source = () => record("b-source", carried(JSON.parse(JSON.stringify(groupedTree))));
const fork = (): BuildRecord => {
  const copy = (node: NodeTree, parent: string | null): NodeTree => ({ ...node, id: `d:${node.id}`, build_id: "b-draft", parent_id: parent, children: (node.children ?? []).map((child) => copy(child, `d:${node.id}`)) });
  return record("b-draft", source().tree.map((node) => copy(node, null)));
};
const find = (tree: NodeTree[], id: string): NodeTree => tree.flatMap(function walk(node): NodeTree[] { return [node, ...(node.children ?? []).flatMap(walk)]; }).find((node) => node.id === id) as NodeTree;

describe("SW-03a P3: Moved between groups", () => {
  it("a tile moved from Step 2 to Step 1 is Moved, From Step 2.2", () => {
    const draft = fork();
    const step2 = find(draft.tree, "d:g8");
    const trace = step2.children.pop() as NodeTree;
    const step1 = find(draft.tree, "d:g1");
    step1.children.push({ ...trace, parent_id: "d:g1", position: step1.children.length });
    const mark = rebuildMarks(source(), draft).marks.get("d:g9");
    expect(mark).toEqual({ kind: "moved", from: expect.any(Number), fromStep: "2.2" });
    expect(treatmentWords(mark as never)).toBe("Moved · From Step 2.2");
  });

  it("a tile edited where it stands is Changed, not Moved", () => {
    const draft = fork();
    find(draft.tree, "d:g2").payload = { ...(find(draft.tree, "d:g2").payload as Record<string, unknown>), description: "Every ticket since March" };
    find(draft.tree, "d:g2").title = "tickets-2026.csv";
    const marks = rebuildMarks(source(), draft).marks;
    expect(marks.get("d:g2")).toEqual({ kind: "changed" });
    expect(marks.get("d:g3")).toEqual({ kind: "unchanged" });
  });

  it("a pair made by place alone says it is not sure", () => {
    const draft = fork();
    const repo = find(draft.tree, "d:g3");
    repo.source_ref = null;
    repo.title = "Another repository";
    repo.payload = { url: "https://github.com/someone/else" };
    const original = find(source().tree, "g3");
    const mark = rebuildMarks({ ...source(), tree: source().tree.map(function strip(node): NodeTree { return node.id === "g3" ? { ...node, source_ref: null } : { ...node, children: node.children.map(strip) }; }) }, draft).marks.get("d:g3");
    expect(mark).toEqual({ kind: "unsure", sourceNodeId: "g3", sourceTitle: original.title });
    expect(treatmentWords(mark as never)).toBe("Not sure it is the same step");
  });

  it("a step moved among steps keeps its own words", () => {
    expect(treatmentWords({ kind: "moved", from: 5 })).toBe("Moved from Step 5");
  });
});
