// SW-03a P4: the attach picker lists each step, then its tiles indented; a step attaches its group, a tile attaches itself.
//
// The claims: `labelAttachable` names a tile inside a step "2.1 · Dataset · Step 2 · tickets.csv" beside its build (LC-08: never "Part of Step 2" beside it), and brings a step's
// tiles with it; the picker's order is each step then its tiles, indented by the output picker's own function; a draft's step is
// copied with its group within the size limit, a tile alone with "Step 1"; and the post draws a tile as "1.1 · Dataset · Step 1".

import { beforeEach, describe, expect, it, vi } from "vitest";

const answers: Record<string, unknown[]> = {};
vi.mock("./types", async (importOriginal) => {
  const original = await importOriginal<typeof import("./types")>();
  const chain = (table: string) => {
    const query: Record<string, unknown> = {};
    for (const method of ["select", "in", "is", "order", "eq", "limit"]) query[method] = () => query;
    query.then = (resolve: (value: unknown) => void) => resolve({ data: answers[table] ?? [], error: null });
    return query;
  };
  return { ...original, db: { from: (table: string) => chain(table) } };
});
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { cardAttachment } from "@/components/post/postCardModel";
import { groupedTree } from "@/dev/fixtures/grouped";
import { GROUP_NODES_MAX_BYTES } from "@/lib/build/groupSnapshot";
import { outputChoiceLabel } from "@/lib/build/stepGroups";
import type { Build, NodeTree } from "@/lib/build/types";
import { attachRowLabel } from "@/lib/openbuilds";

import type { AttachableWork } from "./attachable";
import { labelAttachable, stepsThenTiles } from "./attachLabels";
import { groupStepSnapshot } from "./attach";
import type { CardNode, CardWork } from "./cardWork";

const work = (extra: Partial<AttachableWork>): AttachableWork => ({ size: "step", origin: "published", buildId: "b1", buildTitle: "Ticket router", nodeId: "p2", partKey: null, sessionKey: null, title: "Sort the tickets", makerId: "me", ...extra });
const row = (id: string, position: number, type: string, parent: string | null = null) => ({ id, build_id: "b1", parent_id: parent, type, title: id === "d1" ? "tickets.csv" : id === "c1" ? "rules.py" : id, position, tested: null, setup: null, step: type === "dataset" ? true : null, session: null });

beforeEach(() => {
  for (const key of Object.keys(answers)) delete answers[key];
  answers.build_nodes = [row("p1", 0, "prompt"), row("p2", 1, "prompt"), row("d1", 0, "dataset", "p2"), row("c1", 1, "code", "p2")];
  answers.builds = [{ id: "b1", making: {} }];
});

describe("SW-03a P4: the picker's rows", () => {
  it("a step brings its tiles, each named by its place in the group and read as part of the step", async () => {
    const labelled = await labelAttachable([work({})]);
    expect(labelled.map((one) => [one.label, one.context, one.number, one.partOf])).toEqual([
      ["Step 2 · Prompt · Sort the tickets", "Ticket router", "2", null],
      ["2.1 · Dataset · Step 2 · tickets.csv", "Ticket router", "2.1", "2"],
      ["2.2 · Code · Step 2 · rules.py", "Ticket router", "2.2", "2"],
    ]);
    // LC-08 (R1): a row whose own name says its step never says the step again beside it; it stays part of it (`partOf`).
    for (const one of labelled) expect(one.context).not.toMatch(/Part of Step/);
  });

  it("lists each step, then its tiles indented, with the output picker's own function", async () => {
    const found = await labelAttachable([work({ nodeId: "c1", title: "rules.py" }), work({ nodeId: "p1", title: "Read the inbox" }), work({})]);
    const ordered = stepsThenTiles(found);
    expect(ordered.map((one) => one.number)).toEqual(["1", "2", "2.1", "2.2"]);
    expect(ordered.map(attachRowLabel)).toEqual([
      "Step 1 · Prompt · Read the inbox",
      "Step 2 · Prompt · Sort the tickets",
      "    2.1 · Dataset · Step 2 · tickets.csv",
      "    2.2 · Code · Step 2 · rules.py",
    ]);
    expect(attachRowLabel(ordered[2])).toBe(outputChoiceLabel({ name: "2.1 · Dataset · Step 2 · tickets.csv", badge: "2.1", title: null }));
  });

  it("a tile found without its step stays where it was found", async () => {
    const found = await labelAttachable([work({ nodeId: "d1", title: "tickets.csv" })]);
    expect(stepsThenTiles(found).map((one) => one.number)).toEqual(["2.1"]);
  });
});

const BUILD = { id: "b-draft", title: "Ticket router", slug: "ticket-router", creator_id: "me" } as unknown as Build;
const tree = (): NodeTree[] => JSON.parse(JSON.stringify(groupedTree));

describe("SW-03a P4: what a draft's attachment copies", () => {
  it("attaching a group copies the step with the tiles sent with it, its outputs named", () => {
    const copy = groupStepSnapshot(tree(), tree()[0], BUILD) as Record<string, unknown> & { children: { id: string; number: string; role: string }[]; outputs: { id: string; number: string }[] };
    expect(copy).toMatchObject({ role: "instruction", at: 1, number: "1" });
    expect(copy.children.map((tile) => [tile.id, tile.number, tile.role])).toEqual([
      ["g2", "1.1", "sent"],
      ["g3", "1.2", "sent"],
      ["g4", "1.3", "sent"],
    ]);
    expect(copy.outputs.map((output) => [output.id, output.number])).toEqual([["g5", "1.4"]]);
  });

  it("a group over the size limit keeps the instruction and counts the rest", () => {
    const big = tree();
    big[0].children = big[0].children.map((child) => ({ ...child, payload: { ...(child.payload as Record<string, unknown>), text: "x".repeat(GROUP_NODES_MAX_BYTES) } }));
    const copy = groupStepSnapshot(big, big[0], BUILD);
    expect(copy.children).toBeUndefined();
    expect(copy.more).toBeGreaterThan(0);
  });

  it("attaching a tile copies the tile alone, with its number and Part of Step 1", () => {
    const g2 = tree()[0].children.find((child) => child.id === "g2") as NodeTree;
    const copy = groupStepSnapshot(tree(), g2, BUILD);
    expect(copy).toMatchObject({ type: "dataset", note: "Step 1", number: "1.1" });
    expect(copy.children).toBeUndefined();
  });
});

describe("SW-03a P4: how the post draws them", () => {
  const card = (id: string, parent: string | null, position: number, type: string, title: string): CardNode => ({ id, build_id: "b1", parent_id: parent, type, title, position, is_gap: false, tested: null, setup: null, step: null, text: "", session: null }) as CardNode;
  const nodes = [card("p1", null, 0, "prompt", "Read the inbox"), card("p2", null, 1, "prompt", "Sort the tickets"), { ...card("d1", "p2", 0, "dataset", "tickets.csv"), step: true } as CardNode];
  const cardWork: CardWork = { builds: new Map([["b1", { id: "b1", slug: "ticket-router", title: "Ticket router", made_with: null, status: "published", published_at: null, madeWith: null, builderId: "me", builder: "kit" }]]) as CardWork["builds"], nodes: new Map([["b1", nodes]]) };
  const attach = (nodeId: string | null, snapshot: Record<string, unknown> | null = null) => cardAttachment({ id: "post", stillOpen: false, aboutNodeId: null }, { position: 0, kind: "step", buildId: nodeId ? "b1" : null, nodeId, partKey: null, sessionKey: null, mediaPath: null, mediaKind: null, snapshot }, cardWork, new Map());

  it("a tile inside a step is 2.1, in Step 2", () => {
    const drawn = attach("d1");
    if (drawn?.kind !== "step") throw new Error("not a step");
    expect(drawn.piece.badge).toBe("2.1");
    expect(drawn.head).toMatch(/^2\.1 · .* · Step 2$/);
    expect(drawn.piece.snapshot.note).toBe("Step 2");
  });

  it("a step is its own number, and a draft's copy keeps the number it was copied with", () => {
    const step = attach("p2");
    if (step?.kind !== "step") throw new Error("not a step");
    expect(step.piece.badge).toBe("2");
    const copied = attach(null, { type: "dataset", title: "tickets.csv", note: "Part of Step 1", number: "1.1", payload: {} });
    if (copied?.kind !== "step") throw new Error("not a step");
    expect(copied.piece.badge).toBe("1.1");
  });
});
