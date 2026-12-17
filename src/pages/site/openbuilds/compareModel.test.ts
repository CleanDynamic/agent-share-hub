// CM-08 Part 2: Compare matches a suggested edit with its own target, never with a step at the same number.

import { describe, expect, it } from "vitest";

import type { CardBuildFacts, CardWork } from "@/lib/openbuilds/cardWork";

import { changedSentence, compareKey, compareOf, lineChanges, parseCompareKey } from "./compareModel";
import { attachment, entry, node } from "./postModel.fixtures";

const WAS = "After sign-in, send people back to /bookings.";
const EDIT = "After sign-in, send people back to SITE_URL +\n/bookings, so local, preview and production each\nreturn to their own address.";

const suggestion = (extra: Record<string, unknown> = {}) => ({
  suggestion: true,
  type: "prompt",
  title: "Add the redirect URL",
  payload: { text: EDIT },
  was: { title: "Add the redirect URL", payload: { text: WAS } },
  ...extra,
});

const facts: CardBuildFacts = { id: "b-maya", slug: "booking-widget", title: "Booking widget", madeWith: null, status: "published", published_at: "2026-12-16T09:12:00Z", builderId: "maya-id", builder: "maya" };

/** Maya's build: Step 1 then Step 2, the target, `n2`. A second build's Step 2 (`x2`) has the same number and other words. */
const workWith = (target: { text: string } | null): CardWork => ({
  builds: new Map([["b-maya", facts]]),
  nodes: new Map([
    ["b-maya", [node("n1", 0, "prompt", "Set up auth", { build_id: "b-maya", text: "Add sign-in." }), ...(target ? [node("n2", 1, "prompt", "Add the redirect URL", { build_id: "b-maya", text: target.text })] : [])]],
    ["b-other", [node("x2", 1, "prompt", "Something else", { build_id: "b-other", text: "Other words entirely." })]],
  ]),
});

const thread = (snapshot = suggestion(), nodeId = "n2") =>
  entry("p1", 300, {
    parentId: null,
    authorId: "maya-id",
    author: { id: "maya-id", handle: "maya", name: "Maya Chen", avatarUrl: null },
    replies: [entry("ana", 60, { author: { id: "u-ana", handle: "testviewer", name: "Ana", avatarUrl: null }, attachments: [attachment("step", { position: 0, buildId: "b-maya", nodeId, snapshot })] })],
  });

describe("CM-08: Compare matches by the stored target", () => {
  it("reads the original from the suggestion's own reference and snapshot, never a step at the same number", () => {
    const view = compareOf(thread(), workWith({ text: WAS }), "ana", 0)!;
    expect(view.state).toBe("same");
    expect(view.original.text).toBe(WAS);
    expect(view.suggested.text).toBe(EDIT);
    // The other build's Step 2 has the same number: it is never read.
    expect(JSON.stringify(view)).not.toContain("Other words entirely");
    expect(view.step).toBe("Step 2");
    expect(view.eyebrow).toBe("Step 2 · Prompt");
    expect(view.title).toBe("Add the redirect URL");
    expect(view.inReplyTo).toBe("Maya Chen");
    expect(view.builder).toBe("Maya");
    expect(view.author).toBe("@testviewer");
    expect(view.fields).toEqual(["prompt"]);
    expect(changedSentence(view.fields)).toBe("The prompt");
  });

  it("lists the removed line and the added lines, line by line", () => {
    const view = compareOf(thread(), workWith({ text: WAS }), "ana", 0)!;
    expect(view.changes[0].lines).toEqual([
      { mark: "removed", text: WAS },
      { mark: "added", text: "After sign-in, send people back to SITE_URL +" },
      { mark: "added", text: "/bookings, so local, preview and production each" },
      { mark: "added", text: "return to their own address." },
    ]);
  });

  it("offers three choices when the target changed since the edit", () => {
    const view = compareOf(thread(), workWith({ text: "After sign-in, go to /home." }), "ana", 0)!;
    expect(view.state).toBe("changed");
    expect(view.now?.text).toBe("After sign-in, go to /home.");
    // The original as it was is still the kept snapshot, not the step as it is now.
    expect(view.original.text).toBe(WAS);
  });

  it("shows the kept snapshot when the target was removed", () => {
    const view = compareOf(thread(), workWith(null), "ana", 0)!;
    expect(view.state).toBe("gone");
    expect(view.original.text).toBe(WAS);
    expect(view.suggested.text).toBe(EDIT);
    expect(view.now).toBeNull();
    expect(view.buildId).toBeNull();
  });

  it("names the model and the harness when they changed too", () => {
    const view = compareOf(thread(suggestion({ payload: { text: WAS, model: "Claude Sonnet 5.5", tool: "Claude Code" } })), workWith({ text: WAS }), "ana", 0)!;
    expect(view.fields).toEqual(["model", "harness"]);
    expect(changedSentence(view.fields)).toBe("The model and the harness");
  });

  it("is nothing for an attachment that is not a suggested edit", () => {
    const plain = { type: "prompt", title: "Add the redirect URL", payload: { text: WAS } };
    expect(compareOf(thread(plain as never), workWith({ text: WAS }), "ana", 0)).toBeNull();
    expect(compareOf(thread(), workWith({ text: WAS }), "ana", 4)).toBeNull();
    expect(compareOf(thread(), workWith({ text: WAS }), "nobody", 0)).toBeNull();
  });
});

describe("the address and the lines", () => {
  it("reads and writes `<post id>:<position>`", () => {
    expect(parseCompareKey(compareKey("ana", 2))).toEqual({ postId: "ana", position: 2 });
    expect(parseCompareKey("ana")).toBeNull();
    expect(parseCompareKey("ana:x")).toBeNull();
    expect(parseCompareKey(null)).toBeNull();
  });

  it("keeps a line both versions share, plain, between the changes", () => {
    expect(lineChanges("a\nb\nc", "a\nB\nc")).toEqual([
      { mark: "same", text: "a" },
      { mark: "removed", text: "b" },
      { mark: "added", text: "B" },
      { mark: "same", text: "c" },
    ]);
  });
});
