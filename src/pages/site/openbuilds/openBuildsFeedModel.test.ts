import { describe, expect, it } from "vitest";

import { feedKey, feedSearch, freshCount, newWords, readFeedAddress } from "./openBuildsFeedModel";

describe("the feed's address", () => {
  it("defaults to Your spaces signed in, and to Everyone signed out whatever the address says", () => {
    expect(readFeedAddress(new URLSearchParams(""), true)).toEqual({ scope: "mine", open: false, notAnswered: false, space: null });
    expect(readFeedAddress(new URLSearchParams("scope=everyone&open=1"), true)).toEqual({ scope: "everyone", open: true, notAnswered: false, space: null });
    expect(readFeedAddress(new URLSearchParams(""), false)).toEqual({ scope: "everyone", open: false, notAnswered: false, space: null });
  });
  it("lets a default value leave the address and keeps other parameters", () => {
    expect(feedSearch(new URLSearchParams("x=1"), { scope: "everyone" }, true).toString()).toBe("x=1&scope=everyone");
    expect(feedSearch(new URLSearchParams("scope=everyone&open=1"), { scope: "mine" }, true).toString()).toBe("open=1");
    expect(feedSearch(new URLSearchParams("open=1"), { open: false }, true).toString()).toBe("");
    expect(feedSearch(new URLSearchParams(""), { scope: "everyone" }, false).toString()).toBe("");
  });
});

describe("the feed's words", () => {
  it("hides n new at zero", () => {
    expect(newWords(0)).toBeNull();
    expect(newWords(3)).toBe("3 new");
  });
  it("counts the posts since the reader last looked, or all of the week's when they never did", () => {
    const times = ["2026-11-03T10:00:00Z", "2026-11-02T10:00:00Z", "2026-11-01T10:00:00Z"];
    expect(freshCount(times, null)).toBe(3);
    expect(freshCount(times, "2026-11-02T00:00:00Z")).toBe(2);
    expect(freshCount(undefined, null)).toBe(0);
  });
});

describe("the space pill's address (prompt 21)", () => {
  it("reads ?space= when signed in and leaves it out otherwise or when default", () => {
    expect(readFeedAddress(new URLSearchParams("space=claude-code"), true).space).toBe("claude-code");
    expect(readFeedAddress(new URLSearchParams("space=claude-code"), false).space).toBeNull();
    expect(readFeedAddress(new URLSearchParams(""), true).space).toBeNull();
  });
  it("writes it, keeps other parameters, and drops it for All", () => {
    const set = feedSearch(new URLSearchParams("open=1"), { space: "claude-code", open: false }, true);
    expect(set.get("space")).toBe("claude-code");
    expect(set.has("open")).toBe(false);
    expect(feedSearch(set, { space: null }, true).has("space")).toBe(false);
  });
  it("keeps the default key as it was, and adds the space only when chosen", () => {
    expect(feedKey("mine", false, "u")).toEqual(feedKey("mine", false, "u", null));
    expect(feedKey("mine", false, "u", "s1")).toHaveLength(feedKey("mine", false, "u").length + 1);
  });
});

describe("CM-04 · Not answered in the address", () => {
  it("reads ?unanswered=1, keeps ?open=1 as Requests for help, and a default value leaves it", () => {
    expect(readFeedAddress(new URLSearchParams("open=1&unanswered=1"), true)).toMatchObject({ open: true, notAnswered: true });
    expect(feedSearch(new URLSearchParams(""), { notAnswered: true }, true).toString()).toBe("unanswered=1");
    expect(feedSearch(new URLSearchParams("unanswered=1"), { notAnswered: false }, true).toString()).toBe("");
  });
  it("gives a Not answered list a key of its own", () => {
    expect(feedKey("mine", false, "u", null, true)).not.toEqual(feedKey("mine", false, "u"));
    expect(feedKey("mine", false, "u", null, true).at(-1)).toBe("not-answered");
  });
});
