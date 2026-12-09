// SW-06a P1: a session's model is the builder's to change, through the session's own entry (`sessions_meta[key].model`). Every
// reader reads it through `effectiveSettings`: the prompts with no model of their own, the Builds filters' `models_used`, the
// export and Copy for AI. An imported session keeps the import's model until the builder picks another; a build nobody
// touches reads exactly as before.

import { describe, expect, it } from "vitest";

import type { Json } from "@/integrations/supabase/types";

import { effectiveSettings, modelsRunOn } from "./effectiveSettings";
import { buildSteps, sessionGroups } from "./graph";
import { excludedModelsOf, sessionMetaChanged, sessionOrderOf, sessionsMetaOf, type Making } from "./making";
import { toPortable } from "./portable";
import { readerSteps, stepsMarkdown } from "./readerSteps";
import type { Build, BuildRecord, NodeTree } from "./types";

const I = "a0000000-0000-4000-8000-0000000000aa";

function node(id: string, position: number, payload: Record<string, unknown>): NodeTree {
  return { id, build_id: "b", parent_id: null, position, type: "prompt", title: null, note: null, payload: payload as Json, source_ref: null, event_id: null, is_gap: false, created_at: "2026-11-04T09:00:00Z", children: [] } as NodeTree;
}

const tree = [
  node("p1", 1, { text: "Plan it", session: I, model: "Sonnet 5.5" }),
  node("p2", 2, { text: "Build it", session: I, model: "Sonnet 5.5" }),
  node("p3", 3, { text: "Check it", session: I, settings: { model: "Haiku 5.5", effort: "default", instructions: "" } }),
];

/** An imported session on Sonnet 5.5; `meta` is the builder's own entry for it, if any. */
const making = (meta?: Record<string, unknown>): Making =>
  ({
    sessions: [{ id: I, started_at: "2026-11-02T09:00:00Z", client: "claude-code", model: "Sonnet 5.5", prompts: 3, turns: 3 }],
    session_order: [I],
    sessions_meta: meta ? { [I]: { tool: null, date: "", ...meta } } : {},
  }) as unknown as Making;

function source(made: Making) {
  const steps = buildSteps(tree);
  const groups = sessionGroups(steps, made.sessions, {}, sessionsMetaOf(made), sessionOrderOf(made));
  return { steps, groups };
}

const record = (made: Making): BuildRecord => ({ build: { id: "b", slug: "b", title: "B", outcome: null, making: made } as unknown as Build, tree, tray: [], events: [], nodeTypes: [] }) as BuildRecord;

describe("the session's model, changed by the builder", () => {
  it("a build nobody touches keeps its imported model", () => {
    const built = source(making());
    expect(built.groups[0]).toMatchObject({ model: "Sonnet 5.5" });
    expect(built.groups[0].ownModel).toBeUndefined();
    expect(effectiveSettings(built, "p2")).toMatchObject({ model: "Sonnet 5.5", modelFrom: "session" });
  });

  it("carries to the prompts without their own model; a prompt with its own keeps it, Changed for this step", () => {
    const built = source(making({ model: "Opus 5.5" }));
    expect(built.groups[0]).toMatchObject({ model: "Opus 5.5", ownModel: true });
    // p1 and p2 hold the import's model in their payload: it is what the session ran on, not an override of their own.
    expect(effectiveSettings(built, "p1")).toMatchObject({ model: "Opus 5.5", modelFrom: "session" });
    expect(effectiveSettings(built, "p2")).toMatchObject({ model: "Opus 5.5", modelFrom: "session" });
    expect(effectiveSettings(built, "p3")).toMatchObject({ model: "Haiku 5.5", modelFrom: "step", sessionModel: "Opus 5.5" });
  });

  it("changing it back restores them", () => {
    const built = source(making({ tool: null, date: "" }));
    expect(effectiveSettings(built, "p1")).toMatchObject({ model: "Sonnet 5.5", modelFrom: "session" });
    expect(built.groups[0].ownModel).toBeUndefined();
  });

  it("the Builds filters' models_used reads the new model", () => {
    const made = making({ model: "Opus 5.5" });
    expect(modelsRunOn(source(made), excludedModelsOf(made))).toEqual(["Opus 5.5", "Haiku 5.5"]);
    expect(modelsRunOn(source(making()), excludedModelsOf(making()))).toEqual(["Sonnet 5.5", "Haiku 5.5"]);
  });

  it("the export reads the new model, for the session and for each prompt", () => {
    const portable = toPortable(record(making({ model: "Opus 5.5" })), { exportedAt: new Date("2026-12-01T00:00:00Z") });
    expect(portable.sessions?.[0]).toMatchObject({ model: "Opus 5.5" });
    expect(portable.nodes.map((entry) => entry.ran_with?.model)).toEqual(["Opus 5.5", "Opus 5.5", "Haiku 5.5"]);
  });

  it("Copy for AI reads the new model", () => {
    const text = stepsMarkdown({ title: "B" }, readerSteps(tree, making({ model: "Opus 5.5" })));
    expect(text).toContain("Opus 5.5");
    expect(text).not.toContain("Sonnet 5.5");
    expect(text).toContain("Model: Haiku 5.5");
  });
});

describe("the session's save path", () => {
  it("writes the model on the session's entry, keeps it through other changes, and takes it off with null", () => {
    const entry = { tool: null, date: "", goal: { condition: "the tests pass" } };
    const picked = sessionMetaChanged(entry, { model: "Opus 5.5" });
    expect(picked).toEqual({ tool: null, date: "", goal: { condition: "the tests pass" }, model: "Opus 5.5" });
    expect(sessionMetaChanged(picked, { tool: "claude-code" })).toMatchObject({ tool: "claude-code", model: "Opus 5.5" });
    expect(sessionMetaChanged(picked, { model: null })).toEqual(entry);
    expect(sessionMetaChanged(picked, { model: "  " })).toEqual(entry);
  });

  it("the Details panel on the build page reads a prompt's model through effectiveSettings", () => {
    const steps = readerSteps(tree, making({ model: "Opus 5.5" }));
    expect(steps.map((entry) => entry.model)).toEqual(["Opus 5.5", "Opus 5.5", "Haiku 5.5"]);
  });
});
