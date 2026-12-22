import { describe, expect, it } from "vitest";

import { SUGGESTED_TOOLS, TOOLS, excludeRuntime, toolFor } from "@/lib/tools/registry";

import { PICKER_JOBS, pickerRows, toolsFor, type PickerRow } from "./toolPickerModel";

/** A session's harness (job 1). RT-02: every current tool is offered, so these rows are the whole list. */
const base = { query: "", inBuild: [], expanded: false, allowNone: false, jobs: PICKER_JOBS.session };
const PICKABLE = excludeRuntime(TOOLS).filter((tool) => tool.status !== "retired");
const ids = (rows: PickerRow[]) => rows.flatMap((row) => (row.kind === "tool" ? [row.tool.id] : []));

describe("pickerRows", () => {
  it("shows No tool first, only with allowNone", () => {
    expect(pickerRows({ ...base, allowNone: true })[0]).toEqual({ kind: "none" });
    expect(pickerRows(base).some((row) => row.kind === "none")).toBe(false);
    expect(pickerRows({ ...base, allowNone: true, query: "lov" })[0]).toEqual({ kind: "none" });
  });

  it("RT-02: puts the build's tools first, then the tools that do the job, then More, each six at most, without repeats", () => {
    const rows = pickerRows({ ...base, inBuild: ["Lovable", "lovable", "Midjourney", "nothing known"] });
    const headings = rows.flatMap((row) => (row.kind === "heading" ? [row.label] : []));
    expect(headings).toEqual(["In this build", "Suggested", "More"]);
    expect(rows[0]).toEqual({ kind: "heading", label: "In this build" });
    expect(ids(rows).slice(0, 2)).toEqual(["lovable", "midjourney"]);
    expect(ids(rows)).toHaveLength(14);
    expect(new Set(ids(rows)).size).toBe(14);
    expect(rows[rows.length - 1]).toEqual({ kind: "showAll", count: PICKABLE.length });
  });

  it("RT-02: leads the tools that do the job with the old suggestions", () => {
    const rows = pickerRows(base);
    expect(rows[0]).toEqual({ kind: "heading", label: "Suggested" });
    expect(ids(rows).slice(0, 6)).toEqual([...SUGGESTED_TOOLS]);
  });

  it("RT-02: the order puts the tools that do the job first", () => {
    const order = toolsFor(PICKER_JOBS.addTool).map((tool) => tool.id);
    expect(order.indexOf("github")).toBeLessThan(order.indexOf("chatgpt"));
    expect(order.indexOf("higgsfield")).toBeLessThan(order.indexOf("chatgpt"));
    const session = toolsFor(PICKER_JOBS.session).map((tool) => tool.id);
    expect(session.indexOf("claude-code")).toBeLessThan(session.indexOf("github"));
    expect(session.indexOf("claude-code")).toBeLessThan(session.indexOf("midjourney"));
    // The Result's application: 8, then 9: what hosts a result comes before the apps that only connect.
    const hosts = toolsFor(PICKER_JOBS.resultApplication).map((tool) => tool.id);
    expect(hosts[0]).toBe("lovable");
    expect(hosts.indexOf("replicate")).toBeLessThan(hosts.indexOf("github"));
    expect(toolsFor(PICKER_JOBS.session, { inBuild: ["Gmail"] })[0].id).toBe("gmail");
  });

  it("RT-02: offers every current tool in every picker", () => {
    for (const [name, jobs] of Object.entries(PICKER_JOBS)) {
      expect(toolsFor(jobs).map((tool) => tool.id).sort(), name).toEqual(PICKABLE.map((tool) => tool.id).sort());
    }
  });

  it("expands to every tool, the build's, the job's and More", () => {
    const rows = pickerRows({ ...base, expanded: true });
    expect(ids(rows)).toHaveLength(PICKABLE.length);
    expect(ids(rows)).not.toContain("sora");
    expect(rows.flatMap((row) => (row.kind === "heading" ? [row.label] : []))).toEqual(["Suggested", "More"]);
    expect(rows.some((row) => row.kind === "showAll")).toBe(false);
  });

  it("lists a prefix match before a contains match", () => {
    const order = ids(pickerRows({ ...base, query: "ma" }));
    expect(order).toContain("gamma");
    expect(order.indexOf("manus")).toBeLessThan(order.indexOf("gamma"));
    expect(order.indexOf("make")).toBeLessThan(order.indexOf("gamma"));
  });

  it("matches other spellings and limits to six with a Show more row", () => {
    expect(ids(pickerRows({ ...base, query: "windsurf" }))).toEqual(["devin-desktop"]);
    const rows = pickerRows({ ...base, query: "a" });
    expect(ids(rows)).toHaveLength(6);
    const more = rows.find((row) => row.kind === "showMore");
    expect(more && more.kind === "showMore" && more.count).toBeGreaterThan(0);
    expect(ids(pickerRows({ ...base, query: "a", expanded: true })).length).toBeGreaterThan(6);
  });

  it('adds Use "query" last, only when no tool matches exactly', () => {
    expect(pickerRows({ ...base, query: "Photoshop" })).toEqual([{ kind: "use", name: "Photoshop" }]);
    const rows = pickerRows({ ...base, query: "lov" });
    expect(rows[rows.length - 1]).toEqual({ kind: "use", name: "lov" });
    expect(pickerRows({ ...base, query: "Lovable" }).some((row) => row.kind === "use")).toBe(false);
    expect(pickerRows({ ...base, query: "lovable.dev" }).some((row) => row.kind === "use")).toBe(false);
  });

  it("offers a typed name of 1 to 40 characters only", () => {
    expect(pickerRows({ ...base, query: "x".repeat(40) }).some((row) => row.kind === "use")).toBe(true);
    expect(pickerRows({ ...base, query: "x".repeat(41) }).some((row) => row.kind === "use")).toBe(false);
    expect(pickerRows({ ...base, query: "   " }).some((row) => row.kind === "use")).toBe(false);
  });
});

describe("RT-02 · suggest, never refuse", () => {
  const picks = (jobs: (typeof PICKER_JOBS)[keyof typeof PICKER_JOBS], name: string, id: string) => {
    const rows = pickerRows({ ...base, jobs, query: name });
    expect(ids(rows), name).toContain(id);
    expect(rows.some((row) => row.kind === "use")).toBe(false);
  };

  it("Higgsfield, Lovable and Claude Code can be picked in Add a tool and as the Result's application", () => {
    for (const [name, id] of [["Higgsfield", "higgsfield"], ["Lovable", "lovable"], ["Claude Code", "claude-code"]]) {
      picks(PICKER_JOBS.addTool, name, id);
      picks(PICKER_JOBS.resultApplication, name, id);
      picks(PICKER_JOBS.agentTools, name, id);
    }
  });

  it("Midjourney and n8n can be picked as a session's harness, and GitHub on a prompt", () => {
    picks(PICKER_JOBS.session, "Midjourney", "midjourney");
    picks(PICKER_JOBS.session, "n8n", "n8n");
    picks(PICKER_JOBS.prompt, "GitHub", "github");
    picks(PICKER_JOBS.prompt, "Hermes Agent", "hermes-agent");
  });

  it("no row is a note or drawn as unavailable", () => {
    for (const jobs of Object.values(PICKER_JOBS)) {
      for (const query of ["", "github", "supabase", "claude", "hermes", "n8n"]) {
        for (const row of pickerRows({ ...base, jobs, query, expanded: true })) {
          expect(["none", "code", "heading", "tool", "showAll", "showMore", "use"]).toContain(row.kind);
          expect(Object.keys(row).sort()).toEqual(row.kind === "tool" ? ["kind", "tool"] : Object.keys(row).sort());
        }
      }
    }
  });

  it("typing GitHub finds GitHub and its Copilot products, and a typed name that matches picks that tool", () => {
    const rows = pickerRows({ ...base, jobs: PICKER_JOBS.addTool, query: "github" });
    expect(ids(rows)).toEqual(["github", "github-copilot", "copilot-cloud-agent", "copilot-cli"]);
    expect(rows.some((row) => row.kind === "use")).toBe(false);
    expect(toolFor("GitHub")?.id).toBe("github");
  });

  it("never suggests a retired tool, but finds it by its typed name, last", () => {
    for (const jobs of Object.values(PICKER_JOBS)) {
      expect(ids(pickerRows({ ...base, jobs, expanded: true, inBuild: ["sora"] })), "suggested").not.toContain("sora");
      expect(toolsFor(jobs, { inBuild: ["sora"] }).map((tool) => tool.id)).not.toContain("sora");
    }
    // "cursor ai" contains "sora", so Cursor matches too, before Sora.
    const rows = pickerRows({ ...base, jobs: PICKER_JOBS.addTool, query: "Sora" });
    expect(ids(rows)).toEqual(["cursor", "sora"]);
    expect(rows.some((r) => r.kind === "use")).toBe(false);
  });

  it("keeps Use \"{query}\" for a tool nobody knows, in any picker", () => {
    expect(pickerRows({ ...base, jobs: PICKER_JOBS.prompt, query: "My own script" })).toEqual([{ kind: "use", name: "My own script" }]);
    expect(pickerRows({ ...base, jobs: PICKER_JOBS.addTool, query: "Acme CRM" }).slice(-1)[0]).toEqual({ kind: "use", name: "Acme CRM" });
  });
});

describe("CA-13 rule 5 · Runtime models and services in the pickers", () => {
  const ai = { query: "", inBuild: [], expanded: false, allowNone: false, jobs: PICKER_JOBS.runsIn };

  it("leaves runtime models out of every ordinary picker, by id or by typing", () => {
    expect(ids(pickerRows({ ...ai, expanded: true }))).not.toContain("typesafe-jev");
    expect(ids(pickerRows({ ...ai, query: "jev" }))).not.toContain("typesafe-jev");
  });

  it("shows the subcategory first under its heading, with its four groups, when the picker asks for it", () => {
    const rows = pickerRows({ ...ai, runtime: true });
    const headings = rows.filter((row) => row.kind === "heading").map((row) => (row as { label: string }).label);
    expect(headings.slice(0, 5)).toEqual(["Runtime models and services", "Decision models", "Context helpers", "Agent frameworks", "Tracing"]);
    expect(ids(rows).slice(0, 8)).toEqual(["typesafe-jev", "scaledown-summarize", "scaledown-compress", "scaledown-extract", "scaledown-classify", "deep-agents", "langgraph", "crewai"]);
  });

  it("finds a runtime model by typing when it is asked for", () => {
    expect(ids(pickerRows({ ...ai, query: "jev", runtime: true }))).toContain("typesafe-jev");
  });
});

describe("RT-03: the maker's own entries and the picker's own rows", () => {
  const own = [{ custom: true as const, kind: "server" as const, name: "Blender MCP" }];
  const extras = [{ id: "server", label: "Add another MCP server" }];

  it("puts the maker's own entries under the build's own, and the picker's rows last", () => {
    const rows = pickerRows({ query: "", inBuild: ["github"], expanded: false, allowNone: false, jobs: PICKER_JOBS.addTool, own, extras });
    const headings = rows.flatMap((row) => (row.kind === "heading" ? [row.label] : []));
    expect(headings.slice(0, 2)).toEqual(["In this build", "Yours"]);
    expect(rows[rows.length - 1]).toEqual({ kind: "extra", id: "server", label: "Add another MCP server" });
  });

  it("finds an own entry by name, and then offers no Use row for it", () => {
    const rows = pickerRows({ query: "blender mcp", inBuild: [], expanded: false, allowNone: false, jobs: PICKER_JOBS.addTool, own, extras });
    expect(rows.filter((row) => row.kind === "own")).toHaveLength(1);
    expect(rows.some((row) => row.kind === "use")).toBe(false);
    expect(rows[rows.length - 1].kind).toBe("extra");
  });
});
