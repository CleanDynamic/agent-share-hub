import { describe, expect, it } from "vitest";

import { JOB_COPY, jobLine } from "./jobCopy";
import { TOOLS, toolFor } from "./registry";

const line = (name: string): string => {
  const tool = toolFor(name);
  if (!tool) throw new Error(`no tool ${name}`);
  return jobLine(tool);
};

describe("RT-02 · a tool's jobs under its name", () => {
  it("Higgsfield reads Video and image · MCP, API, CLI", () => {
    expect(line("Higgsfield")).toBe("Video and image · MCP, API, CLI");
  });

  it("Higgsfield's jobs 4 and 5 carry their source and month", () => {
    const jobs = toolFor("higgsfield")!.jobs.filter((job) => job.job === 4 || job.job === 5);
    expect(jobs).toHaveLength(2);
    for (const job of jobs) {
      expect(job.source).toMatch(/^https:\/\/higgsfield\.ai\//);
      expect(job.checked).toBe("2026-12");
      expect(job.derived).toBeUndefined();
    }
  });

  it("says what a tool's models make, its own kind first, and what holds sessions", () => {
    expect(line("Claude Code")).toBe("Text · Sessions");
    expect(line("Suno")).toMatch(/^Audio/);
    expect(line("n8n")).toBe("Any model · Part of a product");
    expect(line("GitHub")).toBe(JOB_COPY.partOfProduct);
  });

  it("keeps every line short: two parts at most, each word from JOB_COPY", () => {
    for (const tool of TOOLS) {
      const each = jobLine(tool);
      expect(each.split(JOB_COPY.join).length, tool.id).toBeLessThanOrEqual(2);
      expect(each, tool.id).not.toMatch(/—/);
    }
  });

  it("lists words in British sentence case", () => {
    expect(JOB_COPY.list(["video"])).toBe("video");
    expect(JOB_COPY.list(["video", "image"])).toBe("video and image");
    expect(JOB_COPY.list(["text", "image", "video"])).toBe("text, image and video");
  });
});
