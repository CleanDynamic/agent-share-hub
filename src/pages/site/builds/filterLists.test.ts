// CL-08: the filters of "About the build" and what "Find a filter" finds, from the register and its bridges.

import { describe, expect, it } from "vitest";

import { BRIDGES } from "@/lib/classify/bridges";
import { isFacetKey } from "@/lib/classify/facets";
import { isList, valueOf } from "@/lib/classify/taxonomy";

import { MORE_LISTS, REBUILD_KEYS, aboutSections, filterLabelOf, filterNameOf, findFilters } from "./filterLists";

const section = (id: string, counts: Record<string, number> = {}, chosen: string[] = []) => aboutSections(counts, chosen, false).find((one) => one.id === id);
const legacy = (key: string) => {
  const at = key.indexOf(":");
  const list = key.slice(0, at);
  return isList(list) && valueOf(list, key.slice(at + 1))?.legacy === true;
};

describe("the sections", () => {
  it("Result is the four most used; Subject and Tools are three, then the chosen", () => {
    const counts = { "built:web-app": 5, "built:api": 1, "built:automation-workflow": 4, "built:document-or-report": 3, "built:configured-assistant": 2, "field:law": 9, "field:software": 8, "field:data": 7, "field:finance": 1 };
    expect(section("built", counts)!.options.map((option) => option.count)).toEqual([5, 4, 3, 2]);
    expect(section("field", counts, ["field:finance"])!.options.map((option) => option.key)).toEqual(["field:law", "field:software", "field:data", "field:finance"]);
    expect(section("stack")!.options).toEqual([]);
  });

  it("Subject's search holds the first two levels only", () => {
    const all = section("field")!.all!;
    expect(all.by).toBe("search");
    expect(all.options.every((option) => valueOf("field", option.key.slice(6))!.depth <= 1)).toBe(true);
  });

  it("To rebuild is the three answers a builder gives", () => {
    expect(section("rebuild")!.options.map((option) => option.key)).toEqual([...REBUILD_KEYS]);
    expect(REBUILD_KEYS.every(isFacetKey)).toBe(true);
  });

  it("a list behind More shows once a build has a value or one is on, with 0", () => {
    expect(section("stage")).toBeUndefined();
    expect(section("stage", { "stage:prototype": 2 })).toMatchObject({ place: "more", options: [{ count: 2 }] });
    expect(section("stage", {}, ["stage:prototype"])!.options).toMatchObject([{ count: 0, checked: true }]);
    expect(section("compute", {}, ["compute:local-gpu"])?.place ?? "ml").toBe("ml");
  });

  it("training techniques are under For ML builds, and only there", () => {
    const counts = { "technique:lora-training": 2, "technique:mcp": 3 };
    expect(section("training", counts)).toMatchObject({ place: "ml", options: [{ key: "technique:lora-training" }] });
    expect(section("technique", counts)!.options.map((option) => option.key)).toEqual(["technique:mcp"]);
  });

  it("a filter of an older list in a link can be seen and taken off, and is not offered otherwise", () => {
    const key = "autonomy:fully-autonomous";
    expect(section("autonomy", { [key]: 4 })).toBeUndefined();
    expect(section("autonomy", { [key]: 4 }, [key])).toMatchObject({ place: "more", options: [{ key, checked: true }] });
  });

  it("legacy values never appear, whatever the counts say", () => {
    const counts = new Proxy({} as Record<string, number>, { get: () => 3 });
    for (const one of aboutSections(counts, [], false)) for (const option of [...one.options, ...(one.all?.options ?? [])]) expect(legacy(option.key), option.key).toBe(false);
  });

  it("names every list the prompt names", () => {
    expect(MORE_LISTS.map((more) => more.name)).toEqual(["Task", "Use context", "Inputs and outputs", "Techniques", "How it was built", "Where it ran", "App pattern", "Stage", "Information", "Sensitive use", "Content notices", "Reuse terms", "Organisation type", "Lifecycle", "Training", "Compute", "Weights access", "Model backbone", "Generative process", "Sequence structure", "Parameter organisation", "Based on"]);
    expect(filterNameOf("payment:no-paid-service-required")).toBe("To rebuild");
    expect(filterNameOf("tool-role:authentication")).toBe("Used for");
    expect(filterLabelOf("action:sends-nothing")).toBe("Sends nothing");
  });
});

describe("Find a filter", () => {
  const counts = { "technique:lora-training": 2 };
  const found = (words: string, chosen: string[] = []) => findFilters(words, aboutSections(counts, chosen, false), counts, chosen);
  const keys = (words: string) => found(words).blocks.flatMap((block) => block.rows.flatMap((row) => row.keys));

  it("a disambiguation shows its choices first, and nothing is on until one is pressed", () => {
    const [first] = found("LoRA").blocks;
    expect(first.rows.map((row) => row.label)).toEqual(["Training an adapter", "Applying an adapter", "The adapter file"]);
    expect(first.rows.every((row) => !row.checked && row.keys.length === 1)).toBe(true);
  });

  it("a composite is one row that sets both, on only when both are", () => {
    const pair = ["stack:data-storage.supabase", "tool-role:authentication"];
    expect(found("Supabase auth").blocks[0].rows).toMatchObject([{ label: "Supabase · Authentication", keys: pair, checked: false }]);
    expect(found("Supabase auth", pair.slice(0, 1)).blocks[0].rows[0].checked).toBe(false);
    expect(found("Supabase auth", pair).blocks[0].rows[0].checked).toBe(true);
  });

  it("every bridge answers with what the register says, never with what it forbids", () => {
    for (const bridge of BRIDGES) {
      const { blocks } = found(bridge.query);
      const rows = blocks.flatMap((block) => block.rows);
      expect(rows.length, bridge.query).toBe((bridge.kind === "disambiguation" ? bridge.choices.length : bridge.sets.length > 0 ? 1 : 0) + bridge.related.length);
      expect(rows.flatMap((row) => row.keys).every(isFacetKey), bridge.query).toBe(true);
      if (bridge.related.length > 0) expect(blocks.at(-1)?.name).toBe("Related");
    }
  });

  it("finds a specialist value whose list is not even shown under More", () => {
    expect(section("field")!.all!.options.some((option) => option.key.endsWith(".algorithmic-trading"))).toBe(false);
    expect(keys("algorithmic trading")).toContain("field:finance.trading-and-investing.algorithmic-trading");
  });

  it("finds a value by a search term, and never a legacy one", () => {
    expect(keys("postgres")).toContain("stack:data-storage.postgresql");
    for (const words of ["a", "e", "chat", "agent", "code", "image"]) expect(keys(words).some(legacy), words).toBe(false);
  });

  it("nothing typed and nothing found are both empty", () => {
    expect(found("  ")).toEqual({ sections: [], blocks: [] });
    expect(found("zzzz")).toEqual({ sections: [], blocks: [] });
  });
});
