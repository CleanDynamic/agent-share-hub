// RT-01: jobs in the registry. Lists and steps are worked out from the jobs and are what they were before (the before picture,
// `rt01.before.json`, written from main before RT-01 changed the registry); former names match; retired entries are not suggested.
import { describe, expect, it } from "vitest";
import { MODEL_VERSIONS, isSuggestedModel } from "@/lib/models/registry";
import { PICKER_JOBS, pickerRows } from "@/pages/site/compose/toolPickerModel";
import { markFor } from "@/lib/models/marks";
import { AI_TOOLS, APPS, SUGGESTED_TOOLS, TOOLS, isSuggested, listsOf, stepsOf, toolFor } from "./registry";
import before from "./rt01.before.json";

/** Steps a later prompt gave a tool on purpose: RT-02 gave Higgsfield its job 1 (it holds sessions), from the research. */
const SINCE: Record<string, readonly string[]> = { higgsfield: ["session"] };
/** Entries a later prompt added: RT-03 brought Replicate forward from RT-09 (jobs 2 and 9 give both lists). */
const ADDED: Record<string, { lists: string[]; steps: string[] }> = {
  replicate: { lists: ["ai", "app"], steps: ["prompt", "tool", "manual", "result"] },
};
const BEFORE = {
  ...Object.fromEntries(
    Object.entries(before as Record<string, { lists: string[]; steps: string[] }>).map(([id, entry]) => [id, { ...entry, steps: [...entry.steps, ...(SINCE[id] ?? [])] }]),
  ),
  ...ADDED,
};

describe("RT-01 jobs", () => {
  it("every job has a source, or is marked unverified or derived", () => {
    for (const tool of TOOLS) {
      for (const job of tool.jobs) {
        expect(job.job >= 1 && job.job <= 9, tool.id).toBe(true);
        expect(Boolean(job.source) || job.unverified === true || job.derived === true, `${tool.id} job ${job.job}`).toBe(true);
      }
    }
  });

  it("a job worked out from the entry carries the entry's own source and the month it was read", () => {
    const claudeCode = toolFor("claude-code")!;
    expect(claudeCode.jobs.map((job) => job.job)).toEqual([1, 2]);
    expect(claudeCode.jobs[0]).toMatchObject({ derived: true, source: claudeCode.source, checked: "2026-10" });
    expect(toolFor("openrouter")!.jobs.map((job) => job.job)).toEqual([6]);
    expect(toolFor("github")!.jobs.map((job) => job.job)).toEqual([9]);
    expect(toolFor("n8n")!.jobs.every((job) => job.unverified)).toBe(true);
  });
});

describe("RT-01 lists and steps from the jobs", () => {
  it("the before picture names every tool, and no other", () => {
    expect(Object.keys(BEFORE).sort()).toEqual(TOOLS.map((tool) => tool.id).sort());
  });

  it("every tool gives exactly the lists and steps it had before", () => {
    for (const tool of TOOLS) {
      expect([...listsOf(tool)].sort(), `${tool.id} lists`).toEqual([...BEFORE[tool.id].lists].sort());
      expect([...stepsOf(tool)].sort(), `${tool.id} steps`).toEqual([...BEFORE[tool.id].steps].sort());
      expect(tool.lists, tool.id).toEqual(listsOf(tool));
      expect(tool.steps, tool.id).toEqual(stepsOf(tool));
    }
  });

  it("AI_TOOLS and APPS hold what they held before", () => {
    expect(AI_TOOLS.map((tool) => tool.id)).toEqual(TOOLS.filter((tool) => BEFORE[tool.id].lists.includes("ai")).map((tool) => tool.id));
    expect(APPS.map((tool) => tool.id)).toEqual(TOOLS.filter((tool) => BEFORE[tool.id].lists.includes("app")).map((tool) => tool.id));
  });
});

describe("RT-01 surfaces and former names", () => {
  it("a former name finds the product, which shows its current name", () => {
    expect(toolFor("Windsurf")?.id).toBe("devin-desktop");
    expect(toolFor("windsurf")?.name).toBe("Devin Desktop");
    expect(toolFor("NotebookLM")?.id).toBe("gemini-notebook");
    expect(toolFor("NotebookLM")?.name).toBe("Gemini Notebook");
    expect(markFor({ tool: "Windsurf" })).toBe(markFor({ tool: "Devin Desktop" }));
    expect(markFor({ tool: "NotebookLM" })).toBe(markFor({ tool: "Gemini Notebook" }));
    expect(markFor({ name: "Windsurf" })).toBe("devin-color");
  });

  it("a former name is not an alias as well, and carries its date and source", () => {
    for (const tool of TOOLS) {
      for (const former of tool.formerNames ?? []) {
        expect(tool.aliases.map((alias) => alias.toLowerCase()), tool.id).not.toContain(former.name.toLowerCase());
        expect(former.until).toMatch(/^\d{4}-\d{2}(-\d{2})?$/);
        expect(former.source).toMatch(/^https:\/\//);
      }
    }
  });

  it("typing a former name in the picker finds the product", () => {
    const rows = pickerRows({ query: "windsurf", inBuild: [], expanded: false, allowNone: false, jobs: PICKER_JOBS.session });
    expect(rows.some((row) => row.kind === "tool" && row.tool.id === "devin-desktop")).toBe(true);
    expect(rows.some((row) => row.kind === "use")).toBe(false);
  });
});

describe("RT-01 retired with a date", () => {
  it("a retired tool or model has its date, and still matches by name", () => {
    for (const tool of TOOLS.filter((each) => each.status === "retired")) {
      expect(tool.retired, tool.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(toolFor(tool.name)?.id).toBe(tool.id);
    }
    for (const version of MODEL_VERSIONS.filter((each) => each.status === "retired")) expect(version.retired, version.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(toolFor("Sora")?.retired).toBe("2026-04-26");
  });

  it("a retired tool is never suggested", () => {
    const retired = TOOLS.filter((tool) => tool.status === "retired");
    expect(retired.length).toBeGreaterThan(0);
    for (const tool of retired) {
      expect(isSuggested(tool)).toBe(false);
      expect(SUGGESTED_TOOLS).not.toContain(tool.id);
      for (const [name, jobs] of Object.entries(PICKER_JOBS)) {
        const rows = pickerRows({ query: "", inBuild: [tool.id], expanded: true, allowNone: false, jobs });
        expect(rows.some((row) => row.kind === "tool" && row.tool.id === tool.id), `${tool.id} in ${name}`).toBe(false);
      }
    }
  });

  it("a retired model is never suggested", () => {
    const retired = MODEL_VERSIONS.filter((version) => version.status === "retired");
    expect(retired.length).toBeGreaterThan(0);
    for (const version of retired) {
      expect(isSuggestedModel(version)).toBe(false);
      for (const tool of TOOLS.filter(isSuggested)) {
        if (tool.models.mode === "any") expect(tool.models.suggested, tool.id).not.toContain(version.id);
      }
    }
  });
});
