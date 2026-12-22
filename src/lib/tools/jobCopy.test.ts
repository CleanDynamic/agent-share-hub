import { describe, expect, it } from "vitest";

import { PICKER_JOBS } from "@/pages/site/compose/toolPickerModel";

import type { JobNumber } from "./jobs";
import { JOB_COPY } from "./jobCopy";
import { TOOLS, toolFor } from "./registry";

const line = (name: string, asked: readonly JobNumber[] = PICKER_JOBS.addTool): string => {
  const tool = toolFor(name);
  if (!tool) throw new Error(`no tool ${name}`);
  return JOB_COPY.line(tool, asked);
};

describe("RT-02 · a tool's jobs under its name", () => {
  it("Higgsfield reads Video and image · MCP, API, CLI in Add a tool, and leads with Sessions as a session's harness", () => {
    expect(line("Higgsfield", PICKER_JOBS.addTool)).toBe("Video and image · MCP, API, CLI");
    expect(line("Higgsfield", PICKER_JOBS.session)).toBe("Sessions · Video and image · MCP, API, CLI");
  });

  it("never drops the job the picker asks for, whatever else the tool does", () => {
    for (const tool of TOOLS.filter((each) => each.status === "current")) {
      for (const jobs of Object.values(PICKER_JOBS)) {
        const asked = jobs.find((job) => job !== 3 && job !== 4 && job !== 5 && tool.jobs.some((each) => each.job === job));
        if (asked === undefined) continue;
        // RT-09: a product with its own model list says what it makes instead.
        if (asked === 6 && tool.models.mode === "fixed" && tool.jobs.some((each) => each.job === 2)) continue;
        const words = { 1: JOB_COPY.sessions, 6: JOB_COPY.routes, 7: JOB_COPY.runsWork, 8: JOB_COPY.hosts, 9: JOB_COPY.partOfProduct } as Record<number, string>;
        if (words[asked]) expect(JOB_COPY.line(tool, jobs).split(JOB_COPY.join)[0], `${tool.id} ${jobs}`).toBe(words[asked]);
      }
    }
  });

  it("a retired tool reads its year", () => {
    expect(line("Sora")).toBe("Retired 2026");
  });

  it("Higgsfield's jobs 1, 4 and 5 carry their source and month", () => {
    const jobs = toolFor("higgsfield")!.jobs.filter((job) => job.job === 1 || job.job === 4 || job.job === 5);
    expect(jobs).toHaveLength(3);
    for (const job of jobs) {
      expect(job.source).toMatch(/^https:\/\/higgsfield\.ai\//);
      expect(job.checked).toBe("2026-12");
      expect(job.derived).toBeUndefined();
    }
  });

  it("says what a tool's models make, its own kind first, and what holds sessions", () => {
    expect(line("Claude Code", PICKER_JOBS.session)).toBe("Sessions · Text · MCP, CLI, Plugin");
    expect(line("Claude Code", PICKER_JOBS.decisionProvider)).toBe("Text · MCP, CLI, Plugin");
    expect(line("Suno")).toMatch(/^Audio/);
    expect(line("n8n", PICKER_JOBS.addTool)).toBe("Routes to other models · Any model");
    expect(line("GitHub")).toBe(`${JOB_COPY.partOfProduct} · MCP, API, CLI`);
  });

  it("keeps every line short: three parts at most, no em dash", () => {
    for (const tool of TOOLS) {
      const each = JOB_COPY.line(tool, PICKER_JOBS.session);
      expect(each.split(JOB_COPY.join).length, tool.id).toBeLessThanOrEqual(3);
      expect(each, tool.id).not.toMatch(/—/);
    }
  });

  it("lists words in British sentence case", () => {
    expect(JOB_COPY.list(["video"])).toBe("video");
    expect(JOB_COPY.list(["video", "image"])).toBe("video and image");
    expect(JOB_COPY.list(["text", "image", "video"])).toBe("text, image and video");
  });
});
