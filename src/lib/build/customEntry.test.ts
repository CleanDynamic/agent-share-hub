// RT-03 Part 1: a custom entry where the name would go, read by its name through `labelOf`, and old strings read as before.

import { beforeEach, describe, expect, it, vi } from "vitest";

const upsertNode = vi.fn();
vi.mock("./nodes", () => ({
  upsertNode: (...a: unknown[]) => upsertNode(...a),
  getNodeTree: vi.fn(),
  reorderNodes: vi.fn(),
  deleteNode: vi.fn(),
}));
vi.mock("./nodeTypes", () => ({ getNodeType: vi.fn(async () => ({ key: "x", is_active: true })) }));

import { addToolTile, buildSteps, defaultTitleFor, toolNodeFor } from "./graph";
import { CUSTOM_NAME_MAX, customEntryOf, hasDetail, labelOf, modelDraftOf, modelFromDraft, normalisedName, type CustomEntry } from "./customEntry";
import { checkExtrasOf, cleanExtras, settingsOf } from "./tileExtras";
import { evalHarnessOf } from "./evalHarness";
import "./sourceTiles";
import type { NodeTree } from "./types";

const BUILD = "33333333-0000-4000-8000-000000000003";

const node = (over: Partial<NodeTree>): NodeTree =>
  ({ id: "n1", build_id: BUILD, parent_id: null, position: 1, type: "integration", title: null, note: null, payload: {}, source_ref: null, event_id: null, is_gap: false, created_at: "2026-12-21T09:00:00.000Z", children: [], ...over }) as NodeTree;

const BLENDER: CustomEntry = { custom: true, name: "Blender MCP", kind: "server", link: "github.com/ahujasid/blender-mcp", runs_at: "local", made_by: "other" };

beforeEach(() => {
  upsertNode.mockReset();
  upsertNode.mockImplementation(async (row: unknown) => row);
});

describe("labelOf", () => {
  it("reads an old string payload as it is", () => {
    expect(labelOf("GitHub")).toBe("GitHub");
    expect(labelOf("  ")).toBeNull();
    expect(labelOf(null)).toBeNull();
    expect(labelOf(42)).toBeNull();
    expect(labelOf({ name: "No flag" })).toBeNull();
  });

  it("reads a custom entry by its name", () => {
    expect(labelOf(BLENDER)).toBe("Blender MCP");
  });
});

describe("customEntryOf", () => {
  it("keeps a server's fields and drops another kind's", () => {
    expect(customEntryOf({ ...BLENDER, model_kind: "lora", built_on: "flux" })).toEqual(BLENDER);
  });

  it("keeps a model's fields, with a custom model it was built on, and cuts the name at 60", () => {
    const base: CustomEntry = { custom: true, name: "Base", kind: "model", model_kind: "checkpoint" };
    const entry = customEntryOf({ custom: true, name: "x".repeat(80), kind: "model", model_kind: "lora", built_on: base, ran_in: "comfyui", runs_at: "web" });
    expect(entry).toEqual({ custom: true, name: "x".repeat(CUSTOM_NAME_MAX), kind: "model", model_kind: "lora", built_on: base, ran_in: "comfyui" });
  });

  it("refuses what isn't an entry, and a bad kind reads as a tool", () => {
    expect(customEntryOf("GitHub")).toBeNull();
    expect(customEntryOf({ custom: true, name: " " })).toBeNull();
    expect(customEntryOf({ custom: true, name: "Thing", kind: "planet" })).toEqual({ custom: true, name: "Thing", kind: "tool" });
  });

  it("knows a name alone from an entry with detail, and compares names loosely", () => {
    expect(hasDetail({ custom: true, name: "Mine", kind: "model" })).toBe(false);
    expect(hasDetail({ custom: true, name: "Mine", kind: "model", model_kind: "lora" })).toBe(true);
    expect(normalisedName("Blender-MCP")).toBe(normalisedName("blender mcp"));
  });
});

describe("a custom entry round-trips through the payload", () => {
  it("a tool tile stores the entry in service and reads back its name, its entry and its connection", async () => {
    await addToolTile(BUILD, [], { service: "ignored", custom: BLENDER, connection: "mcp", runsAt: "local" });
    const payload = (upsertNode.mock.calls[0][0] as { payload: Record<string, unknown> }).payload;
    expect(payload).toEqual({ service: BLENDER, step: true, connection: "mcp", runs_at: "local", called_as: "mcp", ran_at: "local_process" });

    const stored = JSON.parse(JSON.stringify(payload));
    const [step] = buildSteps([node({ payload: { ...stored } })]);
    expect(step.tool).toBe("Blender MCP");
    expect(step.defaultTitle).toBe("Blender MCP");
    expect(step.app).toMatchObject({ connection: "mcp", runsAt: "local", custom: BLENDER });
    expect(defaultTitleFor("tool", stored)).toBe("Blender MCP");
    expect(toolNodeFor([node({ payload: stored })], "blender mcp")).toBe("n1");
  });

  it("a tool tile with a plain name reads as it always did", async () => {
    await addToolTile(BUILD, [], { service: " GitHub " });
    const payload = (upsertNode.mock.calls[0][0] as { payload: Record<string, unknown> }).payload;
    expect(payload).toEqual({ service: "GitHub", step: true });
    const [step] = buildSteps([node({ payload: payload as never })]);
    expect(step.tool).toBe("GitHub");
    expect(step.app?.custom).toBeUndefined();
  });

  it("a prompt's custom model is kept whole in settings.model and read by its name", () => {
    const model: CustomEntry = { custom: true, name: "Desk chart style", kind: "model", model_kind: "lora", built_on: "flux-2-klein-9b", ran_in: "comfyui" };
    const cleaned = cleanExtras("prompt", { settings: { model, effort: "default", instructions: "" } });
    expect(cleaned.settings).toEqual({ model, effort: "default", instructions: "" });
    expect(settingsOf(cleaned.settings)).toEqual({ model: "Desk chart style", effort: "default", instructions: "", modelEntry: model });
    expect(settingsOf({ model: "Fable 5.1" })).toEqual({ model: "Fable 5.1", effort: "default", instructions: "" });
    // Handed in beside its name (the prompt window's line), it is kept while the name is its own, and dropped once another is picked.
    expect(cleanExtras("prompt", { settings: { model: "Desk chart style", modelEntry: model, effort: "high", instructions: "" } }).settings).toEqual({ model, effort: "high", instructions: "" });
    expect(cleanExtras("prompt", { settings: { model: "Fable 5.1", modelEntry: model, effort: "high", instructions: "" } }).settings).toEqual({ model: "Fable 5.1", effort: "high", instructions: "" });
  });
});

describe("RT-03: a custom model in the other model fields", () => {
  const LORA: CustomEntry = { custom: true, kind: "model", name: "Desk chart style", model_kind: "lora", ran_in: "comfyui" };

  it("a form's draft holds a custom model as JSON and gives it back whole; a name stays a name", () => {
    expect(modelFromDraft(modelDraftOf(LORA))).toEqual(LORA);
    expect(modelDraftOf("opus-5-5")).toBe("opus-5-5");
    expect(modelFromDraft("opus-5-5")).toBe("opus-5-5");
    expect(modelFromDraft("{not json")).toBe("{not json");
    expect(modelFromDraft("")).toBe("");
  });

  it("a system prompt keeps a custom model whole, and a name as it was", () => {
    expect(cleanExtras("system_prompt", { model: LORA }).model).toEqual(LORA);
    expect(cleanExtras("system_prompt", { model: " opus-5-5 " }).model).toBe("opus-5-5");
  });

  it("a check's model tested keeps a custom model, read by its name with the entry beside it", () => {
    const stored = cleanExtras("eval_run", { model_tested: { model: LORA, version: "v3" } }).model_tested;
    expect(stored).toEqual({ model: LORA, version: "v3" });
    expect(checkExtrasOf({ model_tested: stored }).modelTested).toEqual({ model: "Desk chart style", version: "v3", entry: LORA });
    expect(checkExtrasOf({ model_tested: { model: "sonnet-5-5", version: "" } }).modelTested).toEqual({ model: "sonnet-5-5", version: "" });
  });

  it("a judge model keeps a custom model, read by its name", () => {
    expect(cleanExtras("eval_run", { judge_model: LORA }).judge_model).toEqual(LORA);
    const harness = evalHarnessOf({ graders: [{ name: "Tone", kind: "llm_judge", sees: "output", covers: [] }], judge_model: LORA });
    expect(harness?.judgeModel).toBe("Desk chart style");
    expect(harness?.judgeEntry).toEqual(LORA);
  });
});
