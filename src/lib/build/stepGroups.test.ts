// SW-02 Part 1: a step is a group. Its instruction, the tiles sent with it and its outputs, each with one number.

import { describe, expect, it } from "vitest";

import { groupedMaking, groupedTree } from "@/dev/fixtures/grouped";

import { buildSteps, nestMoves, nestRefusal, NEST_COPY } from "./graph";
import { groupPlaces, shownNumberOf, stepGroups } from "./stepGroups";
import { pieceLabel, sessionNumbersOf } from "./placement";
import type { NodeTree } from "./types";

const node = (id: string, type: string, payload: Record<string, unknown>, position: number, parent: string | null = null, children: NodeTree[] = [], title: string | null = null): NodeTree =>
  ({ id, build_id: "b", parent_id: parent, position, type, title, note: null, payload, source_ref: null, event_id: null, is_gap: false, created_at: "", children }) as NodeTree;

const numbers = (tree: NodeTree[]) => stepGroups(tree).map((group) => [group.number, group.pieces.map((piece) => [piece.id, piece.number, piece.role])]);

/** Apply moves to a flat copy and nest it again, as the List reads the build after a write. */
function moved(tree: NodeTree[], moves: { id: string; parent_id: string | null; position: number }[]): NodeTree[] {
  const flat = (list: NodeTree[]): NodeTree[] => list.flatMap((one) => [{ ...one, children: [] }, ...flat(one.children ?? [])]);
  const rows = flat(tree).map((one) => {
    const move = moves.find((m) => m.id === one.id);
    return move ? { ...one, parent_id: move.parent_id, position: move.position } : one;
  });
  const childrenOf = (id: string | null): NodeTree[] => rows.filter((one) => one.parent_id === id).map((one) => ({ ...one, children: childrenOf(one.id) }));
  return childrenOf(null);
}

describe("stepGroups (SW-02)", () => {
  it("makes one step of a prompt sent with a dataset, a repository and a screenshot", () => {
    const [plan] = stepGroups(groupedTree);
    expect(plan.number).toBe("1");
    expect(plan.pieces.map((piece) => [piece.id, piece.number, piece.role, piece.kind])).toEqual([
      ["g1", "1", "instruction", "prompt"],
      ["g2", "1.1", "sent", "dataset"],
      ["g3", "1.2", "sent", "repo"],
      ["g4", "1.3", "sent", "attachment"],
      ["g5", "1.4", "output", "made"],
    ]);
  });

  it("gives each nested tile the number buildSteps gives it, and never two", () => {
    const steps = buildSteps(groupedTree);
    const places = groupPlaces(stepGroups(groupedTree));
    for (const tile of steps.flatMap((step) => step.sentWith ?? [])) expect(places.get(tile.id)?.piece.number).toBe(tile.number);
  });

  it("puts the files a step made and the Result that names it after what was sent", () => {
    // SW-05: the agent Session 2 built is not a numbered step, so the hero photo is Step 4.
    const hero = stepGroups(groupedTree)[3];
    expect(hero.pieces.map((piece) => [piece.number, piece.role, piece.kind])).toEqual([
      ["4", "instruction", "prompt"],
      ["4.1", "sent", "attachment"],
      ["4.2", "sent", "attachment"],
      ["4.3", "output", "made"],
      ["4.4", "output", "made"],
      ["4.5", "output", "made"],
      ["4.6", "output", "made"],
      ["4.7", "output", "result"],
    ]);
  });

  it("keeps a lone prompt a group of one with its single number", () => {
    expect(numbers([node("p1", "prompt", { text: "go" }, 1)])).toEqual([["1", [["p1", "1", "instruction"]]]]);
  });

  it("keeps a manual step after a group a step of its own", () => {
    const tree = [node("p1", "prompt", { text: "go" }, 1, null, [node("d1", "dataset", { step: true }, 1, "p1", [], "tickets.csv")]), node("m1", "manual_step", { where: "app" }, 2)];
    expect(numbers(tree)).toEqual([
      ["1", [["p1", "1", "instruction"], ["d1", "1.1", "sent"]]],
      ["2", [["m1", "2", "instruction"]]],
    ]);
    expect(nestRefusal(tree, "p1", "m1")).toBe(NEST_COPY.manual);
  });

  it("renumbers the steps after four tiles become one step", () => {
    const tree = [
      node("p1", "prompt", { text: "go" }, 1),
      node("d1", "dataset", { step: true }, 2),
      node("r1", "repo", { step: true, url: "https://github.com/a/b" }, 3),
      node("c1", "code", { source: "x" }, 4),
      node("p2", "prompt", { text: "next" }, 5),
    ];
    expect(stepGroups(tree).map((group) => [group.id, group.number])).toEqual([
      ["p1", "1"],
      ["d1", "2"],
      ["r1", "3"],
      ["c1", "4"],
      ["p2", "5"],
    ]);
    let after = tree;
    for (const id of ["d1", "r1", "c1"]) after = moved(after, nestMoves(after, id, "p1", Number.MAX_SAFE_INTEGER));
    const groups = stepGroups(after);
    expect(groups.map((group) => [group.id, group.number])).toEqual([
      ["p1", "1"],
      ["p2", "2"],
    ]);
    expect(groups[0].pieces.map((piece) => piece.number)).toEqual(["1", "1.1", "1.2", "1.3"]);
  });

  it("reads an old build with no nesting as today", () => {
    const tree = [node("p1", "prompt", { text: "a" }, 1), node("p2", "prompt", { text: "b" }, 2)];
    expect(stepGroups(tree).map((group) => [group.number, group.pieces.length])).toEqual([
      ["1", 1],
      ["2", 1],
    ]);
    expect(buildSteps(tree).map((step) => step.number)).toEqual(["1", "2"]);
  });

  it("numbers a prompt's tiles one level further inside an agent, and keeps the agent's numbers", () => {
    const tree = [node("a1", "agent_config", { system_prompt: "x", model: "m" }, 1, null, [node("ap", "prompt", { text: "go" }, 1, "a1", [node("d1", "dataset", { step: true }, 1, "ap")])])];
    const [agent] = buildSteps(tree);
    expect(agent.children.map((child) => child.number)).toEqual(["1.1", "1.2"]);
    expect(agent.children[1].sentWith?.map((tile) => tile.number)).toEqual(["1.2.1"]);
  });

  it("names a piece to point at: Step 1, Step 1.2, a setup item by its session (SW-05)", () => {
    const numberOf = sessionNumbersOf(groupedTree, groupedMaking);
    expect(pieceLabel(groupedTree, "g1", numberOf)).toBe("Step 1");
    expect(pieceLabel(groupedTree, "g3", numberOf)).toBe("Step 1.2");
    expect(pieceLabel(groupedTree, "g10", numberOf)).toBe("Ticket router · Built in Session 2");
    expect(pieceLabel(groupedTree, "g11", numberOf)).toBe("Step 3");
    expect(pieceLabel(groupedTree, "g19", numberOf)).toBe("owner/ticket-tools · Session 2 setup");
    expect(pieceLabel(groupedTree, "g7", numberOf)).toBe("CLAUDE.md · Session 2 setup");
    const place = groupPlaces(stepGroups(groupedTree)).get("g1");
    expect(place && shownNumberOf(place)).toBe("1");
  });

  it("lets a check keep its test files and refuses it anything else", () => {
    const tree = [node("k1", "eval_run", { tested: "it works" }, 1), node("f1", "document", { step: true, title: "cases.csv" }, 2), node("c1", "code", { source: "x" }, 3)];
    expect(nestRefusal(tree, "f1", "k1")).toBeNull();
    expect(nestRefusal(tree, "c1", "k1")).toBe(NEST_COPY.check);
  });
});

describe("groupOutputs and outputsOfFiles (SW-02 P2)", () => {
  it("number the files a step made the same way from the tree and from the build page's files", async () => {
    const { groupOutputs, outputsOfFiles } = await import("./stepGroups");
    const fromTree = groupOutputs(stepGroups(groupedTree));
    const files = groupedTree.filter((one) => one.type === "document").map((one) => ({ id: one.id, name: String((one.payload as { title?: string }).title), madeBy: ((one.payload as { made_by?: string }).made_by ?? null) as string | null }));
    const named = Object.fromEntries(Object.entries(fromTree).map(([id, list]) => [id, list.map(({ eyebrow: _eyebrow, ...one }) => one)]));
    expect(outputsOfFiles(buildSteps(groupedTree), files)).toEqual(named);
    expect(fromTree.g1).toEqual([{ id: "g5", number: "1.4", name: "routing-plan.md", eyebrow: "File" }]);
    expect(fromTree.g14.map((one) => one.number)).toEqual(["4.3", "4.4", "4.5", "4.6"]);
  });
});

describe("sentTogetherOf (SW-02 P3)", () => {
  const tree = [
    node("p1", "prompt", { text: "go", session: "typed-a" }, 1),
    node("d1", "dataset", { step: true, session: "typed-a" }, 2),
    node("c1", "code", { source: "x", session: "typed-a" }, 3),
    node("p2", "prompt", { text: "next", session: "typed-a" }, 4),
    node("c2", "code", { source: "y", session: "typed-b" }, 5),
  ];
  const sessionOf = (step: { id: string }) => ((tree.find((one) => one.id === step.id)?.payload as { session?: string }).session ?? null);
  const canNest = (id: string, parentId: string) => nestRefusal(tree, id, parentId) === null;
  it("puts the others inside the one prompt, in the order chosen", async () => {
    const { sentTogetherOf } = await import("./stepGroups");
    const steps = buildSteps(tree);
    expect(sentTogetherOf(steps, ["c1", "p1", "d1"], sessionOf, canNest)).toEqual({ head: "p1", others: ["c1", "d1"] });
  });
  it("is not offered with two prompts, across sessions, or for one tile", async () => {
    const { sentTogetherOf } = await import("./stepGroups");
    const steps = buildSteps(tree);
    expect(sentTogetherOf(steps, ["p1", "p2", "d1"], sessionOf, canNest)).toBeNull();
    expect(sentTogetherOf(steps, ["p1", "c2"], sessionOf, canNest)).toBeNull();
    expect(sentTogetherOf(steps, ["p1"], sessionOf, canNest)).toBeNull();
    expect(sentTogetherOf(steps, ["d1", "c1"], sessionOf, canNest)).toBeNull();
  });
});

describe("the fixture before and after Sent together (SW-02 P7)", () => {
  it("has the dataset as Step 2 before, the model-context repository unnumbered (SW-05a answer 1), and both inside Step 1 after", async () => {
    const { groupedLooseTree } = await import("@/dev/fixtures/grouped");
    const before = stepGroups(groupedLooseTree());
    expect(before.slice(0, 3).map((group) => [group.id, group.number])).toEqual([
      ["g1", "1"],
      ["g2", "2"],
      ["g8", "3"],
    ]);
    expect(stepGroups(groupedTree).slice(0, 2).map((group) => [group.id, group.number])).toEqual([
      ["g1", "1"],
      ["g8", "2"],
    ]);
  });
});
