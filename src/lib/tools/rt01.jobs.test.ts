// RT-01: jobs in the registry. Lists are worked out from the jobs and keep what they were before (the before picture,
// `rt01.before.json`, written from main before RT-01 changed the registry; RT-09's researched jobs add to it); former names match; retired entries are not suggested.
import { describe, expect, it } from "vitest";
import { MODEL_VERSIONS, isSuggestedModel } from "@/lib/models/registry";
import { PICKER_JOBS, pickerRows } from "@/pages/site/compose/toolPickerModel";
import { markFor } from "@/lib/models/marks";
import { AI_TOOLS, APPS, SUGGESTED_TOOLS, TOOLS, hasJob, isSuggested, runsAsAgent, listsOf, toolFor } from "./registry";
import before from "./rt01.before.json";

const BEFORE = before as Record<string, { lists: string[]; steps: string[] }>;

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
    // RT-09: only where the research could not confirm it.
    const figma = toolFor("figma")!;
    expect(figma.jobs.find((job) => job.job === 2)).toMatchObject({ derived: true, source: figma.source, checked: "2026-10" });
  });
});

describe("RT-01 lists from the jobs", () => {
  it("every tool from before is still here, in every list it was in: a researched job only adds", () => {
    for (const [id, had] of Object.entries(BEFORE)) {
      const tool = toolFor(id)!;
      expect(tool?.id, id).toBe(id);
      expect(listsOf(tool), `${id} lists`).toEqual(expect.arrayContaining(had.lists));
    }
  });

  it("AI_TOOLS and APPS follow the jobs", () => {
    expect(AI_TOOLS).toEqual(TOOLS.filter((tool) => listsOf(tool).includes("ai")));
    expect(APPS).toEqual(TOOLS.filter((tool) => listsOf(tool).includes("app")));
  });

  // RT-11: what the prompt box offers to add as an agent, which read `steps` until then.
  it("names the tools that run as an agent and take no prompt", () => {
    const ids = TOOLS.filter(runsAsAgent).map((tool) => tool.id);
    expect(ids).toEqual(expect.arrayContaining(["zapier", "make", "manus", "hermes-agent"]));
    for (const id of ["n8n", "claude", "claude-code", "sora", "gmail"]) expect(ids).not.toContain(id);
  });

  // RT-11: what a reply's session offers, which read `steps` until then.
  it("everything that could be named on a session holds sessions", () => {
    for (const [id, had] of Object.entries(BEFORE)) if (had.steps.includes("session")) expect(hasJob(toolFor(id)!, 1), id).toBe(true);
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
        if (former.until !== null) expect(former.until).toMatch(/^\d{4}-\d{2}(-\d{2})?$/);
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
      // RT-09: Roo Code Cloud's page gives no date, so none is claimed.
      if (tool.id !== "roo-code-cloud") expect(tool.retired, tool.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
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
