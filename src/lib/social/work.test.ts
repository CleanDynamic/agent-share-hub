import { describe, expect, it } from "vitest";

import { changedSince, countsLine, countsOf, markChanges, outputPrefix, placeLabel, readSnapshot, workProblem, SNAPSHOT_MAX_BYTES, type PieceSnapshot } from "./work";

const snap = (text: string): PieceSnapshot => ({ type: "prompt", title: "Homepage", payload: { text, model: "m", tool: null } });
const me = "u1";

describe("workProblem (agrees with supabase/tests/cs07-comment-work.sql)", () => {
  it("passes plain words and a quote of a piece", () => {
    expect(workProblem({}, me)).toBeNull();
    expect(workProblem({ workKind: "quote", nodeId: "n1", snapshot: { a: 1 } }, me)).toBeNull();
  });
  it("refuses a quote of nothing", () => {
    expect(workProblem({ workKind: "quote", snapshot: { a: 1 } }, me)).toBe("quote_needs_piece");
  });
  it("needs a snapshot and exactly one piece for a suggestion", () => {
    expect(workProblem({ workKind: "suggestion", nodeId: "n1" }, me)).toBe("suggestion_needs_snapshot");
    expect(workProblem({ workKind: "suggestion", nodeId: "n1", sessionKey: "s", snapshot: { a: 1 } }, me)).toBe("suggestion_one_piece");
    expect(workProblem({ workKind: "suggestion", sessionKey: "s", snapshot: { a: 1 } }, me)).toBeNull();
  });
  it("needs media under the author's folder for an output", () => {
    expect(workProblem({ workKind: "output" }, me)).toBe("output_needs_media");
    expect(workProblem({ workKind: "output", mediaPath: "entries/other/x.png", mediaKind: "image" }, me)).toBe("output_media_not_yours");
    expect(workProblem({ workKind: "output", mediaPath: `${outputPrefix(me)}x.png`, mediaKind: "image" }, me)).toBeNull();
  });
  it("caps the snapshot and keeps used_at to the builder", () => {
    expect(workProblem({ workKind: "quote", nodeId: "n", snapshot: { big: "x".repeat(SNAPSHOT_MAX_BYTES) } }, me)).toBe("snapshot_too_large");
    expect(workProblem({ usedAt: "2026-01-01" }, me)).toBe("used_is_builders");
  });
});

describe("changedSince", () => {
  it("is same, changed or gone", () => {
    expect(changedSince(snap("a"), snap("a"))).toBe("same");
    expect(changedSince(snap("a"), snap("b"))).toBe("changed");
    expect(changedSince(snap("a"), null)).toBe("gone");
  });
  it("compares a suggestion with the piece it was made from", () => {
    const suggestion: PieceSnapshot = { ...snap("edited"), was: { title: "Homepage", payload: { text: "a", model: "m", tool: null } } };
    expect(changedSince(suggestion, snap("a"))).toBe("same");
    expect(changedSince(suggestion, snap("c"))).toBe("changed");
  });
});

describe("readSnapshot and labels", () => {
  it("reads only what is a snapshot", () => {
    expect(readSnapshot(null)).toBeNull();
    expect(readSnapshot([])).toBeNull();
    expect(readSnapshot({ title: "T", payload: { text: "x", junk: 1 } })?.payload).toEqual({ text: "x" });
  });
  it("labels a place", () => {
    expect(placeLabel("Step 4")).toBe("on Step 4");
    expect(placeLabel("Part 1 · Design")).toBe("on Part 1 · Design");
  });
});

describe("markChanges", () => {
  it("marks removed and added words and keeps the rest", () => {
    const out = markChanges("make it red", "make it blue now");
    expect(out.filter((w) => w.mark === "removed").map((w) => w.text.trim())).toContain("red");
    expect(out.filter((w) => w.mark === "added").map((w) => w.text).join(" ")).toContain("blue now");
    expect(out.map((w) => w.text).join("").replace(/\s+/g, " ")).toContain("make it");
  });
});

describe("counts", () => {
  const rows = [
    { nodeId: "a", sessionKey: null, partKey: null, workKind: null, deletedAt: null },
    { nodeId: "a", sessionKey: null, partKey: null, workKind: "quote" as const, deletedAt: null },
    { nodeId: "a", sessionKey: null, partKey: null, workKind: "suggestion" as const, deletedAt: null },
    { nodeId: "a", sessionKey: null, partKey: null, workKind: null, deletedAt: "2026-01-01" },
    { nodeId: null, sessionKey: "s1", partKey: null, workKind: null, deletedAt: null },
  ];
  it("counts comments and suggestions, never a deleted comment", () => {
    const counts = countsOf(rows);
    expect(counts.node.a).toEqual({ comments: 2, suggestions: 1 });
    expect(countsLine(counts.node.a)).toBe("2 comments · 1 suggestion");
    expect(countsLine(counts.session.s1)).toBe("1 comment");
    expect(countsLine(undefined)).toBeNull();
  });
});
