// VW-02: the suggestion viewer's items, their two versions and marks, and the choices the bar can offer.
import { describe, expect, it } from "vitest";

import { nestNodes } from "@/lib/build/nodes";
import type { BuildComment } from "@/lib/social/types";
import type { MarkedWord } from "@/lib/social/work";

import { choiceOf, openChoices, suggestionItemsOf, suggestionOn } from "./suggestionViewer";
import type { NodeTree } from "./types";
import { carriedChoice, carryChoice, resultOf } from "./useThis";

const node = (id: string, text: string, payload: Record<string, unknown> = {}) => ({ id, build_id: "b", parent_id: null, position: 0, type: "prompt", title: `Title ${id}`, note: null, payload: { text, ...payload } });
const tree = nestNodes([node("s1", "Write ten rows and stop."), node("s2", "Draw a line."), node("s3", "Mine now.")] as never) as NodeTree[];
const was = (id: string, text: string, model?: string) => ({ title: `Title ${id}`, payload: { text, ...(model ? { model } : null) } });
const row = (id: string, at: string, over: Partial<BuildComment> = {}) =>
  ({ id, buildId: "b", nodeId: null, parentId: null, authorId: "tom", author: null, body: "", isHidden: false, createdAt: at, editedAt: null, workKind: null, snapshot: null, usedAt: null, deletedAt: null, ...over }) as BuildComment;
const suggest = (id: string, at: string, nodeId: string, before: string, after: string, over: Partial<BuildComment> = {}) =>
  row(id, at, { nodeId, workKind: "suggestion", snapshot: { type: "prompt", title: `Title ${nodeId}`, payload: { text: after }, was: was(nodeId, before) }, ...over });

const rows = [
  suggest("c2", "2026-12-06T10:00:00Z", "s2", "Draw a line.", "Draw a line with two marks."),
  row("r1", "2026-12-05T12:00:00Z", { parentId: "c1", body: "Second" }),
  row("r0", "2026-12-05T11:00:00Z", { parentId: "c1", body: "First" }),
  row("r2", "2026-12-05T13:00:00Z", { parentId: "c1", deletedAt: "2026-12-05T14:00:00Z" }),
  suggest("c1", "2026-12-05T10:00:00Z", "s1", "Write five rows and stop.", "Write five rows and stop. Then check."),
  row("q", "2026-12-04T10:00:00Z", { nodeId: "s1", workKind: "quote", snapshot: { type: "prompt", title: "", payload: {} } }),
  suggest("gone", "2026-12-03T10:00:00Z", "s1", "a", "b", { deletedAt: "2026-12-04T10:00:00Z" }),
];
const items = suggestionItemsOf(rows, tree);
const [first, second] = items;
const of = (words: readonly MarkedWord[], mark: MarkedWord["mark"]) => words.filter((word) => word.mark === mark).map((word) => word.text.trim()).filter(Boolean);

describe("the items", () => {
  it("are the build's suggestions in time order, each with its replies in time order", () => {
    expect(items.map((item) => item.id)).toEqual(["c1", "c2"]);
    expect(first.replies.map((reply) => reply.body)).toEqual(["First", "Second"]);
    expect(second.replies).toEqual([]);
  });

  it("a step's count opens its first suggestion still open, else its first", () => {
    const more = [...rows, suggest("c3", "2026-12-07T10:00:00Z", "s1", "a", "b")];
    expect(suggestionOn(more, ["s1"])).toBe("c1");
    expect(suggestionOn(more.map((one) => (one.id === "c1" ? { ...one, usedAt: "2026-12-08T10:00:00Z" } : one)), ["s1"])).toBe("c3");
    expect(suggestionOn(rows.map((one) => ({ ...one, usedAt: "2026-12-08T10:00:00Z" })), ["s1"])).toBe("c1");
    expect(suggestionOn(rows, ["s3"])).toBeNull();
  });
});

describe("the two versions", () => {
  it("each is marked against the step as it was when it was suggested", () => {
    expect(of(first.suggested.words, "added")).toEqual(["Then check."]);
    expect([of(first.current!.words, "removed"), of(first.current!.words, "added")]).toEqual([["five"], ["ten"]]);
    expect(first.current!.words.map((word) => word.mark)).toEqual(["same", "removed", "added", "same"]);
    expect(first.suggested.type).toBe("prompt");
  });

  it("a step that has not changed has no marks on Current", () => {
    expect(second.versions?.kind).toBe("two");
    expect(second.current!.words).toEqual([{ text: "Draw a line.", mark: "same" }]);
  });

  it("shows the model and the tool only when a version has another", () => {
    expect([first.suggested.facts, first.current!.facts]).toEqual([null, null]);
    const [item] = suggestionItemsOf([suggest("m", "2026-12-05T10:00:00Z", "s2", "", "", { snapshot: { type: "prompt", title: "Title s2", payload: { text: "Draw a line.", tool: "Cursor" }, was: was("s2", "Draw a line.") } })], tree);
    expect(item.suggested.facts).toEqual([{ text: "Cursor", mark: "added" }]);
    expect(item.current!.facts).toEqual([]);
  });

  it("a step no longer in the build keeps the suggestion, and has no Current and nothing to choose", () => {
    const [item] = suggestionItemsOf([suggest("x", "2026-12-05T10:00:00Z", "nowhere", "Old words here.", "New words here.")], tree);
    expect([item.step, item.current, openChoices(item)]).toEqual([null, null, []]);
    expect(of(item.suggested.words, "added")).toEqual(["New"]);
  });
});

describe("what the builder can choose", () => {
  it("is choicesOf's: the merge only when the two edits touch different words", () => {
    expect(openChoices(first)).toEqual(["both", "only", "mine"]);
    expect(openChoices(second)).toEqual(["use"]);
    const [clash] = suggestionItemsOf([suggest("k", "2026-12-05T10:00:00Z", "s1", "Write five rows and stop.", "Write six rows and stop.")], tree);
    expect(openChoices(clash)).toEqual(["only", "mine"]);
  });

  it("is nothing once it is used or hidden", () => {
    expect(openChoices({ ...first, comment: { ...first.comment, usedAt: "2026-12-08T10:00:00Z" } })).toEqual([]);
    expect(openChoices({ ...first, comment: { ...first.comment, isHidden: true } })).toEqual([]);
  });

  it("Keep my later edit on is both, off is only, and an unchanged step is use", () => {
    expect([choiceOf(["both", "only", "mine"], true), choiceOf(["both", "only", "mine"], false)]).toEqual(["both", "only"]);
    expect(choiceOf(["only", "mine"], true)).toBe("only");
    expect(choiceOf(["use"], true)).toBe("use");
    expect(resultOf(first.versions!, "both")?.text).toBe("Write ten rows and stop. Then check.");
    expect(resultOf(first.versions!, "only")?.text).toBe("Write five rows and stop. Then check.");
  });

  it("carries a choice only to its own suggestion, and never Keep mine or anything unknown", () => {
    expect(carriedChoice(carryChoice("c1", "both"), "c1")).toBe("both");
    expect(carriedChoice(carryChoice("c1", "both"), "c2")).toBeNull();
    expect(carriedChoice(carryChoice("c1", "mine"), "c1")).toBeNull();
    expect([carriedChoice(null, "c1"), carriedChoice({ useThis: "both" }, "c1"), carriedChoice({ useThis: { comment: "c1", choice: "all" } }, "c1")]).toEqual([null, null, null]);
  });
});
