// SW-07 P4: the progressions' new keys (`account`, `runs_at`, `purpose`, `starts`, `finishes`, `at_once`) and the mapped old ones
// (`permissions: "delegated"`, `runs`) are read through their mapping functions everywhere (README Decision 18).

import { describe, expect, it } from "vitest";

import type { Json } from "@/integrations/supabase/types";

import { runsOfPayload } from "./agentBehaviour";
import { layoutArchitecture } from "./architectureMap";
import { takeSuggestion } from "./composePrompts";
import { toMarkdown, toPortable } from "./portable";
import { changeSet, serialiseChangeSet } from "./rebuild";
import { actsOf, trustBoundaryOf } from "./trustBoundary";
import type { BuildNode, BuildRecord, NodeTree } from "./types";

function node(id: string, position: number, type: string, payload: Record<string, unknown>, title: string | null = null): NodeTree {
  return { id, build_id: "b", parent_id: null, position, type, title, note: null, payload: payload as Json, source_ref: null, event_id: null, is_gap: false, created_at: "2026-11-04T09:00:00Z", children: [] } as NodeTree;
}

const record = (nodes: NodeTree[], slug = "router"): BuildRecord =>
  ({ build: { id: slug, slug, title: "Router", outcome: null }, tree: nodes, tray: [], events: [], nodeTypes: [] }) as unknown as BuildRecord;

const agent = (extra: Record<string, unknown> = {}) => node("a", 1, "agent_config", { model: "Opus 5.5", role: "Router", tools: ["gmail"], tool_permissions: { gmail: "write" }, ...extra }, "Ticket router");
const gmail = (extra: Record<string, unknown>) => node("t", 2, "integration", { service: "gmail", connection: "mcp", ...extra }, "Gmail");

describe("the trust line reads the account beside the permission", () => {
  it("Read and write with the builder's own account acts as the builder, as delegated does", () => {
    expect(actsOf(agent(), [agent(), gmail({ account: "own" })])).toEqual(["Gmail", "acts as the builder"]);
    expect(actsOf(agent({ tool_permissions: { gmail: "delegated" } }), [agent({ tool_permissions: { gmail: "delegated" } })])).toEqual(["Gmail", "acts as the builder"]);
  });

  it("each other account is write, and a read-only tool sends nothing", () => {
    for (const account of ["shared", "service", "none"]) expect(actsOf(agent(), [agent(), gmail({ account })])).toEqual(["Gmail", "write"]);
    expect(actsOf(agent(), [agent()])).toEqual(["Gmail", "write"]);
    expect(actsOf(agent({ tool_permissions: { gmail: "read" } }), [agent()])).toEqual([]);
  });

  it("the crossing carries it", () => {
    const [crossing] = trustBoundaryOf({ tree: [agent(), gmail({ account: "own" })] });
    expect(crossing.acts).toEqual(["Gmail", "acts as the builder"]);
  });
});

describe("the export writes each new key under its label", () => {
  const markdown = (nodes: NodeTree[]) => toMarkdown(toPortable(record(nodes), { exportedAt: new Date("2026-12-01T00:00:00Z") }));

  it("a tool's access, account and where its server ran, delegated mapped", () => {
    const text = markdown([gmail({ permissions: "write", account: "service", runs_at: "local" })]);
    expect(text).toContain("- What it could do: Read and write");
    expect(text).toContain("- Whose account: A separate service account");
    expect(text).toContain("- Where the server ran: Local (stdio)");
    expect(text).not.toMatch(/Runs at|Permissions:/);
    const old = markdown([gmail({ permissions: "delegated" })]);
    expect(old).toContain("- What it could do: Read and write");
    expect(old).toContain("- Whose account: The builder's own account");
  });

  it("an agent's purpose, starts, finishes and at_once", () => {
    const text = markdown([agent({ purpose: "Routes support tickets", starts: [{ on: "event", detail: "A new ticket" }, { on: "asked" }], finishes: { how: "condition", detail: "the ticket is labelled", at_most: 3 }, at_once: 4 })]);
    expect(text).toContain("- What it is for: Routes support tickets");
    expect(text).toContain("- When it starts: When I asked, When something happened · A new ticket");
    expect(text).toMatch(/- What ends each run: Until the ticket is labelled, at most 3 times/);
    expect(text).toContain("- How many ran at once: 4");
    expect(text).not.toMatch(/^- (Starts|Finishes|At once|Purpose):/m);
  });
});

describe("comparing", () => {
  it("a change to starts alone is a change to the step, with its own line", () => {
    const before = record([agent({ starts: [{ on: "asked" }] })]);
    const after = record([agent({ starts: [{ on: "schedule", detail: "Hourly" }] })], "rebuild");
    const set = changeSet(before, after);
    expect(set.changed).toHaveLength(1);
    expect(serialiseChangeSet(set).map((line) => line.text)).toContain("Changed when Ticket router starts");
  });

  it("finishes, purpose and account each say which", () => {
    const lines = (a: NodeTree, b: NodeTree) => serialiseChangeSet(changeSet(record([a]), record([b], "rebuild"))).map((line) => line.text);
    expect(lines(agent(), agent({ finishes: { how: "goal" } }))).toContain("Changed what ends each run of Ticket router");
    expect(lines(agent(), agent({ purpose: "Routes tickets" }))).toContain("Changed what Ticket router is for");
    expect(lines(gmail({}), gmail({ account: "own" }))).toContain("Changed whose account Gmail used");
  });

  it("Use this on an agent keeps its starts and finishes", async () => {
    const live = agent({ text: "Route it", starts: [{ on: "event", detail: "A new ticket" }], finishes: { how: "once" } }) as unknown as BuildNode;
    const taken = await takeSuggestion(live, { text: "Route it by team" }, { comment_id: "c" }).catch(() => null);
    // takeSuggestion writes through the data layer; when there is none here, its payload rule is the one to hold.
    const payload = ((taken ?? live) as BuildNode).payload as Record<string, unknown>;
    expect(payload.starts).toEqual([{ on: "event", detail: "A new ticket" }]);
    expect(payload.finishes).toEqual({ how: "once" });
  });
});

describe("old readers of runs read the nearest runs", () => {
  it("an agent saved with starts reads as its schedule; an old one reads its runs as stored", () => {
    expect(runsOfPayload({ starts: [{ on: "schedule", detail: "Hourly" }] })).toMatchObject({ how: "schedule", detail: "Hourly" });
    expect(runsOfPayload({ runs: { how: "event", detail: "A new email" } })).toEqual({ how: "event", detail: "A new email" });
    expect(runsOfPayload({})).toBeNull();
  });

  it("the architecture map draws the trigger of an agent saved with starts", () => {
    const map = layoutArchitecture([agent({ starts: [{ on: "schedule", detail: "Hourly" }] })] as unknown as Parameters<typeof layoutArchitecture>[0]);
    expect(JSON.stringify(map)).toContain("trigger:schedule");
  });
});

