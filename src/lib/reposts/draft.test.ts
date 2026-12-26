// RP-04 Part 1: a draft is kept on this device for one person and one thing, and comes back for that thing only.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { dropDraft, hasSome, keepDraft, newWritten, readDraft } from "./draft";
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

const session = { input: { kind: "session", buildId: "d1", sessionKey: "s2" }, name: "Session 2 · The engine" } as const;

it("RP-05: keeps the writer's own work by its id and its name, and passes over what isn't a piece", () => {
  keepDraft("kit", step, { ...newWritten(step), own: [session] });
  expect(readDraft("kit", step)?.own).toEqual([session]);
  const key = window.localStorage.key(0)!;
  const kept = JSON.parse(window.localStorage.getItem(key)!);
  window.localStorage.setItem(key, JSON.stringify({ ...kept, own: [session, { input: { kind: "step", buildId: "d1" }, name: null }, { input: { kind: "media", mediaPath: "a" }, name: null }, "x", null] }));
  expect(readDraft("kit", step)?.own).toEqual([session]);
  // One kept before there was any work in it.
  window.localStorage.setItem(key, JSON.stringify({ ...kept, own: undefined }));
  expect(readDraft("kit", step)?.own).toEqual([]);
});

it("has something in it with words or with work", () => {
  expect(hasSome({ words: "  \n ", own: [] })).toBe(false);
  expect(hasSome({ words: " a ", own: [] })).toBe(true);
  expect(hasSome({ words: "", own: [session] })).toBe(true);
  expect(newWritten(step).clientId).not.toBe(newWritten(step).clientId);
});
