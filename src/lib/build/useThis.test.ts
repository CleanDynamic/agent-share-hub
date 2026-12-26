import { describe, expect, it } from "vitest";

import { matchNodes } from "./rebuild";
import { creditOf, creditLine } from "./credit";
import { choicesOf, creditPayload, isEdit, mergeText, pairSuggestion, resultOf, versionsOf } from "./useThis";
import type { NodeTree } from "@/lib/build";

const node = (id: string, title: string, text: string, extra: Record<string, unknown> = {}): NodeTree =>
  ({ id, build_id: "b", type: "prompt", title, payload: { text, ...extra }, children: [] }) as unknown as NodeTree;

const WAS = "Stack: Next.js with the App Router and Tailwind.";
const SUGGESTED = "Stack: Next.js with the App Router and Tailwind 4. Put the theme in app/globals.css with @theme.";
const comment = (nodeId: string | null = "n4") =>
  ({
    id: "c1",
    authorId: "kofi-id",
    author: { id: "kofi-id", username: "kofi", displayName: "Kofi", avatarUrl: null },
    nodeId,
    workKind: "suggestion" as const,
    snapshot: { type: "prompt", title: "Build the homepage", payload: { text: SUGGESTED }, was: { title: "Build the homepage", payload: { text: WAS } } },
  }) as never;

describe("pairing", () => {
  it("pairs by node id", () => {
    expect(pairSuggestion(comment(), [node("n3", "Plan", "x"), node("n4", "Build the homepage", WAS)])?.id).toBe("n4");
  });
  it("pairs a re-made step through matchNodes, by title", () => {
    expect(pairSuggestion(comment(), [node("n3", "Plan", "x"), node("n9", "Build the homepage", WAS)])?.id).toBe("n9");
  });
  it("pairs nothing when nothing matches", () => {
    expect(pairSuggestion(comment(), [node("n3", "Plan", "x")])).toBeNull();
    expect(pairSuggestion(comment(null), [node("n4", "Build the homepage", WAS)])).toBeNull();
  });
});

describe("two versions", () => {
  it("when the step has not changed since the suggestion", () => {
    const v = versionsOf(comment(), node("n4", "Build the homepage", WAS))!;
    expect(v.kind).toBe("two");
    expect(choicesOf(v)).toEqual(["use"]);
    expect(resultOf(v, "use")?.text).toBe(SUGGESTED);
    expect(v.marked.some((m) => m.mark === "added")).toBe(true);
  });
});

describe("a snapshot of the words alone (VW-02 Part 4)", () => {
  const thin = { ...(comment() as unknown as object), snapshot: { type: "prompt", payload: { text: SUGGESTED }, was: { payload: { text: WAS } } } } as never;

  it("is an unchanged step when only what it never kept differs, and Use this keeps the step's model and tool", () => {
    const v = versionsOf(thin, node("n4", "Build the homepage", WAS, { model: "Opus", tool: "Cursor" }))!;
    expect([v.kind, choicesOf(v)]).toEqual(["two", ["use"]]);
    expect(resultOf(v, "use")).toMatchObject({ text: SUGGESTED, model: "Opus", tool: "Cursor" });
  });
});

describe("the three-way choice", () => {
  const MINE = `${WAS} Use the bakery's logo in the header.`;
  const live = node("n4", "Build the homepage", MINE);

  it("shows three versions with the later edit kept apart", () => {
    const v = versionsOf(comment(), live)!;
    expect(v.kind).toBe("three");
    expect(v.was.payload.text).toBe(WAS);
    expect(v.now.payload.text).toBe(MINE);
    expect(v.suggestion.payload.text).toBe(SUGGESTED);
  });
  it("offers the combined choice when the edits touch different words, and merges both", () => {
    const v = versionsOf(comment(), live)!;
    expect(choicesOf(v)).toEqual(["both", "only", "mine"]);
    const merged = resultOf(v, "both")!.text!;
    expect(merged).toContain("Tailwind 4.");
    expect(merged).toContain("@theme.");
    expect(merged).toContain("logo in the header");
  });
  it("does not offer it when both edits change the same words", () => {
    const same = node("n4", "Build the homepage", "Stack: Next.js with the App Router and Svelte.");
    const v = versionsOf(comment(), same)!;
    expect(v.merged).toBeNull();
    expect(choicesOf(v)).toEqual(["only", "mine"]);
  });
  it("suggestion only takes the suggestion; keep mine writes nothing", () => {
    const v = versionsOf(comment(), live)!;
    expect(resultOf(v, "only")?.text).toBe(SUGGESTED);
    expect(resultOf(v, "mine")).toBeNull();
    expect(isEdit(v, "mine")).toBe(false);
    expect(isEdit(v, "only")).toBe(true);
  });
  it("mergeText refuses edits that touch the same place", () => {
    expect(mergeText("a b c", "a X c", "a Y c")).toBeNull();
    expect(mergeText("a b c", "a b c d", "z a b c")).toBe("z a b c d");
  });
});

describe("credit", () => {
  const payload = creditPayload(comment() as never, "2026-12-02T09:00:00Z");
  it("carries who, the comment and when, and reads back as the step's credit line", () => {
    expect(payload).toMatchObject({ kind: "suggested", by: "kofi", by_id: "kofi-id", comment_id: "c1", at: "2026-12-02T09:00:00Z" });
    const read = creditOf({ credit: payload }, null);
    expect(read?.commentId).toBe("c1");
    expect(creditLine(read)).toBe("Suggested by @kofi · used 2 Dec");
  });
  it("persists after the comment is deleted: it is read from the step's payload, never the comment", () => {
    const deletedComment = { ...(comment() as object), deletedAt: "2026-12-05T00:00:00Z", workKind: null, snapshot: null, usedAt: null };
    expect(deletedComment.snapshot).toBeNull();
    expect(creditLine(creditOf({ text: "x", credit: payload }, null))).toBe("Suggested by @kofi · used 2 Dec");
  });
});

describe("the title-or-text rule belongs to Use this, not to matchNodes", () => {
  const source = [node("s1", "Plan", "one"), node("s2", "Build the homepage", WAS)];
  const draft = [node("d1", "Plan", "one"), node("d2", "Make the landing page", "Something else entirely")];

  it("a rebuild still pairs a renamed step, by its place in the run", () => {
    const { pairs, addedNodes, removedNodes } = matchNodes(source, draft);
    expect(pairs.map((p) => [p.source.id, p.draft.id])).toContainEqual(["s2", "d2"]);
    expect(addedNodes).toHaveLength(0);
    expect(removedNodes).toHaveLength(0);
  });

  it("Use this does not take that guess for the same trees", () => {
    expect(pairSuggestion(comment("s2"), [node("d1", "Plan", "one"), node("d2", "Make the landing page", "Something else entirely")])).toBeNull();
  });
});
