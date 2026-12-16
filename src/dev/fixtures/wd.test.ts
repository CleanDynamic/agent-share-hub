// WD-00 Part 1: the step window build holds what the WD prompts draw, in today's keys only.
import { describe, expect, it } from "vitest";

import { allParts } from "@/components/build/PartWindow";
import { cleanExtras } from "@/lib/build/tileExtras";
import "@/lib/build/sourceTiles";

import { datasetSampleShown, datasetStateOf } from "@/lib/build/sourceTiles";
import { WD_DATASET_LATER, WD_IDS, WD_PROMPT, WD_PROMPT_LONG, wdBuild, wdTree } from "./wd";

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;
const find = (id: string) => allParts(wdBuild().steps).find((step) => step.id === id);

describe("the WD fixture", () => {
  it("is one Claude Code session of nine steps, on 2 November 2026", () => {
    const { steps, groups, making } = wdBuild();
    expect(groups).toHaveLength(1);
    expect(groups[0].stepNumbers).toEqual(["1", "2", "3", "4", "5", "6", "7", "8", "9"]);
    expect(steps.map((step) => step.kind)).toEqual(["prompt", "prompt", "agent", "check", "prompt", "manual", "code", "decision", "tool"]);
    expect(Object.values(making.sessions_meta ?? {})[0]).toMatchObject({ tool: "claude-code", date: "2026-11-02" });
  });

  it("sends Step 1 with the dataset, the repository and the image, as 1.2, 1.3 and 1.4", () => {
    const step = find(WD_IDS.prompt);
    expect(step?.title).toBe("Plan the ticket router");
    expect(step?.sentWith?.map((tile) => [tile.number, tile.kind, tile.title])).toEqual([
      ["1.2", "dataset", "tickets.csv"],
      ["1.3", "repo", "owner/support-bot"],
      ["1.4", "file", "categories.png"],
    ]);
  });

  it("holds Step 1's words as the pictures draw them, in two lengths", () => {
    expect(words(WD_PROMPT)).toBe(35);
    // `LONG` in `source/proposed.py` is 149 words; `proposed/prompt-builder-grown.png` labels it "163 words".
    expect(words(WD_PROMPT_LONG)).toBe(149);
    expect(find(WD_IDS.prompt)?.text).toBe(WD_PROMPT);
    expect(allParts(wdBuild(wdTree({ long: true })).steps).find((step) => step.id === WD_IDS.prompt)?.text).toBe(WD_PROMPT_LONG);
  });

  it("makes routing-plan.md in Step 1, taken in by Steps 2 and 5", () => {
    const plan = wdTree().find((node) => node.id === WD_IDS.plan);
    expect((plan?.payload as Record<string, unknown>).made_by).toBe(WD_IDS.prompt);
    const takers = wdTree().filter((node) => ((node.payload as Record<string, unknown>).uses as { node_id: string }[] | undefined)?.some((use) => use.node_id === WD_IDS.plan));
    expect(takers.map((node) => find(node.id)?.number)).toEqual(["2", "5"]);
  });

  it("draws tickets.csv from a file, with its private sample and states", () => {
    const facts = find(WD_IDS.dataset)?.dataset;
    expect(facts).toMatchObject({ format: "CSV", recordCount: 240, columns: ["id", "subject", "body", "team"] });
    expect(facts?.sample).toHaveLength(3);
    for (const id of [WD_IDS.dataset, WD_IDS.dataset2]) {
      const { step: _step, session: _session, ...stored } = wdTree().flatMap((node) => [node, ...(node.children ?? [])]).find((node) => node.id === id)?.payload as Record<string, unknown>;
      expect(() => cleanExtras("dataset", stored)).not.toThrow();
    }
    expect(Object.keys(WD_DATASET_LATER)).toEqual(["version", "preparation", "access", "role"]);
    expect(facts).toMatchObject({ sourceKind: "file", fileName: "tickets.csv", use: "examples", version: "Export of 1 Nov 2026 · 240 of 1,212", preparation: "Removed names and emails", access: "not_shared", samplePublic: false });
    expect(datasetSampleShown(facts!)).toBe(false);
    expect(datasetStateOf(facts!, "terms")).toBe("not_shared");
    expect(datasetStateOf(facts!, "gaps")).toBe("not_recorded");
    expect(datasetStateOf(facts!, "chunking")).toBe("not_applicable");
  });

  it("has a second dataset with a link for its source and a licence, used for retrieval", () => {
    const step = find(WD_IDS.dataset2);
    expect(step?.number).toBe("5.2");
    expect(step?.dataset).toMatchObject({ use: "retrieval", source: "https://example.com/help/export.json", licence: "CC BY 4.0" });
    expect(step?.dataset).toMatchObject({ sourceKind: "link", access: "public", terms: "CC BY 4.0", chunkStrategy: "By heading" });
  });
});
