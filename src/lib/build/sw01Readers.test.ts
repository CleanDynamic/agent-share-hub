// SW-01 P5: every reader of a step's model, effort or approvals reads it through `effectiveSettings` or `sessionApprovals`
// (README Decision 18): Copy for AI and the export, the rebuild's change lines, the trust line and the setup folder.

import { describe, expect, it } from "vitest";

import type { Json } from "@/integrations/supabase/types";

import { toMarkdown, toPortable } from "./portable";
import { readerSteps, stepsMarkdown } from "./readerSteps";
import { changeSet, serialiseChangeSet } from "./rebuild";
import { setupFolder, setupFolderFor } from "./setupFolder";
import { harnessEntry } from "./harnessMap";
import { setupPromptOf } from "./setupPrompt";
import { trustBoundaryOf } from "./trustBoundary";
import type { Making } from "./making";
import type { Build, BuildRecord, NodeTree } from "./types";

const S = "typed-e0000000-0000-4000-8000-000000000001";

function node(id: string, position: number, type: string, payload: Record<string, unknown>, title: string | null = null): NodeTree {
  return { id, build_id: "b", parent_id: null, position, type, title, note: null, payload: payload as Json, source_ref: null, event_id: null, is_gap: false, created_at: "2026-11-04T09:00:00Z", children: [] } as NodeTree;
}

const making = (meta: Record<string, unknown> = {}): Making =>
  ({ sessions: [], session_order: [S], sessions_meta: { [S]: { tool: "claude-code", model: "Sonnet 5.5", date: "2026-11-02", effort: "high", approval_mode: "risky", ...meta } } }) as unknown as Making;

const tree = [
  node("p1", 1, "prompt", { text: "Plan it", session: S }, "Plan"),
  node("p2", 2, "prompt", { text: "Build it", session: S, settings: { model: "Opus 5.5", effort: "low", instructions: "" } }, "Build"),
];

const record = (made: Making, nodes: NodeTree[] = tree, slug = "router"): BuildRecord =>
  ({ build: { id: slug, slug, title: "Router", outcome: null, making: made } as unknown as Build, tree: nodes, tray: [], events: [], nodeTypes: [] }) as BuildRecord;

describe("Copy for AI and the export", () => {
  it("Copy for AI says the session's effort and approvals once, and the prompt that ran on another model says so", () => {
    const text = stepsMarkdown({ title: "Router" }, readerSteps(tree, making()));
    expect(text.match(/Reasoning effort: high\./g)).toHaveLength(1);
    expect(text.match(/Approvals: Asks before risky actions · Claude Code calls this acceptEdits\./g)).toHaveLength(1);
    expect(text).toContain("Model: Opus 5.5 · reasoning effort low.");
    // The first prompt ran on the session's model: nothing is said about it.
    expect(text.indexOf("Model: Opus 5.5")).toBeGreaterThan(text.indexOf("Plan it"));
  });

  it("the export carries each prompt's effective model and effort, and the session's own facts once", () => {
    const portable = toPortable(record(making()), { exportedAt: new Date("2026-12-01T00:00:00Z") });
    expect(portable.sessions).toEqual([{ number: 1, harness: "Claude Code", model: "Sonnet 5.5", effort: "High", approvals: "Asks before risky actions · Claude Code calls this acceptEdits" }]);
    expect(portable.nodes.map((entry) => entry.ran_with)).toEqual([
      { model: "Sonnet 5.5", effort: "High" },
      { model: "Opus 5.5", effort: "Low" },
    ]);
    const markdown = toMarkdown(portable);
    expect(markdown).toContain("- Session 1: Claude Code · Sonnet 5.5 · High effort · Approvals: Asks before risky actions · Claude Code calls this acceptEdits");
    expect(markdown).toContain("- Ran with: Opus 5.5 · Low effort");
  });

  it("a record with no making exports as before", () => {
    const portable = toPortable({ ...record(making()), build: { slug: "x", title: "X" } as unknown as Build }, { exportedAt: new Date("2026-12-01T00:00:00Z") });
    expect(portable.sessions).toBeUndefined();
    expect(portable.nodes.every((entry) => entry.ran_with === undefined)).toBe(true);
  });
});

describe("rebuild changes", () => {
  it("a change to the session's model is one line, not one per step", () => {
    const lines = serialiseChangeSet(changeSet(record(making()), record(making({ model: "Opus 5.5" }), tree, "rebuild")));
    expect(lines.map((line) => line.text)).toEqual(["Changed Session 1's model to Opus 5.5"]);
  });

  it("a step's own override is a change to that step", () => {
    const changed = tree.map((entry) => (entry.id === "p1" ? { ...entry, payload: { ...(entry.payload as object), settings: { model: "Haiku 5.5", effort: "default", instructions: "" } } as Json } : entry));
    const lines = serialiseChangeSet(changeSet(record(making()), record(making(), changed, "rebuild")));
    expect(lines.map((line) => line.text)).toEqual(["Changed the prompt 'Plan'"]);
  });
});

describe("the trust line and the setup folder read the session's approvals", () => {
  const agent = node("a", 1, "agent_config", { session: S, model: "m", role: "Assistant", tools: ["gmail", "slack"], tool_permissions: { gmail: "read", slack: "write" } });

  it("a session that asks before every action removes the crossing; one with full access adds it", () => {
    expect(trustBoundaryOf({ tree: [agent] })).toHaveLength(1);
    expect(trustBoundaryOf({ tree: [agent], sessions: { [S]: { tool: "claude-code", date: "", approval_mode: "every" } } })).toEqual([]);
    // A whole record carries its making.
    expect(trustBoundaryOf(record(making({ approval_mode: "every" }), [agent]))).toEqual([]);
    expect(trustBoundaryOf({ tree: [agent], sessions: { [S]: { tool: "claude-code", date: "", approval_mode: "full" } } })[0].acts).toContain("full access");
  });

  it("the setup prompt says the session's approvals in the harness's words", () => {
    const text = setupPromptOf("a", { ...record(making({ approval_mode: "every" }), [agent]) }).text;
    expect(text).toContain("Ask before every action");
    expect(text).not.toContain("Add an approval before it acts");
  });

  it("the folder writes Claude Code's permissions.defaultMode, and names a mode it won't take from a project", async () => {
    const load = async () => null;
    const folder = await setupFolder([], load, "risky");
    const settings = folder.entries.find((entry) => entry.path === ".claude/settings.json");
    expect(JSON.parse(new TextDecoder().decode(settings?.data))).toEqual({ permissions: { defaultMode: "acceptEdits" } });
    const full = await setupFolderFor([], load, null, "full");
    expect(full.entries.some((entry) => entry.path === ".claude/settings.json")).toBe(false);
    expect(full.notCarried).toEqual(["Approvals (bypassPermissions): Claude Code takes it only from user or managed settings, or from --permission-mode"]);
    // A harness whose documentation names no setting says so, as other facts that cannot be carried.
    const other = await setupFolderFor([], load, harnessEntry("openclaw"), "risky");
    expect(other.notCarried).toEqual(["Approvals: no documented equivalent in OpenClaw (docs, November 2026)"]);
  });
});
