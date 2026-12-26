// RP-05: what a post copies of a draft: the piece as it was, with its numbers and without the draft's address; what is kept when it is too
// long; and a refusal in words, never an empty copy.
import { beforeEach, describe, expect, it, vi } from "vitest";

import { nestNodes } from "@/lib/build/nodes";
import type { NodeTree } from "@/lib/build/types";

const read = vi.hoisted(() => ({ build: null as unknown, tree: [] as unknown[] }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/lib/build/builds", async (original) => ({ ...(await original<object>()), getBuildHeader: async () => read.build }));
vi.mock("@/lib/build/nodes", async (original) => ({ ...(await original<object>()), getNodeTree: async () => read.tree }));

import { DRAFT_SESSION, DRAFT_STEP, calculator, payroll } from "@/dev/fixtures/reposts/work";
import { snapshotBytes } from "@/lib/library/savedItems";
import { sayOf } from "@/lib/reposts/say";

import { COPY_ROOM, attachmentPayload, draftSessionCopy } from "./attach";
import { keptLine } from "./copyKept";

const { build } = payroll;
const session = (key: string) => ({ kind: "session" as const, buildId: build.id, sessionKey: key });
const step = (id: string) => ({ kind: "step" as const, buildId: build.id, nodeId: id });
const copyOf = async (input: Parameters<typeof attachmentPayload>[0]) => (await attachmentPayload(input)).snapshot as Record<string, unknown>;

/** A session of many steps, each `size` characters long. */
const long = (steps: number, size: number) => {
  const rows = Array.from({ length: steps }, (_, i) => ({ ...payroll.nodes[0], id: `n${i}`, parent_id: null, position: i, title: `Prompt ${i + 1}`, payload: { text: `${i + 1} `.padEnd(size, "word "), session: DRAFT_SESSION.d1s1 } }));
  return nestNodes(rows as never) as NodeTree[];
};

beforeEach(() => {
  read.build = build;
  read.tree = nestNodes(payroll.nodes as never);
});

describe("a draft's piece", () => {
  it("is a copy with its number, and nothing in it leads to the draft", async () => {
    const engine = await copyOf(session(DRAFT_SESSION.d1s2));
    expect(engine).toMatchObject({ title: "The engine", number: 2, source: { tool: "claude-code" } });
    expect((engine.nodes as { id: string; number: string }[]).map((node) => [node.id, node.number])).toEqual([[DRAFT_STEP.d1n2, "2"], [DRAFT_STEP.d1n3, "3"]]);
    const tile = await copyOf(step(DRAFT_STEP.d1n21));
    expect(tile).toMatchObject({ title: "Name every figure with its tax year", number: "2.1" });
    for (const copy of [engine, tile]) {
      expect(copy.source).toMatchObject({ buildTitle: "Payroll engine for a small charity" });
      expect(JSON.stringify(copy)).not.toContain(build.slug);
      expect(keptLine(copy)).toBeNull();
    }
    // Nor does a session's copy say anything of the draft's other steps.
    expect(JSON.stringify(engine)).not.toContain("Lay out the payslip");
  });

  it("is a reference and no copy once it is posted", async () => {
    read.build = calculator;
    expect(await attachmentPayload({ ...step("n1"), role: "own" })).toEqual({ kind: "step", build_id: build.id, node_id: "n1", role: "own" });
  });

  it("that isn't in the draft any more is refused in words", async () => {
    for (const [input, words] of [[step("gone"), "That step isn't there any more."], [session("gone"), "That session isn't there any more."], [{ kind: "part" as const, buildId: build.id, partKey: "gone" }, "That part isn't there any more."]] as const) {
      const error = await attachmentPayload(input).then(() => null, (one: unknown) => one);
      expect(sayOf(error)).toBe(words);
    }
    read.tree = [];
    expect(sayOf(await attachmentPayload(session(DRAFT_SESSION.d1s2)).catch((one: unknown) => one))).toBe("That session has no steps yet.");
  });
});

describe("a session too long to copy whole", () => {
  it("keeps the words of all its prompts when they fit, and says so", () => {
    const copy = draftSessionCopy(long(40, 4_000), DRAFT_SESSION.d1s1, build as never);
    expect(copy.nodes).toBeUndefined();
    expect(copy.prompts).toHaveLength(40);
    expect(copy.prompts[39]).toMatchObject({ title: "Prompt 40", number: "40" });
    expect(keptLine(copy)).toBe("Too long to copy whole. This keeps the words of its 40 prompts.");
  });

  it("keeps as many as fit, from the first, and says how many", () => {
    const copy = draftSessionCopy(long(40, 10_000), DRAFT_SESSION.d1s1, build as never);
    expect(snapshotBytes(copy)).toBeLessThanOrEqual(COPY_ROOM);
    expect(COPY_ROOM).toBeLessThan(262_144);
    expect(copy.prompts.length).toBeGreaterThan(20);
    expect(copy.prompts.length).toBeLessThan(40);
    expect(copy.prompts[0]).toMatchObject({ number: "1" });
    expect(keptLine(copy)).toBe(`Too long to copy whole. This keeps the words of the first ${copy.prompts.length} of its 40 prompts.`);
  });

  it("is refused when not one prompt fits, and so is a step", async () => {
    read.tree = long(1, 300_000);
    expect(sayOf(await attachmentPayload(session(DRAFT_SESSION.d1s1)).catch((one: unknown) => one))).toBe("That session is too long to copy into a post.");
    expect(sayOf(await attachmentPayload(step("n0")).catch((one: unknown) => one))).toBe("That step is too long to copy into a post.");
  });
});

describe("a part", () => {
  it("near the most a post can hold is kept as its prompts, with the room the other copies leave", async () => {
    read.build = { ...build, making: { ...(build.making as object), workstreams: [{ key: "w1", name: "Payslips" }] } };
    const input = { kind: "part" as const, buildId: build.id, partKey: "w1" };
    expect((await copyOf(input)).kept).toBeUndefined();
    // One step whose whole copy is over the room and under the database's limit.
    let size = 100_000;
    for (let i = 0; i < 40; i++) {
      read.tree = long(1, size);
      const copy = await copyOf(input);
      if (copy.kept) {
        expect(snapshotBytes(copy)).toBeLessThanOrEqual(COPY_ROOM);
        expect(size).toBeLessThan(COPY_ROOM);
        return;
      }
      expect(snapshotBytes(copy)).toBeLessThanOrEqual(COPY_ROOM);
      size += 2_000;
    }
    throw new Error("it was never kept as its prompts");
  });
});
