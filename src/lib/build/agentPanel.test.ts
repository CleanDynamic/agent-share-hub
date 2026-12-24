// AG-07: an agent's panel is four blocks in one order, each answer with its source; a reader sees no "Not recorded"; the line
// under a tile's title says what an agent ran in and on, and what a team is made of.
import { describe, expect, it } from "vitest";

import { AGENT_PANEL_COPY, PANEL_BLOCKS, agentPanelOf, blocksOf, restOf, type AgentPanelFrom, type PanelRow } from "./agentPanel";
import { cardLayoutOf } from "./cardLayout";
import { buildSteps, sessionGroups, type Step } from "./graph";
import { routeLineOf } from "./routeView";
import { footerFactsOf, teamLineOf } from "./tileLines";
import type { NodeTree } from "./types";

const FULL: AgentPanelFrom = {
  kind: "agent",
  payload: {
    harness: "claude-code",
    model: "Haiku 5.5",
    built_in_tools: ["Read", "Write"],
    starts: [{ on: "event", detail: "a calculation is saved" }],
    limits: ["Never recommend an action"],
    output: "A one-page letter",
    answer_from: { harness: { from: "session", session: 8 }, model: { from: "file" }, starts: { from: "you" }, output: { from: "you" } },
  },
  version: 1,
  instructions: "Draft a letter.",
  insideRows: [{ id: "p", label: "5.2 · Check the figures" }],
  setup: { harness: "claude-code", models: [{ model: "Haiku 5.5", role: "main" }], tools: [] },
  runs: null,
  sessionReach: { number: 8, harness: "claude-code" },
};
const EMPTY: AgentPanelFrom = { kind: "agent", payload: {}, version: 1, instructions: "", insideRows: [], setup: { harness: null, models: [{ model: null, role: "main" }], tools: [] }, runs: null };
const said = (rows: readonly PanelRow[]) => rows.map((row) => [row.label, row.value, row.source ?? null]);

describe("the four blocks", () => {
  it("come in one order, and the builder always sees all four", () => {
    expect(PANEL_BLOCKS.map((block) => AGENT_PANEL_COPY.blocks[block])).toEqual(["Setup", "Access", "Work", "Output"]);
    expect(blocksOf(agentPanelOf(EMPTY), false)).toEqual(PANEL_BLOCKS);
  });

  it("say each answer with where it came from", () => {
    const panel = agentPanelOf(FULL);
    expect(said(panel.setup)).toEqual([
      ["Harness", "Claude Code", "From Session 8"],
      ["Model", "Haiku 5.5", "From the file"],
      ["Tools", "Read files, Write files", "Built in"],
    ]);
    expect(said(panel.work.rows)).toEqual([
      ["Starts", "When something happened · a calculation is saved", "You said"],
      ["Instructions", "3 words", null],
    ]);
    expect(panel.work.inside).toEqual({ label: "Tasks", items: [{ id: "p", number: "5.2", name: "Check the figures" }] });
    expect(panel.work.limits).toEqual(["Never recommend an action"]);
    expect(panel.output).toMatchObject({ value: "A one-page letter", source: "You said" });
  });

  it("take a value from the session only when the agent gives none, and say so", () => {
    const ran = [{ label: "Harness", name: "Codex" }, { label: "Model", name: "GPT-5.5" }];
    const panel = agentPanelOf({ ...EMPTY, ran, sessionReach: { number: 2 } });
    expect(said(panel.setup).slice(0, 2)).toEqual([["Harness", "Codex", "From Session 2"], ["Model", "GPT-5.5", "From Session 2"]]);
    // A value of the agent's own with no stored source claims none.
    const own = agentPanelOf({ ...EMPTY, setup: { harness: "codex", models: [{ model: "GPT-5.5", role: "main" }], tools: [] }, ran, sessionReach: { number: 2 } });
    expect(said(own.setup).slice(0, 2)).toEqual([["Harness", "Codex", null], ["Model", "GPT-5.5", null]]);
  });

  it("name the file it was read from, and a second version with the step that changed it", () => {
    const payload = { ...(FULL.payload as object), agent_file: { format: "claude-code", path: ".claude/agents/letter.md" }, version: 2, previous: [{ version: 1, changed_in: "s4", setup: { system_prompt: "Old" } }] };
    const panel = agentPanelOf({ ...FULL, payload, version: 2 }, { numberOf: (id) => (id === "s4" ? "4" : null) });
    expect(panel.setup[0]).toMatchObject({ label: "Source", value: ".claude/agents/letter.md" });
    expect(panel.setup.at(-1)).toMatchObject({ label: "Version", value: "v2", source: "Changed in Step 4" });
    // The head says a first version.
    expect(agentPanelOf(FULL).setup.some((row) => row.label === "Version")).toBe(false);
  });

  it("say Not recorded to the builder, and leave it out for a reader", () => {
    const builder = agentPanelOf(EMPTY);
    expect(said(builder.setup)).toEqual([["Harness", "Not recorded", null], ["Model", "Not recorded", null], ["Tools", "Not recorded", null]]);
    expect(builder.output).toMatchObject({ value: "Not recorded", missing: true });
    const reader = agentPanelOf(EMPTY, { reader: true });
    expect(reader.setup).toEqual([]);
    expect(reader.access).toEqual([]);
    expect(blocksOf(reader, true)).toEqual([]);
  });

  it("say Not shared to both, in place of the value, and a reader is told the builder said it", () => {
    const payload = { ...(FULL.payload as object), answer_state: { instructions: "not_shared", limits: "not_shared", output: "not_shared", tools: "not_shared", where: "not_shared" } };
    const reader = agentPanelOf({ ...FULL, payload }, { reader: true });
    expect(said(reader.setup)).toEqual([["Harness", "Not shared", null], ["Model", "Not shared", null], ["Tools", "Not shared", null]]);
    expect(reader.work.instructions).toBe("");
    expect(reader.work.limits).toEqual([]);
    expect(reader.work.rows.at(-1)).toMatchObject({ label: "Instructions", value: "Not shared" });
    expect(reader.output).toMatchObject({ value: "Not shared" });
    expect(reader.access.map((line) => line.text)).toEqual(["Tool permissions: not shared", "Account: not shared"]);
    expect(reader.work.rows[0].source).toBe("The builder said");
  });

  it("read a team: how it worked together, where its agents worked, its agents and its output", () => {
    const team = agentPanelOf({ kind: "team", payload: { pattern: "review", workspace: { kind: "shared_folder" }, on_finish: { how: "kept" } }, instructions: "", insideRows: [{ id: "a", label: "3.1 · Drafter" }], runs: null });
    expect(said(team.setup)).toEqual([["How they worked together", expect.any(String), null]]);
    expect(team.access.map((line) => line.text)).toEqual(["One shared folder"]);
    expect(team.work.inside?.label).toBe("Agents");
    expect(team.output.value).toBe("Each agent's work is kept as it is");
  });

  it("leaves the rest for one link that names it", () => {
    const left = restOf([{ key: "model" }, { key: "memory" }, { key: "output" }, { key: "helpers" }]);
    expect(left.map((section) => section.key)).toEqual(["memory", "helpers"]);
    expect(AGENT_PANEL_COPY.more(["Memory", "Supporting model calls", "Inputs"])).toBe("3 more: memory, supporting model calls, inputs");
  });
});

describe("the line under the title", () => {
  const node = (id: string, type: string, payload: object, title: string | null = null, children: NodeTree[] = [], parent: string | null = null): NodeTree =>
    ({ id, build_id: "b", type, parent_id: parent, position: 0, payload, title, note: null, media_id: null, source_ref: null, visibility: "public", created_at: "", children }) as unknown as NodeTree;
  const read = (tree: NodeTree[]): { step: Step; build: { steps: Step[]; groups: ReturnType<typeof sessionGroups> } } => {
    const steps = buildSteps(tree);
    return { step: steps[0], build: { steps, groups: sessionGroups(steps, [], {}) } };
  };

  it("is an agent's harness and model, which its kind line then leaves out", () => {
    const { step, build } = read([node("a", "agent_config", { harness: "claude-code", model: "Haiku 5.5", system_prompt: "x" }, "Letter drafter")]);
    const line = routeLineOf(step, build);
    expect([line?.stops.map((stop) => stop.name), line?.model]).toEqual([["Claude Code"], "Haiku 5.5"]);
    expect(cardLayoutOf(step, { routed: true }).eyebrow).toBe("Agent");
    // The map draws no line under the title, so the kind line keeps the model.
    expect(cardLayoutOf(step).eyebrow).toBe("Agent · Haiku 5.5");
  });

  it("is a team's agents and how they worked together, counted once", () => {
    const team = (children: NodeTree[], payload: object = {}) => read([node("t", "team", payload, "Letters", children)]).step;
    const agent = (id: string, payload: object = {}) => node(id, "agent_config", { model: "Haiku 5.5", ...payload }, id, [], "t");
    const two = team([agent("Drafter"), agent("Reviewer")], { pattern: "parallel" });
    expect(teamLineOf(two)).toMatch(/^2 agents · /);
    expect(footerFactsOf(two, undefined, { routed: true })).toEqual([]);
    expect(footerFactsOf(two)).toEqual(["2 agents"]);
    expect(teamLineOf(team([agent("Worker", { runs: { how: "parallel", count: 12 } })]))).toBe("1 setup · 12 ran at once");
    expect(teamLineOf(team([]))).toBeNull();
  });

  it("counts supporting model calls by name in the foot", () => {
    const { step } = read([node("a", "agent_config", { model: "Haiku 5.5", helpers: [{ provider: "ScaleDown", job: "compress" }] })]);
    expect(footerFactsOf(step)).toContain("1 supporting model call");
  });
});
