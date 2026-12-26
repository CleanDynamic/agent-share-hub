// RP-04 Part 1: a draft is kept on this device for one person and one thing, and comes back for that thing only.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { dropDraft, hasWords, keepDraft, newWritten, readDraft } from "./draft";
import type { RepostTarget } from "./types";

const step: RepostTarget = { kind: "step", buildId: "b1", nodeId: "n4" };
const build: RepostTarget = { kind: "build", buildId: "b1" };

beforeEach(() => window.localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe("a kept draft", () => {
  it("is there the next time for the same person and thing, with what was chosen to repost", () => {
    const written = { ...newWritten(step), target: build, words: "Half a thought" };
    keepDraft("kit", step, written);
    expect(readDraft("kit", step)).toEqual(written);
    expect(readDraft("kit", build)).toBeNull();
    expect(readDraft("ana", step)).toBeNull();
    dropDraft("kit", step);
    expect(readDraft("kit", step)).toBeNull();
  });

  it("is nobody's when nobody is signed in", () => {
    keepDraft(null, step, { ...newWritten(step), words: "Half a thought" });
    expect(window.localStorage.length).toBe(0);
    expect(readDraft(null, step)).toBeNull();
  });

  it("is passed over when what is kept isn't one", () => {
    keepDraft("kit", step, newWritten(step));
    const key = window.localStorage.key(0)!;
    for (const kept of ["{", "null", JSON.stringify({ clientId: "c", words: "Hi", target: { kind: "step", buildId: "b1" } }), JSON.stringify({ words: "Hi", target: step })]) {
      window.localStorage.setItem(key, kept);
      expect(readDraft("kit", step)).toBeNull();
    }
  });

  it("is not needed: a browser that keeps nothing leaves the words in the window", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("full");
    });
    expect(() => keepDraft("kit", step, newWritten(step))).not.toThrow();
  });
});

it("has words only when there is something in them", () => {
  expect(hasWords({ words: "  \n " })).toBe(false);
  expect(hasWords({ words: " a " })).toBe(true);
  expect(newWritten(step).clientId).not.toBe(newWritten(step).clientId);
});
