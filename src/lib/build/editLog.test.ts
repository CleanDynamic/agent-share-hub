// CN-02 H24: the edit log is serialiseChangeSet's lines, dated by each step's last write, newest first. Off until Decision 6.

import { describe, expect, it } from "vitest";

import { EDIT_LOG_ENABLED, editLogOf } from "./editLog";
import type { Build, BuildRecord, NodeTree } from "./types";

const AT = "2026-11-18T09:00:00Z";

function step(id: string, buildId: string, title: string, text: string, position: number): NodeTree {
  return { id, build_id: buildId, parent_id: null, position, type: "prompt", title, note: null, payload: { text }, source_ref: null, event_id: null, is_gap: false, created_at: AT, children: [] } as unknown as NodeTree;
}

function record(id: string, tree: NodeTree[], over: Partial<Build> = {}): BuildRecord {
  return { build: { id, slug: id, title: id, outcome: null, created_at: AT, making: null, ...over } as unknown as Build, tree, tray: [], events: [], nodeTypes: [] } as unknown as BuildRecord;
}

describe("editLogOf", () => {
  it("is off", () => expect(EDIT_LOG_ENABLED).toBe(false));

  it("dates each changed step by its last write, newest first, and the rest by the build", () => {
    const source = record("cafe", [step("s1", "cafe", "Plan", "List the pages.", 0), step("s2", "cafe", "Build", "Build it.", 1)]);
    const rebuild = record("crumb", [step("r1", "crumb", "Plan", "List four pages.", 0), step("r2", "crumb", "Build", "Build it in Astro.", 1)], { parent_build_id: "cafe" } as Partial<Build>);
    const log = editLogOf(source, rebuild, new Map([["r1", "2026-11-20T09:00:00Z"], ["r2", "2026-12-02T09:00:00Z"]]));
    expect(log.map((line) => [line.key, line.at])).toEqual([
      ["changed:r2", "2026-12-02T09:00:00Z"],
      ["changed:r1", "2026-11-20T09:00:00Z"],
      /* The title differs too: no step dates it, so the build's own date does. */
      ["header:title", AT],
    ]);
    expect(log.every((line) => line.text.length > 0)).toBe(true);
  });
});
