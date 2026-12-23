// AG-09 Part 3: each copy is there only when the agent has it; what is put together says so; a key is a name, never its value.
import { describe, expect, it } from "vitest";

import { MADE_FROM_DETAILS } from "./agentCode";
import { agentCopiesOf } from "./agentCopies";
import { buildSteps, type Step } from "./graph";
import type { NodeTree } from "./types";
import { windowOrder } from "./windowPlace";

const node = (id: string, type: string, payload: Record<string, unknown>, over: Partial<NodeTree> = {}): NodeTree =>
  ({ id, build_id: "b", parent_id: null, position: 1, type, title: null, note: null, payload, source_ref: null, event_id: null, is_gap: false, created_at: "2026-12-01T09:00:00Z", children: [], ...over }) as unknown as NodeTree;
const copies = (tree: NodeTree[], id = "a") => {
  const parts = windowOrder(buildSteps(tree));
  return agentCopiesOf(parts.find((step) => step.id === id) as Step, parts, tree);
};
const textOf = (tree: NodeTree[], kind: string, id = "a") => copies(tree, id).find((copy) => copy.kind === kind)?.text;

const FILE = "---\nname: drafter\ntools: Read\ncolor: red\n---\nDraft a letter.";

describe("what can be copied of an agent (AG-09)", () => {
  it("an agent with nothing recorded offers nothing", () => {
    expect(copies([node("a", "agent_config", { model: "Haiku 5.5" })])).toEqual([]);
  });

  it("instructions, and the source file as its setup, as they were written", () => {
    const tree = [node("a", "agent_config", { system_prompt: "Draft a letter.", agent_file: { format: "claude-code", text: FILE } })];
    expect(copies(tree)).toEqual([
      { kind: "instructions", label: "Copy instructions", text: "Draft a letter." },
      { kind: "setup", label: "Copy setup", text: FILE },
    ]);
  });

  it("task input: its one prompt as it is, several with their names, and what a subagent was asked", () => {
    const task = (id: string, text: string, position: number) => node(id, "prompt", { text }, { parent_id: "a", title: id, position });
    expect(textOf([node("a", "agent_config", {}, { children: [task("Check", "Check the figures", 1)] })], "input")).toBe("Check the figures");
    expect(textOf([node("a", "agent_config", {}, { children: [task("Check", "Check the figures", 1), task("Write", "Write it up", 2)] })], "input")).toBe("# Check\nCheck the figures\n\n# Write\nWrite it up");
    const sub = node("s", "agent_config", { subagent: true, sent: "Check the thresholds" }, { parent_id: "p" });
    expect(textOf([node("p", "prompt", { text: "Plan" }, { children: [sub] })], "input", "s")).toBe("Check the thresholds");
  });

  it("the checklist lists tools, accounts and keys by name, says it was made here, and holds no value", () => {
    const tree = [
      node("g", "integration", { step: true, service: "GitHub", account: "service", permissions: "write", server: { type: "http", url: "https://example.com", env: { GITHUB_TOKEN: "ghp_secretvalue" }, headers: {} } }),
      node("a", "agent_config", { tools: [{ tool_ref: "g" }], built_in_tools: ["Read", "Write"] }, { position: 2 }),
      node("sv", "integration", { service: "Docs", setup: { agent: "a", kind: "server" }, server: { type: "http", env: { DOCS_KEY: "hunter2" }, headers: {} } }, { position: 3 }),
    ];
    const text = textOf(tree, "checklist") ?? "";
    expect(text.split("\n\n")[1]).toBe(MADE_FROM_DETAILS);
    expect(text).toContain("Tools\n- GitHub\n- Read, Write (built in)");
    expect(text).toContain("Accounts\n- GitHub: A separate service account");
    expect(text).toContain("GITHUB_TOKEN");
    expect(text).toContain("DOCS_KEY");
    expect(text).not.toMatch(/ghp_secretvalue|hunter2|example\.com/);
    expect(copies(tree).find((copy) => copy.kind === "checklist")?.made).toBe(true);
  });

  it("what is Not shared is not offered", () => {
    const tree = [node("a", "agent_config", { system_prompt: "Secret", built_in_tools: ["Read"], answer_state: { instructions: "not_shared", tools: "not_shared" } })];
    expect(copies(tree)).toEqual([]);
  });
});
