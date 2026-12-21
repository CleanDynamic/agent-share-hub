// CN-03 H26: one step across the rebuilds that changed it. A rebuild that left the step alone says nothing of it; the ones that changed
// it are the step's, by the source's node id, oldest first, each with the few words its change is said in.

import { describe, expect, it } from "vitest";

import { REBUILD_COLUMNS, STEP_REBUILDS_COPY, changeWords, stepRebuildsOf, type RebuildOfBuild } from "./stepRebuilds";
import type { Build, BuildRecord, NodeTree, NodeType } from "./types";

const NODE_TYPES = [
  {
    key: "prompt",
    label: "Prompt",
    category: "instruction",
    schema: {
      fields: [
        { key: "text", label: "Prompt text", type: "text", required: true },
        { key: "model", label: "Model", type: "string" },
      ],
    },
  },
] as unknown as NodeType[];

const node = (id: string, buildId: string, position: number, payload: Record<string, unknown>): NodeTree =>
  ({ id, build_id: buildId, parent_id: null, position, type: "prompt", title: null, note: null, payload, source_ref: null, event_id: null, is_gap: false, created_at: "2026-08-01T09:00:00Z", children: [] }) as unknown as NodeTree;

const source: BuildRecord = {
  build: { id: "b-source", slug: "bakery-homepage", title: "Bakery homepage", making: null, outcome: null, hero_node_id: null, cover_media_id: null } as unknown as Build,
  tree: [node("n1", "b-source", 0, { text: "Write the hero copy", model: "claude-sonnet-4" }), node("n2", "b-source", 1, { text: "Add the menu" })],
  tray: [],
  events: [],
  nodeTypes: NODE_TYPES,
};

const rebuild = (id: string, at: string, payloads: Record<string, unknown>[], extra: Partial<RebuildOfBuild> = {}): RebuildOfBuild => ({
  id,
  slug: `bakery-${id}`,
  title: "Bakery homepage",
  handle: id,
  at,
  note: null,
  making: null,
  tree: payloads.map((payload, position) => node(`${id}:n${position + 1}`, id, position, payload)),
  ...extra,
});

describe("stepRebuildsOf", () => {
  it("gives each changed step its rebuilds, oldest first, and says nothing of a step left alone", () => {
    const later = rebuild("lee", "2026-12-05T10:00:00Z", [{ text: "Write the hero copy, warmer", model: "claude-sonnet-4" }, { text: "Add the menu" }], { note: "Warmer hero words." });
    const earlier = rebuild("rhys", "2026-12-02T10:00:00Z", [{ text: "Write the hero copy", model: "claude-opus-4" }, { text: "Add the menu" }]);
    const out = stepRebuildsOf(source, [later, earlier]);
    expect([...out.keys()]).toEqual(["n1"]);
    const rows = out.get("n1") ?? [];
    expect(rows.map((row) => row.handle)).toEqual(["rhys", "lee"]);
    expect(rows[0].nodeId).toBe("rhys:n1");
    expect(rows[1].change).toBe("Warmer hero words");
    expect(rows[1].marked.some((word) => word.mark === "added")).toBe(true);
  });

  it("skips a rebuild whose tree could not be read", () => {
    expect(stepRebuildsOf(source, [rebuild("ana", "2026-12-04T10:00:00Z", [])]).size).toBe(0);
  });
});

describe("changeWords", () => {
  it("names the model when only the model changed", () => {
    expect(changeWords({ fields: [{ key: "model", label: "Model", before: "claude-sonnet-5", after: "claude-opus-5-5" }] } as never, "A note")).toBe("Opus 5.5");
  });

  it("takes the note's first words, else the fields' names", () => {
    const fields = [{ key: "text", label: "Prompt text", before: "a", after: "b" }];
    expect(changeWords({ fields } as never, "Made it shorter.")).toBe("Made it shorter");
    expect(changeWords({ fields } as never, null)).toBe("Prompt text");
  });
});

describe("STEP_REBUILDS_COPY", () => {
  it("says the counts, the column head and the line in its own words", () => {
    expect(STEP_REBUILDS_COPY.rebuilds(1)).toBe("1 rebuild");
    expect(STEP_REBUILDS_COPY.rebuilds(3)).toBe("3 rebuilds");
    expect(STEP_REBUILDS_COPY.column("rhys", "2026-12-02T10:00:00Z")).toMatch(/^@rhys · 2 Dec/);
    expect(STEP_REBUILDS_COPY.more(2)).toBe("2 more");
    expect(STEP_REBUILDS_COPY.line("ana", "Opus 5.5")).toBe("@ana · Opus 5.5");
    expect(REBUILD_COLUMNS).toBe(3);
  });
});
