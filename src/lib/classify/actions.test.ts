import { describe, expect, it } from "vitest";

import type { NodeTree } from "@/lib/build/types";

import { withoutApprovalLines } from "./actionFacts";
import { readActions } from "./actions";

let counter = 0;
const node = (type: string, payload: Record<string, unknown> = {}, parent: NodeTree | null = null): NodeTree => {
  counter += 1;
  return { id: `n${counter}`, build_id: "b1", type, title: null, payload, position: counter, parent_id: parent?.id ?? null, source_ref: null, is_gap: false, created_at: "2026-12-23T00:00:00Z", children: [] } as unknown as NodeTree;
};
/** An agent a step made: part of the result. */
const agent = (extra: Record<string, unknown> = {}, parent: NodeTree | null = null) => node("agent_config", { made_by: "p1", ...extra }, parent);
const gate = (blocks: string[], over: Record<string, unknown> = {}, more: Record<string, unknown> = {}) => node("manual_step", { gate: { approves: "The email", by: "maker", blocks, ...over }, ...more });
const uses = (...from: NodeTree[]) => ({ uses: from.map((one) => ({ kind: "output", node_id: one.id })) });
const read = (nodes: NodeTree[], countedKinds: (string | null)[] | null = null) => readActions({ nodes, countedKinds });

const GMAIL = { tool_permissions: { gmail: "write" } };

describe("the values", () => {
  it("a read-only helper with no approvals, behind a blocking send approval, is Approval for selected actions", () => {
    const helper = agent({ harness: "claude-code", built_in_tools: ["WebSearch"] });
    const sender = agent({ ...GMAIL, ...uses(helper) });
    const got = read([helper, gate([sender.id]), sender]);
    expect(got.value).toBe("ai-acts-with-approval-gates");
    expect(withoutApprovalLines(got.actions)).toEqual([]);
  });

  it("a parallel branch that pays without approval is Mixed controls, with its line", () => {
    const sender = agent(GMAIL);
    const payer = agent({ tool_permissions: { stripe: "write" } });
    const got = read([gate([sender.id]), sender, payer]);
    expect(got.value).toBe("mixed-controls");
    expect(withoutApprovalLines(got.actions)).toEqual(["Can spend money without approval"]);
  });

  it("a static report is Not applicable, whatever made it", () => {
    const got = read([node("agent_config", { harness: "claude-code", approval_mode: "full", ...GMAIL })], ["document-or-report"]);
    expect(got).toMatchObject({ value: null, state: "not_applicable", actions: [] });
  });

  it("a long run a person started is No routine approval required only when its setup shows it", () => {
    const writes = { runs: { how: "once" }, tool_permissions: { airtable: "write" } };
    expect(read([agent(writes)]).value).toBeNull();
    expect(read([agent({ ...writes, approval_mode: "full" })]).value).toBe("fully-autonomous");
  });

  it("every action behind a person is Approval before each action", () => {
    const sender = agent(GMAIL);
    expect(read([gate([sender.id]), sender]).value).toBe("ai-suggests-and-you-approve");
  });

  it("You direct each step only when a person starts it, it returns, and its tools do nothing consequential", () => {
    const said = { starts: [{ on: "asked" }], finishes: { ends: ["returns"] } };
    expect(read([agent({ ...said, harness: "claude-code", built_in_tools: ["Read"] })]).value).toBe("you-do-each-step");
    expect(read([agent(said)]).value).toBeNull();
    expect(read([agent({ starts: [{ on: "schedule" }], finishes: { ends: ["returns"] }, harness: "claude-code", built_in_tools: ["Read"] })]).value).toBeNull();
  });
});

describe("whose actions", () => {
  it("never reads an agent that made the build", () => {
    expect(read([node("agent_config", { harness: "claude-code", approval_mode: "full", ...GMAIL })])).toMatchObject({ value: null, actions: [] });
    expect(read([node("agent_config", { approval_mode: "full", ...GMAIL })], ["web-app"]).actions).toEqual([]);
  });

  it("reads the build's agents when the counted result runs with AI, and what works inside them", () => {
    expect(read([node("agent_config", { approval_mode: "full", ...GMAIL })], ["autonomous-agent"]).value).toBe("fully-autonomous");
    const team = node("team", { made_by: "p1" });
    const worker = node("agent_config", { approval_mode: "full", tool_permissions: { stripe: "write" } }, team);
    expect(read([team, worker]).value).toBe("fully-autonomous");
  });
});

describe("what covers an action", () => {
  const valueWith = (made: (sender: NodeTree) => NodeTree[]) => {
    const sender = agent(GMAIL);
    return read([...made(sender), sender]).value;
  };

  it("not a model approving, an approval that can be skipped, or one that blocks another step", () => {
    expect(valueWith((s) => [gate([s.id], { by: "reviewer", reviewer_agent: "x" })])).toBe("fully-autonomous");
    expect(valueWith((s) => [gate([s.id], {}, { optional: true })])).toBe("fully-autonomous");
    expect(valueWith((s) => [node("eval_run", { reviewer: "model", tests: s.id })])).toBe("fully-autonomous");
    expect(valueWith(() => [gate(["elsewhere"])])).toBe("fully-autonomous");
  });

  it("an approval further back, only when it is on every path", () => {
    const draft = agent({ harness: "claude-code", built_in_tools: ["Read"] });
    const other = agent({ harness: "claude-code", built_in_tools: ["Read"] });
    const approve = gate([draft.id]);
    expect(read([approve, draft, agent({ ...GMAIL, ...uses(draft) })]).value).toBe("ai-suggests-and-you-approve");
    expect(read([approve, draft, other, agent({ ...GMAIL, ...uses(draft, other) })]).value).toBe("fully-autonomous");
    // It also starts on its own: that path has no approval.
    expect(read([approve, draft, agent({ ...GMAIL, ...uses(draft), runs: { how: "schedule" } })]).value).toBe("fully-autonomous");
  });

  it("a hand-over a person approves, and a team that waits", () => {
    const to = node("agent_config", GMAIL);
    const from = agent({ harness: "claude-code", built_in_tools: ["Read"], handoffs: [{ to: to.id, when: "done", needs_approval: true }] });
    expect(read([from, to]).actions).toEqual([{ group: "sends-messages", approval: "before", from: [to.id] }]);
    const team = node("team", { made_by: "p1" });
    const inside = node("agent_config", GMAIL, team);
    expect(read([gate([team.id]), team, inside]).value).toBe("ai-suggests-and-you-approve");
  });

  it("a Limits line only for the kind it names", () => {
    expect(read([agent({ ...GMAIL, limits: ["Ask before sending"] })]).value).toBe("ai-suggests-and-you-approve");
    expect(read([agent({ ...GMAIL, limits: ["Ask before deleting"] })]).value).toBeNull();
  });

  it("agents that wait on each other end the walk", () => {
    const a = agent(GMAIL);
    const b = agent(uses(a));
    (a.payload as Record<string, unknown>).uses = uses(b).uses;
    expect(read([a, b]).value).toBeNull();
  });
});

describe("Sends nothing", () => {
  it("is said only when every tool is recorded and none sends", () => {
    expect(read([agent({ harness: "claude-code", built_in_tools: ["Read", "WebSearch"] })]).sendsNothing).toBe(true);
    expect(read([agent({ harness: "claude-code", built_in_tools: ["Read", "Bash"] })]).sendsNothing).toBe(false);
    expect(read([agent()]).sendsNothing).toBe(false);
    expect(read([agent(GMAIL)]).sendsNothing).toBe(false);
    expect(read([], ["document-or-report"]).sendsNothing).toBe(true);
    expect(read([], ["web-app"]).sendsNothing).toBe(false);
  });
});
