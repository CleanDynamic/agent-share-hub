// The order of the pieces inside a step: subagents and outputs together where every one of them says its place, today's order where one
// does not, and one number for each piece whoever reads it.
import { describe, expect, it, vi } from "vitest";

vi.mock("./nodes", async (actual) => ({
  ...(await actual<typeof import("./nodes")>()),
  upsertNode: async (row: Record<string, unknown>) => ({ note: null, media_id: null, source_ref: null, parent_id: null, ...row, id: row.id ?? "new" }),
}));
vi.mock("./nodeTypes", () => ({ getNodeType: async (key: string) => ({ key, is_active: true, schema: {} }) }));

import { cli } from "../../../e2e/fixtures/map-visualiser/loops";
import { cliPlain } from "../../../e2e/fixtures/map-visualiser/builds";
import { nextNumbersOf } from "@/pages/site/compose/insideTarget";
import { addCommand, addSubagent, buildSteps, orderPieces, settleSubagent, type Step } from "./graph";
import { lightFieldsOf, rowNumbersOf } from "./lightRows";
import { nestNodes } from "./nodes";
import { movedTo, numbersById, pieceRowOf } from "./pieceOrder";
import { madeOutputs } from "./placement";
import { stepGroupsOf } from "./stepGroups";
import type { BuildNode, NodeTree } from "./types";
import { windowOrder } from "./windowPlace";

type Payload = Record<string, unknown>;
const row = (id: string, type: string, position: number, payload: Payload = {}, parent: string | null = null): BuildNode =>
  ({ id, build_id: "b", parent_id: parent, position, type, title: id, note: null, media_id: null, source_ref: null, payload }) as unknown as BuildNode;
/** A prompt with a dataset sent with it, a file attached, two subagents, a plan and a command. `orders` are what the subagents and outputs say. */
const step = (orders: { one?: number | null; two?: number | null; plan?: number | null; command?: number | null }) => [
  row("p", "prompt", 1, { text: "Read it", uses: [{ kind: "file", node_id: "file" }] }),
  row("file", "document", 2, { title: "notes.md", attached: true }),
  row("one", "agent_config", 1, { subagent: true, system_prompt: "", order: orders.one }, "p"),
  row("data", "dataset", 2, { step: true }, "p"),
  row("two", "agent_config", 3, { subagent: true, system_prompt: "", order: orders.two }, "p"),
  row("plan", "text", 3, { made_by: "p", text: "Two at once", order: orders.plan }),
  row("command", "command", 4, { made_by: "p", command: "npm test", order: orders.command }),
];
const RECORDED = { plan: 1, one: 2, two: 3, command: 4 };

/** Every number each reader gives each piece. */
function read(rows: readonly BuildNode[]) {
  const tree = nestNodes(rows.map((one) => ({ ...one })));
  const steps = buildSteps(tree);
  const groups = stepGroupsOf(steps, tree);
  const outputs = madeOutputs(tree, steps);
  const walk = (list: readonly Step[]): [string, string][] => list.flatMap((one) => [[one.id, one.number] as [string, string], ...walk(one.children.filter((child) => !child.id.endsWith(":instructions"))), ...walk(one.sentWith ?? [])]);
  return {
    tree,
    steps,
    outputs,
    tiles: new Map(walk(steps)),
    grouped: new Map(groups.flatMap((group) => group.pieces.map((piece): [string, string] => [piece.id, piece.number]))),
    composer: numbersById(steps, outputs),
    light: new Map([...rowNumbersOf(rows.map((one) => ({ ...lightFieldsOf(one.payload as Payload), id: one.id, parent_id: one.parent_id, position: one.position, type: one.type, title: one.title })))].map(([id, at]) => [id, at.number])),
    inOrder: (id: string) => groups.find((group) => group.id === id)?.pieces.slice(1).map((piece) => piece.id),
  };
}

describe("where a step's subagents are numbered", () => {
  it("stand among the outputs, after what was sent, when every one of both says its place", () => {
    const { inOrder, grouped } = read(step(RECORDED));
    expect(inOrder("p")).toEqual(["data", "file", "plan", "one", "two", "command"]);
    expect(grouped.get("command")).toBe("1.6");
  });

  it.each([
    ["a subagent", { ...RECORDED, two: undefined }],
    ["an output", { ...RECORDED, plan: null }],
    ["any of them", {}],
  ])("stay before the attachments, as before, when %s says none", (_, orders) => {
    expect(read(step(orders)).inOrder("p")).toEqual(["data", "one", "two", "file", "plan", "command"]);
  });

  it("the sample: the plan, the subagents it was for, and the file that combines them", () => {
    const { inOrder, grouped, steps } = read(cli.nodes as unknown as BuildNode[]);
    const names = new Map((cli.nodes as unknown as BuildNode[]).map((node) => [node.id, node.title ?? (node.payload as Payload).title ?? (node.payload as Payload).heading]));
    expect(inOrder(steps[0].id)?.map((id) => `${grouped.get(id)} ${names.get(id)}`)).toEqual([
      "1.1 Split the reading three ways, then merge", "1.2 Read src/commands and list each config key", "1.3 Read src/config and list defaults", "1.4 Read test/ and list keys the tests set", "1.5 config-audit.md",
    ]);
  });
});

describe("one number for each piece", () => {
  it.each([
    ["recorded", step(RECORDED)],
    ["a subagent with no place", step({ ...RECORDED, one: undefined })],
    ["an output with no place", step({ ...RECORDED, command: null })],
    ["the CLI build", cli.nodes as unknown as BuildNode[]],
    ["the CLI build without the sample data", cliPlain.nodes as unknown as BuildNode[]],
  ])("whoever reads it: %s", (_, rows) => {
    const { tiles, grouped, composer, light } = read(rows);
    for (const [id, number] of grouped) {
      expect(tiles.get(id) ?? number, id).toBe(number);
      expect(composer.get(id) ?? number, id).toBe(number);
      expect(light.get(id), id).toBe(number);
    }
    expect(new Set(grouped.values()).size).toBe(grouped.size);
  });

  it("a window goes to the next piece by number", () => {
    const { steps, outputs, grouped } = read(step(RECORDED));
    const numbers = windowOrder(steps, outputs).map((one) => grouped.get(one.id));
    expect(numbers).toEqual([...numbers].sort((a, b) => Number(a) - Number(b)));
  });
});

describe("putting a piece in, and moving one", () => {
  const added = async (orders: Parameters<typeof step>[0], add: (tree: readonly NodeTree[]) => Promise<BuildNode>) => {
    const rows = step(orders);
    const before = read(rows);
    const made = { ...(await add(before.tree)), position: 9 };
    return { before, after: read([...rows, made]), made };
  };

  it("a command typed in goes after the subagents too, with the number that was offered", async () => {
    const { before, after } = await added({ ...RECORDED, command: 2, two: 4 }, (tree) => addCommand("b", tree, { stepId: "p", command: "npm run lint", output: "", part: null, end: { kind: "exit", code: 0 }, durationMs: null }));
    expect(after.grouped.get("new")).toBe("1.7");
    expect(nextNumbersOf(before.steps[0], before.outputs)).toEqual({ sent: "1.2", made: "1.7" });
    expect(nextNumbersOf(before.steps[0], before.outputs, true).sent).toBe("1.3");
  });

  it("a subagent put in by hand goes last and leaves the recorded order as it is; it is given no place where there was none", async () => {
    const recorded = await added(RECORDED, (tree) => addSubagent("b", tree, "p", { title: "new" }));
    expect(recorded.after.inOrder("p")).toEqual(["data", "file", "plan", "one", "two", "command", "new"]);
    const plain = await added({ ...RECORDED, plan: null }, (tree) => addSubagent("b", tree, "p", { title: "new" }));
    expect(plain.made.payload).not.toHaveProperty("order");
  });

  it("a subagent moves among the outputs it is numbered with", async () => {
    const rows = step(RECORDED);
    const { tree, steps, outputs } = read(rows);
    const at = pieceRowOf(steps, outputs, "two");
    expect(at).toMatchObject({ home: "made", ids: ["plan", "one", "two", "command"], at: 2 });
    const written = new Map((await orderPieces(tree, "p", movedTo(at?.ids ?? [], "two", 0))).map((one) => [one.id, one]));
    const after = read(rows.map((one) => ({ ...one, ...written.get(one.id) })));
    expect(after.inOrder("p")).toEqual(["data", "file", "two", "plan", "one", "command"]);
    await expect(orderPieces(tree, "p", ["two", "one"])).rejects.toThrow();
  });

  it("ordering outputs that said nothing keeps them after the subagents", async () => {
    const rows = step({ one: 2, two: 3 });
    const { tree, steps, outputs } = read(rows);
    const at = pieceRowOf(steps, outputs, "command");
    expect(at).toMatchObject({ home: "made", ids: ["plan", "command"] });
    const written = new Map((await orderPieces(tree, "p", movedTo(at?.ids ?? [], "command", 0))).map((one) => [one.id, one]));
    expect(read(rows.map((one) => ({ ...one, ...written.get(one.id) }))).inOrder("p")).toEqual(["data", "file", "one", "two", "command", "plan"]);
  });

  it("a subagent moved into another step brings no place from its old one", async () => {
    const other = [row("q", "prompt", 10, { text: "Then this" }), row("out", "text", 11, { made_by: "q", text: "Done", order: 1 })];
    const moved = step(RECORDED).map((one) => (one.id === "two" ? { ...one, parent_id: "q" } : one));
    const settled = await settleSubagent(nestNodes([...moved, ...other].map((one) => ({ ...one }))), "two");
    expect(settled?.payload).not.toHaveProperty("order");
  });
});
