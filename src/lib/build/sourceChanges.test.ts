// CN-02 H22: a posted rebuild hears that its source changed a step after the rebuild, and remembers its answer.

import { describe, expect, it } from "vitest";

import { creditLine, creditOf } from "./credit";
import { methodOf } from "./forkRules";
import { changeSet } from "./rebuild";
import { answerPayload, sourceChangesOf, sourceVersionsOf, sourceWasOf } from "./sourceChanges";
import type { Build, BuildRecord, NodeTree } from "./types";

const FORKED = "2026-11-18T09:00:00Z";

function step(id: string, buildId: string, title: string, payload: Record<string, unknown>, position: number): NodeTree {
  return { id, build_id: buildId, parent_id: null, position, type: "prompt", title, note: null, payload, source_ref: null, event_id: null, is_gap: false, created_at: FORKED, children: [] } as unknown as NodeTree;
}

function record(id: string, tree: NodeTree[], over: Partial<Build> = {}): BuildRecord {
  return { build: { id, slug: id, title: id, outcome: null, created_at: FORKED, making: null, ...over } as unknown as Build, tree, tray: [], events: [], nodeTypes: [] } as unknown as BuildRecord;
}

const WAS = { text: "Build the homepage with Tailwind.", model: "Sonnet 5.5" };

/** The source now: Step 1 unchanged, Step 2 changed after the fork. */
function sourceNow() {
  return record("corner-cafe", [step("s1", "corner-cafe", "Plan the pages", { text: "List the pages." }, 0), step("s2", "corner-cafe", "Build the homepage", { text: "Build the homepage with Tailwind 4.", model: "Sonnet 5.5" }, 1)]);
}

/** The rebuild as forked: the same words, with what the fork keeps. */
function rebuild(second: Record<string, unknown> = WAS) {
  return record(
    "crumb",
    [step("r1", "crumb", "Plan the pages", { text: "List the pages." }, 0), step("r2", "crumb", "Build the homepage", { ...second, source_was: { title: "Build the homepage", payload: WAS } }, 1)],
    { parent_build_id: "corner-cafe" } as Partial<Build>,
  );
}

const stamps = (s2: string | null) => new Map<string, string | null>([["s1", "2026-11-01T09:00:00Z"], ["s2", s2]]);

describe("sourceChangesOf", () => {
  it("names a step the source changed after the rebuild, by its number in the rebuild", () => {
    const found = sourceChangesOf({ source: sourceNow(), rebuild: rebuild(), stamps: stamps("2026-12-01T09:00:00Z"), rebuiltAt: FORKED });
    expect(found).toEqual([{ nodeId: "r2", sourceNodeId: "s2", number: "2", version: "2026-12-01T09:00:00Z" }]);
  });

  it("says nothing of a step changed before the rebuild: the rebuild already had it, or changed it itself", () => {
    expect(sourceChangesOf({ source: sourceNow(), rebuild: rebuild(), stamps: stamps("2026-11-10T09:00:00Z"), rebuiltAt: FORKED })).toEqual([]);
  });

  it("says nothing until the version column is there, nor when the two read the same now", () => {
    expect(sourceChangesOf({ source: sourceNow(), rebuild: rebuild(), stamps: stamps(null), rebuiltAt: FORKED })).toEqual([]);
    const same = rebuild({ text: "Build the homepage with Tailwind 4.", model: "Sonnet 5.5" });
    expect(sourceChangesOf({ source: sourceNow(), rebuild: same, stamps: stamps("2026-12-01T09:00:00Z"), rebuiltAt: FORKED })).toEqual([]);
  });

  it("stays quiet after an answer, until the source changes the step again", () => {
    const answered = rebuild({ ...WAS, ...answerPayload("2026-12-01T09:00:00Z", null) });
    expect(sourceChangesOf({ source: sourceNow(), rebuild: answered, stamps: stamps("2026-12-01T09:00:00Z"), rebuiltAt: FORKED })).toEqual([]);
    expect(sourceChangesOf({ source: sourceNow(), rebuild: answered, stamps: stamps("2026-12-09T09:00:00Z"), rebuiltAt: FORKED }).map((change) => change.number)).toEqual(["2"]);
  });

  it("never reads its own bookkeeping as a change the rebuilder made", () => {
    const source = record("corner-cafe", [step("s2", "corner-cafe", "Build the homepage", WAS, 0)]);
    const copy = record("crumb", [step("r2", "crumb", "Build the homepage", { ...WAS, source_was: { title: "x", payload: WAS }, ...answerPayload("2026-12-01T09:00:00Z", { source: "Corner café", at: "2026-12-02T09:00:00Z" }) }, 0)]);
    expect(changeSet(source, copy).changed).toEqual([]);
    expect(methodOf({ text: "a", source_was: {}, source_seen: "x", updated_from: {} })).toEqual({ text: "a" });
  });
});

describe("the three versions", () => {
  const sourceStep = sourceNow().tree[1];

  it("shows as it was when you rebuilt, the source now and yours, merged when the two edits touch different words", () => {
    const yours = rebuild({ text: "Build the homepage with Tailwind. Use the logo.", model: "Sonnet 5.5" }).tree[1];
    const versions = sourceVersionsOf(sourceStep, yours);
    expect(versions?.kind).toBe("three");
    expect(versions?.was.payload.text).toBe(WAS.text);
    expect(versions?.suggestion.payload.text).toBe("Build the homepage with Tailwind 4.");
    expect(versions?.now.payload.text).toBe("Build the homepage with Tailwind. Use the logo.");
    expect(versions?.merged?.text).toBe("Build the homepage with Tailwind 4. Use the logo.");
  });

  it("shows two when your step is as you rebuilt it, and stands in for a rebuild from before the fork kept the words", () => {
    expect(sourceVersionsOf(sourceStep, rebuild().tree[1])?.kind).toBe("two");
    const old = step("r2", "crumb", "Build the homepage", WAS, 1);
    expect(sourceVersionsOf(sourceStep, old)?.kind).toBe("two");
  });

  it("the fork keeps a step's words, and nothing for a step with none", () => {
    expect(sourceWasOf({ type: "prompt", title: "Build", payload: { text: "Words", model: "Opus", params: "x" } })).toEqual({ title: "Build", payload: { text: "Words", model: "Opus" } });
    expect(sourceWasOf({ type: "code", title: "app.css", payload: { source: "body {}" } })).toBeNull();
  });
});

describe("Updated from <source>", () => {
  it("Take it adds the source to the step's credit, beside a credit it already had", () => {
    const taken = answerPayload("2026-12-01T09:00:00Z", { source: "Corner café", at: "2026-12-02T09:00:00Z" });
    expect(creditLine(creditOf(taken, null))).toBe("Updated from Corner café");
    expect(creditLine(creditOf({ ...taken, credit: { kind: "suggested", by: "kofi", at: "2026-12-02" } }, null))).toBe("Suggested by @kofi · used 2 Dec · Updated from Corner café");
  });

  it("Keep mine adds nothing to the credit", () => {
    expect(creditOf(answerPayload("2026-12-01T09:00:00Z", null), null)).toBeNull();
  });
});
