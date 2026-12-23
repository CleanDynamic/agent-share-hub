// SV-15, CN-09 H12: the Library's changes are edits, removals and lost access to saved pieces, never a rebuild.

import { describe, expect, it } from "vitest";

import type { ActivityEvent } from "@/lib/feed/activity";
import { diffLines } from "@/lib/library/sourceVersions";

import { CHANGES_COPY, changesFigure, libraryChanges, linesChanged, savedOn } from "./libraryModel";

const now = Date.parse("2026-10-28T12:00:00.000Z");
const base = { buildId: "b1", buildSlug: "s", buildTitle: "Account research brief", at: "2026-10-28T07:00:00.000Z", role: "saver" as const };
const item = (id: string, title: string) => ({ id, kind: "step" as const, ref: `n-${id}`, snapshot: { title } });

const rebuilt = { ...base, id: "rebuild:1", kind: "rebuild", rebuilder: { id: "u2", handle: "kit", name: "Kit" } } as ActivityEvent;
const edited: ActivityEvent = { ...base, id: "edited:1", kind: "edited", item: item("1", "Summary on one prompt") };
const removed: ActivityEvent = { ...base, id: "removed:2", kind: "removed", item: item("2", "Tone checker agent") };

describe("libraryChanges", () => {
  it("draws edits and removals, and leaves a rebuild out", () => {
    expect(libraryChanges([rebuilt], now)).toEqual([]);
    expect(libraryChanges([rebuilt, edited, removed], now, new Map([["1", 1]]))).toEqual([
      { id: "edited:1", tag: "EDITED", item: "Summary on one prompt", detail: "1 line changed", age: "5h" },
      { id: "removed:2", tag: "REMOVED", item: "Tone checker agent", detail: "your saved copy is kept", age: "" },
    ]);
  });

  it("says nothing about the lines until they are known", () => {
    expect(libraryChanges([edited], now)[0].detail).toBe("");
  });

  it("counts each kind that is there", () => {
    expect(changesFigure(libraryChanges([edited, removed], now))).toEqual({ figure: "2 changes", parts: [{ text: "Last 14 days" }, { text: "1 edited" }, { text: "1 removed" }] });
    expect(changesFigure(libraryChanges([edited], now)).parts).toEqual([{ text: "Last 14 days" }, { text: "1 edited" }]);
  });
});

describe("the compare's line", () => {
  it("counts a reworded line once and names the day it was saved", () => {
    const n = linesChanged(diffLines(["a", "Keep it under 200 words."], ["a", "Keep each section under 40 words."]));
    expect(n).toBe(1);
    expect(CHANGES_COPY.sinceSaved(n, savedOn("2026-10-12T09:00:00Z", now))).toBe("1 line changed since you saved it on 12 Oct");
    expect(savedOn("2025-10-12T09:00:00Z", now)).toBe("12 Oct 2025");
  });
});
