// TR-08: the link between a Check and its commands: read once, written whole, and let go of when a command is deleted.
import { beforeEach, describe, expect, it, vi } from "vitest";

const upsertNode = vi.fn(async (node: unknown) => node);
const deleteNode = vi.fn(async () => undefined);
vi.mock("./nodes", async (original) => ({ ...(await original<typeof import("./nodes")>()), upsertNode: (node: unknown) => upsertNode(node), deleteNode: (...a: unknown[]) => (deleteNode as (...a: unknown[]) => unknown)(...a) }));

import { MAP_VISUALISER_BUILDS } from "../../../e2e/fixtures/map-visualiser";
import { footerFactsOf } from "./tileLines";
import { nestNodes } from "./nodes";
import { buildSteps, setTriedWith } from "./graph";
import { madeOutputs } from "./placement";
import { dropFile, dropNodes } from "./removeNodes";
import { TRIED_COPY, checksToAdd, commandsOf, listedIn, triedViewOf, triedWithOf, withTried, withoutTried } from "./triedWith";
import type { BuildNode, NodeTree } from "./types";

const rows = MAP_VISUALISER_BUILDS["cli-plain"].nodes as unknown as BuildNode[];
const check = rows.find((row) => triedWithOf(row.payload)) as BuildNode;
const other = rows.find((row) => row.type === "eval_run" && row.id !== check.id) as BuildNode;
const [first, second] = triedWithOf(check.payload)?.ids as string[];
const treeOf = (changed: Partial<Record<string, object>> = {}): NodeTree[] => nestNodes(rows.map((row) => (changed[row.id] ? { ...row, payload: { ...(row.payload as object), ...changed[row.id] } } : row)) as BuildNode[]);

/** The composer's node queue, held in memory. */
function queue(tree: NodeTree[]) {
  let held = tree;
  return {
    current: () => held,
    record: (id: string, node: BuildNode | null) => {
      held = node ? held.map((one) => (one.id === id ? { ...node, children: one.children } : one)) : held.filter((one) => one.id !== id);
    },
    payload: (id: string) => held.find((one) => one.id === id)?.payload as Record<string, unknown>,
  };
}

beforeEach(() => vi.clearAllMocks());

describe("reading the link", () => {
  it("is null when a Check says nothing, and never repeats a command", () => {
    expect(triedWithOf({})).toBeNull();
    expect(triedWithOf({ tried_with: ["a", "a", 3, ""] })).toEqual({ ids: ["a"], proposed: false, removed: 0 });
  });

  it("two Checks can list one command", () => {
    const steps = buildSteps(treeOf({ [other.id]: { tried_with: [first] } }));
    expect(listedIn(steps, first).map((step) => step.id)).toEqual([check.id, other.id]);
    expect(listedIn(steps, second).map((step) => step.id)).toEqual([check.id]);
    const free = checksToAdd(steps, second).map((step) => step.id);
    expect(free).toContain(other.id);
    expect(free).not.toContain(check.id);
  });

  it("the picker lists the build's commands newest first", () => {
    const tree = treeOf();
    const steps = buildSteps(tree);
    expect(commandsOf(steps, madeOutputs(tree, steps)).map((row) => row.number)).toEqual(["5.5", "5.4", "5.3"]);
  });

  it("the foot names three commands and counts more", () => {
    const step = (ids: string[], proposed = false) => ({ ...buildSteps(treeOf()).find((one) => one.id === check.id)!, check: { tested: "", passing: "", onFail: null, passed: null, total: null, runAt: null, tried: { ids, proposed, removed: 0 } } });
    const numbers: Record<string, string> = { a: "5.4", b: "5.5", c: "5.6", d: "5.7" };
    const foot = (ids: string[], proposed?: boolean) => footerFactsOf(step(ids, proposed), (id) => numbers[id]);
    expect(foot(["a", "b"])).toEqual(["Tried with 5.4 and 5.5"]);
    expect(foot(["a", "b", "c"])).toEqual(["Tried with 5.4, 5.5 and 5.6"]);
    expect(foot(["a", "b", "c", "d"])).toEqual(["Tried with 4 commands"]);
    expect(foot(["a"], true)).toEqual([]);
  });
});

describe("writing the link", () => {
  it("keeps every other key, and refuses what is not a command of this build", async () => {
    const saved = await setTriedWith(check, [second], treeOf());
    expect(saved.payload).toEqual({ ...(check.payload as object), tried_with: [second] });
    await expect(setTriedWith(check, [other.id], treeOf())).rejects.toThrow("That command is not in this build.");
    await expect(setTriedWith(rows.find((row) => row.type === "prompt") as BuildNode, [first], treeOf())).rejects.toThrow("Only a check lists commands.");
  });

  it("confirms what an import proposed", () => {
    expect(withTried({ tested: "x", tried_with: ["a"], tried_with_proposed: true, tried_with_removed: 2 }, ["a"])).toEqual({ tested: "x", tried_with: ["a"] });
  });
});

describe("deleting a command", () => {
  it("takes it off every Check that lists it, and each says so", async () => {
    const nodes = queue(treeOf({ [other.id]: { tried_with: [first] } }));
    await dropFile(nodes, first);
    expect(nodes.payload(check.id)).toMatchObject({ tried_with: [second], tried_with_removed: 1 });
    expect(nodes.payload(other.id)).not.toHaveProperty("tried_with");
    const view = triedViewOf(triedWithOf(nodes.payload(other.id)), [], false);
    expect(view.removed).toBe(1);
    expect(TRIED_COPY.removed(view.removed)).toBe("A command linked here was deleted from the build.");
  });

  it("deleting its step takes both off", async () => {
    const nodes = queue(treeOf());
    await dropNodes(nodes, [(rows.find((row) => row.id === first)?.payload as { made_by: string }).made_by]);
    expect(nodes.payload(check.id)).toMatchObject({ tried_with_removed: 2 });
    expect(nodes.payload(check.id)).not.toHaveProperty("tried_with");
  });

  it("changes nothing for a Check that did not list it", () => {
    const payload = { tried_with: ["a"] };
    expect(withoutTried(payload, new Set(["z"]))).toBe(payload);
  });
});

describe("the words (Decision 14)", () => {
  it("never say a Check passed or that a command proves it", () => {
    const said = Object.values(TRIED_COPY).map((value) => (typeof value === "function" ? (value as (arg: never) => string)(["1"] as never) : value));
    expect(said.join(" ")).not.toMatch(/passed|proves|verified/i);
  });
});
