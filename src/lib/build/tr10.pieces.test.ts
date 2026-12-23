// TR-10: the order and the numbers of the pieces inside a step, on the CLI fixture under the tile rule, and a command typed in.
import { describe, expect, it, vi } from "vitest";

const NEW = vi.hoisted(() => ({ id: "typed" }));
/* The writers' one door to the database: what they would write comes back as the row it would be. */
vi.mock("./nodes", async (actual) => ({
  ...(await actual<typeof import("./nodes")>()),
  upsertNode: async (row: Record<string, unknown>) => ({ note: null, media_id: null, source_ref: null, parent_id: null, ...row, id: row.id ?? NEW.id }),
  reorderNodes: async () => undefined,
}));
vi.mock("./nodeTypes", () => ({ getNodeType: async (key: string) => ({ key, is_active: true, schema: {} }) }));

import { MAP_VISUALISER_BUILDS } from "../../../e2e/fixtures/map-visualiser";
import { insideTargetOf, nextNumbersOf, stepHolding } from "@/pages/site/compose/insideTarget";
import { commandFactsOf, commandRefusal, type CommandInput } from "./commandFacts";
import { addCommand, addManualStep, buildSteps, orderPieces, placeAfterMoves, sessionGroups } from "./graph";
import { nestNodes } from "./nodes";
import { canMovePiece, movedTo, numbersById, pieceRowOf } from "./pieceOrder";
import { madeOutputs } from "./placement";
import type { BuildNode, NodeTree } from "./types";

const BUILD = MAP_VISUALISER_BUILDS["cli-plain"].build.id as string;
const NODES = MAP_VISUALISER_BUILDS["cli-plain"].nodes as unknown as BuildNode[];
const TREE = nestNodes(NODES);
const read = (tree: readonly NodeTree[]) => {
  const steps = buildSteps(tree);
  return { steps, outputs: madeOutputs(tree, steps), groups: sessionGroups(steps, [], {}) };
};
const numberOf = (tree: readonly NodeTree[], id: string) => {
  const { steps, outputs } = read(tree);
  return numbersById(steps, outputs).get(id);
};
/** The tree with rows written over it, as a save would leave it. */
const withRows = (rows: readonly Partial<BuildNode>[]): NodeTree[] => {
  const byId = new Map(rows.map((row) => [row.id, row]));
  return nestNodes([...NODES.map((node) => ({ ...node, ...byId.get(node.id) })), ...rows.filter((row) => !NODES.some((node) => node.id === row.id)).map((row) => ({ note: null, media_id: null, source_ref: null, ...row }))] as BuildNode[]);
};
const FAILED = NODES.find((node) => node.type === "command" && (node.payload as { end?: { code?: number } }).end?.code === 1)?.id as string;
const input = (over: Partial<CommandInput> = {}): CommandInput => ({ command: "npx vitest run", output: "1 failed\n5 passed", part: null, end: { kind: "exit", code: 1 }, durationMs: 1800, ...over });

describe("the order of the pieces inside a step (Part 2b)", () => {
  it("moves 5.4 above 5.3 and says the builder set the order", async () => {
    const { steps, outputs } = read(TREE);
    expect(numberOf(TREE, FAILED)).toBe("5.4");
    const row = pieceRowOf(steps, outputs, FAILED);
    if (!row) throw new Error("no row");
    expect(row).toMatchObject({ home: "made", at: 3 });
    const above = row.ids[2];
    const rows = await orderPieces(TREE, row.stepId, movedTo(row.ids, FAILED, 2));
    const moved = withRows(rows);
    expect(numberOf(moved, FAILED)).toBe("5.3");
    expect(numberOf(moved, above)).toBe("5.4");
    const facts = read(moved).outputs[row.stepId].find((output) => output.id === FAILED)?.step?.command;
    expect(facts?.orderedByBuilder).toBe(true);
    expect(commandFactsOf((NODES.find((node) => node.id === FAILED) as BuildNode).payload).orderedByBuilder).toBe(false);
  });

  it("writes only `order` and who set it, never an id or anything a piece says", async () => {
    const { steps, outputs } = read(TREE);
    const row = pieceRowOf(steps, outputs, FAILED);
    if (!row) throw new Error("no row");
    for (const written of await orderPieces(TREE, row.stepId, movedTo(row.ids, FAILED, 0))) {
      const was = NODES.find((node) => node.id === written.id) as BuildNode;
      const { order: _o, order_by: _b, ...now } = written.payload as Record<string, unknown>;
      const { order: _p, order_by: _c, ...before } = was.payload as Record<string, unknown>;
      expect(now).toEqual(before);
    }
  });

  it("stops at the ends, and a step is not a piece", () => {
    const { steps, outputs } = read(TREE);
    const row = pieceRowOf(steps, outputs, FAILED);
    if (!row) throw new Error("no row");
    expect(canMovePiece({ ...row, at: 0 }, -1)).toBe(false);
    expect(canMovePiece({ ...row, at: row.ids.length - 1 }, 1)).toBe(false);
    expect(pieceRowOf(steps, outputs, steps[4].id)).toBeNull();
  });
});

describe("a step added before Step 5 (Part 4)", () => {
  it("renumbers every step and piece after it and moves no input", async () => {
    const { steps, outputs } = read(TREE);
    const before = numbersById(steps, outputs);
    const added = { ...(await addManualStep(BUILD, TREE, { tool: "Terminal", text: "Read the fixtures" })), id: "new-step" };
    const places = new Map(placeAfterMoves(nestNodes([...NODES, added]), "new-step", steps[3].id).map((move) => [move.id, move.position]));
    const merged = [...NODES, added].map((node) => ({ ...node, position: places.get(node.id) ?? node.position }));
    const now = read(nestNodes(merged));
    const after = numbersById(now.steps, now.outputs);
    expect(after.get("new-step")).toBe("5");
    for (const [id, number] of before) {
      const [step, piece] = number.split(".");
      const next = Number(step) >= 5 ? String(Number(step) + 1) : step;
      expect(after.get(id), id).toBe(piece ? `${next}.${piece}` : next);
    }
    const uses = (list: typeof steps) => Object.fromEntries(list.filter((step) => step.id !== "new-step").map((step) => [step.id, step.uses.map((use) => use.node_id)]));
    expect(uses(now.steps)).toEqual(uses(steps));
  });
});

describe("a command typed in, both ways (Part 2)", () => {
  const { steps, outputs } = read(TREE);
  const step = steps[4];

  it("the harness's goes inside the step as its next piece, with what it printed and how it ended", async () => {
    const next = nextNumbersOf(step, outputs).made;
    const row = await addCommand(BUILD, TREE, { stepId: step.id, ...input({ harness: "Claude Code" }) });
    const tree = nestNodes([...NODES, row]);
    expect(numberOf(tree, "typed")).toBe(next);
    const facts = read(tree).outputs[step.id].find((output) => output.id === "typed")?.step?.command;
    expect(facts).toMatchObject({ line: "npx vitest run", output: "1 failed\n5 passed", exitCode: 1, byHand: false, durationMs: 1800 });
    expect(read(tree).steps).toHaveLength(steps.length);
  });

  it("the builder's is a manual step of its own", async () => {
    const row = { ...(await addManualStep(BUILD, TREE, { command: input() })), id: "hand" };
    expect(row.type).toBe("manual_step");
    const now = read(nestNodes([...NODES, row]));
    expect(now.steps).toHaveLength(steps.length + 1);
    expect(now.steps.find((one) => one.id === "hand")?.command).toMatchObject({ line: "npx vitest run", exitCode: 1, byHand: true });
  });

  it("an end nobody gave is not recorded, and a code no process returns is refused", async () => {
    const row = await addCommand(BUILD, TREE, { stepId: step.id, ...input({ output: "", end: { kind: "not_recorded" }, durationMs: null }) });
    expect(commandFactsOf(row.payload)).toMatchObject({ exitCode: null, endKind: "not_recorded", time: null, output: null });
    expect(commandRefusal(input())).toBeNull();
    expect(commandRefusal(input({ end: { kind: "exit", code: 900 } }))).not.toBeNull();
  });
});

describe("which step Inside Step n is (Part 1)", () => {
  const { steps, outputs, groups } = read(TREE);
  const at = (selectedId: string | null, session: string | null = null) => insideTargetOf({ steps, groups, tree: TREE, outputs, selectedId, session });

  it("is the selected step, or the step the selected piece is in", () => {
    expect(at(steps[4].id)?.number).toBe("5");
    expect(stepHolding(steps, outputs, FAILED)?.number).toBe("5");
    expect(at(FAILED)?.number).toBe("5");
  });

  it("is the last step that takes pieces when nothing is selected, and null in a build with none", () => {
    expect(at(null)).not.toBeNull();
    expect(insideTargetOf({ steps: [], groups: [], tree: [], outputs: {}, selectedId: null, session: null })).toBeNull();
  });
});
