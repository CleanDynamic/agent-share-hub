// RT-07 Part 4: the model that answered.

import { describe, expect, it } from "vitest";

import { ranAsShown, servedByName } from "./ranAs";

describe("ranAsShown", () => {
  it("reads what the maker said before the registry", () => {
    expect(ranAsShown("Opus 5.5", "claude-haiku-5-5", "2026-12-20")).toEqual({ model: "Haiku 5.5", from: "maker" });
    expect(ranAsShown("Gemini 4 Argon", "Gemini 3.8 Flash", "2026-12-20")).toEqual({ model: "Gemini 3.8 Flash", from: "maker" });
  });

  it("fills a redirected model from the registry, only from the day it was redirected", () => {
    expect(ranAsShown("gemini-4-argon", undefined, "2026-12-15T09:00:00Z")).toEqual({ model: "Gemini 4 Carbon", from: "registry" });
    expect(ranAsShown("gemini-4-argon", undefined, "2026-12-14")).toBeNull();
    expect(ranAsShown("gemini-4-argon", undefined, null)).toBeNull();
    expect(ranAsShown("Opus 5.5", undefined, "2026-12-20")).toBeNull();
  });

  it("shows nothing once cleared: the model asked for is the one that ran", () => {
    expect(ranAsShown("Gemini 4 Argon", "Gemini 4 Argon", "2026-12-20")).toBeNull();
  });
});

it("names who served it: a listed tool, or an entry of the maker's own", () => {
  const build = { steps: [], groups: [] };
  expect(servedByName("openrouter", build)).toBe("OpenRouter");
  expect(servedByName({ custom: true, kind: "tool", name: "Our gateway" }, build)).toBe("Our gateway");
  expect(servedByName("a-tile-that-went", build)).toBeNull();
});
