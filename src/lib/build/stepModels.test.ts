// RT-06: a prompt's models, its subagents, and a session that changed model.

import { beforeEach, describe, expect, it, vi } from "vitest";

const upsertNode = vi.fn();
vi.mock("./nodes", () => ({ upsertNode: (...a: unknown[]) => upsertNode(...a), deleteNode: vi.fn(), getNodeTree: vi.fn(), reorderNodes: vi.fn() }));

import type { Json } from "@/integrations/supabase/types";

import { setPromptModel } from "./composePrompts";
import { effectiveSettings, modelsOnStep, modelsRunOn } from "./effectiveSettings";
import { addSubagent, buildSteps, nestMoves, nestRefusal, sessionGroups, setExtras, type Step } from "./graph";
import { extrasOf, sessionFactsLine, sessionModelsOf } from "./sessionFacts";
import { subagentFactsIn, subagentFactsOf, type ModelStep } from "./stepModels";
import type { BuildNode, NodeTree } from "./types";

const KEY = "typed-a0000000-0000-4000-8000-000000000001";
const node = (id: string, type: string, position: number, payload: Record<string, unknown> = {}, children: NodeTree[] = [], parent: string | null = null): NodeTree =>
  ({ id, build_id: "b", parent_id: parent, position, type, title: null, note: null, payload: payload as Json, source_ref: null, event_id: null, is_gap: false, created_at: "", children }) as NodeTree;
const prompt = (id: string, position: number, payload: Record<string, unknown> = {}, children: NodeTree[] = []) => node(id, "prompt", position, { text: `Text of ${id}`, session: KEY, ...payload }, children);
const subagent = (id: string, position: number, payload: Record<string, unknown> = {}, children: NodeTree[] = [], parent = "p1") => node(id, "agent_config", position, { subagent: true, system_prompt: "", ...payload }, children, parent);
const code = (id: string, position: number, parent = "p1") => node(id, "code", position, { source: "x", language: "ts" }, [], parent);

const every = (list: readonly Step[]): Step[] => list.flatMap((step) => [step, ...every(step.children), ...every(step.sentWith ?? [])]);
const build = (tree: NodeTree[], meta: Record<string, unknown> = {}) => {
  const steps = buildSteps(tree);
  const groups = sessionGroups(steps, [], {}, { [KEY]: { tool: "claude-code", model: "Opus 5.5", date: "2026-11-02", ...meta } });
  return { steps, groups, step: (id: string) => every(steps).find((step) => step.id === id) as Step };
};
const payloadOf = (saved: BuildNode) => saved.payload as Record<string, unknown>;

beforeEach(() => {
  upsertNode.mockReset().mockImplementation(async (row: unknown) => ({ ...(row as object), id: (row as { id?: string }).id ?? "new" }));
});

const THREE = [{ model: "Wan 2.2", role: "main" }, { model: "UMT5", role: "encoder" }, { model: "LoRA fine detail", role: "adapter" }];

describe("a prompt's models", () => {
  it("round-trips three, and model equals main", async () => {
    const saved = await setExtras(prompt("p1", 1), { models: THREE });
    expect(payloadOf(saved)).toMatchObject({ model: "Wan 2.2", models: THREE });
    expect(build([saved as NodeTree]).step("p1")).toMatchObject({ model: "Wan 2.2", models: THREE });
  });

  it("follows the prompt's own model when that changes", async () => {
    const saved = await setPromptModel(prompt("p1", 1, { model: "Wan 2.2", models: THREE }), "Kling 3");
    expect(payloadOf(saved)).toMatchObject({ model: "Kling 3", models: [{ model: "Kling 3", role: "main" }, ...THREE.slice(1)] });
    const settings = await setExtras(prompt("p1", 1, { model: "Wan 2.2", models: THREE }), { settings: { model: "Kling 3", effort: "default", instructions: "" } });
    expect(payloadOf(settings).models).toEqual([{ model: "Kling 3", role: "main" }, ...THREE.slice(1)]);
  });

  it("a new main reaches settings too, so no two places disagree", async () => {
    const saved = await setExtras(prompt("p1", 1, { settings: { model: "Kling 3", effort: "high", instructions: "Short" } }), { models: THREE });
    expect(payloadOf(saved)).toMatchObject({ model: "Wan 2.2", settings: { model: "Wan 2.2", effort: "high", instructions: "Short" } });
  });

  it("keeps the session's model as the main one when the prompt names none", async () => {
    const saved = await setExtras(prompt("p1", 1), { models: THREE.slice(1) });
    expect(payloadOf(saved).model).toBeUndefined();
    const read = build([saved as NodeTree]);
    expect(modelsOnStep(read, read.step("p1")).map((row) => [row.model, row.role])).toEqual([["Opus 5.5", "main"], ["UMT5", "encoder"], ["LoRA fine detail", "adapter"]]);
    expect(modelsRunOn(read)).toEqual(["Opus 5.5", "UMT5", "LoRA fine detail"]);
  });

  it("one model is no list, and an old prompt reads as it did", async () => {
    const saved = await setExtras(prompt("p1", 1, { model: "Opus 5.5" }), { models: [{ model: "Opus 5.5", role: "main" }] });
    expect(payloadOf(saved)).not.toHaveProperty("models");
    const old = build([prompt("p1", 1, { model: "Opus 5.5" })]).step("p1");
    expect(old).not.toHaveProperty("models");
    expect(old).not.toHaveProperty("subagent");
  });
});

describe("subagents", () => {
  it("are numbered after the step's other parts, and one they started a level deeper", () => {
    const tree = [prompt("p1", 1, {}, [subagent("s1", 1, {}, [subagent("s2", 1, {}, [], "s1")]), code("c1", 2), subagent("s3", 3)])];
    const read = build(tree);
    expect(["c1", "s1", "s2", "s3"].map((id) => read.step(id).number)).toEqual(["1.1", "1.2", "1.2.1", "1.3"]);
    expect(read.step("s1")).toMatchObject({ kind: "agent", defaultTitle: "Subagent", children: [], subagent: {} });
  });

  it("read what they returned, their messages and their model into the step's list, once per model", () => {
    const read = build([prompt("p1", 1, { model: "Opus 5.5" }, [subagent("s1", 1, { model: "Haiku 5.5", returned: "Five constants", messages: 9 }), subagent("s2", 2, { model: "Haiku 5.5" })])]);
    expect(read.step("s1").subagent).toEqual({ returned: "Five constants", messages: 9 });
    expect(read.step("p1").models).toEqual([{ model: "Opus 5.5", role: "main" }, { model: "Haiku 5.5", role: "subagent" }]);
  });

  it("are said in the session's line", () => {
    const [group] = build([prompt("p1", 1, {}, [subagent("s1", 1, { model: "Haiku 5.5" }), subagent("s2", 2, { model: "Haiku 5.5" })])], { model_id: "claude-opus-5-5" }).groups;
    expect(sessionFactsLine({ extras: group.extras, model: group.model, models: group.models, subagents: group.subagents }, "reader")).toBe("Opus 5.5 (claude-opus-5-5) and Haiku 5.5 for 2 subagents");
    expect(sessionFactsLine({ model: "Opus 5.5" }, "reader")).toBeNull();
  });

  it("run on the step's model until they name one, and hold it for what they started", () => {
    const read = build([prompt("p1", 1, {}, [subagent("s1", 1, { model: "Haiku 5.5" }, [subagent("s2", 1, {}, [], "s1")]), subagent("s3", 2)])]);
    expect(["s1", "s2", "s3"].map((id) => effectiveSettings(read, id)?.model)).toEqual(["Haiku 5.5", "Haiku 5.5", "Opus 5.5"]);
  });

  it("are added inside a step or a subagent, never inside an ordinary agent", async () => {
    const tree = [prompt("p1", 1, {}, [subagent("s1", 1)]), node("a1", "agent_config", 2, { model: "Opus 5.5", system_prompt: "" })];
    const made = await addSubagent("b", tree, "p1", { title: "Read the constants", model: "Haiku 5.5", returned: " Five constants ", messages: 9 });
    expect(made).toMatchObject({ type: "agent_config", parent_id: "p1", position: 2, title: "Read the constants", payload: { subagent: true, model: "Haiku 5.5", returned: "Five constants", messages: 9 } });
    await expect(addSubagent("b", tree, "s1", {})).resolves.toMatchObject({ parent_id: "s1", payload: { subagent: true } });
    await expect(addSubagent("b", tree, "a1", {})).rejects.toThrow();
  });

  it("move in the order they are numbered", () => {
    const tree = [prompt("p1", 1, {}, [subagent("s1", 1), code("c1", 2)]), prompt("p2", 2)];
    expect(nestRefusal(tree, "p2", "s1")).toBeNull();
    // Dropped between 1.2 (the code) and 1.3 (the subagent).
    expect(nestMoves(tree, "p2", "p1", 1)).toEqual(expect.arrayContaining([{ id: "c1", parent_id: "p1", position: 1 }, { id: "p2", parent_id: "p1", position: 2 }, { id: "s1", parent_id: "p1", position: 3 }]));
  });

  it("an agent node that is not marked, at the top level or in a team reads as it always did", () => {
    const read = build([node("a1", "agent_config", 1, { model: "Opus 5.5", system_prompt: "Do it", subagent: true }), prompt("p1", 2, {}, [node("a2", "agent_config", 1, { model: "Haiku 5.5", system_prompt: "" }, [], "p1")])]);
    expect(read.step("a1").children).toHaveLength(1);
    expect(read.step("a1").subagent).toBeUndefined();
    expect(read.step("a2").children).toHaveLength(1);
    expect(read.step("p1").models).toBeUndefined();
  });
});

describe("a session that changed model", () => {
  const changes = { model_changes: [{ from_node_id: "p2", model: "Sonnet 5.5" }] };
  const tree = [prompt("p1", 1), prompt("p2", 2), prompt("p3", 3, { model: "Haiku 5.5" }), prompt("p4", 4, {}, [code("c1", 1, "p4")])];

  it("applies to that step and later ones only, and a step that names its own keeps it", () => {
    const read = build(tree.slice(0, 2).concat(tree[3]), changes);
    expect(["p1", "p2", "p4", "c1"].map((id) => effectiveSettings(read, id)?.model)).toEqual(["Opus 5.5", "Sonnet 5.5", "Sonnet 5.5", "Sonnet 5.5"]);
    expect(effectiveSettings(read, "p4")).toMatchObject({ modelFrom: "session", sessionModel: "Sonnet 5.5" });
    expect(effectiveSettings(build(tree, changes), "p3")).toMatchObject({ model: "Haiku 5.5", modelFrom: "step", sessionModel: "Sonnet 5.5" });
  });

  it("shows each model it used, and ends an earlier step's own model", () => {
    const read = build([prompt("p1", 1, { model: "Haiku 5.5" }), prompt("p2", 2)], changes);
    expect(sessionModelsOf(read.groups[0])).toBe("Opus 5.5, Sonnet 5.5");
    expect(effectiveSettings(read, "p2")).toMatchObject({ model: "Sonnet 5.5", carriedFrom: {} });
  });

  it("does not take the model an imported prompt carries for a change of its own", () => {
    const steps = buildSteps([prompt("p1", 1, { session: "imp", model: "Opus 5.5" }), prompt("p2", 2, { session: "imp", model: "Opus 5.5" })]);
    const groups = sessionGroups(steps, [{ id: "imp", client: "claude-code", model: "Opus 5.5", turns: 2, started_at: null } as never], {}, { imp: { tool: null, date: "", ...changes } });
    expect(["p1", "p2"].map((id) => effectiveSettings({ steps, groups }, id)?.model)).toEqual(["Opus 5.5", "Sonnet 5.5"]);
  });

  it("reads only what is well formed, and a change whose step has gone is not applied", () => {
    expect(extrasOf({ model_changes: [{ from_node_id: "p2" }, "x", { from_node_id: "p2", model: " Sonnet 5.5 " }] }).model_changes).toEqual([{ from_node_id: "p2", model: "Sonnet 5.5" }]);
    expect(extrasOf({ model_changes: [] })).toEqual({});
    const read = build([prompt("p1", 1)], { model_changes: [{ from_node_id: "gone", model: "Sonnet 5.5" }] });
    expect(effectiveSettings(read, "p1")?.model).toBe("Opus 5.5");
    expect(read.groups[0].models).toBeUndefined();
  });
});

describe("LP-01 Part 3: what a step says of its subagents", () => {
  const started = (tokens?: number, model = "Haiku 5.5", inner: ModelStep[] = []): ModelStep => ({ kind: "agent", model, subagent: tokens ? { tokens } : {}, children: inner });
  const step = (children: ModelStep[]): ModelStep => ({ kind: "prompt", model: "Opus 5.5", children });

  it("adds the subagents' tokens alone and says how many recorded them", () => {
    expect(subagentFactsIn(step([started(36_000), started(27_000), started(21_000)]))).toEqual({ models: ["Haiku 5.5"], tokens: "84,000 across 3 subagents" });
    expect(subagentFactsIn(step([started(36_000), started(), started(21_000, "Sonnet 5.5")]))).toEqual({ models: ["Haiku 5.5", "Sonnet 5.5"], tokens: "57,000 across 2 of 3 subagents" });
    expect(subagentFactsIn(step([started(500)]))?.tokens).toBe("500 across 1 subagent");
  });

  it("leaves a subagent's own subagents to it, and says nothing when nothing was recorded or started", () => {
    expect(subagentFactsIn(step([started(1_000, "Haiku 5.5", [started(9_000)])]))?.tokens).toBe("1,000 across 1 subagent");
    expect(subagentFactsIn(step([started()]))?.tokens).toBeNull();
    expect(subagentFactsIn(step([]))).toBeNull();
  });

  it("keeps a whole count of tokens on a subagent and drops anything else", () => {
    expect(subagentFactsOf({ tokens: 36_000 })).toEqual({ tokens: 36_000 });
    for (const tokens of [0, -1, 1.5, "36000"]) expect(subagentFactsOf({ tokens })).toEqual({});
  });
});
