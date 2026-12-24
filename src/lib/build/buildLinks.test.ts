import { describe, expect, it } from "vitest";

import { buildLinksOf, definesOfPayload, linkName, linkPlace, linkSentence, linkSourceLine, type BuildLink } from "./buildLinks";

const one = (raw: Record<string, unknown>): BuildLink => buildLinksOf({ links: [{ id: "l1", ...raw }] })[0];

describe("LP-02: the build's links, read defensively", () => {
  it("skips what is not a link, a second link with the same id, and a part that names nothing", () => {
    expect(buildLinksOf(null)).toEqual([]);
    expect(buildLinksOf({ links: "x" })).toEqual([]);
    const read = buildLinksOf({ links: [null, { id: "a" }, { kind: "repeats" }, { id: "a", kind: "repeats", parts: [{ type: "step" }, { type: "step", node: "s1" }, { type: "session", key: "k" }, { type: "robot" }] }, { id: "a", kind: "each" }] });
    expect(read).toEqual([{ id: "a", kind: "repeats", parts: [{ type: "step", node: "s1" }, { type: "session", key: "k" }] }]);
  });

  it("reads where the work came together, or what was said instead", () => {
    expect(one({ kind: "parallel", joined_in: "n1" }).joinedIn).toEqual({ node: "n1" });
    expect(one({ kind: "parallel", joined_in: "not_recorded" }).joinedIn).toBe("not_recorded");
    expect(one({ kind: "parallel" }).joinedIn).toBeUndefined();
  });

  it("reads `what` as plain text, on a loop only", () => {
    expect(one({ kind: "repeats", what: " <b>reviews</b> " }).what).toBe("<b>reviews</b>");
    expect(one({ kind: "each", what: "reviews" }).what).toBeUndefined();
    expect(one({ kind: "parallel", what: "reviews" }).what).toBeUndefined();
  });

  it("reads a piece's `defines`, once each", () => {
    expect(definesOfPayload({ defines: ["a", " a ", "", 3, "b"] })).toEqual(["a", "b"]);
    expect(definesOfPayload({ defines: "a" })).toEqual([]);
    expect(definesOfPayload({})).toEqual([]);
  });
});

describe("LP-02: a link in words", () => {
  const session = (key: string) => ({ type: "session", key });
  it("names a loop, a fan-out and sessions beside each other, and nothing else", () => {
    expect(linkName(one({ kind: "repeats", what: "reviews" }))).toBe("Reviews repeat");
    expect(linkName(one({ kind: "repeats", what: "the test run" }))).toBe("The test run repeats");
    expect(linkName(one({ kind: "repeats" }))).toBe("These steps repeat");
    // Nothing said, or not as text: the name is never taken from the file that holds the design.
    expect(linkName(one({ kind: "repeats", what: "  ", definition: { node: "review.md" } }))).toBe("These steps repeat");
    expect(linkName(one({ kind: "repeats", what: { name: "reviews" } }))).toBe("These steps repeat");
    expect(linkName(one({ kind: "each", counts: { reported: 20 }, parts: [{ type: "agent", node: "a" }, { type: "agent", node: "b" }] }))).toBe("20 agents from 2 setups");
    expect(linkName(one({ kind: "each", counts: { reported: "not_recorded" } }))).toBe("Starts one for each");
    expect(linkName(one({ kind: "waits" }))).toBeNull();
  });

  it("never says what was set up as what happened", () => {
    const parts = [session("a"), session("b"), session("c")];
    expect(linkName(one({ kind: "parallel", intent: "recorded", parts }))).toBe("3 sessions ran beside each other");
    expect(linkName(one({ kind: "parallel", intent: "set_up", parts }))).toBe("3 sessions set up beside each other");
    expect(linkSourceLine(one({ kind: "repeats", intent: "set_up", source: "file" }))).toBe("Set up · From the file");
    expect(linkSourceLine(one({ kind: "repeats", intent: "recorded", source: "you_said" }))).toBe("Recorded · The builder said");
    expect(linkSourceLine(one({ kind: "repeats" }))).toBe("");
  });

  it("puts a loop's rule into sentences, and says no more than was stored", () => {
    const rule = { when: "Claude Code stops after a change", then: "a review agent reads the diff", continue: "the review asks for changes", stop: "after 3 reviews, or when the builder stops it" };
    expect(linkSentence(one({ kind: "repeats", what: "reviews", rule, limit: { n: 3, of: "cycles" } }))).toBe(
      "When Claude Code stops after a change, a review agent reads the diff. It takes another turn when the review asks for changes. It stops after 3 reviews, or when the builder stops it.",
    );
    expect(linkSentence(one({ kind: "repeats", what: "reviews", until: "nothing is left to change", limit: { n: 3, of: "cycles" } }))).toBe("Reviews repeat until nothing is left to change. At most 3 review cycles.");
    expect(linkSentence(one({ kind: "repeats" }))).toBe("These steps repeat.");
  });

  it("goes to its first step or session", () => {
    expect(linkPlace(one({ kind: "each", parts: [{ type: "agent", node: "a" }, { type: "step", node: "s" }] }))).toEqual({ kind: "node", id: "s" });
    expect(linkPlace(one({ kind: "parallel", parts: [session("k")] }))).toEqual({ kind: "session", id: "k" });
    expect(linkPlace(one({ kind: "each", parts: [] }))).toBeNull();
  });
});
