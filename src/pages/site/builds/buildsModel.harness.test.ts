// CL-08: the filter on the tools is called Tools, by its chips and its section; Harness and "Tools and stack" are gone from both.

import { describe, expect, it } from "vitest";

import type { GalleryParams } from "@/lib/build/galleryParams";

import { activeChips, activeCount, panelSections, toggledKeys, withRole, withoutChip } from "./buildsModel";

const base: GalleryParams = { lens: "all", madeFor: [], madeWith: [], query: null };
const TWO = ["stack:ai-applications.claude-code", "stack:data-storage.supabase"];

describe("Tools", () => {
  it("names the tool chip, the stack chip and the section Tools", () => {
    expect(activeChips({ ...base, tool: "claude-code" }).map((chip) => chip.name)).toEqual(["Tools"]);
    expect(activeChips({ ...base, facets: TWO })).toMatchObject([{ name: "Tools", value: "Claude Code" }, { name: "Tools", value: "Supabase" }]);
    const names = panelSections({ facets: [], shapes: [], open: false, counts: {}, patterns: null }).map((section) => section.name);
    expect(names).toContain("Tools");
    expect(names).not.toContain("Harness");
  });

  it('"All selected" is a chip of its own once two tools are on, and is not counted as a filter', () => {
    const all = { ...base, facets: TWO, toolsAll: true as const };
    expect(activeChips(all).at(-1)).toMatchObject({ name: "Tools", value: "All selected" });
    expect(activeCount(all)).toBe(2);
    expect(withoutChip(all, "toolsAll").toolsAll).toBeUndefined();
    expect(activeChips({ ...all, facets: TWO.slice(0, 1) })).toHaveLength(1);
  });

  it("holds one role, and a pair is set and taken off together", () => {
    const one = withRole({ ...base, facets: TWO }, "tool-role:database");
    expect(withRole(one, "tool-role:authentication").facets).toEqual([...TWO, "tool-role:authentication"]);
    expect(withRole(one, null).facets).toEqual(TWO);
    const pair = [TWO[1], "tool-role:authentication"];
    const set = toggledKeys(one, pair);
    expect(set.facets).toEqual([...TWO, "tool-role:authentication"]);
    expect(toggledKeys(set, pair).facets).toEqual([TWO[0]]);
  });
});
