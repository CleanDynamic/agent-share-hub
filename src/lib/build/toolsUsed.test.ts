import { describe, expect, it } from "vitest";

import { BUILT_IN_CATEGORIES, BUILT_IN_TOOLS, builtInToolOf, categoriesOf } from "@/lib/tools/builtInTools";
import { TOOLS } from "@/lib/tools/registry";

import { cleanExtras } from "./tileExtras";
import { toolUsesOf, toolsUsedFacts, toolsUsedLine } from "./toolsUsed";

describe("built-in tools", () => {
  it("stand on their registry entries, each once, with a category and a source", () => {
    for (const [id, tools] of Object.entries(BUILT_IN_TOOLS)) {
      expect(TOOLS.find((tool) => tool.id === id)?.builtInTools, id).toBe(tools);
      expect(new Set(tools.map((tool) => tool.name)).size, id).toBe(tools.length);
      for (const tool of tools) {
        expect(BUILT_IN_CATEGORIES).toContain(tool.category);
        expect(tool.source).toMatch(/^https:\/\//);
      }
    }
  });

  it("maps native names to plain categories, keeping the names", () => {
    expect(categoriesOf("claude-code", ["Write", "Read", "Grep", "Bash"])).toEqual(["Read files", "Write files", "Shell"]);
    expect(categoriesOf("codex", ["apply_patch", "exec_command", "web_search"])).toEqual(["Write files", "Shell", "Web search"]);
    expect(categoriesOf("gemini-cli", ["google_web_search", "web_fetch", "ask_user"])).toEqual(["Web search", "Web fetch", "Ask"]);
    expect(categoriesOf("claude-code", ["SomethingNew"])).toEqual(["Other"]);
    expect(categoriesOf("a-harness-with-no-list", ["edit_file"])).toEqual(["edit_file"]);
    expect(builtInToolOf("claude-code", "read")).toBeNull();
  });
});

describe("the tools a step used", () => {
  const imported = toolUsesOf([
    { name: "Read", calls: 2, from: "import" },
    { name: "Write", calls: 2, targets: ["letters/C-0147.md"], from: "import" },
    { name: "Agent", calls: 2, from: "import" },
  ]);

  it("counts a call to Agent or Task as a delegation, never as a tool", () => {
    const facts = toolsUsedFacts(imported, "claude-code");
    expect(facts).toMatchObject({ categories: ["Read files", "Write files"], delegated: 2, total: 4 });
    expect(toolsUsedLine(facts!)).toBe("Used tools: Read files, Write files, 2 delegated agents");
    expect(facts!.calls.map((row) => row.name)).not.toContain("Agent");
    expect(toolsUsedFacts([{ name: "Task", calls: 1 }], "claude-code")?.delegated).toBe(1);
    expect(toolsUsedFacts([{ name: "bash", calls: 1 }, { name: "task", calls: 1 }], "opencode")).toMatchObject({ categories: ["bash"], delegated: 1 });
    // The subagents those calls made are the same agents.
    expect(toolsUsedFacts(imported, "claude-code", 2)?.delegated).toBe(2);
  });

  it("has a row for each target kept, and how many calls when none was", () => {
    expect(toolsUsedFacts(imported, "claude-code")!.calls).toEqual([
      { name: "Read", target: "2 calls" },
      { name: "Write", target: "letters/C-0147.md" },
      { name: "Write", target: "1 call" },
    ]);
  });

  it("has no calls to show for tools the builder picked, and nothing to say with none", () => {
    expect(toolsUsedFacts([{ name: "Read" }], "claude-code")).toMatchObject({ categories: ["Read files"], calls: [], total: 0 });
    expect(toolsUsedFacts([], "claude-code")).toBeNull();
  });

  it("does not read an integration's counts, and stores only what it knows", () => {
    expect(toolUsesOf({ search: 3 })).toEqual([]);
    expect(cleanExtras("prompt", { tools_used: [{ name: " Read ", calls: 1.5, extra: "x" }, { name: "" }] })).toEqual({ tools_used: [{ name: "Read" }] });
    expect(cleanExtras("prompt", { tools_used: [] })).toEqual({ tools_used: null });
  });
});
