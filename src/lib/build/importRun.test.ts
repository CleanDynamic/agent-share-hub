// RT-10 Part 2: what an import ran on, as the composer stores it. The proposals are the readers' own, from the fixtures.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { readIntakeFile } from "../../../supabase/functions/_shared/intake/read-file.ts";
import { promptGroups, promptsOfProposal } from "./addSession";
import { groupBatches, rowsOfGroups } from "./importGroups";
import { landsAsSession, modelNameOf, ownCallsOf, routeOfCalls, runMeta, runOfProposal, runTiles, sessionProposal, withRun } from "./importRun";
import type { TranscriptProposal } from "./intake";
import { sessionsMetaOf } from "./making";

const FIXTURES = join(__dirname, "../../../supabase/functions/_shared/intake/readers/fixtures");
const proposalFrom = (raw: string): TranscriptProposal => {
  const read = readIntakeFile(raw, { session_id: "s" }, new Set(["command"]));
  if (read.kind !== "read") throw new Error("refused");
  return read.result as unknown as TranscriptProposal;
};
const fixture = (name: string) => proposalFrom(readFileSync(join(FIXTURES, name), "utf8"));
const KEY = "typed-0c0c0c0c-0000-4000-8000-000000000001";

const land = (proposal: TranscriptProposal, key = KEY) => {
  const run = runOfProposal(proposal);
  let next = 0;
  const id = () => `id-${++next}`;
  const groups = withRun(promptGroups("b", key, "Opus 4.7", promptsOfProposal(proposal), 1), run, id);
  return { run, groups, rows: rowsOfGroups(groups), meta: runMeta(run, key, groups) };
};
const payload = (row: { payload?: unknown }) => row.payload as Record<string, unknown>;

describe("RT-10: a session's run", () => {
  it("OpenCode: a route, a subagent with its model, and a change of model from the second step", () => {
    const { groups, meta } = land(fixture("rt-10/opencode-1.19.6.json"));
    expect(payload(groups[0].prompt).route).toBeUndefined();
    expect(payload(groups[1].prompt).route).toEqual([{ role: "harness", ref: "opencode" }, { role: "tool", ref: "github" }]);
    expect(groups[0].inside).toHaveLength(1);
    expect(groups[0].inside?.[0]).toMatchObject({ type: "agent_config", parent_id: groups[0].prompt.id, position: 1, title: "Check the low marks", payload: { subagent: true, model: "Haiku 4.5", returned: "Two items have no low mark." } });
    expect(meta).toMatchObject({ tool: "opencode", model: "Opus 4.7", date: "2026-12-02", title: "Bakery stock list", model_changes: [{ from_node_id: groups[1].prompt.id, model: "Sonnet 4.6" }], captured: { how: "export_file", format: "opencode_export", version: "1.19.6" } });
    // The steps read the session's model.
    expect(groups.every((group) => payload(group.prompt).model === undefined)).toBe(true);
  });

  it("OpenCode 2 lands as 1.x does, with the tool its program called on the route", () => {
    const { groups, meta } = land(fixture("rt-10/opencode-2.6.7.json"));
    expect(payload(groups[1].prompt).route).toEqual([{ role: "harness", ref: "opencode" }, { role: "tool", ref: "github" }]);
    expect(groups[0].inside?.[0]).toMatchObject({ title: "Check the low marks", payload: { subagent: true, model: "Haiku 4.5", returned: "Two items have no low mark." } });
    expect(meta).toMatchObject({ tool: "opencode", model: "Opus 4.7", model_changes: [{ from_node_id: groups[1].prompt.id, model: "Sonnet 4.6" }], captured: { how: "export_file", format: "opencode_2_export" } });
  });

  it("Goose: a change of model, and Ran as on the step another model answered", () => {
    const { groups, meta } = land(fixture("rt-10/goose-session-inference.json"));
    expect(groups).toHaveLength(2);
    expect(meta).toMatchObject({ model: "Opus 4.7", model_changes: [{ from_node_id: groups[1].prompt.id, model: "Sonnet 4.6" }] });
    expect(groups.map((group) => payload(group.prompt).ran_as)).toEqual([undefined, "Haiku 4.5"]);
  });

  it("AG-06: a step keeps the names of the harness's own tools and how many calls each, never what they were given", () => {
    const proposal = fixture("rt-10/opencode-1.19.6.json");
    const { groups } = land(proposal);
    const used = groups.flatMap((group) => (payload(group.prompt).tools_used as { name: string; calls: number; from: string }[] | undefined) ?? []);
    expect(used.length).toBeGreaterThan(0);
    for (const tool of used) expect(Object.keys(tool).sort()).toEqual(["calls", "from", "name"]);
    // What went outside the harness is on the route, not here.
    expect(used.some((tool) => /github/i.test(tool.name))).toBe(false);
    expect(ownCallsOf([{ name: "Read", calls: 2 }, { name: "Read", calls: 1, subagent: "a1" }, { name: "create_issue", calls: 1, server: "github" }])).toEqual({ tools_used: [{ name: "Read", calls: 2, from: "import" }] });
    expect(ownCallsOf([{ name: "Read", calls: 1, subagent: "a1" }], "a1")).toEqual({ tools_used: [{ name: "Read", calls: 1, from: "import" }] });
    expect(ownCallsOf([])).toEqual({});
  });

  it("an MCP server is said to be one", () => {
    const { groups } = land(fixture("rt-10/copilot-cli-1.0.34.jsonl"));
    expect(payload(groups[1].prompt).route).toEqual([{ role: "harness", ref: "copilot-cli" }, { role: "tool", ref: "github", connection: "mcp" }]);
  });

  it("the entry reads back from the build as it was written", () => {
    const { meta } = land(fixture("rt-10/copilot-cli-1.0.34.jsonl"));
    const read = sessionsMetaOf({ sessions_meta: { [KEY]: meta } })[KEY];
    expect(read).toMatchObject({ tool: "copilot-cli", captured: { how: "session_log", format: "copilot_cli_events", version: "1.0.34" }, model_changes: meta.model_changes });
  });

  it("a connector's import takes no day, and keeps the import as its source", () => {
    const { meta, groups } = land(fixture("rt-10/goose-session.json"), "0c0c0c0c-0000-4000-8000-000000000001");
    expect(meta.date).toBeUndefined();
    expect(groups[0].prompt.source_ref).toMatchObject({ import_session_id: "0c0c0c0c-0000-4000-8000-000000000001" });
  });

  it("an n8n run: the message, then a tool tile for each node that ran", () => {
    const run = runOfProposal(fixture("rt-10/n8n-execution.json"));
    const tiles = runTiles(run, "b", KEY, 2, () => "id");
    expect(run?.steps.size).toBe(1);
    expect(tiles.map((tile) => [tile.prompt.position, tile.prompt.type, payload(tile.prompt).service, payload(tile.prompt).models ?? null])).toEqual([
      [2, "integration", { custom: true, name: "Agent", kind: "tool" }, ["Sonnet 4.6"]],
      [3, "integration", "Google Sheets", null],
      [4, "integration", "Slack", null],
    ]);
    expect(tiles.every((tile) => payload(tile.prompt).session === KEY && payload(tile.prompt).step === true)).toBe(true);
  });

  it("an n8n workflow: one file and no step", () => {
    const proposal = fixture("n8n-1.x-branching.json");
    expect(landsAsSession(proposal)).toBe(true);
    const tiles = runTiles(runOfProposal(proposal), "b", KEY, 1, () => "id");
    expect(tiles.map((tile) => [tile.prompt.type, Boolean(payload(tile.prompt).title)])).toEqual([["document", true]]);
  });

  it("a plain transcript has no run, and lands as it did", () => {
    const proposal = proposalFrom("User: Make a list.\n\nAssistant: Here it is.");
    expect(runOfProposal(proposal)).toBeNull();
    expect(landsAsSession(proposal)).toBe(false);
    expect(sessionProposal(proposal)).toBe(proposal);
    const groups = promptGroups("b", "imp", null, promptsOfProposal(proposal), 1);
    expect(withRun(groups, null)).toEqual(groups);
  });

  it("the review shows what lands and says what doesn't", () => {
    const shown = sessionProposal(fixture("rt-10/opencode-1.19.6.json"));
    expect(shown.nodes.map((node) => node.type)).toEqual(["agent_config"]);
    expect(shown.warnings[shown.warnings.length - 1].message).toMatch(/^1 code file and 1 command are not added\. They stay in your file\.$/);
  });
});

describe("RT-10: a step's route and models", () => {
  it("names the harness's own calls nowhere, nor a subagent's", () => {
    expect(routeOfCalls("claude-code", [{ name: "Read", calls: 3 }, { name: "create_issue", calls: 1, server: "github", subagent: "a1" }])).toEqual([]);
  });
  it("a server the site lists by its id, each once; one it doesn't as a custom entry", () => {
    expect(
      routeOfCalls("claude-code", [
        { name: "search", calls: 1, server: "claude_ai_Gmail" },
        { name: "send", calls: 1, server: "claude_ai_Gmail" },
        { name: "render", calls: 2, server: "oven-timer" },
      ]),
    ).toEqual([
      { role: "harness", ref: "claude-code" },
      { role: "tool", ref: "gmail", connection: "mcp" },
      { role: "tool", ref: { custom: true, name: "oven-timer", kind: "server" }, connection: "mcp" },
    ]);
  });
  it("a tool outside the harness with no server named: its longest listed beginning, else its whole name", () => {
    expect(routeOfCalls("opencode", [{ name: "google_drive_search", calls: 1, outside: true }, { name: "oven_set", calls: 1, outside: true }]).slice(1)).toEqual([
      { role: "tool", ref: "google-drive" },
      { role: "tool", ref: { custom: true, name: "oven_set", kind: "tool" } },
    ]);
  });
  it("takes a provider's prefix off a model it knows, and leaves one it doesn't", () => {
    expect(modelNameOf("anthropic/claude-opus-4-7")).toBe("Opus 4.7");
    expect(modelNameOf("someone/own-model")).toBe("someone/own-model");
  });
  it("a prompt and its subagents are never in two batches", () => {
    const { groups } = land(fixture("rt-10/opencode-1.19.6.json"));
    expect(groupBatches(groups, 2).map((batch) => batch.rows.length)).toEqual([2, 1]);
  });
});
