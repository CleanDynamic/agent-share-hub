import { describe, expect, it } from "vitest";

import { buildSteps } from "@/lib/build/graph";
import type { NodeTree } from "@/lib/build/types";

import { isAnswered, isResultKind, mainResultOf, markMain, resultKindOf, resultMarksOf, suggestResultKind, suggestedCounts, showsTheBuild } from "./results";
import { BUILT_VALUES } from "./taxonomy";

let counter = 0;
const node = (type: string, payload: Record<string, unknown> = {}): NodeTree => {
  counter += 1;
  return { id: `x${counter}`, build_id: "b1", type, title: null, payload, position: counter, parent_id: null, source_ref: null, is_gap: false, created_at: "2026-12-20T00:00:00Z", children: [] } as unknown as NodeTree;
};
const result = (extra: Record<string, unknown> = {}) => node("result", { summary: "It works", ...extra });
const prompt = (extra: Record<string, unknown> = {}) => node("prompt", { text: "Write it", ...extra });
const output = (from: NodeTree) => [{ kind: "output", node_id: from.id }];
const kind = (payload: Record<string, unknown>, media?: (id: string) => "image" | "video" | "audio" | "file") => suggestResultKind({ payload }, media)?.kind ?? null;

describe("resultMarksOf: two new fields, and the confirmed kind", () => {
  it("reads an old result as not answered, not main, no kind", () => {
    expect(resultMarksOf(result())).toEqual({ counts: null, main: false, built: null });
  });

  it("reads only true and false as an answer", () => {
    expect(resultMarksOf(result({ counts: true })).counts).toBe(true);
    expect(resultMarksOf(result({ counts: false })).counts).toBe(false);
    expect(resultMarksOf(result({ counts: "yes" })).counts).toBeNull();
    expect(resultMarksOf(result({ main: "true" })).main).toBe(false);
  });

  it("keeps a confirmed kind only when the What was built list can still offer it", () => {
    expect(resultMarksOf(result({ built: "mcp-server" })).built).toBe("mcp-server");
    expect(resultMarksOf(result({ built: "spreadsheet-or-data-model" })).built).toBeNull();
    expect(resultMarksOf(result({ built: "not-a-kind" })).built).toBeNull();
    for (const value of BUILT_VALUES) if (!value.legacy) expect(isResultKind(value.id), value.id).toBe(true);
  });

  it("is answered once any result says counts", () => {
    expect(isAnswered([result(), result()])).toBe(false);
    expect(isAnswered([result(), result({ counts: false })])).toBe(true);
  });
});

describe("only one main", () => {
  it("reads the first counted result marked main, never a second", () => {
    const a = result({ counts: true, main: true });
    const b = result({ counts: true, main: true });
    expect(mainResultOf([a, b])).toBe(a.id);
    expect(mainResultOf([result({ counts: false, main: true }), result()])).toBeNull();
    expect(mainResultOf([result(), result()])).toBeNull();
  });

  it("marking one main takes main off every other", () => {
    const a = result({ counts: true, main: true });
    const b = result({ counts: true });
    const c = result({ main: false });
    const patches = markMain([a, b, c], b.id);
    expect(patches).toEqual([
      { id: a.id, patch: { main: false } },
      { id: b.id, patch: { counts: true, main: true } },
      { id: c.id, patch: { main: false } },
    ]);
    const after = [a, b, c].map((n) => ({ ...n, payload: { ...(n.payload as object), ...(patches.find((p) => p.id === n.id)?.patch ?? {}) } }));
    expect(after.filter((n) => resultMarksOf(n).main)).toHaveLength(1);
    expect(mainResultOf(after)).toBe(b.id);
  });
});

describe("suggestResultKind: what the tile holds", () => {
  it("an .html file suggests Web app; a deployed page suggests Web app; a plain link suggests nothing", () => {
    expect(kind({ file_name: "iht-desk-calculator.html", media_id: "m1" })).toBe("web-app");
    expect(kind({ kind: "deployed", url: "https://crumb.example" })).toBe("web-app");
    expect(kind({ url: "https://crumb.example" })).toBeNull();
    expect(kind({ kind: "deployed", url: "https://github.com/a/b" })).toBeNull();
  });

  it("images, video and audio", () => {
    expect(kind({ media_id: "m1" })).toBe("image-set");
    expect(kind({ media_ids: ["m1", "m2"] }, () => "video")).toBe("video");
    expect(kind({ file_name: "theme.mp3", media_id: "m1" })).toBe("audio");
    expect(kind({ kind: "audio", media_id: "m1" })).toBe("audio");
    expect(kind({ file_name: "poster.png", media_id: "m1" })).toBe("image-set");
  });

  it("a .csv or a table suggests Spreadsheet, with Dataset beside it", () => {
    expect(suggestResultKind({ payload: { file_name: "estates.csv", media_id: "m1" } })).toEqual({ kind: "spreadsheet", alternatives: ["dataset"] });
    expect(kind({ kind: "table", file_name: "t.csv" })).toBe("spreadsheet");
  });

  it("a .ipynb suggests Notebook", () => {
    expect(kind({ file_name: "train.ipynb", media_id: "m1" })).toBe("notebook");
  });

  it("a trained model suggests Trained model, or Model adapter when its method is an adapter", () => {
    expect(kind({ kind: "trained-model", base_model: "llama", method: "Full fine-tune" })).toBe("fine-tuned-model");
    expect(kind({ kind: "trained-model", base_model: "llama", method: "QLoRA on 1,200 rows" })).toBe("model-adapter");
    expect(suggestResultKind({ payload: { kind: "trained-model", method: "LoRA" } })?.alternatives).toEqual(expect.arrayContaining(["quantised-model", "merged-model"]));
  });

  it("a workflow export suggests Automation workflow, or Media workflow for ComfyUI", () => {
    expect(kind({ file_name: "n8n-invoices.json", media_id: "m1" })).toBe("automation-workflow");
    expect(kind({ file_name: "zapier_export.json", media_id: "m1" })).toBe("automation-workflow");
    expect(kind({ file_name: "comfyui-portrait.json", media_id: "m1" })).toBe("media-workflow");
  });

  it("a remote MCP server with no repository suggests MCP server; so does a local one's config", () => {
    expect(kind({ kind: "deployed", url: "https://tax.example.com/mcp" })).toBe("mcp-server");
    expect(kind({ url: "https://mcp.example.com" })).toBe("mcp-server");
    expect(kind({ file_name: "mcp-server.ts", media_id: "m1" })).toBe("mcp-server");
    expect(kind({ file_name: ".mcp.json", media_id: "m1" })).toBe("mcp-server");
  });

  it("text and documents suggest Document or report; a metric suggests nothing", () => {
    expect(kind({ summary: "Printed summary" })).toBe("document-or-report");
    expect(kind({ file_name: "report.pdf", media_id: "m1" })).toBe("document-or-report");
    expect(kind({ kind: "metric", value: "0.91", label: "accuracy" })).toBeNull();
    expect(kind({ metric: "accuracy 0.9" })).toBeNull();
  });

  it("the builder's confirmed kind wins over what the tile suggests", () => {
    expect(resultKindOf({ payload: { media_id: "m1", built: "game" } })).toBe("game");
    expect(resultKindOf({ payload: { kind: "trained-model", method: "LoRA", built: "quantised-model" } })).toBe("quantised-model");
    expect(resultKindOf({ payload: { built: "multi-agent-system", summary: "Three agents that triage support" } })).toBe("multi-agent-system");
  });
});

describe("suggestedCounts", () => {
  it("suggests true for each session's last output and false for a picture that shows the build", () => {
    const p1 = prompt({ session: "s1" });
    const p2 = prompt({ session: "s1" });
    const early = result({ uses: output(p1) });
    const last = result({ uses: output(p2) });
    const shot = result({ media_id: "m9", caption: "Screenshot of the calculator", uses: output(p2) });
    const tree = [p1, p2, early, last, shot];
    const got = suggestedCounts(tree, buildSteps(tree));
    expect(got.get(last.id)).toBe(true);
    expect(got.get(shot.id)).toBe(false);
    expect(got.has(early.id)).toBe(false);
  });

  it("suggests nothing once a result is answered, or when there are no results", () => {
    const p = prompt();
    const r = result({ uses: output(p), counts: false });
    expect(suggestedCounts([p, r], buildSteps([p, r])).size).toBe(0);
    expect(suggestedCounts([p], buildSteps([p])).size).toBe(0);
  });

  it("reads a picture as showing the build from its name or caption, never a picture alone", () => {
    expect(showsTheBuild(result({ file_name: "Screenshot_2026-12-01.png", media_id: "m1" }))).toBe(true);
    expect(showsTheBuild(result({ media_id: "m1", caption: "Shows the waterfall" }))).toBe(true);
    expect(showsTheBuild(result({ media_id: "m1", caption: "The poster" }))).toBe(false);
    expect(showsTheBuild(result({ summary: "Screenshot of nothing" }))).toBe(false);
  });
});
