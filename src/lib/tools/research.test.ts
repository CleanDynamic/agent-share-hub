// RT-09: the registry against the research. Every product row of products.csv is on the list with the jobs its sources give, each job
// with its source; every NEW model of models.csv is there, or is listed as not added; redirects resolve; former names match.
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { MODEL_VERSIONS, modelById, normaliseModel } from "@/lib/models/registry";

import { RUNTIME_GROUPS, TOOLS, TOOL_GROUPS, toolFor } from "./registry";
import { RESEARCHED_ENTRIES, RESEARCHED_JOBS } from "./research";

const RESEARCH = join(resolve(__dirname, "../../.."), "design/reference/routes/research");
const UNVERIFIED = readFileSync(join(RESEARCH, "still-unverified.md"), "utf8");

/** RFC 4180 rows as objects by the header. */
function csv(file: string): Record<string, string>[] {
  const rows = [...readFileSync(join(RESEARCH, file), "utf8").matchAll(/(?:^|\n)((?:"(?:[^"]|"")*"|[^"\n])+)/g)].map(([, line]) =>
    [...`${line},`.matchAll(/("(?:[^"]|"")*"|[^,]*),/g)].map(([, cell]) => (cell.startsWith('"') ? cell.slice(1, -1).replace(/""/g, '"') : cell).trim()),
  );
  return rows.slice(1).map((cells) => Object.fromEntries(rows[0].map((head, at) => [head, cells[at] ?? ""])));
}

const PRODUCTS = csv("products.csv");
const MODELS = csv("models.csv");

/** A row whose name is not its entry's, by name, or by name and surface where two rows share one. */
const ENTRY: Record<string, string> = {
  "Codex local clients": "codex",
  "Antigravity App": "antigravity",
  "Windsurf Cascade": "devin-desktop",
  "Together dedicated model inference": "together-dedicated",
  "ChatGPT desktop built-in browser": "chatgpt-desktop-browser",
  "ChatGPT browser extension": "chatgpt-chrome-extension",
  "Freepik / Magnific": "freepik",
  "Google AI Studio|Build": "google-ai-studio-build",
  "Devin Local / Devin CLI": "devin-local",
  "Base44|developer backend and agent surface": "base44-backend",
  "ElevenLabs|ElevenAgents": "elevenagents",
  ScaleDown: "scaledown-extract",
  "Shopify|Shop MCP and UCP storefront MCP": "shopify-shop-mcp",
  "Twilio Labs": "twilio-labs-mcp",
  "Grafana|OSS MCP server": "grafana-mcp",
};
const entryOf = (row: Record<string, string>) => toolFor(ENTRY[`${row.name}|${row.surface}`] ?? ENTRY[row.name] ?? row.name);

/** Rows a later row of the same product replaces: Windsurf Cascade is Devin Desktop's, and pass 1's Goose and Aider were read again in pass 2. */
const REPLACED = (row: Record<string, string>) => row.name === "Windsurf Cascade" || (row.pass_ === "1" && ["Goose", "Aider"].includes(row.name));

describe("RT-09 products", () => {
  it("reads the whole of both tables", () => {
    expect(PRODUCTS).toHaveLength(169);
    expect(MODELS).toHaveLength(281);
  });

  it("gives every row's product the jobs its sources give, and no job a U would give", () => {
    for (const row of PRODUCTS) {
      const tool = entryOf(row);
      expect(tool, `${row.name} (${row.surface})`).not.toBeNull();
      if (REPLACED(row)) continue;
      const jobs = row.jobs.split(";").filter((job) => /^[1-9]$/.test(job)).map(Number);
      expect(tool!.jobs.map((job) => job.job), `${row.name} (${row.surface})`).toEqual(expect.arrayContaining(jobs));
    }
  });

  it("every researched job has its source and the month it was read, from a page its row names", () => {
    const pages = new Set(PRODUCTS.flatMap((row) => row.source_links.split("|").map((link) => link.trim())));
    for (const [id, jobs] of [...Object.entries(RESEARCHED_JOBS), ...RESEARCHED_ENTRIES.map((entry) => [entry.id, entry.jobs] as const)]) {
      expect(jobs.length, id).toBeGreaterThan(0);
      for (const job of jobs) {
        if (typeof job === "number") throw new Error(`${id} has a job with no source`);
        expect(pages.has(job.source ?? ""), `${id} job ${job.job}: ${job.source}`).toBe(true);
        expect(job.checked, id).toBe("2026-12");
        expect(job.derived, id).toBeUndefined();
      }
    }
  });

  it("every id in the researched jobs is a tool, and every new product sits in one group", () => {
    for (const id of Object.keys(RESEARCHED_JOBS)) expect(TOOLS.some((tool) => tool.id === id), id).toBe(true);
    const groups = [...TOOL_GROUPS.map((group) => group.key), ...RUNTIME_GROUPS.map((group) => group.key), "services"];
    for (const entry of RESEARCHED_ENTRIES) {
      expect(groups.filter((group) => group === entry.group), entry.id).toHaveLength(1);
      expect(TOOLS.filter((tool) => tool.id === entry.id), entry.id).toHaveLength(1);
    }
  });

  it("tells server kinds apart: a docs-only server is never job 4", () => {
    for (const tool of TOOLS) for (const job of tool.jobs) if (job.server?.kind === "docs-only") expect(job.job, tool.id).toBe(5);
    const server = (id: string) => toolFor(id)!.jobs.find((job) => job.server)?.server?.kind;
    expect([server("twilio"), server("twilio-labs-mcp"), server("canva-dev-mcp"), server("canva")]).toEqual(["docs-only", "experimental", "docs-only", "official"]);
  });

  it("Codex, GitHub Copilot and Antigravity also take your own key", () => {
    for (const id of ["codex", "github-copilot", "antigravity"]) expect(toolFor(id)!.models, id).toMatchObject({ mode: "fixed", other: true });
  });

  it("an old name finds the surface that took its place", () => {
    expect(toolFor("Windsurf")?.id).toBe("devin-desktop");
    expect(toolFor("ChatGPT agent")?.name).toBe("ChatGPT cloud browser");
    expect(toolFor("Vertex AI")?.name).toBe("Gemini platform");
    expect(toolFor("Roo Code Cloud")?.status).toBe("retired");
    expect(toolFor("Roo Code")?.status).toBe("current");
  });
});

describe("RT-09 models", () => {
  it("has every new model, or says why not in still-unverified.md", () => {
    for (const row of MODELS.filter((each) => each.mark === "NEW")) {
      expect(normaliseModel(row.exact_name) !== null || UNVERIFIED.includes(row.exact_name), row.exact_name).toBe(true);
    }
  });

  it("every redirect resolves to a model still served", () => {
    const redirected = MODEL_VERSIONS.filter((version) => version.redirectsTo);
    expect(redirected.length).toBeGreaterThan(5);
    for (const version of redirected) {
      expect(modelById(version.redirectsTo!.id)?.status, version.id).toBe("current");
      expect(version.redirectsTo!.source, version.id).toMatch(/^https:\/\//);
    }
  });

  it("holds the fixes the research confirms", () => {
    expect(modelById("nano-banana-2")?.status).toBe("current");
    expect(modelById("nano-banana-2-preview")?.status).toBe("retired");
    expect(modelById("veo-3-1-preview")).toMatchObject({ status: "legacy", retiredOn: { host: "Gemini API", date: "2026-10-22" } });
    expect(normaliseModel("Kling O3")?.name).toBe("Kling VIDEO 3.0 Omni");
    expect(normaliseModel("Kling IMAGE 3.0 Omni")?.modality).toBe("image");
    expect([modelById("sora-2")?.retired, modelById("sonnet-4-5")?.retired, modelById("gpt-5-mini")?.retired]).toEqual(["2026-09-24", "2026-11-30", "2026-12-11"]);
    for (const name of ["Seedream 5.0 Lite", "Seedream 5.0 Pro", "Seedream 5.5", "FLUX.2 [max]", "FLUX.2 [pro]", "FLUX.2 [flex]", "FLUX.2 [klein] 4B", "FLUX.2 [klein] 9B", "Happyhorse 1.0", "Happyhorse 1.1", "HappyWan", "HappyWan Prime", "Midjourney V9", "Niji 8", "Suno v6.1", "Suno v6.1-wild", "FLUX 3", "Gemini 4 Carbon", "Gemini 4 Hydrogen", "Gemini 4 Neon", "Nano Banana 2.1", "Nano Banana 3"]) {
      expect(normaliseModel(name)?.status, name).toBe("current");
    }
    // The old names an old build was written with still read as they were.
    for (const name of ["Seedream 5", "Flux 2", "Happy Horse"]) expect(normaliseModel(name)?.name).toBe(name);
  });
});
