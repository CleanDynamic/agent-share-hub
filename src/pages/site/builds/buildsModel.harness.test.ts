// CS-13: the filter on `made_with` is called Harness, by its chip, its panel section and its column.

import { describe, expect, it } from "vitest";

import type { GalleryParams } from "@/lib/build/galleryParams";

import { HARNESS_LABEL, activeChips, panelSections } from "./buildsModel";

const base: GalleryParams = { lens: "all", madeFor: [], madeWith: [], query: null };

describe("Harness", () => {
  it("names the tool chip and the stack chip Harness, never Tools", () => {
    expect(HARNESS_LABEL).toBe("Harness");
    expect(activeChips({ ...base, tool: "claude-code" }).map((chip) => chip.name)).toEqual(["Harness"]);
    expect(activeChips({ ...base, facets: ["stack:claude-code"] }).map((chip) => chip.name)).toEqual(["Harness"]);
  });

  it("names the panel section Harness", () => {
    const names = panelSections({ facets: [], shapes: [], open: false, counts: {}, patterns: null, order: "count" }).map((section) => section.name);
    expect(names).toContain("Harness");
    expect(names).not.toContain("Tools and stack");
  });
});
