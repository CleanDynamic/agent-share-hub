// UX-02 P6, TR-10: the Add menu's layout. Steps, then the pieces inside a step; the rest grouped by the category of the node type each creates, from the
// live registry, else the fallback table; a group of one has no head and stands after the headed groups; not-live entries are left
// out; Deployment its own group; From Library last.

import { describe, expect, it } from "vitest";

import { addMenuLayout, ADD_CATEGORY_FALLBACK, type LayoutEntry } from "./addMenuGroups";

const entry = (key: string, type: string | null, over: Partial<LayoutEntry> = {}): LayoutEntry => ({ key, name: key, line: "", enabled: true, live: true, type, ...over });

const ALL: LayoutEntry[] = [
  entry("prompt", "prompt"),
  entry("agent", "agent_config"),
  entry("decision", "decision"),
  entry("retrieval", "retrieval_config"),
  entry("system_prompt", "system_prompt"),
  entry("file", "document", { inside: "5" }),
  entry("dataset", "dataset", { inside: "5" }),
  entry("tool", "integration"),
  entry("repo", "repo", { inside: "5" }),
  entry("manual", "manual_step"),
  entry("approval", "manual_step"),
  entry("code_prompt", "code"),
  entry("text", "text", { inside: "5" }),
  entry("code", "code", { inside: "5" }),
  entry("command", "command", { inside: "5" }),
  entry("workflow", "document", { inside: "5" }),
  entry("check", "eval_run"),
  entry("result", "result"),
  entry("library", null),
  entry("deploy:host", "host", { group: "Deployment" }),
  entry("deploy:relay", "relay"),
];

/** With no step to be inside: Text, Command and Workflow are not entries, and the rest are tiles of their own. */
const LOOSE = ALL.filter((item) => !["text", "command", "workflow"].includes(item.key)).map((item) => ({ ...item, inside: undefined }));

const keys = (list: readonly LayoutEntry[]) => list.map((item) => item.key);

describe("UX-02 P6 · addMenuLayout", () => {
  it("TR-10: the first screen is the steps, then the pieces inside the step, each in its order, those that are live", () => {
    expect(keys(addMenuLayout(ALL, undefined).steps)).toEqual(["prompt", "manual", "code_prompt", "check", "approval"]);
    expect(keys(addMenuLayout(ALL, undefined).inside)).toEqual(["text", "file", "code", "command", "workflow", "dataset", "repo"]);
    const off = addMenuLayout(ALL.map((item) => (item.key === "command" || item.key === "text" ? { ...item, live: false } : item)), undefined);
    expect(keys(off.inside)).toEqual(["file", "code", "workflow", "dataset", "repo"]);
    expect(keys(addMenuLayout(LOOSE, undefined).inside)).toEqual([]);
  });

  it("keeps Agent, Tool, Retrieval, Decision, System prompt and Result where they were", () => {
    const layout = addMenuLayout(ALL, undefined);
    expect([...layout.groups.flatMap((group) => keys(group.entries)), ...keys(layout.loose)].sort()).toEqual(["agent", "decision", "result", "retrieval", "system_prompt", "tool"]);
    expect(layout.library?.key).toBe("library");
  });

  it("groups the rest by the fallback table while the registry is not read", () => {
    const layout = addMenuLayout(LOOSE, undefined);
    expect(layout.groups.map((group) => [group.head, keys(group.entries)])).toEqual([
      ["Configuration", ["agent", "tool"]],
      ["Data", ["dataset", "retrieval"]],
      ["Artefact", ["file", "code", "repo"]],
    ]);
    // F40: Decision is listed with the ungrouped entries; Evidence is left with Result and Instruction with System prompt, groups of
    // one with no head.
    expect(keys(layout.loose)).toEqual(["result", "decision", "system_prompt"]);
    expect(layout.groups.flatMap((group) => keys(group.entries))).not.toContain("decision");
    expect(keys(layout.deployment)).toEqual(["deploy:host", "deploy:relay"]);
    expect(layout.library?.key).toBe("library");
  });

  it("leaves out entries that are not live, and a group with none", () => {
    const off = LOOSE.map((item) => (["retrieval", "dataset", "system_prompt", "repo", "code"].includes(item.key) ? { ...item, live: false } : item));
    const layout = addMenuLayout(off, undefined);
    expect(layout.groups.map((group) => group.head)).toEqual(["Configuration"]);
    expect(layout.groups.flatMap((group) => keys(group.entries))).not.toContain("retrieval");
    expect(keys(layout.loose)).toEqual(["file", "result", "decision"]);
  });

  it("keeps Check listed while it cannot be added", () => {
    const layout = addMenuLayout(ALL.map((item) => (item.key === "check" ? { ...item, enabled: false } : item)), undefined);
    expect(layout.steps.map((item) => [item.key, item.enabled])).toContainEqual(["check", false]);
  });

  it("follows the live registry where it differs from the table", () => {
    // The registry puts Result in Narrative and Code in Data.
    const live = { ...ADD_CATEGORY_FALLBACK, result: "narrative", code: "data" };
    const layout = addMenuLayout(LOOSE, live);
    expect(layout.groups.map((group) => [group.head, keys(group.entries)])).toEqual([
      ["Configuration", ["agent", "tool"]],
      ["Data", ["dataset", "retrieval", "code"]],
      ["Artefact", ["file", "repo"]],
    ]);
    // Narrative is left with Result alone: no head, after the headed groups.
    expect(keys(layout.loose)).toEqual(["result", "decision", "system_prompt"]);
  });

  it("an entry whose type the registry does not know goes by the table", () => {
    const layout = addMenuLayout(LOOSE, { prompt: "instruction" });
    expect(layout.groups.map((group) => group.head)).toContain("Artefact");
  });
});
